# Which parsed result can replace the canvas?

Typing in the code panel immediately updates the document source. A 400 ms debounce schedules parsing for the loaded document. A document switch invalidates the pending callback. Once parsing starts, a newer call to `applyCode` supersedes the earlier parse and its asynchronous layout. [Code editor binding](../../src/components/CodePanel.tsx) · [Graph store](../../src/store.ts)

```mermaid
flowchart TD
    received["Source from editor or file"] --> parse["Parse Mermaid and restore positions or lay out nodes"]
    parse --> latest{"Still the latest load?"}
    latest -->|No| discard["Discard result"]
    latest -->|Yes| result{"Parse outcome"}
    result -->|Editable| canvas["Replace graph and restore drawing metadata"]
    result -->|Unsupported family| preview["Retain source and clear editable graph"]
    result -->|Syntax error while typing| keep["Expose error and keep last parsed picture"]
    result -->|Syntax error opening a document| clear["Expose error and clear previous picture"]
```

Opening a valid flowchart replaces the editable graph. An incomplete line typed into that document leaves the last successful picture visible. Opening a malformed second document clears the previous picture. A switch during the debounce must also preserve each document's source. [Parse outcome tests](../../src/store.test.ts) · [Document switch regression](../../src/workspace.test.ts)

File conversion has its own acceptance step before this parse. [Import decision](import-preview.md)

