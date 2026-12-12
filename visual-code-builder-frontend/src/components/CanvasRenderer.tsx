import React from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { useEditorStore } from "../store/useEditorStore";
import type { ComponentNode } from "../types/editor";

interface CanvasRendererProps {
  node: ComponentNode;
}

function buildStyle(node: ComponentNode): React.CSSProperties {
  const { props, layout } = node;
  const base: React.CSSProperties = {
    fontSize: props.fontSize ? `${props.fontSize}px` : undefined,
    backgroundColor: props.backgroundColor,
    color: props.color,
    borderRadius:
      props.borderRadius !== undefined ? `${props.borderRadius}px` : undefined,
    padding: layout.padding !== undefined ? `${layout.padding}px` : undefined,
    gap: layout.gap !== undefined ? `${layout.gap}px` : undefined,
  };

  if (layout.mode === "grid") {
    return {
      ...base,
      display: "grid",
      gridTemplateColumns: `repeat(${Math.max(1, layout.columns ?? 2)}, minmax(0, 1fr))`,
    };
  }

  if (layout.mode === "absolute") {
    return {
      ...base,
      position: "absolute",
      left: `${layout.x ?? 0}px`,
      top: `${layout.y ?? 0}px`,
    };
  }

  return {
    ...base,
    display: "flex",
    flexDirection: layout.direction ?? "column",
  };
}

export const CanvasRenderer: React.FC<CanvasRendererProps> = ({ node }) => {
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const isPreview = useEditorStore((s) => s.isPreview);
  const selectNode = useEditorStore((s) => s.selectNode);
  const selectiveDelete = useEditorStore((s) => s.selectiveDelete);
  const runLogicForTrigger = useEditorStore((s) => s.runLogicForTrigger);

  const isRoot = node.id === "root-section";
  const isContainer = node.type === "container" || node.type === "section";
  const isSelected = !isPreview && selectedIds.includes(node.id);
  const style = buildStyle(node);

  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    transform,
    isDragging,
  } = useDraggable({
    id: `node-${node.id}`,
    disabled: isPreview || isRoot,
    data: { source: "canvas", nodeId: node.id },
  });

  const { setNodeRef: setDropNodeRef, isOver: isOverNode } = useDroppable({
    id: `node-${node.id}`,
    disabled: isPreview || isRoot,
  });

  const { setNodeRef: setDropContainerRef, isOver: isOverContainer } =
    useDroppable({
      id: `drop-${node.id}`,
      disabled: isPreview || !isContainer,
    });

  const handleClick = (e: React.MouseEvent) => {
    if (isPreview) return;
    e.stopPropagation();
    selectNode(node.id, { multi: e.shiftKey || e.metaKey || e.ctrlKey });
  };

  const renderInner = () => {
    switch (node.type) {
      case "heading":
        return <h2 style={style}>{node.props.text ?? "Heading"}</h2>;
      case "paragraph":
        return <p style={style}>{node.props.text ?? "Paragraph"}</p>;
      case "text":
        return <span style={style}>{node.props.text ?? "Text"}</span>;
      case "button":
        return (
          <button
            type="button"
            style={style}
            onClick={() => {
              if (isPreview) {
                runLogicForTrigger(node.id, node.props.text);
              }
            }}
            className="w-fit px-4 py-2 font-medium cursor-pointer"
          >
            {node.props.text ?? "Button"}
          </button>
        );
      case "image":
        return (
          <img
            src={node.props.src || "https://placehold.co/400x200"}
            alt={node.props.alt || "Component image"}
            style={{
              borderRadius:
                node.props.borderRadius !== undefined
                  ? `${node.props.borderRadius}px`
                  : undefined,
            }}
            className="max-w-full h-auto object-cover"
          />
        );
      case "input":
        return (
          <input
            type="text"
            placeholder={node.props.placeholder ?? "Type here..."}
            style={style}
            className="border border-slate-300 px-3 py-2 bg-white text-slate-900"
            readOnly={!isPreview}
          />
        );
      case "container":
      case "section":
        return (
          <div
            ref={!isPreview ? setDropContainerRef : undefined}
            style={style}
            className={`min-h-24 w-full transition-colors ${
              !isPreview && isOverContainer
                ? "outline-2 outline-dashed outline-blue-500"
                : ""
            }`}
          >
            {node.children.map((child) => (
              <CanvasRenderer key={child.id} node={child} />
            ))}
          </div>
        );
    }
  };

  if (isPreview) {
    return renderInner();
  }

  const wrapperStyle: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.45 : 1,
  };

  const selectionClasses = isSelected
    ? "ring-2 ring-blue-600 ring-offset-1 relative"
    : isOverNode
      ? "ring-2 ring-emerald-500 relative"
      : "hover:ring-1 hover:ring-blue-400/70 relative";

  const setCombinedRef = (el: HTMLDivElement | null) => {
    setDragRef(el);
    setDropNodeRef(el);
  };

  return (
    <div
      ref={setCombinedRef}
      style={wrapperStyle}
      onClick={handleClick}
      className={`group ${selectionClasses} transition-shadow`}
    >
      {!isRoot && (
        <div className="absolute -top-2.5 right-2 z-10 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          <span
            {...listeners}
            {...attributes}
            onClick={(e) => e.stopPropagation()}
            className="cursor-grab active:cursor-grabbing rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-white shadow"
          >
            Drag
          </span>
          {isSelected && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                selectiveDelete(node.id, "node");
              }}
              className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-medium text-white shadow"
            >
              Delete
            </button>
          )}
        </div>
      )}
      {renderInner()}
    </div>
  );
};
