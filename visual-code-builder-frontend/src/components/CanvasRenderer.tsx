import React, { useState } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { useEditorStore } from "../store/useEditorStore";
import type { ComponentNode } from "../types/editor";

interface CanvasRendererProps {
  node: ComponentNode;
  isRoot?: boolean;
}

function buildNodeStyle(node: ComponentNode): React.CSSProperties {
  const { props, layout } = node;
  const style: React.CSSProperties = {};

  if (layout.mode === "flex") {
    style.display = "flex";
    style.flexDirection = layout.direction ?? "column";
    if (layout.justifyContent) style.justifyContent = layout.justifyContent;
    if (layout.alignItems) style.alignItems = layout.alignItems;
  } else if (layout.mode === "grid") {
    style.display = "grid";
    style.gridTemplateColumns = `repeat(${Math.max(1, layout.columns ?? 2)}, minmax(0, 1fr))`;
  } else if (layout.mode === "absolute") {
    style.position = "absolute";
    style.left = `${layout.x ?? 0}px`;
    style.top = `${layout.y ?? 0}px`;
  } else {
    style.display = "block";
  }

  if (typeof layout.gap === "number") style.gap = layout.gap;
  if (typeof layout.padding === "number") style.padding = layout.padding;

  if (props.backgroundColor) style.backgroundColor = props.backgroundColor;
  if (props.color) style.color = props.color;
  if (typeof props.fontSize === "number") style.fontSize = props.fontSize;
  if (typeof props.borderRadius === "number") {
    style.borderRadius = props.borderRadius;
  }

  return style;
}

export const CanvasRenderer: React.FC<CanvasRendererProps> = ({
  node,
  isRoot = false,
}) => {
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const isPreview = useEditorStore((s) => s.isPreview);
  const selectNode = useEditorStore((s) => s.selectNode);
  const [inputValue, setInputValue] = useState("");

  const isSelected = !isPreview && selectedIds.includes(node.id);
  const isContainer = node.type === "section" || node.type === "container";

  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: `drop-${node.id}`,
    disabled: isPreview || !isContainer,
  });

  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    isDragging,
  } = useDraggable({
    id: `drag-${node.id}`,
    disabled: isPreview || isRoot,
    data: {
      source: "canvas",
      nodeId: node.id,
    },
  });

  const style = buildNodeStyle(node);
  const selectionRing = isSelected
    ? "ring-2 ring-blue-500 ring-offset-1"
    : !isPreview
      ? "hover:ring-1 hover:ring-blue-300"
      : "";

  const dropHighlight =
    !isPreview && isContainer && isOver
      ? "outline-2 outline-dashed outline-blue-600 bg-blue-50/40"
      : "";

  const dragOpacity = isDragging ? "opacity-50" : "";

  const handleSelect = (e: React.MouseEvent) => {
    if (isPreview) return;
    e.stopPropagation();
    selectNode(node.id, { multi: e.shiftKey || e.metaKey || e.ctrlKey });
  };

  const setCombinedRef = (el: HTMLElement | null) => {
    if (isContainer) setDropRef(el);
    if (!isRoot) setDragRef(el);
  };

  const dragProps =
    !isPreview && !isRoot ? { ...attributes, ...listeners } : {};

  if (node.type === "section") {
    return (
      <section
        ref={setCombinedRef}
        data-node-id={node.id}
        style={style}
        onClick={handleSelect}
        {...dragProps}
        className={`relative min-h-24 transition ${selectionRing} ${dropHighlight} ${dragOpacity}`}
      >
        {node.children.length === 0 && !isPreview && (
          <div className="rounded border border-dashed border-slate-300 px-3 py-4 text-center text-xs text-slate-400">
            Drop components inside this section
          </div>
        )}
        {node.children.map((child) => (
          <CanvasRenderer key={child.id} node={child} />
        ))}
      </section>
    );
  }

  if (node.type === "container") {
    return (
      <div
        ref={setCombinedRef}
        data-node-id={node.id}
        style={style}
        onClick={handleSelect}
        {...dragProps}
        className={`relative min-h-16 transition ${selectionRing} ${dropHighlight} ${dragOpacity}`}
      >
        {node.children.length === 0 && !isPreview && (
          <div className="rounded border border-dashed border-slate-300 px-2.5 py-3 text-center text-[11px] text-slate-400">
            Drop inside container
          </div>
        )}
        {node.children.map((child) => (
          <CanvasRenderer key={child.id} node={child} />
        ))}
      </div>
    );
  }

  if (node.type === "heading") {
    return (
      <h2
        ref={setCombinedRef}
        data-node-id={node.id}
        style={style}
        onClick={handleSelect}
        {...dragProps}
        className={`cursor-pointer transition ${selectionRing} ${dragOpacity}`}
      >
        {node.props.text ?? "Heading"}
      </h2>
    );
  }

  if (node.type === "paragraph") {
    return (
      <p
        ref={setCombinedRef}
        data-node-id={node.id}
        style={style}
        onClick={handleSelect}
        {...dragProps}
        className={`cursor-pointer transition ${selectionRing} ${dragOpacity}`}
      >
        {node.props.text ?? ""}
      </p>
    );
  }

  if (node.type === "text") {
    return (
      <span
        ref={setCombinedRef}
        data-node-id={node.id}
        style={style}
        onClick={handleSelect}
        {...dragProps}
        className={`cursor-pointer transition ${selectionRing} ${dragOpacity}`}
      >
        {node.props.text ?? ""}
      </span>
    );
  }

  if (node.type === "button") {
    return (
      <button
        ref={setCombinedRef}
        type="button"
        data-node-id={node.id}
        style={style}
        onClick={handleSelect}
        {...dragProps}
        className={`cursor-pointer font-medium transition ${selectionRing} ${dragOpacity}`}
      >
        {node.props.text ?? "Button"}
      </button>
    );
  }

  if (node.type === "image") {
    return (
      <img
        ref={setCombinedRef}
        data-node-id={node.id}
        src={node.props.src || "https://placehold.co/480x220"}
        alt={node.props.alt || "Image"}
        style={style}
        onClick={handleSelect}
        {...dragProps}
        className={`max-w-full cursor-pointer transition ${selectionRing} ${dragOpacity}`}
      />
    );
  }

  return (
    <input
      ref={setCombinedRef}
      type="text"
      data-node-id={node.id}
      data-bind-field={node.props.bindField?.trim() || undefined}
      placeholder={node.props.placeholder ?? "Enter value..."}
      value={inputValue}
      onChange={(e) => setInputValue(e.target.value)}
      style={style}
      onClick={handleSelect}
      {...dragProps}
      className={`border border-slate-300 outline-none transition ${selectionRing} ${dragOpacity}`}
    />
  );
};
