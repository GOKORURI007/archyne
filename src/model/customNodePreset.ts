import {
  C4_SHAPES,
  REQ_TYPES,
  type AnyNode,
  type C4Shape,
  type DiagramKind,
  type ReqType,
  type StateType,
} from "./types";

/** Only Mermaid nodes that can be named and serialized, not groups or anonymous markers. */
export const ARCHITECTURE_ICONS = ["server", "database", "disk", "cloud", "internet"] as const;
const PRESETS = {
  architecture: ARCHITECTURE_ICONS,
  sequence: ["participant", "actor"],
  c4: C4_SHAPES,
  state: ["normal", "start", "end", "choice", "fork", "join"],
  requirement: REQ_TYPES,
} as const;

export type PresetKind = keyof typeof PRESETS;
export type CustomNodePreset = { kind: PresetKind; value: string };

export function isPresetKind(kind: DiagramKind): kind is PresetKind {
  return Object.hasOwn(PRESETS, kind);
}

export function isCustomNodePreset(preset: unknown): preset is CustomNodePreset {
  if (!preset || typeof preset !== "object") return false;
  const { kind, value } = preset as CustomNodePreset;
  return Object.hasOwn(PRESETS, kind) && (PRESETS[kind] as readonly string[]).includes(value);
}

export function presetOptions(kind: PresetKind, node?: AnyNode): readonly string[] {
  if (kind === "state" && node?.type === "state") {
    const value = node.data.stateType;
    // Changing between a marker and a named state would change its [*] identity.
    return value === "start" || value === "end"
      ? [value]
      : PRESETS.state.filter((role) => role !== "start" && role !== "end");
  }
  if (kind === "requirement" && node?.type === "requirement") {
    // Element and requirement have different native fields. Don't discard
    // someone's risk, text or doc ref by converting between those roles.
    return node.data.reqType === "element"
      ? ["element"]
      : REQ_TYPES.filter((type) => type !== "element");
  }
  return PRESETS[kind];
}

const DEFAULT: Record<PresetKind, string> = {
  architecture: "server",
  sequence: "participant",
  c4: "system",
  state: "normal",
  requirement: "requirement",
};

export function defaultPreset(kind: PresetKind, preset?: CustomNodePreset): string {
  return preset?.kind === kind ? preset.value : DEFAULT[kind];
}

export function currentPreset(node: AnyNode): string | undefined {
  switch (node.type) {
    case "service":
      return node.data.icon;
    case "participant":
      return node.data.ptype;
    case "c4":
      return node.data.c4Shape;
    case "state":
      return node.data.stateType;
    case "requirement":
      return node.data.reqType;
    default:
      return undefined;
  }
}

export function presetPatch(
  kind: PresetKind,
  node: AnyNode,
  value: string,
): Record<string, unknown> | null {
  if (!presetOptions(kind, node).includes(value) || currentPreset(node) === value) return null;
  switch (kind) {
    case "architecture":
      return node.type === "service" ? { icon: value } : null;
    case "sequence":
      return node.type === "participant" ? { ptype: value as "participant" | "actor" } : null;
    case "c4":
      return node.type === "c4" ? { c4Shape: value as C4Shape } : null;
    case "state":
      return node.type === "state" ? { stateType: value as StateType } : null;
    case "requirement":
      return node.type === "requirement" ? { reqType: value as ReqType } : null;
  }
}
