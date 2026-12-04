/** Exercise the custom-node palette and batch apply against the actual editor UI. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { CHANNEL, codeUrl } from "./env.mts";
import { customNodeAt } from "../src/model/customNode.ts";
import { readNodeTypes } from "../src/model/customNodeType.ts";

const fixture = await readFile(
  new URL("../examples/person-prototype.mmd", import.meta.url),
  "utf8",
);
const browser = await chromium.launch({
  channel: CHANNEL,
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  headless: true,
});
try {
  const context = await browser.newContext({
    viewport: { width: 1500, height: 950 },
    locale: "en-US",
  });
  await context.addInitScript(() => {
    Reflect.deleteProperty(window, "showSaveFilePicker");
    Reflect.deleteProperty(window, "showOpenFilePicker");
  });
  const page = await context.newPage();
  page.setDefaultTimeout(13_000);
  const origin = new URL(codeUrl("")).origin;
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  );

  const node = (id: string) => page.locator('.react-flow__node[data-id="' + id + '"]');
  const palette = page.getByRole("region", { name: "Custom nodes", exact: true });
  const selected = page.locator(".react-flow__node.selected");
  const source = page.locator(".cm-content");
  const batch = page.getByRole("region", { name: "Apply type to selection", exact: true });
  const typeInput = page.getByLabel("Type name", { exact: true });
  const editor = page.getByRole("dialog");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const nodeCount = () => page.locator(".react-flow__node").count();
  const waitForNodeCount = (count: number) =>
    page.waitForFunction(
      (count) => document.querySelectorAll(".react-flow__node").length === count,
      count,
    );
  const getSaved = async () => {
    const expected = page.waitForEvent("download");
    await page.keyboard.press("Control+s");
    const result = await expected;
    const path = await result.path();
    assert.ok(path);
    return readFile(path, "utf8");
  };
  await page.goto(codeUrl(fixture), { waitUntil: "domcontentloaded" });
  await page.locator(".node-fields-drawer > summary").click();
  await node("team").waitFor();
  await palette.getByRole("button", { name: "New node type" }).click();
  await typeInput.fill("任务库");
  await editor.getByLabel("Field label", { exact: true }).fill("工时");
  await editor.getByLabel("Field key", { exact: true }).fill("hours");
  await editor.getByLabel("Field type", { exact: true }).selectOption("integer");
  await editor.getByRole("button", { name: "Save type" }).click();
  const typeButton = palette.getByRole("button", { name: "Add 任务库 node", exact: true });
  await typeButton.waitFor();
  assert.equal(await nodeCount(), 3);
  console.log("PASS create an unused type directly in the left sidebar");

  // Apply to the two ordinary nodes while preserving the already-typed Person.
  await node("team").click();
  await page.keyboard.press("Control+a");
  await batch.getByText("Eligible untyped nodes: 2").waitFor();
  await batch.getByLabel("Apply node type", { exact: true }).selectOption({ label: "任务库" });
  await batch.getByRole("button", { name: "Apply to eligible nodes" }).click();
  await batch.getByRole("status").getByText("Nodes updated: 2").waitFor();
  const applied = await getSaved();
  const id = Array.from(readNodeTypes(applied).values()).find(
    (type) => type.label === "任务库",
  )!.id;
  for (const key of ["team", "report"]) assert.equal(customNodeAt(applied, key)?.type, id);
  assert.equal(customNodeAt(applied, "p1")?.fields.age, 32);
  await page.keyboard.press("Control+z");
  await batch.getByText("Eligible untyped nodes: 2").waitFor();
  const undone = await getSaved();
  for (const key of ["team", "report"]) assert.equal(customNodeAt(undone, key), undefined);
  assert.equal(customNodeAt(undone, "p1")?.fields.age, 32);
  console.log(
    "PASS apply to multiple selected nodes without overwriting existing values; undo once",
  );

  await typeButton.focus();
  await page.keyboard.press("Enter");
  await waitForNodeCount(4);
  await page.getByRole("spinbutton", { name: "工时" }).fill("6");
  const addedId = await selected.getAttribute("data-id");
  assert.ok(addedId);
  await btn("Edit 任务库 type").click();
  await typeInput.fill("任务模板");
  await editor.getByRole("button", { name: "Save type" }).click();
  await palette.getByRole("button", { name: "Add 任务模板 node" }).waitFor();
  await node(addedId).click();
  const saved = await getSaved();
  assert.equal(customNodeAt(saved, addedId)?.type, id);
  assert.equal(customNodeAt(saved, addedId)?.fields.hours, 6);
  console.log("PASS keyboard-add a typed node and rename its type from the palette");

  const renamed = palette.getByRole("button", { name: "Add 任务模板 node" });
  await renamed.dragTo(page.locator(".react-flow__pane"), { targetPosition: { x: 65, y: 70 } });
  await waitForNodeCount(5);
  assert.equal(await page.getByRole("spinbutton", { name: "工时" }).inputValue(), "");
  console.log("PASS drag a typed node to a specific canvas location");

  await node("team").click();
  const fields = page.locator(".node-fields-drawer");
  await fields.getByLabel("Apply node type", { exact: true }).waitFor();
  assert.equal(await fields.getByRole("button").count(), 0);
  await palette.getByRole("button", { name: "New node type", exact: true }).click();
  await typeInput.fill("检查项");
  await editor.getByLabel("Field label", { exact: true }).fill("备注");
  await editor.getByRole("button", { name: "Save type" }).click();
  await palette.getByRole("button", { name: "Add 检查项 node" }).waitFor();
  await fields.getByLabel("Apply node type", { exact: true }).selectOption({ label: "检查项" });
  await page.getByRole("textbox", { name: "备注" }).fill("按类型填写");
  await source.waitFor();
  await node("team").click();
  const end = await getSaved();
  assert.equal(customNodeAt(end, "team")?.fields.field_1, "按类型填写");
  await page.setInputFiles('input[type="file"]', {
    name: "reopened-palette.mmd",
    mimeType: "text/plain",
    buffer: Buffer.from(end),
  });
  await page.getByText("reopened-palette.mmd", { exact: true }).first().waitFor();
  await palette.getByRole("button", { name: "Add 检查项 node" }).waitFor();
  await palette.getByRole("button", { name: "Add 任务模板 node" }).waitFor();
  console.log(
    "PASS an ordinary node has no field action buttons; palette-created types still work and reopen",
  );
} finally {
  await browser.close();
}
