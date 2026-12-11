import React from "react";
import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { useEditorStore } from "../store/useEditorStore";
import type { ComponentNode, ComponentType } from "../types/editor";
import { findNodeById } from "../utils/tree";

const COMPONENTS: { type: ComponentType; label: string }[] = [
  { type: "heading", label: "Heading" },
  { type: "paragraph", label: "Paragraph" },
  { type: "text", label: "Text" },
  { type: "button", label: "Button" },
  { type: "image", label: "Image" },
  { type: "input", label: "Input" },
  { type: "container", label: "Container" },
  { type: "section", label: "Section" },
];

interface LibraryItemProps {
  type: ComponentType;
  label: string;
  onAdd: (type: ComponentType) => void;
}

const LibraryItem: React.FC<LibraryItemProps> = ({ type, label, onAdd }) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: `lib-${type}`,
      data: { source: "library", componentType: type },
    });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <button
      ref={setNodeRef}
      type="button"
      style={style}
      {...listeners}
      {...attributes}
      onClick={() => onAdd(type)}
      className="rounded border border-slate-200 bg-slate-50 px-2 py-1.5 text-left text-xs font-medium text-slate-700 hover:border-blue-500 hover:bg-blue-50 cursor-grab active:cursor-grabbing"
    >
      + {label}
    </button>
  );
};

interface LayerRowProps {
  node: ComponentNode;
  depth: number;
  selectedId: string | null;
  targetParentId: string;
  onSelect: (id: string) => void;
}

const LayerRow: React.FC<LayerRowProps> = ({
  node,
  depth,
  selectedId,
  targetParentId,
  onSelect,
}) => {
  const isSelected = selectedId === node.id;
  const isTargetParent = targetParentId === node.id;

  return (
    <div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelect(node.id);
        }}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
        className={`flex w-full items-center justify-between rounded py-1 pr-2 text-left text-xs transition-colors ${
          isSelected
            ? "bg-blue-600 text-white font-medium"
            : "text-slate-700 hover:bg-slate-100"
        }`}
      >
        <span className="truncate">
          <span className="font-mono opacity-80">{node.type}</span>
          {node.props.text ? `: ${node.props.text}` : ""}
        </span>
        {isTargetParent && (
          <span
            className={`ml-1 shrink-0 rounded px-1 py-0.5 text-[9px] uppercase ${
              isSelected
                ? "bg-blue-500 text-white"
                : "bg-slate-200 text-slate-600"
            }`}
          >
            Target
          </span>
        )}
      </button>
      {node.children.map((child) => (
        <LayerRow
          key={child.id}
          node={child}
          depth={depth + 1}
          selectedId={selectedId}
          targetParentId={targetParentId}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
};

export const ComponentLibrary: React.FC<{
  onAdd: (type: ComponentType) => void;
}> = ({ onAdd }) => {
  const root = useEditorStore((s) => s.project.root);
  const selectedId = useEditorStore((s) => s.selectedId);
  const setSelectedId = useEditorStore((s) => s.setSelectedId);

  const selectedNode = findNodeById(root, selectedId);
  const targetParentId =
    selectedNode &&
    (selectedNode.type === "container" || selectedNode.type === "section")
      ? selectedNode.id
      : root.id;

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white overflow-hidden">
      <div className="p-3 border-b border-slate-200">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Components
          </h2>
          <span
            className="text-[10px] font-mono text-slate-500 truncate max-w-28"
            title={targetParentId}
          >
            into: {targetParentId}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {COMPONENTS.map((item) => (
            <LibraryItem
              key={item.type}
              type={item.type}
              label={item.label}
              onAdd={onAdd}
            />
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
          Layers
        </h3>
        <div className="space-y-0.5">
          <LayerRow
            node={root}
            depth={0}
            selectedId={selectedId}
            targetParentId={targetParentId}
            onSelect={setSelectedId}
          />
        </div>
      </div>
    </aside>
  );
};
