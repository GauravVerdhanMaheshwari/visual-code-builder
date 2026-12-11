import React from "react";
import type { ComponentNode } from "../types/editor";

interface CanvasRendererProps {
  node: ComponentNode;
  selectedId: string | null;
  isPreview: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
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

export const CanvasRenderer: React.FC<CanvasRendererProps> = ({
  node,
  selectedId,
  isPreview,
  onSelect,
  onDelete,
}) => {
  const isSelected = !isPreview && selectedId === node.id;
  const style = buildStyle(node);

  const handleClick = (e: React.MouseEvent) => {
    if (isPreview) return;
    e.stopPropagation();
    onSelect(node.id);
  };

  const selectionClasses = isPreview
    ? ""
    : isSelected
      ? "ring-2 ring-blue-600 ring-offset-1 relative"
      : "hover:ring-1 hover:ring-blue-400/70 relative";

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
          <div style={style} className="min-h-24 w-full">
            {node.children.map((child) => (
              <CanvasRenderer
                key={child.id}
                node={child}
                selectedId={selectedId}
                isPreview={isPreview}
                onSelect={onSelect}
                onDelete={onDelete}
              />
            ))}
          </div>
        );
    }
  };

  if (isPreview) {
    return renderInner();
  }

  return (
    <div
      onClick={handleClick}
      className={`group ${selectionClasses} transition-shadow`}
    >
      {isSelected && node.id !== "root-section" && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(node.id);
          }}
          className="absolute -top-2.5 right-2 z-10 rounded bg-red-600 px-1.5 py-0.5 text-[11px] font-medium text-white shadow"
        >
          Delete
        </button>
      )}
      {renderInner()}
    </div>
  );
};
