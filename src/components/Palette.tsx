import { CustomNodePalette } from "./CustomNodePalette";
import { useEffect, useState } from "react";
import { useGraphStore } from "../store";
import { ImportIcon } from "./ImportIcon";
import { useIconPrefs } from "../iconPrefs";
import type { NodeSeed } from "../model/types";
import { GROUP_ITEM, paletteIconSeed, paletteItems, type Item } from "./paletteCatalogue";
import { BUILTIN_ICON_NAMES, ICON_COLLECTIONS, iconsByPrefix, searchIcons } from "../icons";
import { useAddNodeAtCenter } from "../placement";
import { COMMON_ICONS } from "../iconSuggestions";
import { useIconPack } from "../iconPack";
import { plainName, VENDORS, VENDOR_LABELS } from "../model/iconRole";
import { useT } from "../i18n";
import { IconView } from "./ArchView";
import { setCarriedIcons } from "../icons";

/** Draggable icon cell with a favorite toggle. */
function IconCell({
  name,
  onShow,
  onRemove,
}: {
  name: string;
  onShow?: (name: string | null) => void;
  /** Offered on an imported icon the diagram does not use: drop it from this browser. */
  onRemove?: () => void;
}) {
  const favorites = useIconPrefs((s) => s.favorites);
  const toggleFavorite = useIconPrefs((s) => s.toggleFavorite);
  const addAtCenter = useAddNodeAtCenter();
  const t = useT();
  const fav = favorites.includes(name);
  // A virtual network is a thing you put things inside; a function app is a
  // thing you put in one. Adding both as the same box made the containers
  // useless — you cannot draw a topology if the VNet cannot hold the subnet.
  // In a flowchart every icon is a picture, so none of them is a container.
  const flowchart = useGraphStore((s) => s.kind === "flowchart");
  const seed = paletteIconSeed(flowchart ? "flowchart" : "architecture", name);
  const container = seed.type === "group";
  return (
    // The cell stays a plain container so the icon and the favourite toggle
    // can each be their own button — nesting them would be invalid.
    <div
      className="icon-cell"
      draggable
      onMouseEnter={() => onShow?.(name)}
      onMouseLeave={() => onShow?.(null)}
      onFocus={() => onShow?.(name)}
      onBlur={() => onShow?.(null)}
      onDragStart={(e) => {
        e.dataTransfer.setData("application/x-graph-node", JSON.stringify(seed));
      }}
    >
      <button
        type="button"
        className={`icon-add${container ? " container" : ""}`}
        title={container ? t("palette.addGroup", { name }) : t("palette.add", { name })}
        onClick={() => addAtCenter(seed)}
      >
        <IconView name={name} size={26} />
      </button>
      <button
        className={`star${fav ? " active" : ""}`}
        title={fav ? t("palette.removeFavorite") : t("palette.addFavorite")}
        aria-pressed={fav}
        onClick={(e) => {
          e.stopPropagation();
          toggleFavorite(name);
        }}
      >
        <span aria-hidden="true">{fav ? "★" : "☆"}</span>
      </button>
      {onRemove && (
        <button
          className="remove"
          title={t("palette.removeImported", { name })}
          aria-label={t("palette.removeImported", { name })}
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
        >
          <span aria-hidden="true">×</span>
        </button>
      )}
    </div>
  );
}

function PaletteItem({ item }: { item: Item }) {
  const addAtCenter = useAddNodeAtCenter();
  const t = useT();
  const label = t(item.labelKey);
  return (
    // A button, not a div: dragging is the pointer shortcut, but activating
    // it with Enter or Space has to work too.
    <button
      type="button"
      className="palette-item"
      title={t("palette.add", { name: label })}
      draggable
      onClick={() => addAtCenter(item.seed)}
      onDragStart={(e) => {
        e.dataTransfer.setData("application/x-graph-node", JSON.stringify(item.seed));
        e.dataTransfer.effectAllowed = "move";
      }}
    >
      <svg width={48} height={24} viewBox="0 0 48 24" aria-hidden="true">
        <path d={item.preview} className="palette-shape" />
      </svg>
      <span>{label}</span>
    </button>
  );
}

interface IconCategory {
  label: string;
  prefixes: string[];
  /** Restrict the category to specific collections (default: all). */
  collections?: string[];
  /**
   * Prefixes for one collection in place of `prefixes`. Azure needs it: all of
   * Microsoft's own set belongs, which is an empty prefix — and an empty
   * prefix anywhere else is every icon in that collection, which is how the
   * Azure chip came to show Adobe, Airbnb and Amazon.
   */
  byCollection?: Record<string, string[]>;
}

