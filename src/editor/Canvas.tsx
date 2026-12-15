import { memo, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { Block } from "@/lib/model";
import { Element, SiteView, widthStyle } from "@/components/Site";
import { useEditor } from "./context";
const edit = (n: Block) => <Editable key={n.id} n={n} />;
const Editable = memo(function Editable({ n }: { n: Block }) {
  const selected = useEditor((s) => s.selected === n.id),
    hover = useEditor((s) => s.hover === n.id),
    ui = useEditor((s) => s.ui),
    update = useEditor((s) => s.update);
  const { setNodeRef, isOver } = useDroppable({
    id: "canvas" + n.id,
    data: { id: n.id },
  });
  const [typing, type] = useState(false);
  const inline = typing ? (
    <span
      className="inlineEdit"
      contentEditable
      suppressContentEditableWarning
      ref={(el) => {
        if (el) {
          el.focus();
          window.getSelection()?.selectAllChildren(el);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      onBlur={(e) => {
        const t = e.currentTarget.innerText;
        update(n.id, (d) => {
          d.props.text = t;
        });
        type(false);
      }}
    >
      {n.props.text}
    </span>
  ) : undefined;
  return (
    <div
      ref={setNodeRef}
      data-block={n.id}
      style={widthStyle(n)}
      className={
        "editable sized " +
        (isOver ? "over" : selected ? "selected" : hover ? "hovered" : "")
      }
      onPointerOver={(e) => {
        e.stopPropagation();
        ui({ hover: n.id });
      }}
      onPointerLeave={() => ui({ hover: "" })}
      onClick={(e) => {
        e.stopPropagation();
        if (!typing) e.preventDefault();
        const item = (e.target as HTMLElement).closest<HTMLElement>(
          "[data-menu-index]",
        );
        ui({
          selected: n.id,
          navRequest: item
            ? { id: n.id, index: Number(item.dataset.menuIndex) }
            : undefined,
        });
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        if (
          !(e.target as HTMLElement).closest("[data-menu-index]") &&
          n.props.text !== undefined
        )
          type(true);
      }}
    >
      <Element n={n} edit={edit} inline={inline} />
      {selected && (
        <>
          <i />
          <i />
          <i />
          <i />
        </>
      )}
    </div>
  );
});
export function Canvas({ preview }: { preview: boolean }) {
  const nodes = useEditor((s) => s.pages[s.page].nodes);
  const { setNodeRef, isOver } = useDroppable({ id: "end", data: { id: "" } });
  return (
    <div ref={setNodeRef} className={isOver ? "over" : ""}>
      <SiteView nodes={nodes} edit={preview ? undefined : edit} />
      {!preview && !nodes.length && (
        <div className="empty">
          Add a component from Insert or generate a page with AI.
        </div>
      )}
    </div>
  );
}
