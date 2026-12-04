import { useState } from "react";
import { useT } from "../i18n";
import {
  defaultCustomShape,
  defaultNativeOutline,
  newCustomType,
  readNodeTypes,
  type CustomNodeType,
} from "../model/customNodeType";
import type { NodeSeed } from "../model/types";
import { useAddNodeAtCenter } from "../placement";
import { useGraphStore } from "../store";
import { useWorkspace } from "../workspace";
import { IconView } from "./ArchView";
import { defaultPreset } from "../model/customNodePreset";
import { TypeEditorDialog } from "./CustomNodeFields";
import { SHAPE_PREVIEW } from "./shapePreview";

function DocumentCustomPalette() {
  const t = useT();
  const code = useGraphStore((s) => s.code);
  const kind = useGraphStore((s) => s.kind);
  const flowchart = kind === "flowchart";
  const blocked = useGraphStore((s) => Boolean(s.unsupported || s.parseError));
  const saveType = useGraphStore((s) => s.setCustomNodeType);
  const add = useAddNodeAtCenter();
  const [draft, setDraft] = useState<{ type: CustomNodeType; original?: CustomNodeType }>();
  const types = Array.from(readNodeTypes(code).values());
  return (
    <section className="custom-node-library" aria-label={t("customNode.library")}>
      <div className="custom-node-library-header">
        <div className="panel-title">{t("customNode.library")}</div>
        <button
          className="custom-node-new"
          type="button"
          disabled={blocked}
          onClick={() => setDraft({ type: newCustomType() })}
        >
          <span aria-hidden="true">+</span> {t("customNode.newType")}
        </button>
      </div>
      {types.length === 0 ? (
        <p className="palette-hint">{t("customNode.libraryEmpty")}</p>
      ) : (
        <>
          <p className="palette-hint">{t("customNode.libraryHint")}</p>
          <ul className="custom-node-type-list">
            {types.map((type) => {
              const seed: NodeSeed = { type: "custom", typeId: type.id };
              const addLabel = t("customNode.addNamed", { name: type.label });
              const editLabel = t("customNode.editNamed", { name: type.label });
              return (
                <li key={type.id}>
                  <button
                    type="button"
                    className="custom-node-insert"
                    title={addLabel}
                    aria-label={addLabel}
                    draggable={!blocked}
                    disabled={blocked}
                    onDragStart={(event) => {
                      event.dataTransfer.setData(
                        "application/x-graph-node",
                        JSON.stringify(seed),
                      );
                    }}
                    onClick={() => add(seed)}
                  >
                    {kind === "architecture" ? (
                      <span aria-hidden="true">
                        <IconView name={defaultPreset(kind, type.preset)} size={20} />
                      </span>
                    ) : (
                      <svg viewBox="0 0 48 24" width="22" height="18" aria-hidden="true">
                        <path
                          d={
                            flowchart
                              ? SHAPE_PREVIEW[defaultCustomShape(type)]
                              : kind === "state" &&
                                  type.preset?.kind === "state" &&
                                  (type.preset.value === "start" || type.preset.value === "end")
                                ? SHAPE_PREVIEW[
                                    type.preset.value === "start" ? "circle" : "doublecircle"
                                  ]
                                : SHAPE_PREVIEW[defaultNativeOutline(type)]
                          }
                          strokeWidth="2.5"
                        />
                      </svg>
                    )}
                    <span>{type.label}</span>
                    <span className="custom-node-plus" aria-hidden="true">
                      +
                    </span>
                  </button>
                  <button
                    type="button"
                    className="custom-node-edit"
                    title={editLabel}
                    aria-label={editLabel}
                    disabled={blocked}
                    onClick={() => setDraft({ type, original: type })}
                  >
                    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                      <path d="m4 14-.5 2.5 2.5-.5 9-9-2-2-9 9Zm7.5-7.5 2 2" />
                    </svg>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {draft && (
        <TypeEditorDialog
          type={draft.type}
          editing={Boolean(draft.original)}
          onClose={() => setDraft(undefined)}
          onSave={(type) => {
            const ok = saveType(type, draft.original);
            if (ok) setDraft(undefined);
            return ok;
          }}
        />
      )}
    </section>
  );
}

export function CustomNodePalette() {
  const doc = useWorkspace((s) => s.activeId);
  return <DocumentCustomPalette key={doc ?? "no-document"} />;
}