const ICON_CATEGORIES: IconCategory[] = [
  { label: "AWS", prefixes: ["aws"] },
  { label: "Google", prefixes: ["google", "gcp", "firebase"] },
  {
    label: "Azure",
    // Microsoft's own set first — it is the one that has a VNet in it — with
    // the brand logos behind it for anything it does not cover.
    prefixes: ["azure", "microsoft"],
    byCollection: { azure: [""] },
    collections: ["azure", "logos", "devicon", "simple-icons"],
  },
  {
    label: "Generic",
    collections: ["carbon", "tabler"],
    prefixes: [
      "bare-metal-server",
      "load-balancer",
      "firewall",
      "gateway",
      "server",
      "data-base",
      "database",
      "user-multiple",
      "user",
      "devices",
      "mobile",
      "browser",
      "network",
      "queue",
      "api",
      "cloud",
      "shield",
      "mail",
      "lock",
      "world",
      "router",
    ],
  },
  {
    label: "Data",
    prefixes: [
      "postgresql",
      "mysql",
      "mariadb",
      "mongodb",
      "redis",
      "elastic",
      "kafka",
      "rabbitmq",
      "cassandra",
      "snowflake",
      "sqlite",
      "clickhouse",
      "influxdb",
      "neo4j",
    ],
  },
  {
    label: "DevOps",
    prefixes: [
      "kubernetes",
      "docker",
      "terraform",
      "ansible",
      "jenkins",
      "github",
      "gitlab",
      "argo",
      "prometheus",
      "grafana",
      "nginx",
      "helm",
      "vault",
      "consul",
      "istio",
    ],
  },
];

/**
 * The vendor icons: the ones this diagram carries, the recent and favourite
 * ones, and the search over the bundled collections. Shared by architecture,
 * where an icon is a service, and flowchart, where it is a picture with its
 * name under it — the cloud diagrams drawn as flowcharts, and every one
 * imported from draw.io, are made of exactly these.
 */
function VendorIcons() {
  const [query, setQuery] = useState("");
  /** The icon under the pointer or the focus, named under the search. */
  const [shown, setShown] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [results, setResults] = useState<string[]>([]);

  useEffect(() => {
    let alive = true;
    const q = query.trim();
    const t = setTimeout(() => {
      if (!alive) return;
      if (!q && !category) {
        setResults([]);
        return;
      }
      const fetch = q
        ? searchIcons(q)
        : (async () => {
            const cat = ICON_CATEGORIES.find((c) => c.label === category)!;
            const out: string[] = [];
            for (const collection of cat.collections ?? ICON_COLLECTIONS) {
              const prefixes = cat.byCollection?.[collection] ?? cat.prefixes;
              out.push(...(await iconsByPrefix(collection, prefixes, 48)));
              if (out.length >= 144) break;
            }
            return out.slice(0, 144);
          })();
      void fetch.then((r) => {
        if (alive) setResults(r);
      });
    }, 200);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [query, category]);

  const t = useT();
  const icons = query.trim() || category ? results : COMMON_ICONS;
  const favorites = useIconPrefs((s) => s.favorites);
  const recents = useIconPrefs((s) => s.recents);
  const carried = Object.keys(useGraphStore((s) => s.iconLibrary))
    .sort()
    .map((n) => `custom:${n}`);
  const pinned = [...favorites, ...recents.filter((r) => !favorites.includes(r))];
  const vendorOf = useIconPack((s) => s.vendors);

  // The imported icons this diagram actually uses. The library above is
  // every icon this browser has kept, from every diagram ever opened in it,
  // and all of it used to be filed under "In this diagram": a flowchart with
  // no icons at all listed eight Azure ones. A string, so a drag — which
  // changes the nodes every frame — does not redraw the palette with it.
  const usedKey = useGraphStore((s) =>
    s.nodes
      .map((n) => (n.data as { icon?: string }).icon)
      .filter((i): i is string => typeof i === "string" && i.startsWith("custom:"))
      .sort()
      .join("|"),
  );
  const used = new Set(usedKey ? usedKey.split("|") : []);
  const inDiagram = carried.filter((ref) => used.has(ref));
  const imported = carried.filter((ref) => !used.has(ref));

  // Six hundred imported icons in one strip is a wall, and Azure's next to
  // Amazon's is a wall you cannot read. Filed by whoever published them, in
  // the order the vendors are listed, with anything unattributed last.
  const byVendor = VENDORS.map((vendor) => ({
    vendor,
    icons: imported.filter((ref) => (vendorOf[plainName(ref)] ?? "other") === vendor),
  })).filter((section) => section.icons.length > 0);

  /**
   * Forget an imported icon. Only one the diagram does not use — removing a
   * picture out from under its own boxes would leave them drawing the
   * fallback — and only from this browser: a file that carries it keeps it.
   */
  const removeImported = (ref: string) => {
    const key = plainName(ref);
    // Its name is showing under the search: it was under the pointer.
    setShown(null);
    useIconPack.getState().remove(key);
    useIconPrefs.getState().forget(ref);
    const library = { ...useGraphStore.getState().iconLibrary };
    delete library[key];
    useGraphStore.setState({ iconLibrary: library });
    setCarriedIcons(library);
  };

  return (
    <>
      {/* Imported icons. They are in no bundled collection, so without a
          place of their own the only way back to one was to remember its
          name — and filed by vendor, because a pack is hundreds of them. */}
      {inDiagram.length > 0 && (
        <div>
          <div className="panel-title">{t("palette.sectionCarried")}</div>
          <div className="icon-grid pinned">
            {inDiagram.map((name) => (
              <IconCell key={name} name={name} onShow={setShown} />
            ))}
          </div>
        </div>
      )}
      {byVendor.map(({ vendor, icons }) => (
        <div key={vendor}>
          <div className="panel-title">
            {VENDOR_LABELS[vendor] || t("palette.sectionImported")}
          </div>
          <div className="icon-grid pinned">
            {icons.map((name) => (
              <IconCell
                key={name}
                name={name}
                onShow={setShown}
                onRemove={() => removeImported(name)}
              />
            ))}
          </div>
        </div>
      ))}
      {pinned.length > 0 && (
        <>
          <div className="panel-title">{t("palette.sectionPinned")}</div>
          <div className="icon-grid pinned">
            {pinned.map((name) => (
              <IconCell key={name} name={name} onShow={setShown} />
            ))}
          </div>
        </>
      )}
      <div className="panel-title">{t("palette.sectionVendor")}</div>
      <div className={`icon-search-wrap${query ? " has-query" : ""}`}>
        <svg className="icon-search-glass" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="7" cy="7" r="4.5" />
          <path d="M10.5 10.5 14 14" />
        </svg>
        <input
          className="icon-search"
          placeholder={t("palette.searchIcons")}
          aria-label={t("palette.search")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button
            type="button"
            className="icon-search-clear"
            aria-label={t("palette.clearSearch")}
            title={t("palette.clearSearch")}
            onClick={() => setQuery("")}
          >
            <span aria-hidden="true">×</span>
          </button>
        )}
      </div>
      <div className="chip-row">
        {ICON_CATEGORIES.map((c) => (
          <button
            key={c.label}
            className={`chip${category === c.label && !query.trim() ? " active" : ""}`}
            onClick={() => {
              setQuery("");
              setCategory(category === c.label ? null : c.label);
            }}
          >
            {c.label}
          </button>
        ))}
      </div>
      {/* The name of the icon pointed at: the pictures alone do not say which
          of three blue clouds is which, and a tooltip takes a while. */}
      <div className="icon-readout-line" aria-hidden="true">
        {shown ?? "\u00a0"}
      </div>
      <div className="icon-grid">
        {icons.map((name) => (
          <IconCell key={name} name={name} onShow={setShown} />
        ))}
        {query.trim() && icons.length === 0 && (
          <div className="palette-hint">{t("palette.noIcons")}</div>
        )}
      </div>
      {/* Last, for the icon none of the bundled sets has. */}
      <div className="icon-import">
        <ImportIcon />
      </div>
    </>
  );
}

