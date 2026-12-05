# How does a canvas edit change the source?

The context menu adds a node at the pointer's flow coordinates. React Flow also delivers position changes during a drag and a completion event on release. These gestures edit different parts of the saved document. [Canvas event bindings](../../src/components/CanvasView.tsx) · [Context menu](../../src/components/ContextMenu.tsx)

```mermaid
flowchart TD
    input["Canvas gesture"] --> kind{"Structural change?"}
    kind -->|Add node or connection| graph["Update nodes or edges"]
    graph --> regenerate["Serialize the diagram family and carry drawing metadata"]
    kind -->|Drag or resize| local["Update live geometry"]
    local -->|Gesture ends| patch["Patch drawing comments in existing Mermaid"]
    regenerate --> saved["Update code panel and persist document source"]
    patch --> saved
```

Adding a node records the prior source for undo and regenerates the graph text. Nudging a selected node patches its stored position so hand-written Mermaid remains intact. For a read-only diagram family the regeneration guard preserves the original source. [Graph store, `regenerate` and `repatchPositions`](../../src/store.ts) · [Structural undo and nudge assertions](../../src/store.test.ts)

