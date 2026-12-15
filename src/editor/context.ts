import { createContext, useContext } from "react";
import { useStore } from "zustand";
import { Store } from "./store";
export const EditorContext = createContext<Store | null>(null);
export function useEditor<T>(select: (s: ReturnType<Store["getState"]>) => T) {
  return useStore(useContext(EditorContext)!, select);
}
