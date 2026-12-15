import { useEffect, useState, useCallback, useRef } from "react";
import { Project } from "@/lib/model";
import { change } from "@/server/actions";
import { Store } from "./store";
export function useSave(store: Store, p: Project) {
  const [status, set] = useState("Saved"),
    [publication, show] = useState({
      published_at: p.published_at,
      version: p.version,
    });
  const revision = useRef(p.revision),
    saved = useRef(0),
    queue = useRef(Promise.resolve(true));
  const flush = useCallback(
    (action?: "publish" | "unpublish") => {
      queue.current = queue.current.then(async () => {
        try {
          while (saved.current !== store.getState().sequence) {
            const { pages, sequence } = store.getState();
            set("Saving…");
            const r = await change(p.id, revision.current, "save", pages);
            if (r.revision === undefined) {
              set(r.error!);
              return false;
            }
            revision.current = r.revision;
            saved.current = sequence;
          }
          if (action) {
            const r = await change(p.id, revision.current, action);
            if (r.revision === undefined) {
              set(r.error!);
              return false;
            }
            revision.current = r.revision;
            show({ published_at: r.published_at!, version: r.version! });
          }
          set("Saved");
          return true;
        } catch {
          set("Offline. Retry save.");
          return false;
        }
      });
      return queue.current;
    },
    [store, p.id],
  );
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const unsub = store.subscribe((s, last) => {
      if (s.sequence !== last.sequence) {
        set("Unsaved");
        clearTimeout(timer);
        timer = setTimeout(() => flush(), 600);
      }
    });
    const guard = (e: BeforeUnloadEvent) => {
      if (saved.current !== store.getState().sequence) e.preventDefault();
    };
    window.addEventListener("beforeunload", guard);
    return () => {
      clearTimeout(timer);
      unsub();
      window.removeEventListener("beforeunload", guard);
    };
  }, [store, flush]);
  return { status, publication, flush };
}
