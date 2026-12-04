import type { AnyNode } from "./types";

/** Native boxes and state markers have a round-trippable identity. */
export function canUseCustomFields(node: AnyNode): boolean {
  switch (node.type) {
    case "shape":
    case "entity":
    case "class":
    case "participant":
    case "service":
    case "c4":
    case "requirement":
      return true;
    case "state":
      return true;
    default:
      // Sequence notes and synthetic junctions are not stable editable boxes.
      return false;
  }
}

/** Versioned, human-editable metadata. Mermaid ignores these full-line comments. */
const PREFIX = "%% graph:custom-node ";
const COMMENT = /^([\t ]*%%[\t ]*graph:custom-node[\t ]+)([^\r\n]*)/gm;

export const PERSON = {
  type: "person",
  v: 1,
  fields: [
    { key: "name", label: "customNode.name", kind: "text" },
    { key: "age", label: "customNode.age", kind: "integer" },
  ],
} as const;

export interface CustomNode {
  id: string;
  type: string;
  v: number;
  fields: Record<string, unknown>;
}

interface Entry {
  value: CustomNode;
  line: string;
  offset: number;
}

function* entries(code: string): Iterable<Entry> {
  for (const match of code.matchAll(COMMENT)) {
    try {
      const data = JSON.parse(match[2]) as Partial<CustomNode> | null;
      if (
        data &&
        typeof data.id === "string" &&
        typeof data.type === "string" &&
        Number.isSafeInteger(data.v) &&
        data.fields &&
        typeof data.fields === "object" &&
        !Array.isArray(data.fields)
      ) {
        yield { value: data as CustomNode, line: match[0], offset: match.index };
      }
    } catch {
      // An incomplete source edit should not prevent Mermaid from rendering.
    }
  }
}

function entryAt(code: string, id: string): Entry | undefined {
  let found: Entry | undefined;
  for (const entry of entries(code)) if (entry.value.id === id) found = entry;
  return found;
}

export function customNodeAt(code: string, id: string): CustomNode | undefined {
  return entryAt(code, id)?.value;
}

function appendLines(code: string, lines: string[]): string {
  if (lines.length === 0) return code;
  const eol = code.includes("\r\n") ? "\r\n" : "\n";
  const sep = code && !code.endsWith("\n") ? eol : "";
  return code + sep + lines.join(eol) + eol;
}

export function writeCustomNode(code: string, node: CustomNode): string {
  const previous = entryAt(code, node.id);
  const line = PREFIX + JSON.stringify(node);
  if (!previous) return appendLines(code, [line]);
  return (
    code.slice(0, previous.offset) + line + code.slice(previous.offset + previous.line.length)
  );
}

/** Carry untouched metadata verbatim, even when the editor doesn't know its type. */
export function carryCustomNodes(
  before: string,
  after: string,
  surviving: Iterable<string>,
): string {
  const ids = new Set(surviving);
  const present = new Set(Array.from(entries(after), ({ value }) => value.id));
  return appendLines(
    after,
    Array.from(entries(before))
      .filter(({ value }) => ids.has(value.id) && !present.has(value.id))
      .map(({ line }) => line),
  );
}

/** Preserve data on visual renames that also change Mermaid identifiers. */
export function remapCustomNodeIds(code: string, ids: ReadonlyMap<string, string>): string {
  if (ids.size === 0) return code;
  for (const { offset, line, value } of Array.from(entries(code)).reverse()) {
    const id = ids.get(value.id);
    if (id && id !== value.id) {
      code =
        code.slice(0, offset) +
        PREFIX +
        JSON.stringify({ ...value, id }) +
        code.slice(offset + line.length);
    }
  }
  return code;
}

export function copyCustomNodes(
  source: string,
  target: string,
  idMap: ReadonlyMap<string, string>,
): string {
  for (const [oldId, id] of idMap) {
    const value = customNodeAt(source, oldId);
    if (value) target = writeCustomNode(target, { ...value, id });
  }
  return target;
}

export function stripCustomNodes(code: string): string {
  // Redact every record, including malformed JSON while the source is typed.
  return code.replace(
    /^[\t ]*%%[\t ]*graph:custom-node(?=[\t \r\n]|$)[^\r\n]*(?:\r?\n|$)/gm,
    "",
  );
}

export function assignedCustomNodeIds(code: string): Set<string> {
  return new Set(Array.from(entries(code), ({ value }) => value.id));
}

/** Callers must supply new assignments only, never replace existing values. */
export function appendCustomNodes(code: string, nodes: CustomNode[]): string {
  return appendLines(
    code,
    nodes.map((node) => PREFIX + JSON.stringify(node)),
  );
}
