import { describe, expect, it } from "vitest";
import { BUILTIN } from "./builtinIcons";
import { currentPreset, ARCHITECTURE_ICONS, type PresetKind } from "./model/customNodePreset";
import { customNodeAt } from "./model/customNode";
import { validNodeType, type CustomNodeType } from "./model/customNodeType";
import { NEW_DIAGRAM, useGraphStore } from "./store";

const get = useGraphStore.getState;

const typeFor = (kind: PresetKind, value: string): CustomNodeType => ({
  id: "device",
  label: "设备",
  v: 1,
  fields: [{ key: "count", label: "数量", kind: "integer" }],
  preset: { kind, value },
});

function insert() {
  get().addNode({ type: "custom", typeId: "device" }, { x: 220, y: 120 });
  return get().nodes.find((node) => node.selected)!;
}

describe("diagram-specific custom node presets", () => {
  it("uses the actual built-in architecture icon identifiers", () => {
    for (const icon of ARCHITECTURE_ICONS) expect(BUILTIN).toHaveProperty(icon);
    expect(validNodeType(typeFor("architecture", "diamond"))).toBe(false);
  });

  it.each([
    ["architecture", "database", "disk"],
    ["sequence", "actor", "participant"],
    ["c4", "system_db", "person"],
    ["state", "choice", "join"],
    ["requirement", "functionalRequirement", "physicalRequirement"],
  ] as const)(
    "%s creates, persists and changes its own preset without changing custom fields",
    async (kind, first, next) => {
      await get().applyCode(NEW_DIAGRAM[kind]);
      const type = typeFor(kind, first);
      expect(get().setCustomNodeType(type)).toBe(true);
      const old = insert();
      expect(currentPreset(old)).toBe(first);
      get().setCustomNode({ id: old.id, type: type.id, v: 1, fields: { count: 0 } });
      // The default describes future insertions, not this node.
      get().setCustomPreset(old.id, next);
      const nextNode = insert();
      expect(currentPreset(nextNode)).toBe(first);
      const saved = get().code;
      await get().applyCode(saved);
      expect(get().parseError).toBeNull();
      const reloaded = get().nodes.find((n) => n.id === old.id)!;
      expect(currentPreset(reloaded)).toBe(next);
      expect(customNodeAt(get().code, old.id)?.fields).toEqual({ count: 0 });
      expect(currentPreset(get().nodes.find((n) => n.id === nextNode.id)!)).toBe(first);
      if (kind === "architecture")
        expect(get().code).toContain(`service ${old.id}(disk)[设备]`);
      if (kind === "state") {
        // The fixed notation does not draw a label; it still survives switching back.
        get().setCustomPreset(old.id, "normal");
        expect(get().nodes.find((n) => n.id === old.id)?.data.label).toBe("设备");
      }
    },
  );

  it("does not convert a requirement into an element and discard its native fields", async () => {
    await get().applyCode(NEW_DIAGRAM.requirement);
    expect(
      get().setCustomNodeType(typeFor("requirement", "requirement"), undefined, "Need"),
    ).toBe(true);
    const code = get().code;
    get().setCustomPreset("Need", "element");
    expect(get().code).toBe(code);
  });
});
