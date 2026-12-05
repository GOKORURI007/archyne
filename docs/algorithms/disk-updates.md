# When can a disk change replace the local copy?

The app starts a watcher for file-backed documents. Each poll checks a file's timestamp through a browser handle or desktop bridge. The watcher compares changed text with the saved snapshot and the local source. [App startup](../../src/App.tsx) · [Disk watcher](../../src/diskWatch.ts)

```mermaid
flowchart TD
    poll["Poll bound document"] --> changed{"New text differs from saved snapshot?"}
    changed -->|No| finish["Leave document as is"]
    changed -->|Yes| dirty{"Known local source diverges from saved snapshot?"}
    dirty -->|Yes| warn["Keep local edits and show conflict"]
    dirty -->|No| active{"Active document?"}
    active -->|Yes| apply["Apply new source on canvas and mark saved"]
    active -->|No| cache["Update stored document without switching canvas"]
```

A clean document reflects a new version written by another editor. When both copies changed, the local version stays visible and the watcher reports the conflict once for that observed disk change. An inactive clean document refreshes in place. [Disk update and conflict assertions](../../src/diskWatch.test.ts)

