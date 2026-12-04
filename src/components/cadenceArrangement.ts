import { create } from "zustand";
import type { Arrangement } from "../layout/autoLayout";
import { useGraphStore } from "../store";

// The picker is a workspace preference, not a property of any document.
// Keeping it outside Toolbar lets the app-level keyboard command use the
// same value even when the narrow overflow menu is closed.
export const useCadenceArrangement = create<{ arrangement: Arrangement }>(() => ({
  arrangement: "layered",
}));

/** Shared action for the toolbar button and its keyboard shortcut. */
export function runCurrentArrangement(): void {
  const { arranging, kind, parseError, unsupported, runAutoLayout } = useGraphStore.getState();
  if (arranging || parseError !== null || unsupported !== null) return;
  if (kind === "sequence") {
    void runAutoLayout();
    return;
  }
  void runAutoLayout(useCadenceArrangement.getState().arrangement);
}
