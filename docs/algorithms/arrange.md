# Which arrangement supplies node positions and connection bends?

A Rearrange command supplies nodes, edges, direction, diagram kind and arrangement style. The graph store marks the operation as in progress. Automatic selection compares the geometry each candidate would actually draw, including its proposed bends. [Store arrangement action](../../src/store.ts) · [Layout engine](../../src/layout/autoLayout.ts)

```mermaid
flowchart TD
    go["Rearrange"] --> seq{"Sequence diagram?"}
    seq -->|Yes| row["Place participants along the top row"]
    seq -->|No| mode{"Requested style"}
    mode -->|Named| one["Run that style"]
    mode -->|Auto| many["Run candidate styles and skip failures"]
    many --> score["Compare successful layouts by first differing score"]
    score -->|Winner| valid{"Same loaded document?"}
    score -->|No candidates succeeded| fail["Raise layout error"]
    one --> valid
    valid -->|Yes| apply["Replace positions and bends, record winning style"]
    valid -->|No| stop["Drop result"]
```

An LR chain can be arranged horizontally. In Auto, a lower spill score wins even if the competing layout covers less area. Equal scores retain the earlier candidate. Existing bends belong to the old arrangement and undo can restore them with it. A sequence uses participant spacing and clears the named arrangement. The store releases its progress flag in a finally block. [Score order](../../src/layout/choose.ts) · [Comparison assertions](../../src/layout/choose.test.ts) · [Engine results](../../src/layout/autoLayoutRun.test.ts) · [Undo assertions](../../src/store.test.ts)

