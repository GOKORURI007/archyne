import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointer,
} from "react";
import { useReactFlow } from "@xyflow/react";
import { absoluteBoxes } from "../boxes";
import { GRID } from "../guides";
import { addSeed } from "../iconPicture";
import { t } from "../i18n";
import { useLayoutStore } from "../layoutStore";
import { customNodeAt } from "../model/customNode";
import type { AnyNode, FlowEdge, NodeSeed } from "../model/types";
import { singleKeyShortcutsEnabled } from "../prefs";
import { useGraphStore } from "../store";
import { toast } from "../toast";
import { useWorkspace } from "../workspace";
import { runCurrentArrangement } from "./cadenceArrangement";
import { useCanvasTool, usePanning } from "./useCanvasTool";

type Point = { x: number; y: number };
type PickPlace = "copy" | "move";
type Mode =
  | { kind: "picker" }
  | { kind: "insert"; seed: NodeSeed; label: string }
  | { kind: "wire"; source?: string; handle?: string }
  | { kind: "properties" }
  | { kind: PickPlace; ids?: readonly string[]; anchor?: Point };
type Target = { id: string; type: "node" | "edge"; handle?: string };
const FIELD =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), .cm-editor';
const WIDGET =
  '.react-flow__controls, .react-flow__minimap, .modal, [role="dialog"], .context-menu';
const snap = (value: number) => Math.round(value / GRID) * GRID;

function graphTarget(el: Element | null): Target | undefined {
  const node = el?.closest<HTMLElement>(".react-flow__node");
  const handle = el?.closest<HTMLElement>(".react-flow__handle")?.getAttribute("data-handleid");
  if (node?.dataset.id)
    return { id: node.dataset.id, type: "node", ...(handle ? { handle } : {}) };
  const edge = el?.closest<HTMLElement>(".react-flow__edge");
  if (edge?.dataset.id) return { id: edge.dataset.id, type: "edge" };
}

function nameOf(id: string) {
  const label = useGraphStore.getState().nodes.find((n) => n.id === id)?.data.label;
  return typeof label === "string" && label ? label : id;
}

/** A modeless inspector focus command, not another property dialog. */
function focusProperties(target?: Target) {
  if (target) useGraphStore.getState().selectOnly(target.id, target.type);
  const layout = useLayoutStore.getState();
  if (!layout.sideOpen) layout.toggleSide();
  requestAnimationFrame(() => {
    const { nodes, code } = useGraphStore.getState();
    const selected = nodes.filter((n) => n.selected);
    const drawer = document.querySelector<HTMLDetailsElement>(".side .node-fields-drawer");
    const fields =
      selected.length === 1 && customNodeAt(code, selected[0].id)
        ? drawer?.querySelector<HTMLElement>(".custom-node-panel")
        : undefined;
    const inspector = document.querySelector<HTMLElement>(".side .inspector");
    if (drawer && fields) drawer.open = true;
    const panel = fields ?? inspector;
    const field = panel?.querySelector<HTMLElement>(
      'input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)',
    );
    if (panel && !field) panel.tabIndex = -1;
    (field ?? panel)?.focus();
    if (field?.tagName === "INPUT" && /text|search/.test((field as HTMLInputElement).type)) {
      (field as HTMLInputElement).select();
    }
  });
}

function messageFor(mode: Mode) {
  switch (mode.kind) {
    case "picker":
      return "";
    case "insert":
      return t("cadence.place");
    case "wire":
      return mode.source
        ? t("cadence.wireEnd", { name: nameOf(mode.source) })
        : t("cadence.wireStart");
    case "properties":
      return t("cadence.pickProperties");
    case "copy":
      return t(mode.ids ? "cadence.dropCopy" : "cadence.pickCopy");
    case "move":
      return t(mode.ids ? "cadence.dropMove" : "cadence.pickMove");
  }
}

