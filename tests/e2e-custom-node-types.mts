/** Run against Vite or the built Web app, using Chromium. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { CHANNEL, codeUrl } from "./env.mts";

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
  page.setDefaultTimeout(14_000);
  const origin = new URL(codeUrl("")).origin;
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  );
  const node = (id: string) => page.locator('.react-flow__node[data-id="' + id + '"]');
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const label = (name: string) => page.getByLabel(name, { exact: true });
  const editor = page.locator(".cm-content");
  const form = page.locator(".custom-node-editor");
  const waitSource = (needle: string) =>
    page.waitForFunction(
      (needle) => document.querySelector(".cm-content")?.textContent?.includes(needle),
      needle,
      { timeout: 14_000 },
    );
  await page.goto(codeUrl(fixture), { waitUntil: "domcontentloaded" });
  await page.locator(".node-fields-drawer > summary").click();

  await node("team").click();
  assert.equal(await page.locator(".node-fields-drawer").getByRole("button").count(), 0);
  await page.getByRole("region", { name: "Custom nodes", exact: true })
    .getByRole("button", { name: "New node type", exact: true }).click();
  await label("Type name").fill("任务");
  const setField = async (index: number, name: string, key: string, kind: string) => {
    const row = form.locator("fieldset").nth(index);
    await row.getByLabel("Field label", { exact: true }).fill(name);
    await row.getByLabel("Field key", { exact: true }).fill(key);
    await row.getByLabel("Field type", { exact: true }).selectOption(kind);
  };
  await setField(0, "标题", "title", "text");
  await btn("Add field").click();
  await setField(1, "工时", "hours", "integer");
  await btn("Add field").click();
  await setField(2, "已完成", "done", "boolean");
  await btn("Save type").click();
  await waitSource("graph:node-type");
  await label("Apply node type").selectOption({ label: "任务" });
  await label("标题").fill("示例任务");
  await label("工时").fill("0");
  await label("已完成").check();
  await waitSource('"fields":{"title":"示例任务","hours":0,"done":true}');
  console.log("PASS create a new type with three fields in the UI and persist typed values");

  await node("report").click();
  await label("Apply node type").selectOption({ label: "任务" });
  await label("标题").fill("第二项");
  await waitSource('"title":"第二项"');
  await btn("Edit 任务 type").click();
  await form
    .locator("fieldset")
    .first()
    .getByLabel("Field label", { exact: true })
    .fill("任务名");
  await btn("Save type").click();
  assert.equal(await label("任务名").inputValue(), "第二项");
  await node("team").click();
  assert.equal(await label("任务名").inputValue(), "示例任务");
  assert.equal(await label("工时").inputValue(), "0");
  assert.equal(await label("已完成").isChecked(), true);
  console.log("PASS reuse and edit a shared type without changing values or stable field keys");

  await editor.waitFor();
  const before = await editor.innerText();
  // Reinsert the actual positions line because the CodeMirror DOM folds it.
  const positions = fixture.split("\n").find((line) => line.startsWith("%% graph:positions"))!;
  await editor.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.insertText(
    before.replace(/^%% graph: .*…$/m, positions).replace('"hours":0', '"hours":7'),
  );
  await page.waitForFunction(
    () =>
      document.querySelector<HTMLInputElement>('.custom-node-panel input[type="number"]')
        ?.value === "7",
  );
  await page.locator("#inspector-label").fill("研发工作");
  await waitSource("研发工作");
  await waitSource('"label":"任务名"');
  assert.equal(await label("工时").inputValue(), "7");
  console.log(
    "PASS hand-edited source updates fields and structural regeneration retains the type",
  );

  await node("team").click();
  const downloadEvent = page.waitForEvent("download");
  await page.keyboard.press("Control+s");
  const download = await downloadEvent;
  const path = await download.path();
  assert.ok(path);
  const saved = await readFile(path, "utf8");
  assert.match(saved, /%% graph:node-type /);
  assert.match(saved, /"hours":7/);
  await page.setInputFiles('input[type="file"]', {
    name: "reopened-node-types.mmd",
    mimeType: "text/plain",
    buffer: Buffer.from(saved),
  });
  await page.getByText("reopened-node-types.mmd", { exact: true }).first().waitFor();
  await node("team").click();
  assert.equal(await label("任务名").inputValue(), "示例任务");
  assert.equal(await label("工时").inputValue(), "7");
  await node("report").click();
  assert.equal(await label("任务名").inputValue(), "第二项");
  await node("p1").click();
  assert.equal(await label("Age").inputValue(), "32");
  console.log(
    "PASS reopen the .mmd with shared type, independent node values and backward-compatible Person",
  );
} finally {
  await browser.close();
}