function ArchPalette() {
  const t = useT();
  return (
    <aside className="palette palette-arch" aria-label={t("palette.architecture")}>
      <CustomNodePalette />
      <div className="panel-title">{t("palette.sectionBase")}</div>
      <div className="palette-grid">
        {BUILTIN_ICON_NAMES.map((name) => (
          <div
            key={name}
            className="palette-item"
            title={name}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(
                "application/x-graph-node",
                JSON.stringify({ type: "service", icon: name } satisfies NodeSeed),
              );
            }}
          >
            <span className="palette-icon-slot">
              <IconView name={name} size={22} />
            </span>
            <span>{name}</span>
          </div>
        ))}
        <div
          className="palette-item"
          title="junction"
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData(
              "application/x-graph-node",
              JSON.stringify({ type: "junction" } satisfies NodeSeed),
            );
          }}
        >
          <span className="palette-icon-slot">
            <span className="junction-preview" />
          </span>
          <span>{t("item.junction")}</span>
        </div>
        <PaletteItem item={GROUP_ITEM} />
      </div>
      <VendorIcons />
    </aside>
  );
}

export function Palette() {
  const kind = useGraphStore((s) => s.kind);
  const unsupported = useGraphStore((s) => s.unsupported);
  const t = useT();

  if (unsupported) {
    // Offering shapes here would imply an editing path that does not exist.
    return (
      <aside className="palette" aria-label={t("palette.shapes")}>
        <div className="panel-title">{t("palette.sectionShapes")}</div>
        <div className="palette-hint">{t("unsupported.paletteHint")}</div>
      </aside>
    );
  }

  if (kind === "architecture") return <ArchPalette />;

  const items = paletteItems(kind);

  return (
    <aside
      className={`palette${kind === "flowchart" ? " palette-arch" : ""}`}
      aria-label={t("palette.shapes")}
    >
      <CustomNodePalette />
      <div className="panel-title">{t("palette.sectionShapes")}</div>
      <div className="palette-hint">{t("palette.hint")}</div>
      <div className="palette-grid">
        {items.map((item) => (
          <PaletteItem key={item.labelKey} item={item} />
        ))}
      </div>
      {kind === "flowchart" && (
        <div className="palette-divided">
          <VendorIcons />
        </div>
      )}
    </aside>
  );
}
