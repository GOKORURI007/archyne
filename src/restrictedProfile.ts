import type { AnyNode } from "./model/types";
import type { ParsedDiagram } from "./model/diagram";
import { carryCustomNodes, customNodeAt } from "./model/customNode";
import {
  defaultCustomShape,
  readNodeTypes,
  validNodeType,
  writeNodeType,
  type CustomNodeType,
} from "./model/customNodeType";

const tools = [
  { id: "start", nodeId: "start" },
  { id: "end", nodeId: "End" },
  { id: "step", typeId: "recipeStep" },
  { id: "stage", typeId: "recipeStage" },
  { id: "group" },
] as const;

export type RestrictedTool = (typeof tools)[number] & { label: string };

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

/** Only expose capabilities implemented by this profile version. The source
 * owns the portable field definitions used by both editing and serialization. */
export function readRestrictedProfile(input: unknown) {
  const profile = record(input);
  const declared = profile.nodeTypes;
  const requested = profile.tools;
  if (
    profile.version !== 1 ||
    profile.kind !== "flowchart" ||
    !Array.isArray(requested) ||
    requested.length !== tools.length ||
    !Array.isArray(declared) ||
    !declared.every(validNodeType)
  ) {
    throw new Error("Invalid restricted flowchart profile.");
  }
  if (new Set(declared.map((type) => type.id)).size !== declared.length) {
    throw new Error("Duplicate node type in project profile.");
  }
  const palette: RestrictedTool[] = tools.map((tool) => {
    const entry = record(requested.find((item) => record(item).id === tool.id));
    if (
      typeof entry.label !== "string" ||
      !entry.label.trim() ||
      ("nodeId" in tool && entry.nodeId !== tool.nodeId) ||
      ("typeId" in tool && entry.typeId !== tool.typeId)
    ) {
      throw new Error("Invalid restricted tool: " + tool.id);
    }
    if ("typeId" in tool && !declared.some((type) => type.id === tool.typeId)) {
      throw new Error("Missing node type: " + tool.typeId);
    }
    return { ...tool, label: entry.label };
  });
  return { palette, types: declared };
}

/** Validate the parsed document before replacing the canvas. Missing metadata
 * can be restored from the host schema and surviving nodes in the current
 * document. A host load never inherits fields from a previous document. */
export function prepareProjectSource(
  code: string,
  parsed: ParsedDiagram,
  types: CustomNodeType[],
  previous?: { code: string; nodes: AnyNode[] },
): string {
  if (parsed.kind !== "flowchart") throw new Error("The project requires a flowchart.");
  const shapes = new Set(["stadium", "square", ...types.map(defaultCustomShape)]);
  for (const node of parsed.nodes) {
    if (node.type !== "shape") continue;
    if (node.data.img || node.data.icon || /<(?:img|svg)\b/i.test(node.data.label))
      throw new Error("Image nodes are unavailable in this project.");
    if (
      previous &&
      !shapes.has(node.data.shape) &&
      !previous.nodes.some(
        (old) =>
          old.id === node.id && old.type === "shape" && old.data.shape === node.data.shape,
      )
    ) {
      throw new Error("Unavailable project shape: " + node.data.shape);
    }
  }
  const ids = new Set(parsed.nodes.map((node) => node.id));
  const schemas = new Set<string>();
  const instances = new Set<string>();
  for (const line of code.split(/\r?\n/)) {
    const match = /^\s*%%\s*graph:(node-type|custom-node|icons)\b/.exec(line);
    if (!match) continue;
    if (match[1] === "icons") throw new Error("Icon imports are unavailable in this project.");
    const data: unknown = JSON.parse(line.slice(match[0].length));
    if (match[1] === "node-type") {
      if (!validNodeType(data) || schemas.has(data.id))
        throw new Error("Invalid or duplicate project node type.");
      const type = types.find((type) => type.id === data.id);
      if (
        !type ||
        type.fields.length !== data.fields.length ||
        !data.fields.every((field) =>
          type.fields.some((f) => f.key === field.key && f.kind === field.kind),
        )
      ) {
        throw new Error("Inconsistent node type: " + data.id);
      }
      schemas.add(data.id);
    } else {
      const id = record(data).id;
      const node = typeof id === "string" && customNodeAt(line, id);
      const type = node && types.find((type) => type.id === node.type);
      if (!node || !type || node.v !== type.v || instances.has(node.id))
        throw new Error("Invalid or duplicate project node metadata.");
      instances.add(node.id);
      for (const [key, value] of Object.entries(node.fields)) {
        const field = type.fields.find((field) => field.key === key);
        if (
          !field ||
          !(field.kind === "integer"
            ? Number.isSafeInteger(value)
            : typeof value === (field.kind === "text" ? "string" : "boolean"))
        ) {
          throw new Error("Invalid field: " + node.id + "." + key);
        }
      }
    }
  }
  const stored = readNodeTypes(code);
  for (const type of types) {
    const schema = stored.get(type.id);
    if (!schema || defaultCustomShape(schema) !== defaultCustomShape(type)) {
      code = writeNodeType(code, type);
    }
  }
  return previous ? carryCustomNodes(previous.code, code, ids) : code;
}

/** Visual serialization writes a new diagram. Host comments belong to the
 * currently edited source, including edits and deletions since load. */
export function carryProjectComments(before: string, after: string): string {
  const leading: string[] = [];
  const trailing: string[] = [];
  let comments = leading;
  for (const line of before.split(/\r?\n/)) {
    if (line.trimStart().startsWith("%%")) {
      if (!/^\s*%%\s*graph:/.test(line)) comments.push(line);
    } else if (line.trim()) {
      comments = trailing;
    }
  }
  return [...leading, after.trimEnd(), ...trailing, ""].join("\n");
}
