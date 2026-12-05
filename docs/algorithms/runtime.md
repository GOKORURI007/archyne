# Document runtime

The graph store holds both source and the editable graph. A typing event can update the former before the latter is ready. The workspace associates persistent source with a document ID so opening another document during parsing does not reassign its text.

```mermaid
flowchart TD
    author["Reader"] -->|Select interface language| i18n["Locale selection"]
    i18n -->|Apply language and direction| ui["Document and interface"]
    user["Author"] -->|Edit text| editor["Code panel"]
    user -->|Add node or move shape| canvas["React Flow canvas"]
    canvas -->|Commit gesture| store["Graph store"]
    editor -->|Record source and schedule parse| store
    files["File picker"] -->|Supply bytes and file binding| convert["File recognition and conversion"]
    convert -->|Open Mermaid or await acceptance of converted result| store
    disk["Bound file"] -->|Report changed source| watch["Disk watcher"]
    watch -->|Reload eligible active document| store
    store -->|Parse source and restore or compute geometry| graph["Nodes, edges and sequence items"]
    graph -->|Render editable drawing| canvas
    store -->|Publish updated Mermaid| editor
    store -->|Write document source by ID| workspace["Local workspace"]
    store -->|Provide current Mermaid on Save| binding["File store"]
    binding -->|Write through handle or desktop path| disk
    workspace -->|Restore selected source on startup| store
    user -->|Choose arrangement| solver["Layout engine"]
    solver -->|Return positions and routed bends| store
    user -->|Describe drawing| ai["AI generation"]
    ai -->|Submit validated edit| store
    store -->|Supply graph and source for export| exporter["Export renderer"]
    exporter -->|Produce downloadable image or PDF| user
```

Host integrations have separate lifecycles. MCP can update a file without running the canvas. The CLI serves the editor bundle, while embedded and desktop windows exchange document data with their host.

```mermaid
flowchart TD
    cli["CLI"] -->|Serve editor bundle| browser["Browser"]
    vscode["VS Code document"] -->|Synchronize source with webview| hosted["Hosted editor"]
    parent["Iframe parent"] -->|Send allowed diagram messages| hosted
    desktop["Electron main process"] -->|Supply user-selected files through preload| hosted
    client["MCP client"] -->|Request validated diagram write| mcp["MCP server"]
    mcp -->|Write accepted Mermaid| file["Diagram on disk"]
```

| Component | State ownership and assembly | Read further |
| --- | --- | --- |
| Edge component | Live bends move with the pointer. A completed gesture commits them to source. [Routed edge](../../src/components/RoutedEdge.tsx) | [Manual waypoints](waypoints.md) |
| File store | Owns the active file binding and saved snapshot. [File operations](../../src/files.ts) | [Save destination](file-save.md) |
| Localization | The locale controller selects interface strings and updates the document language and direction. [Locale controller](../../src/i18n/index.ts) | [Locale and direction](locale-direction.md) |
| Canvas and graph store | React Flow emits gestures. The store owns live nodes, edges, source, selection and history. [Canvas bindings](../../src/components/CanvasView.tsx) | [Visual changes](canvas-edits.md) · [Requirement renaming](sysml-relationships.md) |
| Source editor and file picker | The editor schedules parsing. Document actions hold a converted file until acceptance. [Code panel](../../src/components/CodePanel.tsx) · [Document actions](../../src/documents.ts) | [Source synchronization](source-sync.md) · [Conversion preview](import-preview.md) |
| Layout engine | The engine evaluates candidates. The store owns progress and applies the chosen geometry. [Arrangement action](../../src/store.ts) | [Arrangement selection](arrange.md) |
| Workspace and file watcher | The workspace owns metadata and active ID. The watcher tracks observed disk timestamps. [Workspace state](../../src/workspace.ts) · [Watcher startup](../../src/App.tsx) | [Restore](workspace.md) · [Disk changes](disk-updates.md) |
| Export | The export builder consumes source, drawing state and export options. [Builder](../../src/export.ts) | [Export routing](export-render.md) |
| AI | The graph store owns the current conversation and applies accepted edits. [Store](../../src/store.ts) · [Generator](../../src/ai/generate.ts) | [Generated edits](ai-generation.md) |
| Host | The parent, editor host or file service owns the external document. [Iframe bridge](../../src/embed.ts) · [MCP entry](../../mcp/server.ts) | [Host integrations](host-integrations.md) |

[Architecture index](README.md) · [Product mapping](requirements.md)