/** One command at a time. Previews never mutate the diagram or use the clipboard. */
export function useCadenceCanvas(restricted = false) {
  const root = useRef<HTMLElement>(null);
  const { screenToFlowPosition, flowToScreenPosition, fitView } = useReactFlow<
    AnyNode,
    FlowEdge
  >();
  const docId = useWorkspace((s) => s.activeId);
  const code = useGraphStore((s) => s.code);
  const nodes = useGraphStore((s) => s.nodes);
  const panning = usePanning();
  const [mode, setMode] = useState<Mode>();
  const current = useRef<Mode>(undefined);
  const hover = useRef<Point>(undefined);
  const press = useRef<Point>(undefined);
  const suppressClick = useRef(false);
  const lastGestureUntil = useRef(0);
  const [point, setPoint] = useState<Point>();
  const [notice, setNotice] = useState("");
  const change = (next?: Mode, feedback = "") => {
    current.current = next;
    setMode(next);
    setNotice(feedback);
    setPoint(next ? hover.current : undefined);
  };

  useEffect(() => {
    current.current = undefined;
    press.current = undefined;
    setMode(undefined);
    setPoint(undefined);
    setNotice("");
  }, [docId]);
  useEffect(() => {
    // Source edits while picking invalidate the pending operation. All commits
    // clear their mode before they modify state.
    if (current.current) change(undefined);
  }, [code]);

  const defaultPoint = () => {
    const bounds = root.current?.getBoundingClientRect();
    return bounds
      ? { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 }
      : undefined;
  };
  const selectionMode = (kind: PickPlace, ids: readonly string[]): Mode => {
    if (!ids.length) return { kind };
    const boxes = absoluteBoxes(useGraphStore.getState().nodes);
    const list = ids.flatMap((id) => (boxes.has(id) ? [boxes.get(id)!] : []));
    if (!list.length) return { kind };
    const left = Math.min(...list.map((b) => b.x));
    const top = Math.min(...list.map((b) => b.y));
    const right = Math.max(...list.map((b) => b.x + b.w));
    const bottom = Math.max(...list.map((b) => b.y + b.h));
    return { kind, ids, anchor: { x: (left + right) / 2, y: (top + bottom) / 2 } };
  };
  const offset = (at: Point, anchor: Point) => {
    const to = screenToFlowPosition(at);
    return {
      x: snap(to.x - anchor.x),
      y: useGraphStore.getState().kind === "sequence" ? 0 : snap(to.y - anchor.y),
    };
  };

  const activate = (target: Target | undefined, at: Point | undefined) => {
    const action = current.current;
    if (!action || action.kind === "picker") return;
    if (action.kind === "wire") {
      if (target?.type !== "node") return;
      const dest = useGraphStore.getState().nodes.find((n) => n.id === target.id);
      if (dest?.type === "group" && !target.handle) return;
      if (!action.source) {
        change({ kind: "wire", source: target.id, handle: target.handle });
        return;
      }
      if (action.source === target.id) {
        setNotice(t("canvas.connectSameNode"));
        return;
      }
      const from = action.source;
      let sourceHandle = action.handle;
      let targetHandle = target.handle;
      const store = useGraphStore.getState();
      if (store.kind === "architecture" && (!sourceHandle || !targetHandle)) {
        const bounds = absoluteBoxes(store.nodes);
        const a = bounds.get(from);
        const b = bounds.get(target.id);
        if (a && b) {
          const dx = b.x + b.w / 2 - (a.x + a.w / 2);
          const dy = b.y + b.h / 2 - (a.y + a.h / 2);
          const horizontal = Math.abs(dx) >= Math.abs(dy);
          sourceHandle ??= horizontal ? (dx >= 0 ? "R" : "L") : dy >= 0 ? "B" : "T";
          targetHandle ??= horizontal ? (dx >= 0 ? "L" : "R") : dy >= 0 ? "T" : "B";
        }
      }
      const accepted = store.onConnect({
        source: from,
        target: target.id,
        sourceHandle: sourceHandle ?? null,
        targetHandle: targetHandle ?? null,
      });
      if (accepted)
        change(
          undefined,
          t("canvas.connectDone", { from: nameOf(from), to: nameOf(target.id) }),
        );
      else setNotice(t("cadence.wireRejected"));
      return;
    }
    if (action.kind === "properties") {
      if (target) {
        change(undefined);
        focusProperties(target);
      }
      return;
    }
    if (action.kind === "insert") {
      if (!at) return;
      const flow = screenToFlowPosition(at);
      change(undefined);
      addSeed(action.seed, { x: snap(flow.x), y: snap(flow.y) });
      return;
    }
    if (!action.ids || !action.anchor) {
      if (target?.type === "node") change(selectionMode(action.kind, [target.id]));
      return;
    }
    if (!at) return;
    const delta = offset(at, action.anchor);
    change(undefined);
    const didPlace = useGraphStore
      .getState()
      .commitCadencePlacement(action.kind, action.ids, delta.x, delta.y);
    if (!didPlace) {
      setNotice(t("cadence.notPlaced"));
      if (action.kind === "copy") toast("cadence.copyRejected");
    }
  };

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const target =
      event.target instanceof HTMLElement || event.target instanceof SVGElement
        ? event.target
        : document.activeElement;
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.key === "Process" ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey ||
      target?.closest(FIELD) ||
      target?.closest(WIDGET) ||
      document.querySelector('[role="dialog"][aria-modal="true"]')
    )
      return;
    const old = current.current;
    const key = event.key.toLowerCase();
    const graph = graphTarget(target);
    if (key === "escape" && old) {
      event.preventDefault();
      event.stopImmediatePropagation();
      press.current = undefined;
      change(undefined, t("cadence.cancelled"));
      return;
    }
    if (
      key === "enter" &&
      old &&
      old.kind !== "picker" &&
      (graph || target === document.body || target === root.current)
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
      activate(graph, hover.current ?? defaultPoint());
      return;
    }
    if (key === "v" || key === "h") {
      if (old) change(undefined);
      return; // existing select/hand shortcuts keep ownership of these letters
    }
    if (restricted && (key === "i" || useGraphStore.getState().sourceDraft !== null)) return;
    if (!singleKeyShortcutsEnabled() || event.repeat || !"iwqfcmr".split("").includes(key))
      return;
    // When UI outside the canvas has focus, that control (and its native
    // keyboard behavior) is more important than a drawing accelerator.
    if (
      target &&
      target !== document.body &&
      target !== document.documentElement &&
      !root.current?.contains(target) &&
      !target.closest(".toolbar")
    )
      return;
    const store = useGraphStore.getState();
    if (store.unsupported || store.parseError || store.arranging) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (key === "f") {
      void fitView({ duration: 180 });
      return;
    }
    if (key === "r") {
      change(undefined);
      runCurrentArrangement();
      return;
    }
    useCanvasTool.getState().setTool("select");
    if (key === "i") change({ kind: "picker" });
    else if (key === "w") {
      // Keyboard users can still start from the Tab-focused node; pointer
      // users start from an empty tool and click the two endpoints.
      change({
        kind: "wire",
        ...(graph?.type === "node" && target?.matches(":focus-visible")
          ? { source: graph.id }
          : {}),
      });
    } else if (key === "q") {
      if (store.nodes.some((n) => n.selected) || store.edges.some((e) => e.selected) || graph) {
        change(undefined);
        focusProperties(
          store.nodes.some((n) => n.selected) || store.edges.some((e) => e.selected)
            ? undefined
            : graph,
        );
      } else change({ kind: "properties" });
    } else if (key === "c" || key === "m") {
      if (key === "c" && store.kind === "sequence") {
        change(undefined, t("cadence.sequenceCopy"));
        toast("cadence.sequenceCopy");
        return;
      }
      const ids = store.nodes.filter((n) => n.selected).map((n) => n.id);
      change(
        selectionMode(
          key === "c" ? "copy" : "move",
          ids.length
            ? ids
            : graph?.type === "node" && target?.matches(":focus-visible")
              ? [graph.id]
              : [],
        ),
      );
    }
  });
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => onKey(event);
    const cancelBlur = () => {
      if (current.current && current.current.kind !== "picker") change(undefined);
      press.current = undefined;
    };
    window.addEventListener("keydown", handleKey, true);
    window.addEventListener("blur", cancelBlur);
    return () => {
      window.removeEventListener("keydown", handleKey, true);
      window.removeEventListener("blur", cancelBlur);
    };
  }, []);

  const updatePointer = (event: ReactPointer<HTMLElement>) => {
    if ((event.target as Element).closest(WIDGET)) {
      hover.current = undefined;
      if (current.current) setPoint(undefined);
      return;
    }
    hover.current = { x: event.clientX, y: event.clientY };
    if (current.current) setPoint(hover.current);
  };
  const onPointerDownCapture = (event: ReactPointer<HTMLElement>) => {
    // Only suppress the synthetic click from the intercepted release, never
    // the next real pointer press (even when working quickly).
    suppressClick.current = false;
    if (
      !current.current ||
      current.current.kind === "picker" ||
      event.button !== 0 ||
      panning ||
      (event.target as Element).closest(WIDGET)
    )
      return;
    press.current = { x: event.clientX, y: event.clientY };
    event.preventDefault();
    event.stopPropagation();
  };
  const onPointerUpCapture = (event: ReactPointer<HTMLElement>) => {
    const from = press.current;
    press.current = undefined;
    if (!from || !current.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick.current = true;
    lastGestureUntil.current = performance.now() + 350;
    const at = { x: event.clientX, y: event.clientY };
    if (
      Math.hypot(at.x - from.x, at.y - from.y) > 8 ||
      (event.target as Element).closest(WIDGET)
    )
      return;
    activate(graphTarget(event.target as Element), at);
  };

  const bounds = mode && root.current?.getBoundingClientRect();
  const local = (v: Point) => ({
    x: v.x - (bounds ? bounds.left : 0),
    y: v.y - (bounds ? bounds.top : 0),
  });
  const modeKind = mode?.kind;
  const boxes = useMemo(
    () =>
      modeKind === "copy" || modeKind === "move" || modeKind === "wire"
        ? absoluteBoxes(nodes)
        : undefined,
    [modeKind, nodes],
  );
  const wireBox = mode?.kind === "wire" && mode.source ? boxes?.get(mode.source) : undefined;
  const wire =
    wireBox && point && !panning
      ? {
          from: local(
            flowToScreenPosition({
              x: wireBox.x + wireBox.w / 2,
              y: wireBox.y + wireBox.h / 2,
            }),
          ),
          to: local(point),
        }
      : undefined;
  const ghosts =
    mode &&
    (mode.kind === "copy" || mode.kind === "move") &&
    mode.ids &&
    mode.anchor &&
    point &&
    !panning
      ? (() => {
          const delta = offset(point, mode.anchor);
          return mode.ids.flatMap((id) => {
            const b = boxes?.get(id);
            if (!b) return [];
            const start = local(flowToScreenPosition({ x: b.x + delta.x, y: b.y + delta.y }));
            const end = local(
              flowToScreenPosition({ x: b.x + delta.x + b.w, y: b.y + delta.y + b.h }),
            );
            return [
              { id, x: start.x, y: start.y, width: end.x - start.x, height: end.y - start.y },
            ];
          });
        })()
      : [];
  const stamp =
    mode?.kind === "insert" && point && !panning
      ? (() => {
          const at = screenToFlowPosition(point);
          return {
            ...local(flowToScreenPosition({ x: snap(at.x), y: snap(at.y) })),
            label: mode.label,
          };
        })()
      : undefined;

  return {
    root,
    mode,
    wire,
    ghosts,
    stamp,
    message: notice || (mode ? messageFor(mode) : ""),
    source: mode?.kind === "wire" ? mode.source : undefined,
    choose(seed: NodeSeed, label: string) {
      change({ kind: "insert", seed, label });
    },
    cancel() {
      change(undefined, t("cadence.cancelled"));
    },
    handlers: {
      onPointerMoveCapture: updatePointer,
      onPointerDownCapture,
      onPointerUpCapture,
      onPointerLeave: () => {
        hover.current = undefined;
        press.current = undefined;
        if (current.current) setPoint(undefined);
      },
      onPointerCancel: () => {
        press.current = undefined;
      },
      onClickCapture: (event: React.MouseEvent<HTMLElement>) => {
        if (suppressClick.current && !(event.target as Element).closest(WIDGET)) {
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }
      },
      onDoubleClickCapture: (event: React.MouseEvent<HTMLElement>) => {
        if (current.current || performance.now() < lastGestureUntil.current) {
          event.preventDefault();
          event.stopPropagation();
        }
      },
    },
  };
}
