import { isNativeOutline, type NativeOutline } from "./nodeStyle";
import { defaultPreset, isCustomNodePreset, type CustomNodePreset } from "./customNodePreset";
import {
  SHAPES,
  type C4Shape,
  type DiagramKind,
  type NodeSeed,
  type ReqType,
  type Shape,
  type StateType,
} from "./types";

/** Portable, data-only definitions for Inspector forms; no executable plugins. */
export const FIELD_KINDS = ["text", "integer", "boolean"] as const;
export type FieldKind = (typeof FIELD_KINDS)[number];
export interface CustomNodeField {
  key: string;
  label: string;
  kind: FieldKind;
}
export interface CustomNodeType {
  id: string;
  label: string;
  v: 1;
  fields: CustomNodeField[];
  /** Older schema records omit this and use the standard process shape. */
  shape?: Shape;
  /** A Mermaid-native default specific to a diagram family. */
  preset?: CustomNodePreset;
}

export function defaultCustomShape(type: CustomNodeType): Shape {
  return type.shape ?? "square";
}

/** Insert a diagram-native node, with the schema kept separately in Mermaid comments. */
export function seedForCustomType(kind: DiagramKind, type: CustomNodeType): NodeSeed {
  switch (kind) {
    case "flowchart":
      return { type: "shape", shape: defaultCustomShape(type) };
    case "state":
      return { type: "state", stateType: defaultPreset(kind, type.preset) as StateType };
    case "er":
      return { type: "entity" };
    case "class":
      return { type: "class" };
    case "sequence":
      return {
        type: "participant",
        ptype: defaultPreset(kind, type.preset) as "participant" | "actor",
      };
    case "architecture":
      return { type: "service", icon: defaultPreset(kind, type.preset) };
    case "c4":
      return { type: "c4", c4Shape: defaultPreset(kind, type.preset) as C4Shape };
    case "requirement":
      return { type: "requirement", reqType: defaultPreset(kind, type.preset) as ReqType };
  }
}

/** A flowchart-only shape falls back to a rectangle on native diagram nodes. */
export function defaultNativeOutline(type: CustomNodeType): NativeOutline {
  return isNativeOutline(type.shape) ? type.shape : "square";
}

export function newCustomType(shape: Shape = "square"): CustomNodeType {
  return {
    id: "type_" + crypto.randomUUID().replaceAll("-", ""),
    label: "",
    v: 1,
    fields: [],
    shape,
  };
}

const PREFIX = "%% graph:node-type ";
const LINE = /^[\t ]*%%[\t ]*graph:node-type[\t ]+([^\r\n]*)/gm;
const ID = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;

function asObject(value: unknown): Record<string, unknown> | null {
  return value != null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function validNodeType(value: unknown): value is CustomNodeType {
  const type = asObject(value);
  if (
    !type ||
    type.v !== 1 ||
    typeof type.id !== "string" ||
    !ID.test(type.id) ||
    type.id === "person" ||
    typeof type.label !== "string" ||
    !type.label.trim() ||
    (type.shape !== undefined && !(SHAPES as readonly unknown[]).includes(type.shape)) ||
    (type.preset !== undefined && !isCustomNodePreset(type.preset)) ||
    !Array.isArray(type.fields) ||
    type.fields.length === 0
  )
    return false;
  const keys = new Set<string>();
  for (const value of type.fields) {
    const field = asObject(value);
    if (
      !field ||
      typeof field.key !== "string" ||
      !ID.test(field.key) ||
      keys.has(field.key) ||
      typeof field.label !== "string" ||
      !field.label.trim() ||
      !(FIELD_KINDS as readonly unknown[]).includes(field.kind)
    )
      return false;
    keys.add(field.key);
  }
  return true;
}

function* typeLines(code: string) {
  for (const match of code.matchAll(LINE)) {
    let value: unknown;
    try {
      value = JSON.parse(match[1]);
    } catch {
      // Keep in-progress or unrecognized source text on canvas regeneration.
    }
    const id = asObject(value)?.id;
    yield {
      raw: match[0],
      at: match.index,
      id: typeof id === "string" ? id : undefined,
      value,
    };
  }
}

export function readNodeTypes(code: string): Map<string, CustomNodeType> {
  const types = new Map<string, CustomNodeType>();
  for (const line of typeLines(code)) {
    if (validNodeType(line.value)) types.set(line.value.id, line.value);
  }
  return types;
}

function append(code: string, lines: string[]): string {
  if (!lines.length) return code;
  const eol = code.includes("\r\n") ? "\r\n" : "\n";
  return code + (code && !code.endsWith("\n") ? eol : "") + lines.join(eol) + eol;
}

export function writeNodeType(code: string, type: CustomNodeType): string {
  if (!validNodeType(type)) return code;
  const found = Array.from(typeLines(code))
    .filter((line) => line.id === type.id)
    .at(-1);
  const line = PREFIX + JSON.stringify(type);
  return found
    ? code.slice(0, found.at) + line + code.slice(found.at + found.raw.length)
    : append(code, [line]);
}

export function carryNodeTypes(
  before: string,
  after: string,
  only?: ReadonlySet<string>,
): string {
  const present = new Set(Array.from(typeLines(after), (line) => line.id));
  const missing = Array.from(typeLines(before))
    .filter((line) => !present.has(line.id) && (!only || (line.id && only.has(line.id))))
    .map((line) => line.raw);
  return append(after, missing);
}

export function stripNodeTypes(code: string): string {
  return code.replace(/^[\t ]*%%[\t ]*graph:node-type(?=[\t \r\n]|$)[^\r\n]*(?:\r?\n|$)/gm, "");
}
