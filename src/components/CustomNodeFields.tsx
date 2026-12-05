import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Modal } from "./Modal";
import { useT } from "../i18n";
import {
  assignedCustomNodeIds,
  canUseCustomFields,
  customNodeAt,
  PERSON,
} from "../model/customNode";
import {
  defaultCustomShape,
  defaultNativeOutline,
  FIELD_KINDS,
  readNodeTypes,
  validNodeType,
  type CustomNodeField,
  type CustomNodeType,
  type FieldKind,
} from "../model/customNodeType";
import { NATIVE_OUTLINES, nodeOutline } from "../model/nodeStyle";
import {
  currentPreset,
  defaultPreset,
  isPresetKind,
  presetOptions,
  type PresetKind,
} from "../model/customNodePreset";
import { C4_TAGS, SHAPES, type AnyNode, type ReqType, type Shape } from "../model/types";
import { useGraphStore } from "../store";
import { useWorkspace } from "../workspace";

type DraftField = CustomNodeField & { row: number; locked?: boolean };

function ShapeOptions({ flowchart }: { flowchart: boolean }) {
  const t = useT();
  return (flowchart ? SHAPES : NATIVE_OUTLINES).map((shape) => (
    <option key={shape} value={shape}>
      {flowchart
        ? t(`shape.${shape}`)
        : shape === "square"
          ? t("customNode.rectangle")
          : shape === "stadium"
            ? t("customNode.capsule")
            : t("shape.round")}
    </option>
  ));
}

function PresetOptions({ kind, node }: { kind: PresetKind; node?: AnyNode }) {
  const t = useT();
  const values = presetOptions(kind, node);
  const current = node && currentPreset(node);
  const title = (value: string) => {
    switch (kind) {
      case "architecture":
        return t(
          `customNode.icon.${value as "server" | "database" | "disk" | "cloud" | "internet"}`,
        );
      case "sequence":
        return t(value === "actor" ? "item.actor" : "item.participant");
      case "c4":
        return C4_TAGS[value] ?? value.replaceAll("_", " ");
      case "state":
        if (value === "start") return t("item.start");
        if (value === "end") return t("item.end");
        if (value === "fork") return t("customNode.fork");
        if (value === "join") return t("customNode.join");
        return t(value === "choice" ? "item.choice" : "item.state");
      case "requirement":
        return t(`req.${value as ReqType}`);
    }
  };
  return (
    <>
      {current !== undefined && !values.includes(current) && (
        <option value={current} disabled>
          {current || t("customNode.nativeShape")}
        </option>
      )}
      {values.map((value) => (
        <option key={value} value={value}>
          {title(value)}
        </option>
      ))}
    </>
  );
}

function TypeEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: CustomNodeType;
  onSave: (type: CustomNodeType) => boolean;
  onCancel: () => void;
}) {
  const t = useT();
  const [label, setLabel] = useState(initial.label);
  const kind = useGraphStore((s) => s.kind);
  const flowchart = kind === "flowchart";
  const native = isPresetKind(kind) ? kind : undefined;
  const [preset, setPreset] = useState(native ? defaultPreset(native, initial.preset) : "");
  const [shape, setShape] = useState(
    flowchart ? defaultCustomShape(initial) : defaultNativeOutline(initial),
  );
  const [rows, setRows] = useState<DraftField[]>(() =>
    initial.fields.length
      ? initial.fields.map((field, row) => ({ ...field, row, locked: true }))
      : [{ row: 0, key: "field_1", label: "", kind: "text" }],
  );
  const [next, setNext] = useState(rows.length);
  const [blocked, setBlocked] = useState(false);
  const fields = rows.map(({ key, label, kind }) => ({
    key: key.trim(),
    label: label.trim(),
    kind,
  }));
  const value = {
    ...initial,
    label: label.trim(),
    fields,
    ...(native
      ? { shape: undefined, preset: { kind: native, value: preset } }
      : { shape, preset: undefined }),
  };
  const valid = validNodeType(value);
  const update = (row: number, patch: Partial<DraftField>) =>
    setRows((prev) =>
      prev.map((field) => (field.row === row ? { ...field, ...patch } : field)),
    );
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (valid && !onSave(value)) setBlocked(true);
  }
  return (
    <form onSubmit={submit} className="custom-node-editor">
      <label>
        {t("customNode.typeName")}
        <input
          value={label}
          required
          onChange={(event) => setLabel(event.currentTarget.value)}
        />
      </label>
      <label>
        {t("customNode.defaultShape")}
        <select
          aria-label={t("customNode.defaultShape")}
          value={native ? preset : shape}
          onChange={(event) =>
            native
              ? setPreset(event.currentTarget.value)
              : setShape(event.currentTarget.value as Shape)
          }
        >
          {native ? <PresetOptions kind={native} /> : <ShapeOptions flowchart={flowchart} />}
        </select>
      </label>
      <p className="field-hint custom-node-shape-hint">
        {t(
          native
            ? "customNode.presetHint"
            : flowchart
              ? "customNode.shapeHint"
              : "customNode.nativeShapeHint",
        )}
      </p>
      {native === "state" && (preset === "start" || preset === "end") && (
        <p className="field-hint">{t("customNode.markerHint")}</p>
      )}
      {rows.map((field, index) => (
        <fieldset key={field.row}>
          <legend>{t("customNode.field", { n: String(index + 1) })}</legend>
          <label>
            {t("customNode.fieldLabel")}
            <input
              value={field.label}
              required
              onChange={(event) => update(field.row, { label: event.currentTarget.value })}
            />
          </label>
          <label>
            {t("customNode.fieldKey")}
            <input
              value={field.key}
              required
              readOnly={field.locked}
              onChange={(event) => update(field.row, { key: event.currentTarget.value })}
            />
          </label>
          <label>
            {t("customNode.fieldKind")}
            <select
              value={field.kind}
              aria-label={t("customNode.fieldKind")}
              onChange={(event) =>
                update(field.row, { kind: event.currentTarget.value as FieldKind })
              }
            >
              {FIELD_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {t(("customNode.kind." + kind) as `customNode.kind.${FieldKind}`)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={rows.length === 1}
            onClick={() => setRows((prev) => prev.filter((item) => item.row !== field.row))}
          >
            {t("customNode.removeField")}
          </button>
        </fieldset>
      ))}
      <div className="custom-node-actions">
        <button
          type="button"
          onClick={() => {
            let ordinal = next + 1;
            while (rows.some((row) => row.key === "field_" + ordinal)) ordinal++;
            setRows([...rows, { row: next, key: "field_" + ordinal, label: "", kind: "text" }]);
            setNext(next + 1);
          }}
        >
          {t("customNode.addField")}
        </button>
        <button type="submit" disabled={!valid}>
          {t("customNode.saveType")}
        </button>
        <button type="button" onClick={onCancel}>
          {t("customNode.cancel")}
        </button>
      </div>
      {!valid && <p className="field-hint">{t("customNode.validation")}</p>}
      {blocked && <p role="alert">{t("customNode.conflict")}</p>}
    </form>
  );
}

export function TypeEditorDialog({
  type,
  editing = false,
  onClose,
  onSave,
}: {
  type: CustomNodeType;
  editing?: boolean;
  onClose: () => void;
  onSave: (type: CustomNodeType) => boolean;
}) {
  const t = useT();
  return createPortal(
    <Modal
      title={t(editing ? "customNode.editType" : "customNode.newType")}
      onClose={onClose}
      className="custom-node-dialog"
    >
      <p className="field-hint">{t("customNode.definitionHint")}</p>
      <TypeEditor key={type.id} initial={type} onSave={onSave} onCancel={onClose} />
    </Modal>,
    document.body,
  );
}

export function CustomNodePanel({
  id,
  shape,
  valuesOnly = false,
}: {
  id: string;
  shape?: Shape;
  valuesOnly?: boolean;
}) {
  const t = useT();
  const code = useGraphStore((s) => s.code);
  const save = useGraphStore((s) => s.setCustomNode);
  const applyType = useGraphStore((s) => s.applyCustomNodeType);
  const setShape = useGraphStore((s) => s.setCustomShape);
  const setPreset = useGraphStore((s) => s.setCustomPreset);
  const graphNode = useGraphStore((s) => s.nodes.find((item) => item.id === id));
  const kind = useGraphStore((s) => s.kind);
  const flowchart = kind === "flowchart";
  const native = isPresetKind(kind) ? kind : undefined;
  const blocked = useGraphStore((s) => Boolean(s.parseError || s.unsupported));

  const node = customNodeAt(code, id);
  const types = readNodeTypes(code);
  const definition = node?.v === 1 ? types.get(node.type) : undefined;
  const builtIn = node?.type === PERSON.type && node.v === PERSON.v;
  const fields = builtIn
    ? PERSON.fields.map((field) => ({ ...field, label: t(field.label) }))
    : definition?.fields;
  if (!node && types.size === 0) return null;
  return (
    <section className="custom-node-panel" aria-label={t("customNode.section")}>
      {!valuesOnly && !node && (
        <label>
          {t("customNode.useType")}
          <select
            value=""
            aria-label={t("customNode.useType")}
            onChange={(event) => {
              applyType(event.currentTarget.value, [id]);
            }}
          >
            <option value="" disabled>
              {t("customNode.choose")}
            </option>
            {Array.from(types.values(), (type) => (
              <option key={type.id} value={type.id}>
                {type.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {!valuesOnly && node && graphNode && (
        <label>
          {t("customNode.nodeShape")}
          <select
            aria-label={t("customNode.nodeShape")}
            value={native ? (currentPreset(graphNode) ?? "") : (shape ?? "")}
            disabled={blocked || Boolean(native && presetOptions(native, graphNode).length < 2)}
            onChange={(event) => {
              const choice = event.currentTarget.value;
              if (native) setPreset(id, choice);
              else setShape(id, (choice || undefined) as Shape | undefined);
            }}
          >
            {native ? (
              <PresetOptions kind={native} node={graphNode} />
            ) : (
              <>
                {!flowchart && <option value="">{t("customNode.nativeShape")}</option>}
                <ShapeOptions flowchart={flowchart} />
              </>
            )}
          </select>
        </label>
      )}
      {node && fields && (
        <fieldset>
          <legend>{builtIn ? t("customNode.person") : definition?.label}</legend>
          {fields.map((field) => {
            const value = Object.hasOwn(node.fields, field.key)
              ? node.fields[field.key]
              : undefined;
            const write = (input: string | number | boolean | undefined) => {
              const fields = { ...node.fields, [field.key]: input };
              if (input === undefined) delete fields[field.key];
              save({ ...node, fields });
            };
            if (field.kind === "boolean")
              return (
                <label key={field.key} className="check">
                  <input
                    type="checkbox"
                    checked={value === true}
                    onChange={(event) => write(event.currentTarget.checked)}
                  />
                  {field.label}
                </label>
              );
            const numeric = field.kind === "integer";
            const validValue = numeric
              ? typeof value === "number" && Number.isSafeInteger(value)
              : typeof value === "string";
            return (
              <label key={field.key}>
                {field.label}
                <input
                  type={numeric ? "number" : "text"}
                  min={builtIn && numeric ? 0 : undefined}
                  step={numeric ? 1 : undefined}
                  value={validValue ? (value as string | number) : ""}
                  onChange={(event) => {
                    const input = event.currentTarget.value;
                    if (!numeric) return write(input);
                    if (event.currentTarget.validity.badInput) return;
                    if (input === "") return write(undefined);
                    const number = event.currentTarget.valueAsNumber;
                    if (Number.isSafeInteger(number) && (!builtIn || number >= 0))
                      write(number);
                  }}
                />
              </label>
            );
          })}
        </fieldset>
      )}
      {node && !fields && (
        <p className="field-hint">{t("customNode.unknown", { type: node.type })}</p>
      )}
    </section>
  );
}

export function CustomNodeFields({ id, shape }: { id: string; shape?: Shape }) {
  const doc = useWorkspace((s) => s.activeId);
  return <CustomNodePanel key={JSON.stringify([doc, id])} id={id} shape={shape} />;
}

export function BatchCustomNodeType({ ids }: { ids: string[] }) {
  const t = useT();
  const code = useGraphStore((s) => s.code);
  const apply = useGraphStore((s) => s.applyCustomNodeType);
  const blocked = useGraphStore((s) => Boolean(s.parseError || s.unsupported));
  const [typeId, setTypeId] = useState("");
  const [applied, setApplied] = useState(0);
  const types = readNodeTypes(code);
  const assigned = assignedCustomNodeIds(code);
  const eligible = ids.filter((id) => !assigned.has(id));
  const selectedType = typeId === PERSON.type || types.has(typeId) ? typeId : "";
  return (
    <section className="custom-node-batch" aria-label={t("customNode.batchTitle")}>
      <div className="panel-title">{t("customNode.batchTitle")}</div>
      {eligible.length > 0 ? (
        <>
          <p className="field-hint">
            {t("customNode.batchEligible", { n: String(eligible.length) })}
          </p>
          <label>
            {t("customNode.useType")}
            <select
              aria-label={t("customNode.useType")}
              value={selectedType}
              onChange={(ev) => setTypeId(ev.currentTarget.value)}
            >
              <option value="" disabled>
                {t("customNode.choose")}
              </option>
              {Array.from(types.values(), (type) => (
                <option key={type.id} value={type.id}>
                  {type.label}
                </option>
              ))}
              <option value={PERSON.type}>{t("customNode.person")}</option>
            </select>
          </label>
          <button
            type="button"
            disabled={!selectedType || blocked}
            onClick={() => setApplied(apply(selectedType, ids))}
          >
            {t("customNode.batchApply")}
          </button>
        </>
      ) : (
        <p className="field-hint">{t("customNode.batchNone")}</p>
      )}
      <p className="field-hint">{t("customNode.batchPreserve")}</p>
      {applied > 0 && (
        <p role="status">{t("customNode.batchApplied", { n: String(applied) })}</p>
      )}
    </section>
  );
}

/** Field editing remains available on demand, outside the shape inspector. */
export function NodeFieldsDrawer() {
  const t = useT();
  const unsupported = useGraphStore((s) => s.unsupported);
  const nodes = useGraphStore((s) => s.nodes);
  const selected = nodes.filter((node) => node.selected);
  const eligible = selected.filter(canUseCustomFields);
  if (unsupported) return null;
  const node = selected.length === 1 ? eligible[0] : undefined;
  const ids = eligible.map((item) => item.id);
  return (
    <details className="node-fields-drawer">
      <summary>{t("customNode.drawer")}</summary>
      <div className="node-fields-drawer-body">
        {node ? (
          <CustomNodeFields
            id={node.id}
            shape={node.type === "shape" ? node.data.shape : nodeOutline(node.data)}
          />
        ) : selected.length > 1 && ids.length ? (
          <BatchCustomNodeType key={JSON.stringify(ids)} ids={ids} />
        ) : (
          <p className="field-hint">{t("customNode.drawerHint")}</p>
        )}
      </div>
    </details>
  );
}
