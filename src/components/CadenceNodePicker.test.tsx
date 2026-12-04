import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { newCustomType, writeNodeType } from "../model/customNodeType";
import { useGraphStore } from "../store";
import { CadenceNodePicker } from "./CadenceNodePicker";

const snapshot = useGraphStore.getState();

beforeEach(() => {
  useGraphStore.setState({ kind: "state", code: "stateDiagram-v2\n", parseError: null });
});

afterEach(() => {
  cleanup();
  useGraphStore.setState(snapshot, true);
});

describe("CadenceNodePicker", () => {
  it("has real Start and End seeds and routes a keyboard choice without changing the diagram", async () => {
    const user = userEvent.setup();
    const onChoose = vi.fn();
    const before = useGraphStore.getState().code;
    render(<CadenceNodePicker onChoose={onChoose} onClose={vi.fn()} />);
    const input = screen.getByRole("combobox");
    expect(input).toBe(document.activeElement);
    expect(screen.getByRole("option", { name: "Start" })).toBeDefined();
    expect(screen.getByRole("option", { name: "End" })).toBeDefined();
    expect(screen.queryByRole("option", { name: "Database" })).toBeNull();
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(onChoose).toHaveBeenCalledWith({ type: "state", stateType: "end" }, "End");
    expect(useGraphStore.getState().code).toBe(before);
  });

  it("searches custom types in only the current Mermaid document", async () => {
    const user = userEvent.setup();
    const type = {
      ...newCustomType(),
      label: "Person profile",
      fields: [{ key: "name", label: "Name", kind: "text" as const }],
    };
    useGraphStore.setState({ code: writeNodeType("stateDiagram-v2\n", type) });
    const onChoose = vi.fn();
    render(<CadenceNodePicker onChoose={onChoose} onClose={vi.fn()} />);
    await user.type(screen.getByRole("combobox"), "profile person");
    await user.keyboard("{Enter}");
    expect(onChoose).toHaveBeenCalledWith({ type: "custom", typeId: type.id }, type.label);
    act(() => useGraphStore.setState({ code: "stateDiagram-v2\n" }));
    expect(screen.queryByRole("option", { name: /person profile/i })).toBeNull();
    expect(screen.getByText("Nothing matches")).toBeDefined();
  });

  it("offers architecture service icons, not flowchart shapes", async () => {
    useGraphStore.setState({ kind: "architecture", code: "architecture-beta\n" });
    const user = userEvent.setup();
    const onChoose = vi.fn();
    render(<CadenceNodePicker onChoose={onChoose} onClose={vi.fn()} />);
    await user.click(screen.getByRole("option", { name: /^database$/ }));
    expect(onChoose).toHaveBeenCalledWith({ type: "service", icon: "database" }, "database");
    expect(screen.queryByRole("option", { name: "Rectangle" })).toBeNull();
  });

  it("leaves Escape and Enter to the IME during composition", async () => {
    const onChoose = vi.fn();
    const onClose = vi.fn();
    render(<CadenceNodePicker onChoose={onChoose} onClose={onClose} />);
    const input = screen.getByRole("combobox");
    fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    fireEvent.keyDown(input, { key: "Escape", isComposing: true });
    expect(onChoose).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
  });
});
