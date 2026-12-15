import {
  ColorField,
  Events,
  LinkField,
  MenuFields,
  WidthField,
} from "./Controls";
import { useEffect, useState, type ReactNode } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Copy,
  Trash2,
  ChevronDown,
  MoveHorizontal,
  MoveVertical,
  Columns2,
  Rows2,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  AlignHorizontalSpaceBetween,
  Minus,
} from "lucide-react";
import { Icon } from "@/components/ui";
import { accepts, Style, Block, navItems } from "@/lib/model";
import { useEditor } from "./context";
import { locate } from "./store";
import { glyph } from "./Sidebar";
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open className="group stack">
      <summary>
        {title}
        <ChevronDown />
      </summary>
      {children}
    </details>
  );
}
export function Inspector() {
  const n = useEditor((s) => locate(s.pages[s.page].nodes, s.selected)?.node),
    update = useEditor((s) => s.update),
    view = useEditor((s) => s.view),
    cmd = useEditor((s) => s.command);
  const [tab, set] = useState("Design");
  const request = useEditor((s) => s.navRequest),
    ui = useEditor((s) => s.ui);
  const [index, select] = useState(0);
  useEffect(() => {
    if (request && request.id === n?.id) {
      set("Content");
      select(request.index);
      ui({ navRequest: undefined });
    }
  }, [request, n?.id, ui]);
  if (!n)
    return (
      <aside className="panel right">
        <div className="group">Select a layer to edit its properties.</div>
      </aside>
    );
  const Glyph = glyph(n.type),
    s = { ...n.desktop, ...(view !== "desktop" ? n.tablet : {}), ...n[view] };
  function patch(values: Style) {
    update(n!.id, (d) => {
      Object.assign(d[view], values);
    });
  }
  function number(
    key: keyof Style,
    label: string,
    icon?: ReactNode,
    defaultValue = 0,
  ) {
    return (
      <label className="field" title={label}>
        {icon || label}
        <input
          type="number"
          aria-label={label}
          min={0}
          max={2000}
          value={Number(s[key] ?? defaultValue)}
          onChange={(e) =>
            patch({
              [key]: Math.max(0, Math.min(2000, Number(e.target.value))),
            })
          }
        />
        <small>px</small>
      </label>
    );
  }
  function segments(key: keyof Style, values: string[], icons: ReactNode[]) {
    return (
      <div className="segments">
        {values.map((v, i) => (
          <Icon
            key={v}
            label={v}
            aria-pressed={(s[key] || values[0]) === v}
            onClick={() => patch({ [key]: v })}
          >
            {icons[i]}
          </Icon>
        ))}
      </div>
    );
  }
  function color(
    key: "color" | "background" | "borderColor",
    fallback: string,
  ) {
    return (
      <ColorField
        key={n!.id + view + key}
        label={
          key === "background" ? "Fill" : key === "color" ? "Text" : "Border"
        }
        value={s[key] || fallback}
        change={(v) => patch({ [key]: v })}
      />
    );
  }
  const container = accepts(n.type);
  return (
    <aside className="panel right scroll" key={n.id + tab}>
      <div className="tabs">
        {["Design", "Content", "Events"].map((v) => (
          <button key={v} aria-pressed={v === tab} onClick={() => set(v)}>
            {v}
          </button>
        ))}
      </div>
      <div className="group row">
        <Glyph />
        <strong className="grow">{n.name}</strong>
        <Icon label="Duplicate layer" onClick={() => cmd("duplicate")}>
          <Copy />
        </Icon>
        <Icon label="Delete layer" onClick={() => cmd("delete")}>
          <Trash2 />
        </Icon>
      </div>
      {tab === "Events" ? (
        <Group title="Interactions">
          <Events
            brand={n.type === "Navbar"}
            value={
              n.type === "Button"
                ? { ...n.events, href: n.props.href }
                : (n.events ?? {})
            }
            change={(v) =>
              update(n.id, (d) => {
                if (d.type === "Button" && v.href !== undefined)
                  d.props.href = v.href;
                else d.events = { ...d.events, ...v };
              })
            }
          />
          <p className="eventNote">
            Try links and hover effects in Preview.
            {n.type === "Navbar" ? " Edit individual links in Content." : ""}
          </p>
        </Group>
      ) : tab === "Content" ? (
        <>
          {n.type === "Navbar" && (
            <Group title="Navigation links">
              <MenuFields
                items={navItems(n)}
                index={index}
                select={select}
                change={(items) =>
                  update(n.id, (d) => {
                    d.navigation = items;
                  })
                }
              />
            </Group>
          )}
          <Group title="Properties">
            <label>
              Layer name
              <input
                maxLength={70}
                value={n.name}
                onChange={(e) =>
                  update(n.id, (d) => {
                    d.name = e.target.value;
                  })
                }
              />
            </label>
            {(Object.keys(n.props) as (keyof Block["props"])[])
              .filter((k) => !(k === "detail" && n.type === "Navbar"))
              .map((k) =>
                k === "href" ? (
                  <LinkField
                    key={k}
                    value={n.props.href ?? ""}
                    change={(url) =>
                      update(n.id, (d) => {
                        d.props.href = url;
                      })
                    }
                  />
                ) : (
                  <label key={k}>
                    {k === "text" && n.type === "Image" ? "Alt text" : k}
                    <textarea
                      aria-label={k}
                      value={n.props[k]}
                      onChange={(e) =>
                        update(n.id, (d) => {
                          d.props[k] = e.target.value;
                        })
                      }
                    />
                  </label>
                ),
              )}
          </Group>
        </>
      ) : (
        <>
          {view !== "desktop" && (
            <button
              onClick={() =>
                update(n.id, (d) => {
                  d[view] = {};
                })
              }
            >
              Reset {view} overrides
            </button>
          )}
          {container && (
            <Group title="Layout">
              <WidthField
                width={s.width}
                change={(width) => patch({ width })}
              />
              <div className="line">
                Direction
                {segments(
                  "direction",
                  ["column", "row"],
                  [<ArrowDown />, <ArrowRight />],
                )}
              </div>
              <div className="line">
                Justify
                {segments(
                  "justify",
                  ["start", "center", "end", "space-between"],
                  [
                    <AlignStartVertical />,
                    <AlignCenterVertical />,
                    <AlignEndVertical />,
                    <AlignHorizontalSpaceBetween />,
                  ],
                )}
              </div>
              <div className="line">Gap{number("gap", "Gap", <Rows2 />)}</div>
              <div className="line">
                Min height
                {number("minHeight", "Minimum height", <MoveVertical />)}
              </div>
            </Group>
          )}
          <Group title="Spacing">
            <div className="line">
              Padding
              <div className="row">
                {number("paddingX", "Horizontal padding", <MoveHorizontal />)}
                {number("padding", "Vertical padding", <MoveVertical />)}
              </div>
            </div>
          </Group>
          {n.props.image !== undefined && (
            <Group title={n.type === "Hero" ? "Background" : "Image"}>
              <button className="imagePreview" onClick={() => set("Content")}>
                <img alt="Change image" src={n.props.image} />
                <span>
                  Change image <ArrowUpRight />
                </span>
              </button>
              {n.type === "Hero" && (
                <label className="line">
                  Overlay
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={s.overlay ?? 40}
                    onChange={(e) => patch({ overlay: Number(e.target.value) })}
                  />
                  {s.overlay ?? 40}%
                </label>
              )}
            </Group>
          )}
          {n.type !== "Image" && (
            <Group title="Typography">
              <select
                aria-label="Font family"
                value={s.fontFamily || "Inter"}
                onChange={(e) =>
                  patch({ fontFamily: e.target.value as Style["fontFamily"] })
                }
              >
                {["Inter", "Georgia", "Arial", "monospace"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <div className="row">
                {number(
                  "fontSize",
                  "Font size",
                  <span>Aa</span>,
                  n.type === "Heading" ? 48 : 22,
                )}
                <select
                  aria-label="Font weight"
                  value={s.fontWeight || 400}
                  onChange={(e) =>
                    patch({ fontWeight: Number(e.target.value) })
                  }
                >
                  {["Light", "Regular", "Medium", "Semibold", "Bold"].map(
                    (v, i) => (
                      <option value={300 + i * 100} key={v}>
                        {v}
                      </option>
                    ),
                  )}
                </select>
              </div>
              <div className="line">
                Align
                {segments(
                  "textAlign",
                  ["left", "center", "right"],
                  [<AlignLeft />, <AlignCenter />, <AlignRight />],
                )}
              </div>
              <div className="line">Color{color("color", "#171717")}</div>
            </Group>
          )}
          <Group title="Appearance">
            <div className="line">Fill{color("background", "#ffffff")}</div>
            <div className="line">
              Radius{number("borderRadius", "Radius", <Columns2 />)}
            </div>
            <div className="line">
              Border{number("borderWidth", "Border width", <Minus />)}
            </div>
            {color("borderColor", "#171717")}
          </Group>
        </>
      )}
      <Group title="Arrange">
        <div className="row">
          <button onClick={() => cmd("up")}>
            <ArrowUp />
            Up
          </button>
          <button onClick={() => cmd("down")}>
            <ArrowDown />
            Down
          </button>
          <button onClick={() => cmd("out")}>
            <ArrowLeft />
            Out
          </button>
        </div>
      </Group>
    </aside>
  );
}
