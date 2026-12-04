/** Run with Vite dev + playwright's Chromium. Optionally set CHROMIUM_EXECUTABLE_PATH. */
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
    viewport: { width: 1500, height: 900 },
    locale: "en-US",
  });
  await context.addInitScript(() => {
    Reflect.deleteProperty(window, "showSaveFilePicker");
    Reflect.deleteProperty(window, "showOpenFilePicker");
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const origin = new URL(codeUrl("")).origin;
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  );
  const node = (id: string) => page.locator('.react-flow__node[data-id="' + id + '"]');
  const source = page.locator(".cm-content");
  const sourceText = () => source.innerText();
  const age = page.getByRole("spinbutton", { name: "Age", exact: true });
  const name = page.getByRole("textbox", { name: "Name", exact: true });
  const waitSource = (needle: string) =>
    page.waitForFunction(
      (needle) => document.querySelector(".cm-content")?.textContent?.includes(needle),
      needle,
    );
  const waitAge = (expected: string) =>
    page.waitForFunction(
      (value) =>
        Array.from(document.querySelectorAll<HTMLInputElement>('input[type="number"]')).some(
          (el) => el.value === value,
        ),
      expected,
    );

  await page.goto(codeUrl(fixture), { waitUntil: "domcontentloaded" });
  await node("p1").click({ timeout: 20_000 });
  await page.locator(".node-fields-drawer > summary").click();
  const codeButton = page.getByRole("button", { name: "Code", exact: true });
  if (!(await source.isVisible()) && (await codeButton.isVisible())) await codeButton.click();
  console.log("Loaded demo and selected p1");
  await source.waitFor();
  assert.equal(await name.inputValue(), "示例");
  assert.equal(await age.inputValue(), "32");

  const before = await sourceText();
  await age.fill("33");
  await waitSource('"age":33');
  assert.equal(await sourceText(), before.replace('"age":32', '"age":33'));
  console.log("PASS inspector to source changes exactly one line");

  // Edit the actual CodeMirror buffer, not the app's test store.
  await source.click();
  await page.keyboard.press("Control+a");
  await page.keyboard.insertText(
    fixture.replace('"age":32', '"age":41').replace("示例", "测试"),
  );
  await waitAge("41");
  assert.equal(await name.inputValue(), "测试");
  console.log("PASS source to inspector updates both fields");

  // Use the original canvas connection handles.
  await node("p1").click();
  const start = await node("p1").locator('[data-handleid="R"]').boundingBox();
  const end = await node("team").locator('[data-handleid="L"]').boundingBox();
  assert.ok(start && end);
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 20 });
  await page.mouse.up();
  await waitSource("p1 --> team");
  assert.match(await sourceText(), /"age":41/);
  console.log("PASS pointer-created edge retains node metadata");

  await node("p1").click();
  const label = page.locator("#inspector-label");
  await label.fill("人员档案");
  await waitSource("人员档案");
  assert.match(await sourceText(), /"age":41/);
  console.log("PASS canvas node label edit retains metadata");

  await node("p1").click();
  await page.keyboard.press("Control+d");
  await waitSource('"id":"p1_2"');
  assert.equal((await sourceText()).match(/"age":41/g)?.length, 2);
  await page.keyboard.press("Control+z");
  await page.waitForFunction(
    () => !document.querySelector('.react-flow__node[data-id="p1_2"]'),
  );
  assert.equal((await sourceText()).match(/"age":41/g)?.length, 1);
  console.log("PASS duplicate remaps metadata ID and undo removes the copy");

  const downloading = page.waitForEvent("download");
  await page.keyboard.press("Control+s");
  const download = await downloading;
  const path = await download.path();
  assert.ok(path && download.suggestedFilename().endsWith(".mmd"));
  const saved = await readFile(path, "utf8");
  assert.match(saved, /"name":"测试","age":41/);
  await page.setInputFiles('input[type="file"]', {
    name: "reopened-person.mmd",
    mimeType: "text/plain",
    buffer: Buffer.from(saved),
  });
  await page.getByText("reopened-person.mmd", { exact: true }).first().waitFor();
  await node("p1").click();
  assert.equal(await age.inputValue(), "41");
  assert.equal(await name.inputValue(), "测试");
  console.log("PASS .mmd download and reopen retain the form values");

  await node("team").click();
  assert.equal(await page.locator(".node-fields-drawer").getByRole("button").count(), 0);
  console.log("PASS an ordinary node no longer offers a hard-coded Person button");
} finally {
  await browser.close();
}
