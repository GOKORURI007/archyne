import assert from "node:assert/strict";
import { chromium } from "playwright";
import { BASE, CHANNEL, codeUrl } from "./env.mts";

const origin = new URL(BASE).origin;
const browser = await chromium.launch({
  channel: CHANNEL,
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
});
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  page.setDefaultTimeout(12_000);
  // Both iframe modes share this origin's storage with the standalone editor.
  const workspace = () => page.evaluate(() => Object.fromEntries(
    Object.entries(localStorage).filter(([key]) =>
      key === "graph:workspace" || key === "graph:code" || key.startsWith("graph:doc:"),
    ),
  ));
  const standalone = 'flowchart LR\n  local{"Standalone document"}';
  await page.goto(codeUrl(standalone));
  await page.locator('.react-flow__node[data-id="local"]').waitFor();
  const saved = await workspace();
  assert.ok(Object.values(saved).includes(standalone));
  assert.ok(saved["graph:workspace"]);
  const tools = [
    { id: "start", nodeId: "start", label: "开始" },
    { id: "end", nodeId: "End", label: "结束" },
    { id: "step", typeId: "recipeStep", label: "步骤节点" },
    { id: "stage", typeId: "recipeStage", label: "阶段节点" },
    { id: "group", label: "子图" },
  ];
  const keys = ["startCondition", "completionCriteria", "voice", "extraVoice", "glasses"];
  const nodeTypes = [keys, ["description"]].map((fields, i) => ({
    id: tools[i + 2].typeId,
    v: 1,
    label: tools[i + 2].label,
    shape: i ? "subroutine" : "square",
    fields: fields.map((key) => ({ key, label: key, kind: "text" })),
  }));
  const profile = { version: 1, kind: "flowchart", tools, nodeTypes };
  const schemas = nodeTypes
    .map((type) => "%% graph:node-type " + JSON.stringify(type))
    .join("\n");
  // An existing document may still carry the previous default stage shape.
  const code =
    "flowchart TD\n  start([开始])\n%% @meta original\n%% @domain recipe\n%% @criterion original\n%% ordinary note\n" +
    schemas.replace('"shape":"subroutine"', '"shape":"square"');
  await page.route(origin + "/test-host", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<iframe style="width:100%;height:95vh"></iframe>',
    }),
  );
  await page.goto(origin + "/test-host");
  const send = (message: object) =>
    page.evaluate((message) => {
      document.querySelector("iframe")!.contentWindow!.postMessage(message, location.origin);
    }, message);
  const reply = async (type: string) => {
    const handle = await page.waitForFunction((type) => {
      const messages = (window as unknown as { messages: { type: string }[] }).messages;
      const index = messages.findIndex((m) => m.type === type);
      return index >= 0 && messages.splice(index, 1)[0];
    }, type);
    return (await handle.jsonValue()) as unknown as {
      restricted?: boolean;
      code?: string;
      message?: string;
      dataUrl?: string;
    };
  };
  await page.evaluate(() => {
    const frame = document.querySelector("iframe")!;
    const messages: unknown[] = [];
    Object.assign(window, { messages });
    addEventListener("message", (e) => {
      if (e.source === frame.contentWindow && e.origin === location.origin)
        messages.push(e.data);
    });
    frame.src = "/?embed=1&restricted=1&origin=" + encodeURIComponent(location.origin);
  });
  await reply("ready");
  await send({ type: "load", code });
  assert.match((await reply("error")).message!, /profile/);
  await send({ type: "load", code: "sequenceDiagram\n A->>B: hello\n" + schemas, profile });
  assert.match((await reply("error")).message!, /flowchart/);
  await send({ type: "load", code, profile });
  assert.equal((await reply("loaded")).restricted, true);
  const frame = page.frameLocator("iframe");
  const toolbar = frame.locator(".project-tools button");
  await toolbar.first().waitFor();
  assert.deepEqual(
    await toolbar.allTextContents(),
    tools.map((t) => t.label),
  );
  for (const index of [0, 0, 1, 1]) await toolbar.nth(index).click();
  assert.equal(await frame.locator(".react-flow__node").count(), 2);
  assert.equal(
    await frame.locator(".react-flow__node.selected").getAttribute("data-id"),
    "End",
  );
  const start = frame.locator('.react-flow__node[data-id="start"]');
  const end = frame.locator('.react-flow__node[data-id="End"]');
  await start.hover();
  await start.locator('[data-handleid="B"]').dragTo(end);
  await frame.locator(".react-flow__edge").waitFor();
  await toolbar.nth(2).click();
  await frame.locator("#inspector-label").fill("检查");
  for (const key of keys) await frame.getByLabel(key, { exact: true }).fill("启用");
  await toolbar.nth(3).click();
  await frame.getByLabel("description").fill("阶段一");
  await toolbar.nth(4).click();
  const getCode = async () => {
    await send({ type: "getCode" });
    return (await reply("code")).code!;
  };
  const result = await getCode();
  assert.match(result, /start --> End/);
  await page.keyboard.press("Control+z");
  await frame.locator(".react-flow__node-group").waitFor({ state: "detached" });
  await page.keyboard.press("Control+y");
  await frame.locator(".react-flow__node-group").waitFor();
  assert.equal(await getCode(), result);
  assert.match(result, /n1\["检查"\]/);
  assert.match(result, /subgraph g1[^\n]*\n\s+n2\[\["阶段节点"\]\]/);
  for (const key of keys) assert.ok(result.includes(JSON.stringify(key) + ':"启用"'));
  assert.ok(result.includes('"description":"阶段一"'));
  const pane = frame.locator(".react-flow__pane");
  await pane.dblclick({ position: { x: 5, y: 5 } });
  await pane.click({ button: "right", position: { x: 5, y: 5 } });
  assert.equal(await frame.getByRole("menuitem", { name: "Add node here" }).count(), 0);
  await page.keyboard.press("Escape");
  await page.keyboard.press("i");
  await pane.evaluate((element) => {
    const data = new DataTransfer();
    data.setData(
      "application/x-graph-node",
      JSON.stringify({ type: "shape", shape: "diamond" }),
    );
    element.dispatchEvent(new DragEvent("drop", { bubbles: true, dataTransfer: data }));
    data.setData("text/plain", "flowchart TD\n bad --> worse");
    element.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, clipboardData: data }));
  });
  assert.equal(await getCode(), result);
  assert.equal(
    await frame.locator("[role=dialog], .context-menu, input[type=file], .palette").count(),
    0,
  );
  const editor = frame.locator(".cm-content");
  const canvas = frame.locator(".canvas-wrap");
  const replaceSource = async (source: string) => {
    await editor.press("Control+a");
    await page.keyboard.insertText(source);
  };
  const sideBySide = async () => {
    const left = await canvas.boundingBox();
    const right = await editor.boundingBox();
    assert.ok(
      left && right && left.width > 0 && right.width > 0 && left.x + left.width <= right.x + 2,
    );
  };
  await sideBySide();
  await page.setViewportSize({ width: 820, height: 750 });
  await sideBySide();
  await page.setViewportSize({ width: 1200, height: 900 });
  assert.match(result, /End\(\["结束"\]\)/);
  assert.ok(result.includes("%% @criterion original"));
  const edited = result
    .replace('n1["检查"]', 'n1["源码修改"]')
    .replace("@meta original", "@meta changed")
    .replace("%% @criterion original\n", "")
    .replace(/^\s*%% graph:(?:node-type|custom-node) .*$/gm, "");
  await replaceSource(edited);
  // Read immediately, before the editor debounce, and preserve portable metadata.
  const updated = await getCode();
  assert.ok(updated.includes('n1["源码修改"]'));
  assert.ok(updated.includes('"glasses":"启用"'));
  assert.ok(updated.includes('"type":"recipeStage"'));
  const step = frame.locator('.react-flow__node[data-id="n1"]');
  await step.getByText("源码修改").waitFor();
  await frame.getByRole("button", { name: "Auto-layout", exact: true }).click();
  await frame.locator(".canvas-arranging").waitFor({ state: "hidden" });
  assert.notEqual(await getCode(), updated);

  const box = (await step.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 28, y + 32, { steps: 8 });
  await page.mouse.up();
  await step.click();
  await frame.locator("#inspector-label").fill("画布修改");
  await editor
    .getByText(/画布修改/)
    .first()
    .waitFor();
  await frame.locator("#tab-preview").click();
  await frame.locator(".preview svg").waitFor();
  await frame.locator("#inspector-label").fill("预览同步");
  await frame.locator(".preview svg").getByText("预览同步", { exact: true }).first().waitFor();
  await frame.locator("#tab-code").click();
  const latest = await getCode();
  for (const comment of ["%% @meta changed", "%% @domain recipe", "%% ordinary note"]) {
    assert.equal(latest.split(comment).length, 2);
  }
  assert.ok(!latest.includes("original"));
  assert.ok(latest.includes('"glasses":"启用"'));
  for (const bad of [
    "flowchart TD\n bad[",
    "sequenceDiagram\n A->>B: no",
    latest + "\n%% graph:custom-node {oops}",
    latest + '\n x{"not a project shape"}',
    latest.replace('"glasses":"启用"', '"glasses":42'),
  ]) {
    await replaceSource(bad);
    await send({ type: "getCode" });
    assert.ok((await reply("error")).message);
    await frame.locator(".parse-error").waitFor();
    if (bad.startsWith("sequenceDiagram"))
      assert.ok((await editor.innerText()).includes("A->>B"));
    assert.ok((await step.innerText()).includes("预览同步"));
  }
  await replaceSource(latest.replace("预览同步", "继续编辑"));
  assert.ok((await getCode()).includes("继续编辑"));
  await page.waitForFunction(() =>
    (window as unknown as { messages: { type: string; code?: string }[] }).messages.some(
      (m) => m.type === "change" && m.code?.includes("继续编辑"),
    ),
  );
  await send({ type: "export" });
  assert.match((await reply("error")).message!, /Export/);
  await send({ type: "load", code: result, profile });
  await reply("loaded");
  await toolbar.nth(0).click();
  assert.equal(
    await frame.locator(".react-flow__node.selected").getAttribute("data-id"),
    "start",
  );
  assert.equal(await getCode(), result);
  const legacy = result.replace('n2[["阶段节点"]]', 'n2["旧阶段"]');
  await send({ type: "load", code: legacy, profile });
  await reply("loaded");
  assert.equal(await getCode(), legacy);
  await toolbar.nth(3).click();
  assert.ok((await getCode()).includes('n3[["阶段节点"]]'));
  console.log(
    "PASS project iframe tools, shapes, layout, source/canvas/preview sync, validation, recipe comments and legacy reload",
  );

  const duplicateStep = async () => {
    await step.click({ button: "right" });
    await frame.getByRole("menuitem", { name: "Duplicate", exact: true }).click();
    await frame.locator('.react-flow__node[data-id="n1_2"]').waitFor();
    return getCode();
  };
  const copiedFields = /%% graph:custom-node .*"id":"n1_2".*"glasses":"启用"/;
  assert.match(await duplicateStep(), copiedFields);
  assert.deepEqual(await workspace(), saved);

  await page.evaluate(() => {
    document.querySelector("iframe")!.src = "/?embed=1&origin=" + encodeURIComponent(location.origin);
  });
  await reply("ready");
  const sequence = "sequenceDiagram\n Alice->>Bob: ordinary embed";
  await send({ type: "load", code: sequence, profile });
  assert.deepEqual(await reply("loaded"), { type: "loaded" });
  assert.equal(await getCode(), sequence);
  assert.equal(await toolbar.count(), 0);
  await frame.locator(".palette").waitFor();
  await frame.locator(".doc-tabs").waitFor();
  await frame.getByRole("combobox", { name: "New diagram", exact: true }).waitFor();
  await frame.getByRole("button", { name: "Templates", exact: true }).click();
  await frame.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await frame.locator("#tab-generate").waitFor();
  assert.equal(await frame.locator(".toolbar input[type=file]").count(), 1);

  await replaceSource(result);
  await step.getByText("检查").waitFor();
  const copy = await duplicateStep();
  assert.doesNotMatch(copy, /%% graph:custom-node .*"id":"n1_2"/);
  assert.match(copy, /%% graph:custom-node .*"id":"n1".*"glasses":"启用"/);
  await page.waitForFunction((code) =>
    (window as unknown as { messages: { type: string; code?: string }[] }).messages.some(
      (m) => m.type === "change" && m.code === code,
    ), copy);
  await frame.getByRole("button", { name: "Auto-layout", exact: true }).click();
  await frame.locator(".canvas-arranging").waitFor({ state: "hidden" });
  await frame.locator("#tab-preview").click();
  await frame.locator(".preview svg").waitFor();
  await send({ type: "export", options: { format: "svg", source: "canvas" } });
  assert.match((await reply("exported")).dataUrl!, /^data:image\/svg\+xml/);
  assert.deepEqual(await workspace(), saved);

  await page.goto(origin);
  await page.locator('.react-flow__node[data-id="local"]').waitFor();
  assert.equal(await page.locator(".react-flow__node").count(), 1);
  await page.locator(".cm-content").getByText(/Standalone document/).waitFor();
  await page.locator(".palette").waitFor();
  assert.equal(await page.locator(".project-tools").count(), 0);
  console.log("PASS standalone document survives both iframe modes; ordinary embed keeps its toolbar, source, duplication and export semantics");
} finally {
  await browser.close();
}
