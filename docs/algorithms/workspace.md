# Which source opens when the workspace is restored?

The workspace index stores document metadata and the active ID. Each document has its own source key. A file handle stays in memory. On startup the loader resolves the active ID before it reads the selected document's source. [Workspace loader](../../src/workspace.ts) · [Initial graph load](../../src/store.ts)

```mermaid
flowchart TD
    boot["Load workspace"] --> embed{"Embedded?"}
    embed -->|Yes| fallback["Start one in-memory document with fallback source"]
    embed -->|No| idx{"Supported index with documents?"}
    idx -->|Yes| id["Select stored active ID or first listed ID"]
    id --> get["Read that document's source, using fallback if missing"]
    idx -->|No| legacy["Adopt legacy diagram if present, otherwise use fallback"]
    legacy --> newdoc["Write one new document and its index"]
```

After a reload the last active document is selected. A corrupt index follows the legacy-or-fallback path. During a switch the graph store binds pending loads and typing to document identity, and swaps undo history per document. Browser storage writes are best effort. [Document switching](../../src/documents.ts) · [Restore, migration and rapid-switch assertions](../../src/workspace.test.ts)

