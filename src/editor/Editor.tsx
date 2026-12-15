"use client";
import { useState, useEffect, useRef } from "react";
import { useStore } from "zustand";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  pointerWithin,
  DragOverlay,
} from "@dnd-kit/core";
import {
  ChevronDown,
  CloudCheck,
  Undo2,
  Redo2,
  Monitor,
  Tablet,
  Smartphone,
  Sparkles,
  Play,
  Globe,
  Minus,
  Plus,
  Maximize,
  Copy,
  ExternalLink,
  X,
  PanelLeft,
  SlidersHorizontal,
} from "lucide-react";
import { Brand, Icon, Modal, Button } from "@/components/ui";
import { accepts, Block, fresh, make, Project } from "@/lib/model";
import { EditorContext } from "./context";
import { editorStore, locate, place, View } from "./store";
import { Sidebar } from "./Sidebar";
import { Inspector } from "./Inspector";
import { Canvas } from "./Canvas";
import { useSave } from "./save";
import { DomainSettings } from "./DomainSettings";
import { generate } from "@/server/ai";
export default function Editor({ p }: { p: Project }) {
  const [store] = useState(() => editorStore(p.pages)),
    [preview, show] = useState(false),
    [dialog, open] = useState(""),
    [busy, wait] = useState(false),
    [error, msg] = useState(""),
    [drag, label] = useState(""),
    [drawer, toggle] = useState(""),
    [factor, zoom] = useState(1),
    [width, resize] = useState(900),
    [blocks, save] = useState<Block[]>([]),
    [prompt, write] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const { status, publication, flush } = useSave(store, p);
  const view = useStore(store, (s) => s.view),
    undo = useStore(store, (s) => !!s.past.length),
    redo = useStore(store, (s) => !!s.future.length),
    path = useStore(store, (s) => s.pages[s.page].path);
  const { ui, command, edit } = store.getState();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );
  useEffect(() => {
    const ro = new ResizeObserver(([entry]) => resize(entry.contentRect.width));
    ro.observe(ref.current!);
    save(JSON.parse(localStorage.getItem("blocks-" + p.id) || "[]"));
    function keys(e: KeyboardEvent) {
      if (e.key === "Escape") {
        show(false);
        toggle("");
      }
      if (
        dialog ||
        preview ||
        (e.target as HTMLElement).closest(
          "input,textarea,select,[contenteditable]",
        )
      )
        return;
      const k = e.key.toLowerCase();
      if (e.metaKey || e.ctrlKey) {
        if (!["z", "y", "s", "d", "c", "v"].includes(k)) return;
        e.preventDefault();
        if (k === "s") void flush();
        else
          command(
            k === "z" && !e.shiftKey
              ? "undo"
              : k === "d"
                ? "duplicate"
                : k === "c"
                  ? "copy"
                  : k === "v"
                    ? "paste"
                    : "redo",
          );
      } else if (k === "delete" || k === "backspace") {
        e.preventDefault();
        command("delete");
      }
    }
    window.addEventListener("keydown", keys);
    return () => {
      ro.disconnect();
      window.removeEventListener("keydown", keys);
    };
  }, [store, command, dialog, preview, p.id, flush]);
  const dimensions = { desktop: 1200, tablet: 768, mobile: 390 };
  const frame = dimensions[view],
    scale =
      Math.max(
        0.1,
        Math.min(1, (width - (preview ? 0 : width < 600 ? 24 : 76)) / frame),
      ) * factor;
  const url =
    typeof window === "undefined" ? "" : location.origin + "/p/" + p.slug;
  function modal(name: string) {
    msg("");
    open(name);
  }
  async function publish(action: "publish" | "unpublish") {
    wait(true);
    msg("");
    const ok = await flush(action);
    if (!ok) msg("Could not publish. Check save status.");
    wait(false);
  }
  return (
    <EditorContext.Provider value={store}>
      <div className={"editor " + (preview ? "preview " : "") + drawer}>
        <header className="toolbar">
          <div className="row start">
            <Brand />
            <span className="divider" />
            <a className="projectName" href="/dashboard">
              {p.name}
              <ChevronDown />
            </a>
            <button
              className={"save " + (status.length > 10 ? "warn" : "")}
              onClick={() => flush()}
              title={status}
            >
              <CloudCheck />
              {status.length > 10 ? "Retry" : status}
            </button>
          </div>
          {status.length > 10 && (
            <button className="saveAlert" role="alert" onClick={() => flush()}>
              {status}
            </button>
          )}
          <div className="devices segments">
            {(
              [
                ["desktop", Monitor],
                ["tablet", Tablet],
                ["mobile", Smartphone],
              ] as const
            ).map(([v, G]) => (
              <Icon
                key={v}
                label={v}
                aria-pressed={view === v}
                onClick={() => {
                  ui({ view: v as View });
                  zoom(1);
                }}
              >
                <G />
              </Icon>
            ))}
          </div>
          <div className="row end">
            {preview ? (
              <button className="primary" onClick={() => show(false)}>
                <X />
                Exit preview
              </button>
            ) : (
              <>
                <Icon
                  label="Undo"
                  disabled={!undo}
                  onClick={() => command("undo")}
                >
                  <Undo2 />
                </Icon>
                <Icon
                  label="Redo"
                  disabled={!redo}
                  onClick={() => command("redo")}
                >
                  <Redo2 />
                </Icon>
                <span className="divider" />
                <button
                  aria-label="AI assistant"
                  className="ai"
                  onClick={() => modal("AI assistant")}
                >
                  <Sparkles />
                  <span>AI</span>
                </button>
                <Icon
                  label="Preview"
                  className="outlineBtn"
                  onClick={() => {
                    show(true);
                    zoom(1);
                  }}
                >
                  <Play />
                </Icon>
                <Button onClick={() => modal("Publish website")}>
                  <Globe />
                  Publish
                </Button>
              </>
            )}
          </div>
        </header>
        <DndContext
          id="editor"
          collisionDetection={pointerWithin}
          sensors={sensors}
          onDragStart={({ active }) =>
            label(active.data.current?.kind || "Move layer")
          }
          onDragCancel={() => label("")}
          onDragEnd={({ active, over }) => {
            label("");
            if (!over) return;
            const data = active.data.current!,
              target = over.data.current!.id;
            const s = store.getState(),
              hit = locate(s.pages[s.page].nodes, target);
            const source = data.kind
              ? data.block
                ? fresh(data.block)
                : make(data.kind)
              : data.id;
            const inside =
              hit &&
              accepts(hit.node.type) &&
              String(over.id).startsWith("canvas");
            const before =
              (active.rect.current.translated?.top || 0) < over.rect.top;
            edit((nodes) =>
              place(
                nodes,
                source,
                target,
                inside ? "inside" : before ? "before" : "after",
              ),
            );
            ui({ selected: typeof source === "string" ? source : source.id });
          }}
        >
          {!preview && (
            <Sidebar
              id={p.id}
              blocks={blocks}
              saveBlock={() => {
                const s = store.getState(),
                  n = locate(s.pages[s.page].nodes, s.selected)?.node;
                if (n) {
                  const next = [...blocks, fresh(n)];
                  save(next);
                  localStorage.setItem("blocks-" + p.id, JSON.stringify(next));
                }
              }}
            />
          )}
          <main
            className="stage"
            ref={ref}
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                ui({ selected: "" });
                toggle("");
              }
            }}
          >
            {!preview && (
              <div className="mobileControls">
                <Icon
                  label="Layers panel"
                  onClick={() =>
                    toggle(drawer === "leftOpen" ? "" : "leftOpen")
                  }
                >
                  <PanelLeft />
                </Icon>
                <Icon
                  label="Design panel"
                  onClick={() =>
                    toggle(drawer === "rightOpen" ? "" : "rightOpen")
                  }
                >
                  <SlidersHorizontal />
                </Icon>
              </div>
            )}
            <div
              className="paper"
              style={{ width: frame, zoom: scale }}
              onClick={(e) => {
                if (!preview) return;
                const a = (e.target as HTMLElement).closest("a");
                const href = a?.getAttribute("href");
                if (
                  a &&
                  href &&
                  !href.startsWith("/") &&
                  !href.startsWith("#") &&
                  /^https?:/i.test(href)
                ) {
                  e.preventDefault();
                  window.open(href, "_blank", "noopener,noreferrer");
                }
                if (href?.startsWith("/")) {
                  const [route, section] = href.split("#");
                  e.preventDefault();
                  const page = store
                    .getState()
                    .pages.findIndex((i) => i.path === route);
                  if (page >= 0) {
                    ui({ page, selected: "" });
                    requestAnimationFrame(() => {
                      if (section)
                        document.getElementById(section)?.scrollIntoView();
                      else ref.current?.scrollTo(0, 0);
                    });
                  }
                }
              }}
            >
              {!preview && (
                <div className="canvasLabel" style={{ zoom: 1 / scale }}>
                  <Monitor />
                  {path === "/" ? "Home" : path.slice(1)}
                  <span className="grow" />
                  {frame} px
                </div>
              )}
              <Canvas preview={preview} />
            </div>
          </main>
          {!preview && (
            <>
              <div className="zoom row">
                <Icon
                  label="Zoom out"
                  onClick={() => zoom(Math.max(0.4, factor - 0.15))}
                >
                  <Minus />
                </Icon>
                <button title="Reset zoom" onClick={() => zoom(1)}>
                  {Math.round(scale * 100)}%
                </button>
                <Icon
                  label="Zoom in"
                  onClick={() => zoom(Math.min(3, factor + 0.15))}
                >
                  <Plus />
                </Icon>
                <span className="divider" />
                <Icon label="Fit canvas" onClick={() => zoom(1)}>
                  <Maximize />
                </Icon>
              </div>
              <Inspector />
            </>
          )}
          <DragOverlay>
            {drag && <div className="drag">{drag}</div>}
          </DragOverlay>
        </DndContext>
        {dialog && (
          <Modal title={dialog} close={() => open("")}>
            {dialog === "Publish website" ? (
              <>
                <p>
                  {publication.published_at
                    ? "Version " +
                      publication.version +
                      " · " +
                      new Date(publication.published_at).toLocaleString()
                    : "Publish a snapshot of all pages. Future edits stay in your draft."}
                </p>
                <div className="row">
                  <input aria-label="Public URL" readOnly value={url} />
                  <Icon
                    label="Copy URL"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(url);
                        msg("Copied");
                      } catch {
                        msg("Select the URL to copy it.");
                      }
                    }}
                  >
                    <Copy />
                  </Icon>
                </div>
                {publication.published_at && (
                  <>
                    <a
                      href={url}
                      className="row"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink />
                      Open live website
                    </a>
                    <button
                      disabled={busy}
                      onClick={() => publish("unpublish")}
                    >
                      Unpublish
                    </button>
                  </>
                )}
                <Button disabled={busy} onClick={() => publish("publish")}>
                  <Globe />
                  {busy
                    ? "Working…"
                    : publication.published_at
                      ? "Republish"
                      : "Publish site"}
                </Button>
                <DomainSettings id={p.id} />
              </>
            ) : (
              <>
                <p>
                  Describe the page you want. Generation replaces the current
                  page and can be undone.
                </p>
                <textarea
                  value={prompt}
                  onChange={(e) => write(e.target.value)}
                  placeholder="A minimal landing page for a design studio…"
                  maxLength={1500}
                />
                <Button
                  disabled={busy || prompt.trim().length < 5}
                  onClick={async () => {
                    wait(true);
                    msg("");
                    try {
                      const result = await generate(prompt);
                      if (result.nodes) {
                        edit((nodes) => {
                          nodes.splice(0, nodes.length, ...result.nodes);
                        });
                        ui({ selected: result.nodes[0].id });
                        open("");
                      } else msg(result.error!);
                    } catch {
                      msg("Generation failed. Please retry.");
                    } finally {
                      wait(false);
                    }
                  }}
                >
                  <Sparkles />
                  {busy ? "Generating…" : "Generate page"}
                </Button>
              </>
            )}
            <span role="status">{error}</span>
          </Modal>
        )}
      </div>
    </EditorContext.Provider>
  );
}
