# Which drawing becomes the exported file?

For F05 the export dialog passes the source text, positioned graph, diagram family and selected options to `buildExport`. The source selector determines whether the file depicts the user's canvas arrangement or Mermaid's interpretation of the text. [Export dialog](../../src/components/ExportDialog.tsx) · [Export dispatch](../../src/export.ts)

```mermaid
flowchart TD
    request["Graph, code and export settings"] --> pdf{"PDF requested?"}
    pdf -->|Yes| image["Build a PNG from the selected source, then place it on the PDF page"]
    pdf -->|No| source{"Selected source?"}
    source -->|Mermaid| mermaid["Render the code and prepare SVG or rasterize to PNG"]
    source -->|Canvas| empty{"Any nodes?"}
    empty -->|No| blank["Return an empty result"]
    empty -->|Yes| vector{"SVG with graph data and a renderable family?"}
    vector -->|Yes| svg["Emit positioned SVG geometry, text and icons"]
    vector -->|No| dom["Capture the framed canvas at the requested scale"]
```

A flowchart exported as canvas SVG carries graph coordinates and class definitions into the vector renderer. A canvas PNG takes its frame from the node bounds plus padding. A PDF download uses the PNG shown in its preview, with the selected page settings. Preview changes are debounced for 350 ms. Changing the options or graph invalidates the previous effect, so a late preview cannot replace the current one. [Rendering](../../src/render/renderSvg.ts) · [PDF and export checks](../../tests/e2e-export.mts)

The standalone `render(code)` entry point starts with text. It parses the diagram, applies saved positions when present, and otherwise computes layout for non-sequence diagrams. Sequence participants use their row placement and pass the parsed sequence items to the renderer. The caller receives SVG, width and height. The standalone rendering test opens SVG as both a document and an image. [Source-to-SVG pipeline](../../src/render/fromCode.ts) · [Standalone rendering checks](../../tests/e2e-render.mts)
