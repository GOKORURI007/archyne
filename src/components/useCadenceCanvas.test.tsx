import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  fitView: vi.fn(),
  layout: vi.fn(),
  addSeed: vi.fn(),
  state: {
    code: "",
    kind: "flowchart",
    onConnect: vi.fn(),
    commitCadencePlacement: vi.fn(),
    selectOnly: vi.fn(),
    nodes: [
      {
        id: "a",
        type: "shape",
        position: { x: 0, y: 0 },
        data: { label: "Alpha", shape: "square" },
      },
      {
        id: "b",
        type: "shape",
        position: { x: 260, y: 0 },
        data: { label: "Beta", shape: "square" },
      },
    ],
    edges: [],
  },
}));
vi.mock("@xyflow/react", () => ({
  useReactFlow: () => ({
    screenToFlowPosition: (point: unknown) => point,
    flowToScreenPosition: (point: unknown) => point,
    fitView: mocks.fitView,
  }),
}));
vi.mock("../store", () => {
  const useGraphStore = <T,>(selector: (s: typeof mocks.state) => T) => selector(mocks.state);
  useGraphStore.getState = () => mocks.state;
  return { useGraphStore };
});
vi.mock("../workspace", () => ({ useWorkspace: () => "current" }));
vi.mock("../iconPicture", () => ({ addSeed: mocks.addSeed }));
vi.mock("./cadenceArrangement", () => ({ runCurrentArrangement: mocks.layout }));

const { useCadenceCanvas } = await import("./useCadenceCanvas");

function Fixture() {
  const tool = useCadenceCanvas();
  return (
    <main ref={tool.root} {...tool.handlers}>
      <div className="react-flow__node" data-id="a">
        <button>Alpha</button>
      </div>
      <div className="react-flow__node" data-id="b">
        <button>Beta</button>
      </div>
      <div data-testid="pane">Canvas</div>
      <input aria-label="Label" />
      <output data-testid="message">{tool.message}</output>
      <output data-testid="source">{tool.source ?? ""}</output>
      <output data-testid="mode">{tool.mode?.kind ?? ""}</output>
      {tool.mode?.kind === "picker" && (
        <button onClick={() => tool.choose({ type: "class" }, "Class")}>Pick</button>
      )}
    </main>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.state.onConnect.mockReturnValue(true);
  mocks.state.commitCadencePlacement.mockReturnValue(true);
});
afterEach(cleanup);

describe("Cadence canvas command routing", () => {
  it("retains keyboard-only wire placement on W and Enter", async () => {
    render(<Fixture />);
    await userEvent.tab();
    await userEvent.keyboard("w");
    expect(screen.getByTestId("source").textContent).toBe("a");
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(mocks.state.onConnect).toHaveBeenCalledWith({
      source: "a",
      target: "b",
      sourceHandle: null,
      targetHandle: null,
    });
    expect(screen.getByTestId("message").textContent).toContain("Connected Alpha to Beta");
  });

  it("W selects pointer endpoints and Escape makes no edit", async () => {
    render(<Fixture />);
    const user = userEvent.setup();
    await user.keyboard("w");
    await user.click(screen.getByRole("button", { name: "Alpha" }));
    expect(screen.getByTestId("source").textContent).toBe("a");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Beta" }));
    expect(mocks.state.onConnect).not.toHaveBeenCalled();
  });

  it("continues picking after a rejected connection instead of claiming success", async () => {
    mocks.state.onConnect.mockReturnValue(false);
    render(<Fixture />);
    const user = userEvent.setup();
    await user.keyboard("w");
    await user.click(screen.getByRole("button", { name: "Alpha" }));
    await user.click(screen.getByRole("button", { name: "Beta" }));
    expect(screen.getByTestId("source").textContent).toBe("a");
    expect(screen.getByTestId("message").textContent).toContain("cannot be connected");
  });

  it("C and M commit only after a node and destination have been chosen", async () => {
    render(<Fixture />);
    const user = userEvent.setup();
    await user.keyboard("c");
    expect(screen.getByTestId("mode").textContent).toBe("copy");
    await user.click(screen.getByRole("button", { name: "Alpha" }));
    expect(mocks.state.commitCadencePlacement).not.toHaveBeenCalled();
    await user.click(screen.getByTestId("pane"));
    expect(mocks.state.commitCadencePlacement).toHaveBeenCalledWith(
      "copy",
      ["a"],
      expect.any(Number),
      expect.any(Number),
    );
    await user.keyboard("m");
    await user.click(screen.getByRole("button", { name: "Beta" }));
    await user.keyboard("{Escape}");
    await user.click(screen.getByTestId("pane"));
    expect(mocks.state.commitCadencePlacement).toHaveBeenCalledTimes(1);
  });

  it("I opens the picker and insertion is not committed until the next canvas click", async () => {
    render(<Fixture />);
    await userEvent.keyboard("i");
    await userEvent.click(screen.getByRole("button", { name: "Pick" }));
    expect(mocks.addSeed).not.toHaveBeenCalled();
    const pane = screen.getByTestId("pane");
    fireEvent.pointerDown(pane, { button: 0, clientX: 80, clientY: 90 });
    fireEvent.pointerUp(pane, { button: 0, clientX: 80, clientY: 90 });
    expect(mocks.addSeed).toHaveBeenCalledTimes(1);
  });

  it("R and F differ, and letters and IME keys in fields do not run commands", async () => {
    render(<Fixture />);
    const user = userEvent.setup();
    await user.keyboard("f");
    expect(mocks.fitView).toHaveBeenCalledTimes(1);
    expect(mocks.layout).not.toHaveBeenCalled();
    await user.keyboard("r");
    expect(mocks.layout).toHaveBeenCalledTimes(1);
    screen.getByRole("textbox", { name: "Label" }).focus();
    await user.keyboard("iwqfcmr");
    expect(mocks.layout).toHaveBeenCalledTimes(1);
    expect(mocks.fitView).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("mode").textContent).toBe("");
    fireEvent.keyDown(document.body, { key: "r", isComposing: true });
    expect(mocks.layout).toHaveBeenCalledTimes(1);
  });
});
