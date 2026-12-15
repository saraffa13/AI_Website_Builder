import { enablePatches, applyPatches, produceWithPatches, Patch } from "immer";
import { immer } from "zustand/middleware/immer";
import { createStore } from "zustand";
import { accepts, Block, flatten, fresh, Site } from "@/lib/model";
enablePatches();
export function locate(
  nodes: Block[],
  id: string,
): { list: Block[]; index: number; node: Block } | undefined {
  for (let index = 0; index < nodes.length; index++) {
    const node = nodes[index];
    if (node.id === id) return { list: nodes, index, node };
    const found = locate(node.children, id);
    if (found) return found;
  }
}
export function place(
  nodes: Block[],
  source: string | Block,
  target: string,
  where: "inside" | "before" | "after",
) {
  const n = typeof source === "string" ? locate(nodes, source) : undefined;
  const item = typeof source === "string" ? n?.node : source;
  if (!item || flatten([item]).some((x) => x.id === target)) return;
  const to = locate(nodes, target);
  if (target && (!to || (where === "inside" && !accepts(to.node.type)))) return;
  if (n) n.list.splice(n.index, 1);
  if (!to) nodes.push(item);
  else if (where === "inside") to.node.children.push(item);
  else
    to.list.splice(
      to.list.indexOf(to.node) + (where === "after" ? 1 : 0),
      0,
      item,
    );
}
type Step = { forward: Patch[]; back: Patch[] };
export type View = "desktop" | "tablet" | "mobile";
type State = {
  pages: Site;
  page: number;
  selected: string;
  navRequest?: { id: string; index: number };
  hover: string;
  clipboard?: Block;
  view: View;
  past: Step[];
  future: Step[];
  sequence: number;
  ui: (
    values: Partial<
      Pick<
        State,
        "selected" | "hover" | "view" | "page" | "clipboard" | "navRequest"
      >
    >,
  ) => void;
  edit: (fn: (nodes: Block[], site: Site) => void) => void;
  update: (id: string, fn: (n: Block) => void) => void;
  insert: (n: Block, target?: string, inside?: boolean) => void;
  command: (
    action:
      | "undo"
      | "redo"
      | "delete"
      | "duplicate"
      | "copy"
      | "paste"
      | "up"
      | "down"
      | "out",
  ) => void;
};
export function editorStore(pages: Site) {
  return createStore<State>()(
    immer((set, get) => ({
      pages,
      page: 0,
      selected: pages[0].nodes[1]?.id || pages[0].nodes[0]?.id || "",
      hover: "",
      view: "desktop",
      past: [],
      future: [],
      sequence: 0,
      ui: (values) => set(values),
      edit: (fn) => {
        const s = get();
        const [next, forward, back] = produceWithPatches(s.pages, (d) => {
          fn(d[s.page].nodes, d);
        });
        if (forward.length)
          set({
            pages: next,
            past: [...s.past.slice(-79), { forward, back }],
            future: [],
            sequence: s.sequence + 1,
          });
      },
      update: (id, fn) =>
        get().edit((nodes) => {
          const hit = locate(nodes, id);
          if (hit) fn(hit.node);
        }),
      insert: (n, target = "", inside = false) => {
        get().edit((nodes) =>
          place(nodes, n, target, inside ? "inside" : "after"),
        );
        set({ selected: n.id });
      },
      command: (action) => {
        const s = get(),
          id = s.selected;
        if (action === "undo" || action === "redo") {
          const undo = action === "undo",
            from = undo ? "past" : "future",
            to = undo ? "future" : "past";
          const step = s[from].at(-1);
          if (!step) return;
          const pages = applyPatches(s.pages, undo ? step.back : step.forward);
          set({
            pages,
            page: Math.min(s.page, pages.length - 1),
            [from]: s[from].slice(0, -1),
            [to]: [...s[to], step],
            sequence: s.sequence + 1,
          });
          return;
        }
        const node = locate(s.pages[s.page].nodes, id)?.node;
        if (action === "paste" && s.clipboard)
          return s.insert(fresh(s.clipboard), node?.id);
        if (!node) return;
        if (action === "copy") return set({ clipboard: node });
        if (action === "duplicate") return s.insert(fresh(node), id);
        s.edit((nodes) => {
          const hit = locate(nodes, id)!;
          if (action === "delete") hit.list.splice(hit.index, 1);
          if (action === "out") {
            const parent = flatten(nodes).find((n) =>
              n.children.some((c) => c.id === id),
            );
            if (parent) place(nodes, id, parent.id, "after");
          }
          if (action === "up" || action === "down") {
            const next = hit.list[hit.index + (action === "up" ? -1 : 1)];
            if (next)
              place(nodes, id, next.id, action === "up" ? "before" : "after");
          }
        });
        if (action === "delete") set({ selected: "" });
      },
    })),
  );
}
export type Store = ReturnType<typeof editorStore>;
