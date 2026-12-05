# Archyne architecture

Start with the [runtime overview](runtime.md) to follow a document through the editor. Use the [implementation mapping](requirements.md) to trace an [accepted product behavior](../requirements/PRD.md) to its evidence.

```mermaid
flowchart TD
    root --> localize["Read the interface"]
    layout --> corners["Persist manual waypoints"]
    keep --> saveFile["Resolve save destination"]
    localize --> language["Locale and reading direction"]
    root["Archyne"] --> edit["Visual editing"]
    edit --> d1["Canvas serialization"]
    edit --> d2["SysML requirement renaming"]
    root["Archyne"] --> read["Read and import"]
    read --> d4["Parse result selection"]
    read --> d5["Conversion preview"]
    root["Archyne"] --> layout["Arrange diagrams"]
    layout --> d7["Arrangement selection"]
    root["Archyne"] --> keep["Keep documents"]
    keep --> d9["Workspace restoration"]
    keep --> d10["External file changes"]
    root["Archyne"] --> publish["Publish drawings"]
    publish --> d12["Export renderer"]
    root["Archyne"] --> generate["Generate diagrams"]
    generate --> d14["Generated edit validation"]
    root["Archyne"] --> host["Run in a host"]
    host --> d16["Host interfaces"]
```

| Algorithm or decision | Reader's question |
| --- | --- |
| Manual routes | [How do hand-routed corners survive reopening?](waypoints.md) |
| File saving | [Where does Save write the current Mermaid?](file-save.md) |
| Locale and reading direction | [How are interface language and reading direction selected?](locale-direction.md) |
| Canvas serialization | [Which parts of the source change after a canvas gesture?](canvas-edits.md) |
| SysML requirement renaming | [How do relationships survive a requirement rename?](sysml-relationships.md) |
| Parse result selection | [Which parsed result can replace the canvas?](source-sync.md) |
| Conversion preview | [When does opening a file require confirmation?](import-preview.md) |
| Arrangement selection | [How does Auto choose positions and bends?](arrange.md) |
| Workspace restoration | [Which source opens after a reload?](workspace.md) |
| External file changes | [When can disk changes replace a local copy?](disk-updates.md) |
| Export renderer | [Which rendering path produces the chosen output?](export-render.md) |
| Generated edit validation | [When does an AI response become an editable diagram?](ai-generation.md) |
| Host interfaces | [Who owns document transport and persistence in each host?](host-integrations.md) |

