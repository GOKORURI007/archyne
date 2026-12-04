import { ACTOR_PATH } from "./ActorGlyph";
import { SHAPE_PREVIEW } from "./shapePreview";
import { REQ_TYPES, SHAPES, type DiagramKind, type NodeSeed } from "../model/types";
import type { MessageKey } from "../i18n";
import { iconRole, plainName } from "../model/iconRole";

const GROUP_PREVIEW = "M4,3 h40 v18 h-40 Z M4,3 v4 M8,3 h6";

export const GROUP_ITEM: Item = {
  labelKey: "shape.group",
  seed: { type: "group" },
  preview: GROUP_PREVIEW,
};

export interface Item {
  /** Catalogue key, resolved at render so the palette follows the locale. */
  labelKey: MessageKey;
  seed: NodeSeed;
  preview: string;
}

const STATE_ITEMS: Item[] = [
  {
    labelKey: "item.state",
    seed: { type: "state", stateType: "normal" },
    preview: SHAPE_PREVIEW.round,
  },
  {
    labelKey: "item.start",
    seed: { type: "state", stateType: "start" },
    preview: "M24,4 a8,8 0 1 1 0,16 a8,8 0 1 1 0,-16 Z",
  },
  {
    labelKey: "item.end",
    seed: { type: "state", stateType: "end" },
    preview:
      "M24,2 a10,10 0 1 1 0,20 a10,10 0 1 1 0,-20 M24,7 a5,5 0 1 1 0,10 a5,5 0 1 1 0,-10 Z",
  },
  {
    labelKey: "item.choice",
    seed: { type: "state", stateType: "choice" },
    preview: "M24,1 L46,12 L24,23 L2,12 Z",
  },
  {
    labelKey: "item.forkJoin",
    seed: { type: "state", stateType: "fork" },
    preview: "M6,9 h36 v6 h-36 Z",
  },
];
const ER_ITEMS: Item[] = [
  {
    labelKey: "item.entity",
    seed: { type: "entity" },
    preview: "M2,2 h44 v20 h-44 Z M2,10 h44",
  },
];
const CLASS_ITEMS: Item[] = [
  {
    labelKey: "item.class",
    seed: { type: "class" },
    preview: "M2,2 h44 v20 h-44 Z M2,9 h44 M2,16 h44",
  },
  {
    labelKey: "item.note",
    seed: { type: "note" },
    preview: "M4,2 h32 l8,8 v12 h-40 Z M36,2 v8 h8",
  },
];
const C4_ITEMS: Item[] = [
  {
    labelKey: "item.person",
    seed: { type: "c4", c4Shape: "person" },
    preview: "M24,3 a4,4 0 1 1 0,8 a4,4 0 1 1 0,-8 M14,22 v-3 a10,7 0 0 1 20,0 v3",
  },
  {
    labelKey: "item.system",
    seed: { type: "c4", c4Shape: "system" },
    preview: "M4,4 h40 v16 h-40 Z",
  },
  {
    labelKey: "item.systemExt",
    seed: { type: "c4", c4Shape: "external_system" },
    preview: "M4,4 h40 v16 h-40 Z M8,8 h6",
  },
  {
    labelKey: "item.systemDb",
    seed: { type: "c4", c4Shape: "system_db" },
    preview: "M6,7 a18,4 0 0 1 36,0 v10 a18,4 0 0 1 -36,0 Z",
  },
  {
    labelKey: "item.container",
    seed: { type: "c4", c4Shape: "container" },
    preview:
      "M6,4 h36 a4,4 0 0 1 4,4 v8 a4,4 0 0 1 -4,4 h-36 a4,4 0 0 1 -4,-4 v-8 a4,4 0 0 1 4,-4",
  },
  {
    labelKey: "item.component",
    seed: { type: "c4", c4Shape: "component" },
    preview: "M8,4 h36 v16 h-36 Z M4,8 h8 M4,14 h8",
  },
];

/**
 * The SysML requirement kinds, and the element that answers them. Each kind is
 * a box with a title band; a design constraint is marked by a bar across the
 * top, an element by its missing rows — enough to tell them apart at 48×24.
 */
const REQ_ITEMS: Item[] = REQ_TYPES.map((reqType) => ({
  labelKey: `req.${reqType}` as MessageKey,
  seed: { type: "requirement", reqType },
  preview:
    reqType === "element"
      ? "M2,4 h44 v16 h-44 Z M2,11 h44"
      : reqType === "designConstraint"
        ? "M2,2 h44 v20 h-44 Z M2,8 h44 M6,13 h28 M6,17 h20 M2,5 h44"
        : "M2,2 h44 v20 h-44 Z M2,8 h44 M6,13 h28 M6,17 h20",
}));

const SEQ_ITEMS: Item[] = [
  {
    labelKey: "item.participant",
    seed: { type: "participant", ptype: "participant" },
    preview: "M6,2 h36 v12 h-36 Z M24,14 v8",
  },
  {
    labelKey: "item.actor",
    seed: { type: "participant", ptype: "actor" },
    preview: ACTOR_PATH,
  },
  {
    labelKey: "item.note",
    seed: { type: "seqnote" },
    preview: "M4,2 h32 l8,8 v12 h-40 Z M36,2 v8 h8",
  },
  {
    labelKey: "item.loop",
    seed: { type: "seqblock", op: "loop" },
    preview: "M2,2 h44 v20 h-44 Z M2,9 h16 M2,2 v7",
  },
  {
    labelKey: "item.altElse",
    seed: { type: "seqblock", op: "alt" },
    preview: "M2,2 h44 v20 h-44 Z M2,9 h14 M2,13 h44",
  },
  {
    labelKey: "item.opt",
    seed: { type: "seqblock", op: "opt" },
    preview: "M2,2 h44 v20 h-44 Z M2,9 h12",
  },
];

export function paletteItems(kind: Exclude<DiagramKind, "architecture">): Item[] {
  const base: Item[] =
    kind === "flowchart"
      ? SHAPES.map((shape) => ({
          labelKey: `shape.${shape}` as MessageKey,
          seed: { type: "shape", shape },
          preview: SHAPE_PREVIEW[shape],
        }))
      : kind === "state"
        ? STATE_ITEMS
        : kind === "er"
          ? ER_ITEMS
          : kind === "class"
            ? CLASS_ITEMS
            : kind === "c4"
              ? C4_ITEMS
              : kind === "requirement"
                ? REQ_ITEMS
                : SEQ_ITEMS;

  const groupLabel =
    kind === "flowchart"
      ? "item.subgraph"
      : kind === "state"
        ? "item.compositeState"
        : kind === "c4"
          ? "item.boundary"
          : kind === "class"
            ? "item.namespace"
            : null;
  return groupLabel ? [...base, { ...GROUP_ITEM, labelKey: groupLabel }] : base;
}

export function paletteIconSeed(kind: "flowchart" | "architecture", name: string): NodeSeed {
  return kind === "architecture" && iconRole(plainName(name)) === "group"
    ? { type: "group", icon: name }
    : { type: "service", icon: name };
}
