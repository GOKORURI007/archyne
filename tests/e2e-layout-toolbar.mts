/** The method picker must never run layout; the button must run it once. */
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { CHANNEL, codeUrl } from "./env.mts";

const fixture = `flowchart LR
  root["Start"] --> left["First"]
  root --> right["Second"]
  left --> done["Done"]
  right --> done

%% graph:positions {"root":{"x":0,"y":0},"left":{"x":598,"y":12},"right":{"x":123,"y":343},"done":{"x":730,"y":491}}`;
const browser = await chromium.launch({
  channel: CHANNEL,
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  headless: true,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1680, height: 740 },
    locale: "en-US",
  });
  const origin = new URL(codeUrl("")).origin;
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  );
  const pane = page.locator("header.toolbar");
  const layout = pane.getByRole("button", { name: "Auto-layout", exact: true });
  const method = pane.getByRole("combobox", { name: "Arrange as", exact: true });
  const direction = pane.getByRole("combobox", { name: "Direction", exact: true });
  const node = page.locator('.react-flow__node[data-id="done"]');
  const transform = () => node.evaluate((el) => el.style.transform);
  const waitMoved = (old: string) =>
    page.waitForFunction(
      (value) =>
        document.querySelector<HTMLElement>('.react-flow__node[data-id="done"]')?.style
          .transform !== value,
      old,
    );

  await page.goto(codeUrl(fixture));
  await node.waitFor();
  assert.equal(await method.inputValue(), "layered");
  assert.deepEqual(
    await method
      .locator("option")
      .evaluateAll((items) => items.map((item) => (item as HTMLOptionElement).value)),
    ["auto", "layered", "bands", "rectpacking", "mrtree", "force"],
  );
  assert.deepEqual(
    await layout.evaluate((button) =>
      [...(button.parentElement?.children ?? [])].map(
        (el) => el.getAttribute("aria-label") ?? el.textContent?.trim(),
      ),
    ),
    ["Undo", "Redo", "Direction", "Arrange as", "Auto-layout"],
  );

  const original = await transform();
  await layout.click();
  await waitMoved(original);
  const hierarchical = await transform();
  assert.equal(await method.inputValue(), "layered");
  assert.equal(await layout.getAttribute("aria-expanded"), null);
  await method.selectOption("force");
  assert.equal(await transform(), hierarchical);
  await layout.click();
  await waitMoved(hierarchical);
  assert.equal(await method.inputValue(), "force");
  assert.equal(await direction.inputValue(), "LR");
  for (const width of [1680, 800, 641]) {
    await page.setViewportSize({ width, height: 740 });
    const box = await pane.getByRole("button", { name: "More", exact: true }).boundingBox();
    assert.ok(box && box.x + box.width <= width);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }

  await page.setViewportSize({ width: 390, height: 740 });
  await pane.getByRole("button", { name: "More", exact: true }).click();
  assert.equal(await method.inputValue(), "force");
  assert.equal(
    await direction.evaluate((select) =>
      select.parentElement?.nextElementSibling
        ?.querySelector("select")
        ?.getAttribute("aria-label"),
    ),
    "Arrange as",
  );
  assert.equal(
    await method.evaluate((select) =>
      select.parentElement?.nextElementSibling?.textContent?.trim(),
    ),
    "Auto-layout",
  );
  const beforeNarrow = await transform();
  await method.focus();
  await page.keyboard.press("ArrowUp");
  assert.equal(await method.inputValue(), "mrtree");
  assert.equal(await transform(), beforeNarrow);
  await layout.click();
  await waitMoved(beforeNarrow);
  assert.equal(
    await pane.getByRole("button", { name: "More", exact: true }).getAttribute("aria-expanded"),
    "false",
  );
  await page.setViewportSize({ width: 1680, height: 740 });
  assert.equal(await method.inputValue(), "mrtree");

  await page.goto(codeUrl("sequenceDiagram\n  Alice->>Bob: Hello"));
  await pane.getByRole("status").filter({ hasText: "Sequence" }).waitFor();
  assert.equal(await method.count(), 0);
  assert.equal(await direction.count(), 0);
  await layout.click();
  console.log(
    "PASS default and explicit layout run in one click, picker alone leaves nodes unchanged, and keyboard/narrow layout still works",
  );
} finally {
  await browser.close();
}
