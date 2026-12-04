import { describe, expect, it } from "vitest";
import { customNodeAt } from "./model/customNode";
import { readNodeTypes } from "./model/customNodeType";
import { useGraphStore } from "./store";

const get = useGraphStore.getState;
const node = (id: string) => get().nodes.find((n) => n.id === id)!;

describe("Cadence placement", () => {
  it("copies a selected subtree, internal routes and custom fields with one undo", async () => {
    await get().applyCode(`flowchart TD
  subgraph g[Group]
    a[A] --> b[B]
  end
  b --> c[C]
`);
    expect(
      get().setCustomNodeType({
        id: "worker",
        label: "Worker",
        v: 1,
        shape: "round",
        fields: [{ key: "name", label: "Name", kind: "text" }],
      }),
    ).toBe(true);
    get().setCustomNode({ id: "a", type: "worker", v: 1, fields: { name: "Ada" } });
    const edge = get().edges.find((e) => e.source === "a")!;
    const route = [{ x: 210, y: 215 }];
    useGraphStore.setState({
      edges: get().edges.map((e) =>
        e === edge ? { ...e, data: { ...e.data!, points: route } } : e,
      ),
    });
    get().commitWaypoints();

    const before = get().code;
    const group = node("g").position;
    const child = node("a").position;
    expect(get().commitCadencePlacement("copy", ["g", "a"], 370, 160)).toBe(true);
    expect(node("g_2").position).toEqual({ x: group.x + 370, y: group.y + 160 });
    expect(node("a_2")).toMatchObject({ position: child, parentId: "g_2", selected: true });
    expect(node("b_2").parentId).toBe("g_2");
    expect(get().edges.find((e) => e.source === "a_2")).toMatchObject({
      target: "b_2",
      data: { points: [{ x: 580, y: 375 }] },
    });
    expect(get().edges.some((e) => e.source === "b_2")).toBe(false);
    expect(customNodeAt(get().code, "a_2")).toMatchObject({
      type: "worker",
      fields: { name: "Ada" },
    });
    expect(readNodeTypes(get().code).has("worker")).toBe(true);

    const after = get().code;
    await get().undo();
    expect(get().code).toBe(before);
    expect(node("g_2")).toBeUndefined();
    await get().redo();
    expect(get().code).toBe(after);
    expect(node("a_2").parentId).toBe("g_2");
    expect(get().edges.find((e) => e.source === "a_2")?.data?.points).toEqual([
      { x: 580, y: 375 },
    ]);
  });

  it("moves a group and its child once and carries attached routes without regenerating source", async () => {
    await get().applyCode(`flowchart TD
  %% preserve user comment
  subgraph g[Group]
    a[A] --> b[B]
  end
  b --> c[C]
`);
    const edges = get().edges;
    const route = [{ x: 40, y: 60 }];
    useGraphStore.setState({
      edges: edges.map((e) => ({ ...e, data: { ...e.data!, points: route } })),
    });
    get().commitWaypoints();
    const before = get().code;
    const child = node("a").position;
    const group = node("g").position;
    expect(get().commitCadencePlacement("move", ["g", "a"], -25, 90)).toBe(true);
    expect(node("a").position).toEqual(child);
    expect(node("g").position).toEqual({ x: group.x - 25, y: group.y + 90 });
    expect(get().edges.map((e) => [e.source, e.target])).toEqual([
      ["a", "b"],
      ["b", "c"],
    ]);
    expect(get().edges[0].data?.points).toEqual([{ x: 15, y: 150 }]);
    expect(get().code).toContain("%% preserve user comment");
    await get().undo();
    expect(get().code).toBe(before);
    expect(node("g").position).toEqual(group);
  });

  it("rejects stale IDs and state marker copies atomically", async () => {
    await get().applyCode("stateDiagram-v2\n  [*] --> Ready\n  Ready --> [*]\n");
    const marker = get().nodes.find((n) => n.data.stateType === "start");
    expect(marker).toBeDefined();
    const before = get().code;
    expect(get().commitCadencePlacement("copy", [marker!.id, "Ready"], 100, 100)).toBe(false);
    expect(get().commitCadencePlacement("move", ["missing", "Ready"], 100, 100)).toBe(false);
    expect(get().code).toBe(before);
  });

  it("moves sequence participants only horizontally and rejects copy without rewriting rows", async () => {
    await get().applyCode("sequenceDiagram\n  participant A\n  A->>B: Hi\n");
    const position = node("A").position;
    const items = get().seqItems;
    expect(get().commitCadencePlacement("move", ["A"], 0, 100)).toBe(false);
    expect(get().commitCadencePlacement("move", ["A"], 70, 100)).toBe(true);
    expect(node("A").position).toEqual({ x: position.x + 70, y: position.y });
    expect(get().commitCadencePlacement("copy", ["A", "B"], 100, 100)).toBe(false);
    expect(get().seqItems).toBe(items);
  });

  it("reports whether a wire was accepted without disabling upstream pointer loops", async () => {
    const connect = (source: string, target: string) =>
      get().onConnect({ source, target, sourceHandle: null, targetHandle: null });
    await get().applyCode("flowchart TD\n  a[A] --> b[B]\n");
    expect(connect("missing", "b")).toBe(false);
    expect(connect("a", "a")).toBe(true);
    expect(get().edges.at(-1)).toMatchObject({ source: "a", target: "a" });

    await get().applyCode("stateDiagram-v2\n  [*] --> Ready\n  Ready --> [*]\n");
    const start = get().nodes.find((n) => n.data.stateType === "start")!;
    expect(connect("Ready", start.id)).toBe(false);
    expect(get().edges).toHaveLength(2);
  });
});
