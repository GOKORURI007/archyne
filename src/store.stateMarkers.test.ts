import { describe, expect, it } from "vitest";
import { customNodeAt } from "./model/customNode";
import { isStateMarker } from "./model/kinds/state";
import { type CustomNodeType } from "./model/customNodeType";
import { NEW_DIAGRAM, useGraphStore } from "./store";

const get = useGraphStore.getState;
const type = (role: "start" | "end"): CustomNodeType => ({
  id: "my_" + role,
  label: role,
  v: 1,
  fields: [{ key: "note", label: "备注", kind: "text" }],
  preset: { kind: "state", value: role },
});
const insert = (role: "start" | "end") =>
  get().addNode({ type: "custom", typeId: type(role).id }, { x: 220, y: 180 });
const conn = (source: string, target: string) =>
  get().onConnect({ source, target, sourceHandle: null, targetHandle: null });

describe("state Start and End as custom node presets", () => {
  it("reopens disconnected markers; correct transitions use native [*], preserving field IDs and content", async () => {
    await get().applyCode("stateDiagram-v2\n  Ready\n");
    expect(get().setCustomNodeType(type("start"))).toBe(true);
    expect(get().setCustomNodeType(type("end"))).toBe(true);
    insert("start");
    insert("end");
    get().setCustomNode({ id: "root_start", type: "my_start", v: 1, fields: { note: "入口" } });
    const disconnected = get().code;
    expect(disconnected).toContain("%% graph:state-markers");
    expect(get().edges).toHaveLength(0);
    await get().applyCode(disconnected);
    expect(
      get()
        .nodes.filter(isStateMarker)
        .map((node) => node.id)
        .sort(),
    ).toEqual(["root_end", "root_start"]);
    expect(customNodeAt(get().code, "root_start")?.fields.note).toBe("入口");
    conn("Ready", "root_start");
    conn("root_end", "Ready");
    expect(get().edges).toHaveLength(0);
    conn("root_start", "Ready");
    conn("Ready", "root_end");
    const connected = get().code;
    expect(connected).toContain("[*] --> Ready");
    expect(connected).toContain("Ready --> [*]");
    expect(connected).not.toContain("%% graph:state-markers");
    await get().applyCode(connected);
    expect(get().parseError).toBeNull();
    expect(get().nodes.filter(isStateMarker)).toHaveLength(2);
    expect(customNodeAt(get().code, "root_start")?.fields.note).toBe("入口");
    get().onEdgesChange([
      { type: "remove", id: get().edges.find((e) => e.source === "root_start")!.id },
    ]);
    await get().applyCode(get().code);
    expect(get().nodes.find((node) => node.id === "root_start")).toBeDefined();
    expect(customNodeAt(get().code, "root_start")?.fields.note).toBe("入口");
  });

  it("reuses existing Mermaid endpoints without duplicating or replacing an assigned type", async () => {
    await get().applyCode(NEW_DIAGRAM.state);
    expect(get().setCustomNodeType(type("start"))).toBe(true);
    expect(get().setCustomNodeType(type("end"))).toBe(true);
    insert("start");
    insert("start");
    insert("end");
    get().duplicateNode("root_end");
    expect(get().nodes.filter(isStateMarker)).toHaveLength(2);
    expect(get().nodes.find((n) => n.selected)?.id).toBe("root_end");
    expect(customNodeAt(get().code, "root_start")?.type).toBe("my_start");
    expect(customNodeAt(get().code, "root_end")?.type).toBe("my_end");
  });

  it("separates root markers from native markers inside a composite state", async () => {
    await get().applyCode(
      "stateDiagram-v2\n  state Group {\n    [*] --> Inside\n    Inside --> [*]\n  }\n",
    );
    expect(get().setCustomNodeType(type("start"))).toBe(true);
    insert("start");
    conn("root_start", "Inside");
    expect(get().edges).toHaveLength(2);
    expect(
      get()
        .nodes.filter(isStateMarker)
        .map((n) => n.id)
        .sort(),
    ).toEqual(["Group_end", "Group_start", "root_start"]);
  });
});
