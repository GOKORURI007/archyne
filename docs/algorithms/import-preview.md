# When does opening a file require a preview?

A picked file enters `openAsMermaid` with its name, contents and file binding. The converter returns Mermaid together with an import summary when the input is in a recognized foreign format. The document controller uses that summary to decide when the result can reach the editor. [Format recognition and conversion](../../src/importFile.ts) · [Document placement](../../src/documents.ts)

```mermaid
flowchart TD
    picked["Open file"] --> converted{"Conversion summary present?"}
    converted -->|No| original["Open Mermaid with original binding"]
    converted -->|Yes| pending["Hold converted document for preview"]
    pending -->|Accept| place["Place editable Mermaid as an unbound document"]
    pending -->|Decline| drop["Discard offer and retain current document"]
```

Opening a Mermaid flowchart keeps its file path and saved snapshot. A DOT file containing one directed edge produces a preview with two nodes and one edge. Its converted Mermaid reaches the canvas only on acceptance. The original DOT file remains available independently. [Preview, acceptance and decline assertions](../../src/importPreview.test.ts)

