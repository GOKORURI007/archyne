import { useReactFlow } from "@xyflow/react";
import { boxOf } from "../boxes";
import { customNodeAt } from "../model/customNode";
import type { RestrictedTool } from "../restrictedProfile";
import { groupableSelection, useGraphStore } from "../store";
import { CustomNodePanel } from "./CustomNodeFields";

export function ProjectPalette({ tools }: { tools: RestrictedTool[] }) {
  const { screenToFlowPosition } = useReactFlow();
  const nodes = useGraphStore((s) => s.nodes);
  const selected = nodes.filter((n) => n.selected);
  const graph = useGraphStore.getState();
  const apply = (tool: RestrictedTool) => {
    if ("nodeId" in tool && nodes.some((n) => n.id === tool.nodeId)) {
      graph.selectOnly(tool.nodeId, "node");
      return;
    }
    if (tool.id === "group" && selected.length) {
      graph.groupSelection();
      return;
    }
    const bounds = document.querySelector(".canvas-wrap")!.getBoundingClientRect();
    const position = screenToFlowPosition({
      x: bounds.left + bounds.width / 2,
      y: bounds.top + bounds.height / 2,
    });
    // Keep successive insertions separately selectable until the user arranges them.
    const width = tool.id === "group" ? 340 : 160;
    const height = tool.id === "group" ? 240 : 54;
    const boxes = nodes
      .filter((n) => !n.parentId)
      .map(boxOf)
      .sort((a, b) => a.y - b.y);
    for (const box of boxes) {
      if (
        position.x < box.x + box.w &&
        position.x + width > box.x &&
        position.y < box.y + box.h &&
        position.y + height > box.y
      ) {
        position.y = box.y + box.h + 24;
      }
    }
    if ("nodeId" in tool) {
      graph.addNode({ type: "shape", shape: "stadium" }, position, tool);
    } else if ("typeId" in tool) {
      graph.addNode({ type: "custom", typeId: tool.typeId }, position, {
        label: tool.label,
      });
    } else {
      graph.addNode({ type: "group" }, position, { label: tool.label });
    }
    const bottom = screenToFlowPosition({ x: bounds.right, y: bounds.bottom });
    if (position.y + height > bottom.y || position.x + width > bottom.x) graph.requestFit();
  };
  return (
    <div className="toolbar project-tools">
      {tools.map((tool) => (
        <button
          key={tool.id}
          type="button"
          onClick={() => apply(tool)}
          disabled={
            tool.id === "group" && selected.length > 0 && !groupableSelection(nodes).length
          }
        >
          {tool.label}
        </button>
      ))}
    </div>
  );
}

export function ProjectFields({ tools }: { tools: RestrictedTool[] }) {
  const nodes = useGraphStore((s) => s.nodes);
  const code = useGraphStore((s) => s.code);
  const selected = nodes.filter((n) => n.selected);
  const node = selected.length === 1 ? selected[0] : undefined;
  const custom = node && customNodeAt(code, node.id);
  if (
    !node ||
    !custom ||
    !tools.some((tool) => "typeId" in tool && tool.typeId === custom.type)
  )
    return null;
  return (
    <aside className="restricted-properties">
      <CustomNodePanel id={node.id} valuesOnly />
    </aside>
  );
}
