import { describe, expect, it } from "vitest";
import {
  carryCustomNodes,
  copyCustomNodes,
  customNodeAt,
  stripCustomNodes,
  writeCustomNode,
} from "./customNode";
import { parseDiagram } from "./diagram";

const base = 'flowchart LR\n  %% Keep this note\n  p1["人员"] --> team["研发组"]\n';
const person = { id: "p1", type: "person", v: 1, fields: { name: "示例", age: 32 } };
const unknown = { id: "team", type: "acme:group", v: 7, fields: { size: 3 } };

describe("custom node metadata", () => {
  it("changes only the person's comment, preserving CRLF and unknown fields", () => {
    const source = writeCustomNode(base.replace(/\n/g, "\r\n"), {
      ...person,
      fields: { ...person.fields, extra: "preserve" },
    });
    const current = customNodeAt(source, "p1")!;
    const updated = writeCustomNode(source, {
      ...current,
      fields: { ...current.fields, age: 33 },
    });
    expect(updated).toBe(source.replace('"age":32', '"age":33'));
    expect(customNodeAt(updated, "p1")?.fields).toEqual({
      name: "示例",
      age: 33,
      extra: "preserve",
    });
  });

  it("preserves records for retained IDs even if the type is unknown", () => {
    const before = writeCustomNode(writeCustomNode(base, person), unknown);
    const updated = carryCustomNodes(before, "flowchart LR\n  team\n", ["team"]);
    expect(customNodeAt(updated, "p1")).toBeUndefined();
    expect(customNodeAt(updated, "team")).toEqual(unknown);
  });

  it("remaps copied IDs without changing the original metadata", () => {
    const before = writeCustomNode(base, person);
    const updated = copyCustomNodes(before, before, new Map([["p1", "p1_2"]]));
    expect(customNodeAt(updated, "p1")).toEqual(person);
    expect(customNodeAt(updated, "p1_2")).toEqual({ ...person, id: "p1_2" });
  });

  it("keeps the diagram valid in Mermaid and redacts custom records for Generate", async () => {
    const source = writeCustomNode(base, person);
    expect((await parseDiagram(source)).nodes.map((n) => n.id)).toEqual(["p1", "team"]);
    expect(stripCustomNodes(source + '%% graph:custom-node {"unfinished":')).toBe(base);
  });
});
