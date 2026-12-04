/** Regression for app viewport containment and document-local default node shapes. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { CHANNEL, codeUrl } from "./env.mts";
import { readNodeTypes } from "../src/model/customNodeType.ts";

const sample = await readFile(
  new URL("../examples/custom-node-types.mmd", import.meta.url),
  "utf8",
);
const fixture = sample.replace(',"shape":"round"', "");
const browser = await chromium.launch({
  channel: CHANNEL,
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  headless: true,
});
try {
  const context = await browser.newContext({
    viewport: { width: 1680, height: 740 },
    locale: "en-US",
  });
  await context.addInitScript(() => {
    Reflect.deleteProperty(window, "showSaveFilePicker");
    Reflect.deleteProperty(window, "showOpenFilePicker");
  });
  const page = await context.newPage();
  page.setDefaultTimeout(14_000);
  const origin = new URL(codeUrl("")).origin;
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  );
  const node = (id: string) => page.locator('.react-flow__node[data-id="' + id + '"]');
  const palette = page.getByRole("region", { name: "Custom nodes", exact: true });
  const form = page.getByRole("dialog");
  const side = page.locator(".side .inspector");
  const fields = page.locator(".node-fields-drawer");
  const shape = () => side.getByRole("combobox", { name: "Shape", exact: true }).inputValue();
  const addTask = palette.getByRole("button", { name: "Add 任务 node", exact: true });
  const selected = page.locator(".react-flow__node.selected");
  const count = () => page.locator(".react-flow__node").count();
  const selectedId = async () => {
    const id = await selected.getAttribute("data-id");
    assert.ok(id);
    return id;
  };
  const editTask = () =>
    palette.getByRole("button", { name: "Edit 任务 type", exact: true }).click();
  const defaults = () => form.getByRole("combobox", { name: "Default shape", exact: true });
  const saveType = () => form.getByRole("button", { name: "Save type", exact: true }).click();
  const dims = () =>
    page.evaluate(() => ({
      height: innerHeight,
      scrollHeight: document.documentElement.scrollHeight,
      top: scrollY,
      bottom: Math.round(document.querySelector(".app")!.getBoundingClientRect().bottom),
      width: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
  const assertViewport = async () => {
    const result = await dims();
    assert.equal(result.scrollHeight, result.height);
    assert.equal(result.scrollWidth, result.width);
    assert.equal(result.bottom, result.height);
    assert.equal(result.top, 0);
  };
  await page.goto(codeUrl(fixture), { waitUntil: "domcontentloaded" });
  await node("task1").click();
  for (const dimensions of [
    { width: 1680, height: 740 },
    { width: 1250, height: 620 },
    { width: 800, height: 620 },
  ]) {
    await page.setViewportSize(dimensions);
    await assertViewport();
    await page.evaluate(() => scrollTo(0, 800));
    await assertViewport();
  }
  await page.setViewportSize({ width: 1680, height: 740 });
  for (const selector of [".palette", ".inspector", ".cm-scroller"]) {
    const pane = page.locator(selector).first();
    await pane.hover();
    await page.mouse.wheel(0, 250);
    await page.waitForFunction(
      (selector) => (document.querySelector(selector)?.scrollTop ?? 0) > 0,
      selector,
    );
    await assertViewport();
  }
  console.log(
    "PASS no document scrolling at three viewport sizes; all three internal panes still scroll",
  );

  assert.equal(await page.locator(".inspector > section").count(), 0);
  await fields.locator("summary").click();
  await fields.getByRole("spinbutton", { name: "工时" }).waitFor();
  assert.equal(
    await side.getByRole("button", { name: "New node type", exact: true }).count(),
    0,
  );
  assert.equal(
    await side.getByRole("button", { name: "Edit node type", exact: true }).count(),
    0,
  );
  assert.equal(await shape(), "round");
  console.log(
    "PASS typed node Inspector omits both redundant schema buttons and retains its form",
  );

  // Backward compatibility: the older schema has no shape property.
  await editTask();
  assert.equal(await defaults().inputValue(), "square");
  await defaults().selectOption("diamond");
  await saveType();
  await addTask.click();
  assert.equal(await count(), 4);
  assert.equal(await shape(), "diamond");
  const diamond = await selectedId();

  await editTask();
  await defaults().selectOption("cylinder");
  await saveType();
  await node(diamond).click();
  assert.equal(await shape(), "diamond");
  await node("task1").click();
  assert.equal(await shape(), "round");
  await addTask.dragTo(page.locator(".react-flow__pane"), { targetPosition: { x: 65, y: 70 } });
  assert.equal(await count(), 5);
  assert.equal(await shape(), "cylinder");
  const cylinder = await selectedId();
  console.log(
    "PASS legacy fallback; click and drag use current default without changing prior nodes",
  );

  // An ordinary node can still use a type created in the palette.
  await node("next").focus();
  await page.keyboard.press("Space");
  assert.equal(await fields.getByRole("button").count(), 0);
  await side.getByRole("combobox", { name: "Shape", exact: true }).selectOption("hexagon");
  await palette.getByRole("button", { name: "New node type", exact: true }).click();
  await defaults().selectOption("hexagon");
  await form.getByLabel("Type name", { exact: true }).fill("检查");
  await form.getByLabel("Field label", { exact: true }).fill("备注");
  await saveType();
  await palette.getByRole("button", { name: "Add 检查 node", exact: true }).waitFor();
  await fields.getByLabel("Apply node type", { exact: true }).selectOption({ label: "检查" });
  assert.equal(await shape(), "hexagon");
  console.log("PASS applying a palette-created type preserves the existing node shape");

  const downloading = page.waitForEvent("download");
  await page.keyboard.press("Control+s");
  const save = await downloading;
  const path = await save.path();
  assert.ok(path);
  const code = await readFile(path, "utf8");
  assert.equal(readNodeTypes(code).get("task")?.shape, "cylinder");
  assert.equal(
    [...readNodeTypes(code).values()].find(({ label }) => label === "检查")?.shape,
    "hexagon",
  );
  assert.match(code, new RegExp(diamond + "\\{"));
  assert.match(code, new RegExp(cylinder + "\\[\\("));
  await page.setInputFiles('.toolbar input[type="file"]', {
    name: "reopened-shapes.mmd",
    mimeType: "text/plain",
    buffer: Buffer.from(code),
  });
  await page.getByText("reopened-shapes.mmd", { exact: true }).first().waitFor();
  await node(diamond).click();
  assert.equal(await shape(), "diamond");
  await editTask();
  assert.equal(await defaults().inputValue(), "cylinder");
  console.log("PASS save/reopen keeps both the default and independent Mermaid node shapes");
} finally {
  await browser.close();
}
