# Requirements to implementation

The [PRD](../requirements/PRD.md) defines each requirement and its acceptance scenarios. Follow an edge to the decision that controls the observable result.

```mermaid
flowchart LR
    h["F08 Language and reading direction"] -->|Apply locale and direction to the interface| locale["Locale controller"]
    a["F01 Visual editing"] -->|Serialize a structural edit or patch geometry| edit["Graph store"]
    a -->|Rewrite endpoints when a requirement is renamed| sysml["SysML relationship rules"]
    b["F02 Source editing and import"] -->|Commit the latest parse| parse["Source synchronization"]
    b -->|Hold converted file until acceptance| importFile["Conversion preview"]
    c["F03 Layout and routing"] -->|Compare layouts and apply winning bends| layout["Layout engine"]
    c -->|Store hand-routed corners with their directed edges| bends["Waypoint metadata"]
    d["F04 Workspace persistence"] -->|Restore active source by document ID| ws["Workspace index"]
    d -->|Write current source to bound file or download| file["File store"]
    d -->|Protect local edits on disk changes| watch["Disk watcher"]
    e["F05 Export and rendering"] -->|Choose renderer and encode output| exp["Export builder"]
    f["F06 AI generation"] -->|Validate generated change before applying| gen["AI generation"]
    g["F07 Host integrations"] -->|Exchange source through host-specific interfaces| host["Host adapters"]
```

| Requirement | Decision | Implementation | Evidence |
| --- | --- | --- | --- |
| F08 | [Locale and reading direction](locale-direction.md) | [Locale controller](../../src/i18n/index.ts) · [Interface styles](../../src/styles.css) | [RTL scenarios](../../tests/e2e-rtl.mts) |
| F01 | [Canvas edits](canvas-edits.md) · [SysML requirement renaming](sysml-relationships.md) | [Graph store](../../src/store.ts) | [Structural edit, undo and position assertions](../../src/store.test.ts) |
| F02 | [Source synchronization](source-sync.md) · [Conversion preview](import-preview.md) | [Code panel](../../src/components/CodePanel.tsx) · [Conversion](../../src/importFile.ts) | [Parse behavior](../../src/store.test.ts) · [Import preview](../../src/importPreview.test.ts) |
| F03 | [Arrangement selection](arrange.md) | [Layout engine](../../src/layout/autoLayout.ts) | [Layout and routing assertions](../../src/layout/autoLayoutRun.test.ts) |
| F04 | [Workspace restore](workspace.md) · [External changes](disk-updates.md) | [Workspace](../../src/workspace.ts) · [Watcher](../../src/diskWatch.ts) | [Restore and switching](../../src/workspace.test.ts) · [Conflict handling](../../src/diskWatch.test.ts) |
| F05 | [Export renderer](export-render.md) | [Export builder](../../src/export.ts) | [Browser export scenarios](../../tests/e2e-export.mts) |
| F06 | [Generated edit validation](ai-generation.md) | [Generation loop](../../src/ai/generate.ts) | [Document and turn lifecycle assertions](../../src/ai/aiSlice.test.ts) |
| F07 | [Host integrations](host-integrations.md) | [Iframe protocol](../../src/embed.ts) · [MCP server](../../mcp/server.ts) · [Desktop preload](../../desktop/preload.cjs) | [Restricted iframe round-trip](../../tests/e2e-restricted-embed.mts) · [Iframe origin checks](../../src/embed.test.ts) · [Hosted editor](../../src/components/hosted.test.tsx) · [MCP smoke scenarios](../../mcp/smoke.ts) |

For F03, follow the [manual waypoint decision](waypoints.md) from [pointer handling](../../src/components/RoutedEdge.tsx) to the [round-trip assertions](../../src/model/waypoints.test.ts). For F04, follow the [Save decision](file-save.md) through the [file store](../../src/files.ts) to its [save destination assertions](../../src/files.test.ts).

[Architecture index](README.md) · [Runtime](runtime.md)

