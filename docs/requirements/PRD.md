# Archyne product requirements

## Goal and scope

Authors draw and share diagrams that remain editable as standard Mermaid text. This baseline covers the current editor and its documented hosts. The product README defines the supported diagram families, shape sets and per-format conversion limits. [Product scope](../../README.md#current-scope)

## User workflow

Start with a template, an existing document or a previewed import. Edit the diagram on the canvas or in source, arrange it, then save the Mermaid document or export an illustration. A host application or an agent can participate through the interfaces below.

[Requirement tree](requirements-tree.md) · [Journey swimlanes](requirements-swimlanes.md) · [Architecture](../algorithms/README.md) · [Implementation mapping](../algorithms/requirements.md)

## Functional requirements

Main requirements use sequential IDs starting at F01. A suffix such as F01.1 identifies a separately accepted subrequirement. FOG marks an explicitly deferred behavior. The rows below describe documented current behavior.

| ID | Feature | Trigger | Observable response and rule | Product source |
|---|---|---|---|---|
| F01 | Edit on the canvas | Add, connect or rename an element | The palette reflects the diagram family. A structural edit updates the Mermaid source and can be undone. | Confirmed · [Current scope](../../README.md#current-scope) |
| F02 | Open and edit source or import a drawing | Open Mermaid, type source or select Import | Supported families open for visual editing. Other Mermaid families have a rendered preview and editable source. A syntax error preserves the last good canvas. Foreign formats show conversion results and caveats before acceptance. | Confirmed · [Run](../../README.md#run) and [Import](../../README.md#importing-files-that-are-not-mermaid) |
| F03 | Arrange a diagram | Drag nodes, route an edge or invoke auto-layout | The author can arrange the canvas independently of graph connectivity. Positions, sizes and hand-routed corners travel with Mermaid in trailing comments. | Confirmed · [How it works](../../README.md#how-it-works) |
| F04 | Resume and save work | Reopen the editor, save a document or receive an external change | The standalone browser editor autosaves locally. Save writes to a bound writable file or falls back to download. An external edit can refresh a clean watched document. A dirty document keeps its local edits and offers explicit reload. | Confirmed · [Run](../../README.md#run), [Live co-editing](../../README.md#mcp-server--let-agents-edit-your-diagrams) and [Current scope](../../README.md#current-scope) |
| F05 | Export an illustration | Choose an export format | The canvas exports as PNG, SVG or single-page PDF. The PDF can fit the drawing or use A4 or Letter. SVG serves uses that require scalable artwork. | Confirmed · [Export options](../../README.md#current-scope) |
| F06 | Generate an edit | Submit an instruction against the current diagram | A successful response updates source and canvas as one undoable edit. The user selects a model. Local servers work in all hosts, and desktop and VS Code also support hosted services. | Confirmed · [Generate](../generate.md) |
| F07 | Work through another host | Open a diagram via CLI, desktop, VS Code or an embedding app, or use MCP | CLI can preload a file. Desktop saves back to the open file. VS Code can edit an individual fenced Mermaid block. An allowed iframe parent owns embedded data and may request a restricted flowchart with start, end, typed step, typed stage and subgraph tools. MCP exposes validated file operations. | Confirmed · [Try it](../../README.md#try-it), [Embedding](../../README.md#embedding-archyne-in-another-app) and [MCP](../../README.md#mcp-server--let-agents-edit-your-diagrams) |
| F08 | Choose interface language and reading direction | Launch the editor or select a language in the toolbar | First launch uses English. The standalone editor remembers an explicit choice. Arabic presents right-to-left controls while the Mermaid source and canvas retain their left-to-right orientation. | Confirmed · [Language and direction](../i18n.md) |

## Collaboration and diagram rules

- A human and an agent can share a watched Mermaid file. Validation precedes MCP writes, and the editor gives the human control over reloading dirty work. [MCP workflow](../../README.md#mcp-server--let-agents-edit-your-diagrams)
- In an embedded session the parent supplies and persists the document. In VS Code the text document owns save, dirty state and undo. [Embedding](../../README.md#embedding-archyne-in-another-app) · [VS Code editing](../../README.md#try-it)
- Keep layout metadata in Mermaid comments so other renderers can consume the same source. SysML requirements have their own element, property and relationship vocabulary. [Mermaid round trip](../../README.md#how-it-works) · [SysML modeling](../sysml.md)

## Acceptance scenarios

| Scenario | Expected result |
|---|---|
| F01 Rename a flowchart node, then undo | The Mermaid label matches the edited label. Undo restores the previous label. |
| F01 Rename a SysML requirement referenced by a relationship | The requirement declaration and each relationship endpoint using the old name adopt the new name. [SysML editing](../sysml.md) |
| F02 Break valid source, then fix it | The editor reports the error over the last valid diagram. Correcting the source updates the diagram. Opening a pie diagram allows text edits with a read-only drawing. |
| F02 Import a SQL schema with a foreign key | Preview identifies an ER diagram before acceptance. The resulting Mermaid diagram shows the relationship and the original SQL file is untouched. |
| F03 Move a node and reopen the resulting source | The position survives reopening and the structural Mermaid statement retains its text. A hand-routed edge retains its saved corners. |
| F04 Reload a standalone browser session after autosave | The saved diagram is available. Saving a file with a supported write handle updates that file. An engine without file write support offers a download. |
| F04 Modify a watched file while the editor has unsaved changes | The user sees an external-change notice and keeps their local work until they choose reload. |
| F05 Export a wide drawing | PNG and SVG open as images. A4 PDF produces a single landscape page containing the drawing. |
| F06 Apply a valid generated edit, then undo | Both views show the generated graph. One undo returns to the preceding graph. |
| F07 Open an existing file via CLI and desktop | The requested diagram opens in each host. Saving a desktop edit updates the opened file. |
| F07 Edit a Mermaid block in Markdown or an embedded diagram | In VS Code the surrounding Markdown survives the edit. In an iframe the authorized parent receives the changed code and can persist it. In restricted mode it receives a restricted load acknowledgement. Reusing start or end selects its unique node. New typed nodes take their profile shape. Source and canvas open together with auto-layout, live preview and editable fields. Visual edits preserve current recipe comments. Invalid source remains editable and cannot be applied by the host. |
| F07 Submit invalid Mermaid to MCP | Validation reports the error. A write with invalid source leaves the existing file intact. |
| F08 Launch the standalone editor with fresh preferences, choose Arabic and reopen | The first launch shows English. After selection and reopening, the controls use Arabic and right-to-left layout. A left-to-right flowchart keeps its geometry and the source editor remains left-to-right. |
