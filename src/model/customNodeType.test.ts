import { expect, it } from "vitest";
import { parseDiagram } from "./diagram";
import {
  carryNodeTypes,
  defaultCustomShape,
  readNodeTypes,
  stripNodeTypes,
  writeNodeType,
  type CustomNodeType,
} from "./customNodeType";

const flow = 'flowchart LR\n  p1["人员"] --> p2["项目"]\n';
const type: CustomNodeType = {
  id: "staff",
  label: "成员",
  v: 1,
  fields: [
    { key: "name", label: "姓名", kind: "text" },
    { key: "age", label: "年龄", kind: "integer" },
    { key: "active", label: "在岗", kind: "boolean" },
  ],
};

it("stores a portable schema that standard Mermaid ignores", async () => {
  const updated = writeNodeType(flow, type);
  expect(readNodeTypes(updated).get("staff")).toEqual(type);
  expect((await parseDiagram(updated)).nodes.map((node) => node.id)).toEqual(["p1", "p2"]);
});

it("changes only the definition line and keeps field keys unchanged on rename", () => {
  const source = writeNodeType(flow, type);
  const updated = writeNodeType(source, { ...type, label: "项目成员" });
  expect(updated).toBe(source.replace('"label":"成员"', '"label":"项目成员"'));
});

it("keeps unused and newer definitions on structure edits, but can carry a subset", () => {
  const newer = '%% graph:node-type {"id":"future","label":"未来","v":2,"fields":[]}\n';
  const source = writeNodeType(flow, type) + newer;
  const fresh = flow.replace("p1", "p0");
  expect(carryNodeTypes(source, fresh)).toBe(writeNodeType(fresh, type) + newer);
  expect(carryNodeTypes(source, fresh, new Set(["staff"]))).toBe(writeNodeType(fresh, type));
  expect(stripNodeTypes(source)).toBe(flow);
});

it("does not accept duplicate field keys or executable field kinds", () => {
  expect(writeNodeType(flow, { ...type, fields: [type.fields[0], type.fields[0]] })).toBe(flow);
  const unsafe = writeNodeType(flow, type).replace('"kind":"text"', '"kind":"script"');
  expect(readNodeTypes(unsafe).size).toBe(0);
});

it("preserves opt-in default shapes with a rectangle fallback for older files", () => {
  expect(defaultCustomShape(type)).toBe("square");
  const withShape = writeNodeType(flow, { ...type, shape: "diamond" });
  expect(defaultCustomShape(readNodeTypes(withShape).get("staff")!)).toBe("diamond");
  expect(readNodeTypes(withShape.replace('"diamond"', '"unknown"')).size).toBe(0);
});
