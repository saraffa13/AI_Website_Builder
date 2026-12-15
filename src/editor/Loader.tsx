"use client";
import dynamic from "next/dynamic";
const Editor = dynamic(() => import("./Editor"), {
  ssr: false,
  loading: () => (
    <div className="skeleton animate-pulse" role="status">
      Opening editor…
    </div>
  ),
});
export default Editor;
