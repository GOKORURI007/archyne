import { describe, expect, it } from "vitest";
import { canUseCustomFields, customNodeAt } from "./model/customNode";
import { readNodeTypes, type CustomNodeType } from "./model/customNodeType";
import { type DiagramKind } from "./model/types";
import { NEW_DIAGRAM, useGraphStore } from "./store";

const schema: CustomNodeType = {
  id: "task",
  label: "测试任务",
  v: 1,
  shape: "round",
  fields: [{ key: "age", label: "年龄", kind: "integer" }],
};
const cases = [
  ["flowchart", "shape"],
  ["state", "state"],
  ["er", "entity"],
  ["class", "class"],
  ["sequence", "participant"],
  ["architecture", "service"],
  ["c4", "c4"],
  ["requirement", "requirement"],
] as const satisfies ReadonlyArray<readonly [DiagramKind, string]>;
const get = useGraphStore.getState;

describe("custom fields across Mermaid diagram families", () => {
  it.each(cases)("%s inserts and reloads native typed nodes", async (kind, native) => {
    await get().applyCode(NEW_DIAGRAM[kind]);
    const existing = get().nodes.filter(canUseCustomFields);
    expect(existing.length).toBeGreaterThanOrEqual(2);
    expect(get().setCustomNodeType(schema, undefined, existing[0].id)).toBe(true);
    expect(
      get().applyCustomNodeType(
        schema.id,
        existing.map(({ id }) => id),
      ),
    ).toBe(existing.length - 1);
    const value = { id: existing[0].id, type: schema.id, v: 1, fields: { age: 0 } };
    get().setCustomNode(value);
    get().addNode({ type: "custom", typeId: schema.id }, { x: 240, y: 160 });
    const added = get().nodes.find((node) => node.selected)!;
    expect(added.type).toBe(native);
    const saved = get().code;
    expect(readNodeTypes(saved).get(schema.id)).toEqual(schema);
    expect(customNodeAt(saved, added.id)?.type).toBe(schema.id);
    expect(customNodeAt(saved, existing[0].id)).toEqual(value);
    await get().applyCode(saved);
    expect(get().parseError).toBeNull();
    expect(get().kind).toBe(kind);
    expect(get().nodes.find((node) => node.id === added.id)?.type).toBe(native);
    expect(customNodeAt(get().code, added.id)?.type).toBe(schema.id);
  });

  it("preserves typed requirement fields when the inspector renames its Mermaid ID", async () => {
    await get().applyCode(NEW_DIAGRAM.requirement);
    expect(get().setCustomNodeType(schema, undefined, "Need")).toBe(true);
    get().setCustomNode({ id: "Need", type: schema.id, v: 1, fields: { age: 4 } });
    get().updateNodeData("Need", { label: "Updated" });
    expect(customNodeAt(get().code, "Need")).toBeUndefined();
    expect(customNodeAt(get().code, "Updated")?.fields.age).toBe(4);
    await get().applyCode(get().code);
    expect(get().parseError).toBeNull();
    expect(get().nodes.some((node) => node.id === "Updated")).toBe(true);
  });

  it("does not offer changes to preview-only Mermaid families", async () => {
    const original = 'pie\n  "A" : 1\n';
    await get().applyCode(original);
    expect(get().unsupported).toBeTruthy();
    expect(get().setCustomNodeType(schema)).toBe(false);
    get().addNode({ type: "custom", typeId: schema.id }, { x: 30, y: 60 });
    expect(get().code).toBe(original);
  });
});
