import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useGraphStore } from "../store";
import { runCurrentArrangement, useCadenceArrangement } from "./cadenceArrangement";

const initialGraph = useGraphStore.getInitialState();
const runAutoLayout = vi.fn(async () => {});

beforeEach(() => {
  runAutoLayout.mockClear();
  useGraphStore.setState({
    arranging: false,
    kind: "flowchart",
    parseError: null,
    runAutoLayout,
    unsupported: null,
  });
});

afterEach(() => {
  useGraphStore.setState(initialGraph, true);
  useCadenceArrangement.setState(useCadenceArrangement.getInitialState(), true);
});

describe("shared arrangement action", () => {
  it("defaults to hierarchical and runs the picker value only on demand", () => {
    runCurrentArrangement();
    expect(runAutoLayout).toHaveBeenLastCalledWith("layered");

    useCadenceArrangement.setState({ arrangement: "mrtree" });
    expect(runAutoLayout).toHaveBeenCalledTimes(1);
    runCurrentArrangement();
    expect(runAutoLayout).toHaveBeenLastCalledWith("mrtree");
    expect(runAutoLayout).toHaveBeenCalledTimes(2);
  });

  it.each([{ arranging: true }, { parseError: "Invalid diagram" }, { unsupported: "pie" }])(
    "skips an unavailable diagram: %j",
    (state) => {
      useGraphStore.setState(state);
      runCurrentArrangement();
      expect(runAutoLayout).not.toHaveBeenCalled();
    },
  );

  it("keeps the sequence-specific layout and the picker value for other diagrams", () => {
    useGraphStore.setState({ kind: "sequence" });
    useCadenceArrangement.setState({ arrangement: "force" });
    runCurrentArrangement();
    expect(runAutoLayout).toHaveBeenCalledWith();
    expect(useCadenceArrangement.getState().arrangement).toBe("force");
  });
});
