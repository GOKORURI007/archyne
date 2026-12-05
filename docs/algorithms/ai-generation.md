# When does a generated answer replace the drawing?

For F06 the graph store starts a working conversation turn and snapshots the current document and source for the selected provider. The request carries the diagram family, model, instruction and source stripped of position and custom-node metadata. Streamed tokens update the working turn. [Store orchestration](../../src/store.ts) · [Generation loop](../../src/ai/generate.ts)

```mermaid
flowchart TD
    input["Send instruction"] --> draw["Generate an answer with the selected provider"]
    draw --> check{"Parses and passes the unchanged-answer and worked-example checks?"}
    check -->|No| budget{"Attempts left?"}
    budget -->|Yes| feedback["Supply corrective feedback"]
    feedback --> draw
    budget -->|No| refused["Show the last refused draw and error"]
    check -->|Yes| style["Use the house-styled result if it parses"]
    style --> current{"Run and destination document still current?"}
    current -->|No| cancel["Discard the cancelled turn"]
    current -->|Yes| guard{"Compatible provider and source changed?"}
    guard -->|Yes| stale["Report the conflicting edit"]
    guard -->|No| apply["Apply as one undoable change, fit the drawing and complete the turn"]
```

A valid first answer lands directly. A syntax error triggers another draw with feedback, up to three attempts total. Repeated invalid or unchanged answers surface the refused code while preserving the last applied document. Cancellation or a new generation aborts the in-flight turn. For the OpenAI-compatible provider, a concurrent source edit also invalidates the answer. [Validation and retry tests](../../src/ai/generate.test.ts) · [Conversation, cancellation and undo tests](../../src/ai/aiSlice.test.ts)
