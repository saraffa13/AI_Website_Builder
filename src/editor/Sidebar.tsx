import { useState, useEffect } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import {
  Layers,
  Plus,
  Images,
  Home,
  File,
  ChevronDown,
  ChevronRight,
  PanelTop,
  Frame,
  Type,
  AlignLeft,
  MousePointer2,
  ImageIcon,
  LayoutGrid,
  Rows3,
  Box,
  EyeOff,
  Eye,
  Upload,
  Bookmark,
  Trash2,
  LogOut,
} from "lucide-react";
import { Icon, Modal, Theme } from "@/components/ui";
import { Block, Kind, kinds, make, fresh, accepts, anchor } from "@/lib/model";
import { useEditor } from "./context";
import { locate } from "./store";
import { upload, media } from "@/server/assets";
import { logout } from "@/server/actions";
export function glyph(k: Kind) {
  return (
    (
      {
        Navbar: PanelTop,
        Hero: Frame,
        Heading: Type,
        Paragraph: AlignLeft,
        Button: MousePointer2,
        Image: ImageIcon,
        Grid: LayoutGrid,
        Section: Rows3,
        Container: Box,
        Footer: PanelTop,
      } as Partial<Record<Kind, typeof Box>>
    )[k] || Box
  );
}
function LibraryItem({ kind, block }: { kind: Kind; block?: Block }) {
  const insert = useEditor((s) => s.insert),
    selected = useEditor(
      (s) => locate(s.pages[s.page].nodes, s.selected)?.node,
    );
  const { attributes, listeners, setNodeRef } = useDraggable({
    id: "new" + (block?.id || kind),
    data: { kind, block },
  });
  const Glyph = glyph(kind);
  return (
    <button
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={() =>
        insert(
          block ? fresh(block) : make(kind),
          selected?.id,
          !!selected && accepts(selected.type),
        )
      }
    >
      <Glyph />
      {block?.name || kind}
    </button>
  );
}
function Layer({ n, depth = 0 }: { n: Block; depth?: number }) {
  const [open, toggle] = useState(n.type === "Hero");
  const ui = useEditor((s) => s.ui),
    update = useEditor((s) => s.update),
    active = useEditor((s) => s.selected === n.id),
    hover = useEditor((s) => s.hover === n.id);
  const { attributes, listeners, setNodeRef } = useDraggable({
    id: n.id,
    data: { id: n.id },
  });
  const drop = useDroppable({ id: "layer" + n.id, data: { id: n.id } });
  const Glyph = glyph(n.type);
  return (
    <>
      <div
        ref={drop.setNodeRef}
        style={{ paddingLeft: depth * 15 + 5 }}
        className={
          "layer " +
          (active ? "active" : drop.isOver ? "over" : hover ? "hoveredRow" : "")
        }
        onMouseEnter={() => ui({ hover: n.id })}
        onMouseLeave={() => ui({ hover: "" })}
      >
        {n.children.length ? (
          <Icon label={"Toggle " + n.name} onClick={() => toggle(!open)}>
            {open ? <ChevronDown /> : <ChevronRight />}
          </Icon>
        ) : (
          <span style={{ width: 20 }} />
        )}
        <button
          className="grow"
          ref={setNodeRef}
          {...attributes}
          {...listeners}
          onClick={() => {
            ui({ selected: n.id });
            document
              .querySelector('[data-block="' + n.id + '"]')
              ?.scrollIntoView({ block: "nearest" });
          }}
        >
          <Glyph />
          <span>{n.name}</span>
        </button>
        <Icon
          className={active || n.desktop.hidden ? "" : "onHover"}
          label="Toggle visibility"
          onClick={() =>
            update(n.id, (d) => {
              d.desktop.hidden = !d.desktop.hidden;
            })
          }
        >
          {n.desktop.hidden ? <EyeOff /> : <Eye />}
        </Icon>
      </div>
      {open &&
        n.children.map((c) => <Layer n={c} depth={depth + 1} key={c.id} />)}
    </>
  );
}
export function Sidebar({
  id,
  blocks,
  saveBlock,
}: {
  id: string;
  blocks: Block[];
  saveBlock: () => void;
}) {
  const [tab, set] = useState("Layers"),
    [add, ask] = useState(false),
    [assets, list] = useState<string[]>([]),
    [error, msg] = useState("");
  const pages = useEditor((s) => s.pages),
    page = useEditor((s) => s.page),
    ui = useEditor((s) => s.ui),
    edit = useEditor((s) => s.edit),
    insert = useEditor((s) => s.insert),
    update = useEditor((s) => s.update),
    selected = useEditor((s) => s.selected);
  useEffect(() => {
    if (tab === "Assets")
      media(id)
        .then(list)
        .catch(() => msg("Could not load images."));
  }, [id, tab]);
  return (
    <aside className="left panel">
      <div className="tabs">
        {[
          ["Insert", Plus],
          ["Layers", Layers],
          ["Assets", Images],
        ].map(([name, G]) => (
          <button
            key={String(name)}
            aria-pressed={tab === name}
            onClick={() => set(String(name))}
          >
            <G />
            {String(name)}
          </button>
        ))}
      </div>
      <div className="scroll grow">
        {tab === "Layers" ? (
          <>
            <div className="group">
              <div className="row">
                <strong className="grow">Pages</strong>
                <Icon label="Add page" onClick={() => ask(true)}>
                  <Plus />
                </Icon>
              </div>
              {pages.map((p, i) => (
                <div className="row" key={p.path}>
                  <button
                    className={"pageItem grow " + (page === i ? "current" : "")}
                    onClick={() => ui({ page: i, selected: "" })}
                  >
                    {i ? <File /> : <Home />}
                    {i ? p.path.slice(1) : "Home"}
                  </button>
                  {i > 0 && (
                    <Icon
                      className="onHover"
                      label="Delete page"
                      onClick={() => {
                        if (confirm("Delete page?")) {
                          ui({ page: 0, selected: "" });
                          edit((_, site) => {
                            site.splice(i, 1);
                          });
                        }
                      }}
                    >
                      <Trash2 />
                    </Icon>
                  )}
                </div>
              ))}
            </div>
            <div className="group">
              <div className="row">
                <strong className="grow">Layers</strong>
                <Icon label="Insert component" onClick={() => set("Insert")}>
                  <Plus />
                </Icon>
              </div>
              {pages[page].nodes.map((n) => (
                <Layer n={n} key={n.id} />
              ))}
            </div>
          </>
        ) : tab === "Insert" ? (
          <div className="group library">
            <strong>Components</strong>
            {kinds.map((k) => (
              <LibraryItem key={k} kind={k} />
            ))}
            <strong>Reusable blocks</strong>
            <button disabled={!selected} onClick={saveBlock}>
              <Bookmark />
              Save selected block
            </button>
            {blocks.map((n) => (
              <LibraryItem key={n.id} kind={n.type} block={n} />
            ))}
          </div>
        ) : (
          <div className="group stack">
            <label className="row">
              <Upload />
              Upload image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 3000000)
                    return msg("Choose an image under 3 MB.");
                  msg("Uploading…");
                  try {
                    const form = new FormData();
                    form.set("file", file);
                    const url = await upload(id, form);
                    list([url, ...assets]);
                    msg("");
                  } catch {
                    msg("Upload failed. Use JPEG, PNG or WebP under 3 MB.");
                  }
                }}
              />
            </label>
            {error}
            <p>
              Choose an image to replace the selected image or insert a new one.
            </p>
            {assets.map((url) => (
              <button
                key={url}
                onClick={() => {
                  const n = locate(pages[page].nodes, selected)?.node;
                  if (n?.props.image !== undefined)
                    update(selected, (d) => {
                      d.props.image = url;
                    });
                  else insert(make("Image", { image: url }));
                }}
              >
                <img src={url} alt="Use uploaded image" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="row panelFoot">
        <Theme />
        <div className="grow" />
        <form action={logout}>
          <button>
            <LogOut />
            Sign out
          </button>
        </form>
      </div>
      {add && (
        <Modal title="New page" close={() => ask(false)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const path =
                "/" + anchor(String(new FormData(e.currentTarget).get("path")));
              if (pages.some((p) => p.path === path) || pages.length >= 20)
                return msg("Choose a unique name. Maximum 20 pages.");
              edit((_, site) => {
                site.push({ path, nodes: [] });
              });
              ui({ page: pages.length, selected: "" });
              ask(false);
              msg("");
            }}
          >
            <input
              required
              name="path"
              placeholder="Page name"
              maxLength={60}
            />
            {error}
            <button className="primary">Add page</button>
          </form>
        </Modal>
      )}
    </aside>
  );
}
