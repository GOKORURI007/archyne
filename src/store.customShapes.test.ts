import { describe, expect, it } from "vitest";
import { customNodeAt } from "./model/customNode";
import { type CustomNodeType } from "./model/customNodeType";
import { nodeOutline, readNodeStyles, patchNodeStyles } from "./model/nodeStyle";
import { renderSvg } from "./render/renderSvg";
import { NEW_DIAGRAM, useGraphStore } from "./store";

const get = useGraphStore.getState;
const base = {
  id: "worker",
  label: "检查员",
  v: 1,
  shape: "round",
  fields: [{ key: "name", label: "姓名", kind: "text" }],
} satisfies CustomNodeType;
const add = () => {
  get().addNode({ type: "custom", typeId: base.id }, { x: 300, y: 280 });
  return get().nodes.find((node) => node.selected)!;
};

describe("custom node shapes", () => {
  it("stores native outlines separately from existing look and ignores invalid metadata", () => {
    const source = "classDiagram\n  class A\n";
    const withStyle = patchNodeStyles(source, { A: { outline: "round", look: "icon" } });
    expect(readNodeStyles(withStyle)).toEqual({ A: { outline: "round", look: "icon" } });
    expect(readNodeStyles(withStyle.replace('"round"', '"diamond"'))).toEqual({
      A: { look: "icon" },
    });
  });

  it("class creation takes a snapshot of the schema default; a per-node change survives reopen and undo", async () => {
    await get().applyCode(NEW_DIAGRAM.class);
    expect(get().setCustomNodeType(base)).toBe(true);
    const first = add();
    expect(first.type).toBe("class");
    expect(nodeOutline(first.data)).toBe("round");
    get().updateNodeData(first.id, { members: ["+int count"] });
    get().setCustomNode({ id: first.id, type: base.id, v: 1, fields: { name: "例" } });
    const before = get().code;
    get().setCustomShape(first.id, "square");
    const after = get().code;
    expect(readNodeStyles(after)?.[first.id].outline).toBe("square");
    await get().undo();
    expect(get().code).toBe(before);
    await get().redo();
    expect(get().code).toBe(after);

    await get().applyCode(after);
    const opened = get().nodes.find((node) => node.id === first.id)!;
    expect(opened.type).toBe("class");
    expect(nodeOutline(opened.data)).toBe("square");
    expect(opened.data.members).toEqual(["+int count"]);
    expect(customNodeAt(after, first.id)?.fields).toEqual({ name: "例" });
    expect(renderSvg(get().nodes, get().edges, "class")).toMatch(/rx="0"/);
    expect(get().setCustomNodeType({ ...base, shape: "stadium" }, base)).toBe(true);
    const second = add();
    expect(nodeOutline(second.data)).toBe("stadium");
    expect(nodeOutline(get().nodes.find((node) => node.id === first.id)!.data)).toBe("square");
    get().setCustomShape(first.id, undefined);
    expect(readNodeStyles(get().code)?.[first.id]).toBeUndefined();
  });

  it("flowcharts still use Mermaid's actual shape syntax", async () => {
    await get().applyCode(NEW_DIAGRAM.flowchart);
    expect(get().setCustomNodeType(base)).toBe(true);
    const typed = add();
    get().setCustomShape(typed.id, "diamond");
    await get().applyCode(get().code);
    expect(get().nodes.find((node) => node.id === typed.id)?.data.shape).toBe("diamond");
    expect(readNodeStyles(get().code)?.[typed.id]).toBeUndefined();
  });

  it.each(["state", "er", "sequence", "architecture", "c4", "requirement"] as const)(
    "applies and preserves visual outlines in a %s diagram",
    async (kind) => {
      await get().applyCode(NEW_DIAGRAM[kind]);
      expect(get().setCustomNodeType(base)).toBe(true);
      const typed = add();
      expect(nodeOutline(typed.data)).toBe("round");
      get().setCustomShape(typed.id, "stadium");
      await get().applyCode(get().code);
      expect(get().parseError).toBeNull();
      expect(nodeOutline(get().nodes.find((node) => node.id === typed.id)!.data)).toBe(
        "stadium",
      );
    },
  );
});
