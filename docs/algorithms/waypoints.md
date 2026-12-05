# How do hand-routed corners survive reopening a diagram?

The edge component previews pointer movement and commits the final coordinates on release. Route metadata identifies an edge by its directed endpoints and the occurrence among parallel edges. That lets a rewrite reorder unrelated edges while preserving the selected connection's bends. [Edge gesture handling](../../src/components/RoutedEdge.tsx) · [Waypoint encoding](../../src/model/waypoints.ts)

```mermaid
flowchart TD
    drag["Edit edge corners"] --> collect["Collect committed points by directed edge key"]
    collect --> bends{"Any bent edges?"}
    bends -->|Yes| replace["Replace the waypoint comment"]
    bends -->|No| strip["Remove the waypoint comment"]
    replace --> reopen["Reopen and match points to current edges"]
```

Two edges directed from A to B receive distinct keys. Adding the second keeps the first key stable. Removing the last bend removes the comment. Reopening source with a corrupted comment yields no stored bends. [Stable key, round-trip and damaged metadata assertions](../../src/model/waypoints.test.ts) · [Graph edit and persistence](../../src/store.ts)

