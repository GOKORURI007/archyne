# What happens to relationships when a SysML requirement is renamed?

In a Mermaid `requirementDiagram`, relationship endpoints use the declaration name. The optional `id:` field inside the declaration is a separate piece of requirement data. Editing the name on the canvas therefore changes the identity used by the graph and its serializer. [SysML notation](../sysml.md)

```mermaid
flowchart TD
    edit["Inspector supplies a label patch"] --> collect["Collect old IDs and requested names"]
    collect --> check{"Normalized name is available?"}
    check -->|Empty or occupied| keep["Restore the original ID and label"]
    check -->|Available| reserve["Reserve the new name and release the old one"]
    keep --> apply["Apply the resulting ID map"]
    reserve --> apply
    apply --> graph["Update node labels and IDs, edge endpoints and custom node metadata"]
    graph --> source["Regenerate Mermaid declarations and relationships"]
```

The graph store starts with the IDs of all current nodes. It processes edits in patch order, reserving each accepted name before considering the next edit. A request for the same normalized name needs no ID remapping. The serializer quotes names containing spaces in both declarations and edges. The canvas consumes the updated graph and the source editor receives regenerated Mermaid. [Store and regeneration](../../src/store.ts) · [Requirement parser and serializer](../../src/model/kinds/requirement.ts)

**Accepted rename.** Rename `speed` to `Top speed`. Both `engine - satisfies -> "Top speed"` and `brake - derives -> "Top speed"` appear in the source. **Name collision.** Rename `brake` to the occupied name `speed`. The inspector shows `brake` again, and the graph still contains one node named `speed`. [Store assertions](../../src/store.test.ts) · [Inspector assertion](../../src/components/Inspector.test.tsx) · [Typed fields after rename](../../src/store.customKinds.test.ts)

See F01 in the [product requirements](../requirements/PRD.md) and the [implementation map](requirements.md).
