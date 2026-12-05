# Requirements by author goal

[Product requirements and acceptance scenarios](PRD.md)

```mermaid
flowchart LR
    archyne["Archyne"] --> author["Create or revise a diagram"]
    author --> edit["F01 Edit on the canvas"]
    author --> source["F02 Open and edit source or import a drawing"]
    author --> layout["F03 Arrange a diagram"]
    author --> generate["F06 Generate an edit"]
    author --> locale["F08 Choose interface language and reading direction"]
    archyne --> deliver["Resume or share work"]
    deliver --> persist["F04 Resume and save work"]
    deliver --> exportDiagram["F05 Export an illustration"]
    archyne --> integrate["Edit in an existing toolchain"]
    integrate --> hosts["F07 Work through another host"]
```

A dashed edge and a leaf ending in “ · FOG” indicate explicitly deferred scope.
