# Which host owns the diagram text?

F07 exposes the diagram to browser frames, desktop files, editor documents and automation. Each entry point determines who owns the text and how an edit reaches that owner.

```mermaid
flowchart TD
    input["Diagram opened or requested"] --> entry{"Entry point?"}
    entry -->|CLI| web["Serve editor and optionally import initial code from URL"]
    entry -->|Desktop| ipc["Read or save the chosen path through preload IPC"]
    entry -->|VS Code| text["Load TextDocument and send canvas edits to the extension"]
    entry -->|Iframe| peer{"Parent window and accepted origin?"}
    peer -->|Yes| bridge["Handle load, getCode or export and post the result"]
    peer -->|No| ignore["Ignore the message"]
    entry -->|MCP write| parse{"Mermaid parses?"}
    parse -->|Yes| write["Carry forward eligible layout metadata and write the file"]
    parse -->|No| reject["Return the parser error"]
```

| Host | Observable behavior and boundary |
| --- | --- |
| CLI | Launch serves the bundled editor on loopback by default. A supplied file of up to 32 KiB is encoded as initial diagram text. A larger file produces guidance to open it inside the editor. [Launcher](../../bin/archyne.mjs) |
| Electron | Opening a file provides its path and content to the renderer. Native Save As returns the chosen path or a cancellation result. Subsequent saves use file IPC to the main process. [Preload contract](../../desktop/preload.cjs) · [Main process](../../desktop/main.cjs) |
| VS Code | The extension sends the bound document text on readiness. Canvas changes become workspace edits and external document changes flow back into the webview. The host manages Save and Open. Export remains available in the canvas. [Custom editor](../../extensions/vscode/src/editor.ts) · [Hosted controls and persistence tests](../../src/components/hosted.test.tsx) |
| Iframe | An embedded parent with a matching configured origin can load text, read code and request export. Changes are pushed after a 300 ms debounce. An absent or unusable origin list disables the bridge. An explicit wildcard enables any parent origin. [Message transport](../../src/embed.ts) · [Origin parsing tests](../../src/embed.test.ts) |
| MCP | The stdio server lists, reads, validates and writes diagrams under its diagram root. A valid update that omits stored layout metadata can inherit positions and waypoints for surviving elements. Invalid source fails before writing. [Tool handlers](../../mcp/server.ts) · [Protocol smoke test](../../mcp/smoke.ts) |
