/** Browser + real local launcher + loopback model mock (no credentials or outside requests). */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { chromium } from "playwright";
import { BASE, CHANNEL, codeUrl } from "./env.mts";

let redirected = false;
const received: Array<{ auth?: string; payload: Record<string, unknown>; origin?: string }> =
  [];
const answer = 'flowchart LR\n  task1("设计") --> task2("验收")\n  next["后续任务"]\n';
const upstream = createServer(async (req, res) => {
  if (req.url === "/trap") {
    redirected = true;
    return res.writeHead(200).end("{}");
  }
  if (req.url === "/redirect/chat/completions")
    return res.writeHead(307, { Location: "/trap" }).end();
  if (req.method !== "POST" || req.url !== "/provider/openai/v1/chat/completions")
    return res.writeHead(404).end();
  const parts: Buffer[] = [];
  for await (const part of req) parts.push(Buffer.from(part));
  const payload = JSON.parse(Buffer.concat(parts).toString("utf8")) as Record<string, unknown>;
  received.push({ auth: req.headers.authorization, origin: req.headers.origin, payload });
  const added = answer + "  remote" + String(received.length) + '["From mock"]\n';
  if (payload.stream === false) {
    return res.writeHead(200, { "Content-Type": "application/json" }).end(
      JSON.stringify({
        choices: [{ message: { content: added, reasoning_content: "Hidden" } }],
      }),
    );
  }
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  res.write('data: {"choices":[{"delta":{"reasoning_content":"Hidden"}}]}\n\n');
  for (const part of [added.slice(0, 22), added.slice(22)]) {
    res.write("data: " + JSON.stringify({ choices: [{ delta: { content: part } }] }) + "\n\n");
  }
  res.end("data: [DONE]\n\n");
});
await new Promise<void>((resolve) => upstream.listen(0, "127.0.0.1", resolve));
const endpoint = "http://127.0.0.1:" + (upstream.address() as AddressInfo).port;
const fixture = await readFile(
  new URL("../examples/custom-node-types.mmd", import.meta.url),
  "utf8",
);
const browser = await chromium.launch({
  channel: CHANNEL,
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  headless: true,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1500, height: 950 },
    locale: "en-US",
  });
  page.setDefaultTimeout(14_000);
  const origin = new URL(BASE).origin;
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  );
  const node = (id: string) => page.locator('.react-flow__node[data-id="' + id + '"]');
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const tab = (name: string) => page.getByRole("tab", { name, exact: true });
  const field = (name: string) => page.getByLabel(name, { exact: true });
  const send = async (request: string, id: string) => {
    await page.locator(".ai-request").fill(request);
    await btn("Send").click();
    await node(id).waitFor();
  };
  await page.goto(codeUrl(fixture), { waitUntil: "domcontentloaded" });
  await node("task1").click();
  assert.equal(await page.locator(".inspector > section").count(), 0);
  const drawer = page.locator(".node-fields-drawer");
  assert.equal(await drawer.getAttribute("open"), null);
  await drawer.locator("summary").click();
  await drawer.getByLabel("任务名称", { exact: true }).waitFor();
  await drawer.locator("summary").click();
  console.log("PASS removed custom section from Inspector; fields remain available on demand");
  await tab("Generate").click();
  await field("Engine").selectOption("compatible");
  await field("Base URL").fill(endpoint + "/provider/openai/v1/");
  await field("API Key").fill("stub-only-key");
  await field("Model ID").fill("mock-reasoner");
  await field("Thinking").selectOption("on");
  await field("Reasoning effort").selectOption("high");
  await btn("Back to the conversation").click();
  await send("Add a placeholder test action", "remote1");
  const first = received[0];
  assert.equal(first.auth, "Bearer stub-only-key");
  assert.equal(first.origin, undefined);
  assert.equal(first.payload.model, "mock-reasoner");
  assert.equal(first.payload.reasoning_effort, "high");
  assert.equal(first.payload.stream, true);
  const prompt = JSON.stringify(first.payload.messages);
  for (const value of ["示例设计", "graph:custom-node", "graph:node-type", "stub-only-key"])
    assert.ok(!prompt.includes(value));
  await page.locator("#tab-code").click();
  const source = page.locator(".cm-content");
  await source.getByText(/graph:node-type/).waitFor();
  const text = await source.innerText();
  assert.ok(text.includes("示例设计"));
  assert.ok(!text.includes("stub-only-key"));
  console.log(
    "PASS real relay streams answer, sends the selected parameters, and preserves private fields locally",
  );

  await tab("Generate").click();
  await page.getByText("OpenAI-compatible settings", { exact: true }).click();
  await field("Thinking").selectOption("off");
  await field("Thinking parameter format").selectOption("thinking");
  await field("Stream output").uncheck();
  await btn("Back to the conversation").click();
  await send("Add another mock action", "remote2");
  assert.deepEqual(received[1].payload.thinking, { type: "disabled" });
  assert.equal(received[1].payload.stream, false);
  assert.equal(received[1].payload.reasoning_effort, undefined);
  assert.ok(
    !(await page.evaluate(() => JSON.stringify(localStorage))).includes("stub-only-key"),
  );
  await page.reload();
  await tab("Generate").click();
  await page.getByText("OpenAI-compatible settings", { exact: true }).click();
  assert.equal(await field("API Key").inputValue(), "");
  assert.equal(await field("Model ID").inputValue(), "mock-reasoner");
  console.log(
    "PASS JSON mode, thinking off, and preferences persist without persisting the key",
  );

  await field("Base URL").fill(endpoint + "/redirect");
  await field("Thinking").selectOption("default");
  await btn("Back to the conversation").click();
  await page.locator(".ai-request").fill("Test refused redirect");
  await btn("Send").click();
  await page.getByText(/HTTP 502/).waitFor();
  assert.equal(redirected, false);
  const external = await fetch(origin + "/__archyne/chat-completions", {
    method: "POST",
    headers: {
      Origin: "https://different.example",
      "Content-Type": "application/json",
      "X-Archyne-Request": "chat-completions",
    },
    body: JSON.stringify({
      endpoint: endpoint + "/provider/openai/v1/chat/completions",
      payload: { model: "x", messages: [] },
    }),
  });
  assert.equal(external.status, 403);
  assert.equal(received.length, 2);
  console.log("PASS loopback relay refuses redirects and requests from another origin");
} finally {
  await browser.close();
  upstream.close();
}
