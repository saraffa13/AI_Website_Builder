import { useState } from "react";
import { Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { destination, effects, Interaction, NavItem, Style } from "@/lib/model";
import { Icon } from "@/components/ui";

export function ColorField({
  label,
  value,
  change,
}: {
  label: string;
  value: string;
  change: (v: string) => void;
}) {
  const [draft, set] = useState<string>();
  function commit(raw: string, finish = false) {
    const hex = raw.trim().replace(/^#/, "");
    if (/^[a-f\d]{6}$/i.test(hex)) change("#" + hex);
    else if (finish && /^[a-f\d]{3}$/i.test(hex))
      change("#" + [...hex].map((x) => x + x).join(""));
    set(finish ? undefined : raw);
  }
  return (
    <div className="field hexField">
      <input
        aria-label={label + " picker"}
        type="color"
        value={value}
        onChange={(e) => change(e.target.value)}
      />
      <input
        aria-label={label + " hex"}
        spellCheck={false}
        value={draft ?? value.toUpperCase()}
        onChange={(e) => commit(e.target.value)}
        onBlur={(e) => commit(e.target.value, true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        aria-invalid={
          draft !== undefined &&
          !/^#?([a-f\d]{3}|[a-f\d]{6})$/i.test(draft.trim())
        }
      />
    </div>
  );
}

export function WidthField({
  width,
  change,
}: {
  width: Style["width"];
  change: (w: Style["width"]) => void;
}) {
  const size = width === "auto" ? undefined : width;
  return (
    <div className="line">
      Width
      <div className="row widthField">
        {size && (
          <input
            aria-label="Width"
            type="number"
            min={1}
            max={size.unit === "%" ? 100 : 5000}
            key={size.unit}
            value={size.value}
            onFocus={(e) => e.target.select()}
            onChange={(e) =>
              change({
                ...size,
                value: Math.max(
                  1,
                  Math.min(
                    size.unit === "%" ? 100 : 5000,
                    Number(e.target.value),
                  ),
                ),
              })
            }
          />
        )}
        <select
          aria-label="Width unit"
          value={size?.unit ?? "auto"}
          onChange={(e) =>
            change(
              e.target.value === "auto"
                ? "auto"
                : e.target.value === "%"
                  ? { unit: "%", value: 100 }
                  : { unit: "px", value: 320 },
            )
          }
        >
          <option value="auto">Auto</option>
          <option>%</option>
          <option>px</option>
        </select>
      </div>
    </div>
  );
}

export function LinkField({
  value,
  change,
  label = "Link",
}: {
  value: string;
  change: (value: string) => void;
  label?: string;
}) {
  const [draft, set] = useState<string>();
  return (
    <label>
      {label}
      <input
        aria-label={label}
        type="text"
        placeholder="https://… or /page or #section"
        value={draft ?? value}
        aria-invalid={draft !== undefined}
        onChange={(e) => {
          const url = e.target.value.trim();
          if (destination.safeParse(url).success) {
            set(undefined);
            change(url);
          } else set(url);
        }}
        onBlur={() => set(undefined)}
      />
      {draft !== undefined && (
        <small role="alert">
          Enter a URL, /page, #section, mailto: or tel: link.
        </small>
      )}
    </label>
  );
}
export function Events({
  value,
  change,
  brand = false,
}: {
  value: Interaction;
  change: (v: Interaction) => void;
  brand?: boolean;
}) {
  return (
    <div className="eventFields">
      <LinkField
        label={brand ? "Logo link" : "Link"}
        value={value.href ?? (brand ? "/" : "")}
        change={(href) => change({ href })}
      />
      <label className="row">
        <input
          type="checkbox"
          checked={!!value.newTab}
          onChange={(e) => change({ newTab: e.target.checked })}
        />
        Open in new tab
      </label>
      <label>
        Hover effect
        <select
          value={value.hover ?? "None"}
          onChange={(e) =>
            change({ hover: e.target.value as Interaction["hover"] })
          }
        >
          {effects.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
export function MenuFields({
  items,
  index,
  select,
  change,
}: {
  items: NavItem[];
  index: number;
  select: (i: number) => void;
  change: (items: NavItem[]) => void;
}) {
  const at = Math.min(index, items.length - 1),
    item = items[at];
  function patch(values: Partial<NavItem>) {
    change(items.map((v, i) => (at === i ? { ...v, ...values } : v)));
  }
  function move(to: number) {
    const next = items.slice();
    next.splice(at, 1);
    next.splice(to, 0, item);
    change(next);
    select(to);
  }
  return (
    <>
      <div className="menuList">
        {items.map((v, i) => (
          <button key={i} aria-pressed={at === i} onClick={() => select(i)}>
            {v.label || "Untitled"}
          </button>
        ))}
        <Icon
          label="Add navigation item"
          disabled={items.length >= 30}
          onClick={() => {
            change([...items, { label: "New link", href: "/", look: "Text" }]);
            select(items.length);
          }}
        >
          <Plus />
        </Icon>
      </div>
      {item && (
        <div className="eventFields" key={at}>
          <label>
            Label
            <input
              value={item.label}
              maxLength={120}
              onChange={(e) => patch({ label: e.target.value })}
            />
          </label>
          <label>
            Button style
            <select
              value={item.look}
              onChange={(e) =>
                patch({ look: e.target.value as NavItem["look"] })
              }
            >
              {["Text", "Outline", "Filled"].map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <Events value={item} change={patch} />
          <div className="row">
            <Icon
              label="Move earlier"
              disabled={!at}
              onClick={() => move(at - 1)}
            >
              <ArrowUp />
            </Icon>
            <Icon
              label="Move later"
              disabled={at === items.length - 1}
              onClick={() => move(at + 1)}
            >
              <ArrowDown />
            </Icon>
            <Icon
              label="Remove navigation item"
              onClick={() => {
                change(items.filter((_, i) => i !== at));
                select(Math.max(0, at - 1));
              }}
            >
              <Trash2 />
              Remove
            </Icon>
          </div>
        </div>
      )}
    </>
  );
}
