import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useT } from "../i18n";
import { BUILTIN_ICON_NAMES, searchIcons } from "../icons";
import { COMMON_ICONS } from "../iconSuggestions";
import { defaultPreset } from "../model/customNodePreset";
import {
  defaultCustomShape,
  defaultNativeOutline,
  readNodeTypes,
} from "../model/customNodeType";
import { plainName } from "../model/iconRole";
import type { NodeSeed } from "../model/types";
import { useGraphStore } from "../store";
import { IconView } from "./ArchView";
import { Modal } from "./Modal";
import { GROUP_ITEM, paletteIconSeed, paletteItems } from "./paletteCatalogue";
import { SHAPE_PREVIEW } from "./shapePreview";
import "./CadenceNodePicker.css";

interface Choice {
  id: string;
  label: string;
  seed: NodeSeed;
  group?: string;
  preview?: string;
  icon?: string;
  alias?: string;
}

export function CadenceNodePicker({
  onChoose,
  onClose,
}: {
  onChoose: (seed: NodeSeed, label: string) => void;
  onClose: () => void;
}) {
  const t = useT();
  const code = useGraphStore((s) => s.code);
  const kind = useGraphStore((s) => s.kind);
  const blocked = useGraphStore((s) => Boolean(s.unsupported || s.parseError));
  const iconLibrary = useGraphStore((s) => s.iconLibrary);
  const [query, setQuery] = useState("");
  const [wanted, setWanted] = useState(0);
  const [results, setResults] = useState<{ query: string; icons: string[] }>();
  const listId = useId();
  const hintId = useId();
  const list = useRef<HTMLDivElement>(null);
  const q = query.trim().toLowerCase();
  const iconKind = kind === "architecture" || kind === "flowchart" ? kind : null;
  const types = useMemo(() => Array.from(readNodeTypes(code).values()), [code]);

  useEffect(() => {
    if (!iconKind || !q || blocked) return;
    let stale = false;
    const timer = setTimeout(() => {
      void searchIcons(q, 30).then(
        (icons) => {
          if (!stale) setResults({ query: q, icons });
        },
        () => {
          if (!stale) setResults({ query: q, icons: [] });
        },
      );
    }, 130);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [blocked, iconKind, q]);

  const native = (kind === "architecture" ? [GROUP_ITEM] : paletteItems(kind)).map(
    ({ labelKey, preview, seed }): Choice => ({
      id: labelKey,
      label: t(labelKey),
      alias: labelKey.split(".")[1],
      preview,
      seed,
    }),
  );
  if (kind === "architecture") {
    native.unshift(
      ...BUILTIN_ICON_NAMES.map((icon): Choice => ({
        id: `base:${icon}`,
        label: icon,
        icon,
        seed: { type: "service", icon },
      })),
      {
        id: "junction",
        label: t("item.junction"),
        alias: "junction",
        seed: { type: "junction" },
      },
    );
  }
  const custom = types.map((type): Choice => ({
    id: `type:${type.id}`,
    label: type.label,
    group: t("customNode.library"),
    seed: { type: "custom", typeId: type.id },
    icon: kind === "architecture" ? defaultPreset(kind, type.preset) : undefined,
    preview:
      kind === "flowchart"
        ? SHAPE_PREVIEW[defaultCustomShape(type)]
        : kind === "state" && type.preset?.kind === "state" && type.preset.value === "start"
          ? SHAPE_PREVIEW.circle
          : kind === "state" && type.preset?.kind === "state" && type.preset.value === "end"
            ? SHAPE_PREVIEW.doublecircle
            : SHAPE_PREVIEW[defaultNativeOutline(type)],
  }));
  const matches = (value: string) => q.split(/\s+/).every((term) => value.includes(term));
  const choices = blocked
    ? []
    : [...native, ...custom].filter(({ label, alias }) =>
        matches(`${label} ${alias ?? ""}`.toLowerCase()),
      );
  if (iconKind && !blocked) {
    const local = [
      ...COMMON_ICONS,
      ...Object.keys(iconLibrary).map((name) => `custom:${name}`),
    ];
    const localMatch = local.filter((icon) => matches(icon.toLowerCase())).slice(0, 30);
    const incoming = q && results?.query === q ? results.icons : [];
    for (const icon of new Set([...localMatch, ...incoming])) {
      choices.push({
        id: `icon:${icon}`,
        label: plainName(icon),
        seed: paletteIconSeed(iconKind, icon),
        icon,
        group: icon.split(":")[0],
      });
    }
  }

  const active = Math.min(wanted, Math.max(0, choices.length - 1));
  const activeId = choices[active] ? `${listId}-${active}` : undefined;
  useEffect(() => {
    list.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView?.({ block: "nearest" });
  }, [activeId]);

  return (
    <Modal title={t("cadence.pickerTitle")} onClose={onClose} className="cadence-node-picker">
      <input
        type="text"
        className="command-input"
        role="combobox"
        aria-expanded="true"
        aria-autocomplete="list"
        aria-controls={listId}
        aria-activedescendant={activeId}
        aria-describedby={hintId}
        aria-label={t("cadence.pickerSearch")}
        placeholder={t("cadence.pickerSearch")}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setWanted(0);
        }}
        onKeyDownCapture={(event) => {
          // Let the IME commit/cancel composition, not insert a node or close the picker.
          if (event.nativeEvent.isComposing || event.keyCode === 229) event.stopPropagation();
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            event.stopPropagation();
          }
          if (choices.length === 0) return;
          if (event.key === "ArrowDown") setWanted((active + 1) % choices.length);
          if (event.key === "ArrowUp")
            setWanted((active - 1 + choices.length) % choices.length);
          if (event.key === "Enter" && !event.repeat) {
            const choice = choices[active];
            onChoose(choice.seed, choice.label);
          }
        }}
      />
      <div
        className="command-list"
        ref={list}
        id={listId}
        role="listbox"
        aria-label={t("cadence.pickerTitle")}
      >
        {choices.map((choice, index) => (
          <div
            id={`${listId}-${index}`}
            className={`command-row${active === index ? " active" : ""}`}
            key={choice.id}
            role="option"
            tabIndex={-1}
            aria-selected={active === index}
            onMouseDown={(event) => event.preventDefault()}
            onMouseMove={() => setWanted(index)}
            onClick={() => onChoose(choice.seed, choice.label)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                if (!event.repeat) onChoose(choice.seed, choice.label);
              }
            }}
          >
            <span className="cadence-picker-label">
              <span className="cadence-picker-glyph" aria-hidden="true">
                {choice.icon ? (
                  <IconView name={choice.icon} size={21} />
                ) : choice.preview ? (
                  <svg
                    className="cadence-picker-outline"
                    viewBox="0 0 48 24"
                    width="25"
                    height="16"
                  >
                    <path d={choice.preview} />
                  </svg>
                ) : (
                  <span className="junction-preview" />
                )}
              </span>
              {choice.label}
            </span>
            {choice.group && <small>{choice.group}</small>}
          </div>
        ))}
      </div>
      {choices.length === 0 && (
        <p role="status" className="palette-hint command-empty">
          {iconKind && !blocked && q && results?.query !== q
            ? t("cadence.pickerSearching")
            : t("palette.commandEmpty")}
        </p>
      )}
      <p id={hintId} className="palette-hint cadence-picker-hint">
        {t("cadence.pickerHint")}
      </p>
      <div className="modal-actions">
        <button type="button" onClick={onClose}>
          {t("common.cancel")}
        </button>
      </div>
    </Modal>
  );
}
