# Where does Save write the current Mermaid?

Save reads the current source from the graph store. The file store tracks a desktop path or a browser file handle and the source snapshot used for dirty-state comparison. [Keyboard command](../../src/App.tsx) · [File store](../../src/files.ts)

```mermaid
flowchart TD
    save["Save"] --> bound{"Writable binding?"}
    bound -->|Desktop path| disk["Write through desktop bridge"]
    bound -->|Browser handle| write["Write and close writable stream"]
    bound -->|Neither| ask["Use Save As"]
    ask -->|Native dialog or browser picker| choice["Adopt chosen binding after writing"]
    ask -->|Picker unavailable| download["Download Mermaid with suggested filename"]
```

After opening a file in the desktop app, Save writes to that path and updates the saved snapshot. A scratch diagram goes through Save As. Canceling the native dialog leaves its binding untouched. The download fallback records the exported source but has no handle for subsequent writes. [Desktop save, fallback and dirty-state assertions](../../src/files.test.ts)

