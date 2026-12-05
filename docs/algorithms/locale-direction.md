# How does language selection affect the canvas?

At startup, `initI18n` reads the saved standalone preference and applies the locale's direction to the document. English messages are immediately available. Other catalogues load on demand. A toolbar selection commits its messages and locale after the import resolves, updates the document language and direction, and saves the choice in standalone mode. Concurrent imports can finish in a different order from the user's selections because each completion commits its own result. [Startup](../../src/main.tsx) · [Locale store](../../src/i18n/index.ts)

```mermaid
flowchart TD
    start["Start editor"] --> saved{"Standalone with a recognized saved locale?"}
    saved -->|Yes| chosen["Use stored locale"]
    saved -->|No| english["Use English"]
    chosen --> dir["Apply document language and direction"]
    english --> dir
    dir --> chrome["Position controls according to interface direction"]
    chrome --> canvas["Keep source and canvas in their own coordinate direction"]
```

**First visit.** A standalone editor opens in English, including on an Arabic-configured browser. Select Arabic and the palette moves to the right. The Mermaid source remains left-to-right and a left-to-right diagram retains its authored flow. The settings menu must remain reachable so the user can switch back. **Embedded editor.** Startup selects English even when the standalone editor has a saved Arabic preference. [Language and direction rules](../i18n.md) · [Layout styles](../../src/styles.css) · [Locale assertions](../../src/i18n/i18n.test.ts) · [RTL menu regression](../../tests/e2e-rtl.mts)

See F08 in the [PRD](../requirements/PRD.md) and the [implementation map](requirements.md).
