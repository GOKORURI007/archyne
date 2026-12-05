# Diagram author journeys

[Product requirements and acceptance scenarios](PRD.md)

## Set the working language

```mermaid
sequenceDiagram
    actor A as Author
    participant E as Editor
    A->>E: F08 Launch with fresh preferences
    E-->>A: Show English controls
    A->>E: F08 Select Arabic
    E-->>A: Mirror controls and retain source and diagram orientation
    A->>E: Reopen the editor
    E-->>A: Restore Arabic
```

## Edit, arrange and publish a drawing

```mermaid
sequenceDiagram
    actor A as Author
    participant E as Editor
    participant D as Document storage
    A->>E: F02 Open Mermaid source
    alt Editable diagram family
        A->>E: F01 Rename a node on the canvas
        E-->>A: Show updated source and diagram
        A->>E: F03 Drag a node or route an edge
        E-->>A: Update geometry and trailing layout comments
    else Preview-only family
        E-->>A: Display rendered diagram and editable source
    end
    A->>E: F02 Edit source
    alt Valid Mermaid
        E-->>A: Render revised diagram
    else Parse error
        E-->>A: Show error and preserve last good diagram
    end
    A->>E: F04 Save
    E->>D: Write Mermaid file or offer download
    opt Share artwork
        A->>E: F05 Export canvas
        E-->>A: Deliver PNG, SVG or PDF
    end
```

## Convert an existing drawing

```mermaid
sequenceDiagram
    actor A as Author
    participant E as Editor
    A->>E: F02 Import a foreign-format file
    E-->>A: Preview conversion with diagram type and caveats
    alt Accept
        A->>E: Open converted Mermaid diagram
    else Cancel
        E-->>A: Return to existing diagram
    end
```

## Refine the current diagram with a model

```mermaid
sequenceDiagram
    actor A as Author
    participant E as Editor
    participant M as Selected model service
    A->>E: F06 Request a diagram change
    E->>M: Send current diagram and instruction
    M-->>E: Return proposed edit
    E-->>A: Show accepted edit in source and on canvas
    opt Revert the edit
        A->>E: Undo
        E-->>A: Restore preceding diagram
    end
```

## Share a file with an agent

```mermaid
sequenceDiagram
    actor H as Human author
    actor A as Agent
    participant M as MCP server
    participant D as Watched file
    participant E as Editor
    A->>M: F07 Submit Mermaid to write_diagram
    alt Valid source
        M->>D: Write diagram
        D-->>E: File changed
        alt Clean editor
            E-->>H: F04 Refresh diagram
        else Unsaved local edits
            E-->>H: F04 Keep local work and offer reload
        end
    else Invalid source
        M-->>A: Return validation error
    end
```

## Work inside another application

```mermaid
sequenceDiagram
    actor A as Author
    participant H as Host
    participant E as Editor
    A->>H: F07 Open a diagram in context
    alt CLI or desktop file
        H->>E: Load requested Mermaid file
    else VS Code Markdown
        H->>E: Load selected Mermaid fence
        E-->>H: Apply edited block to text document
    else Embedded iframe
        H->>E: Load code from allowed parent
        opt Restricted flowchart
            H->>E: Supply five tools and typed node schemas with source
            E-->>H: Confirm restricted load
            A->>E: Edit source or canvas, preview and arrange
            H->>E: Read latest validated recipe source
        end
        E-->>H: Send changed code for host persistence
    end
```
