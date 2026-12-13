import React from "react";
import { useDraggable } from "@dnd-kit/core";
import { useEditorStore } from "../store/useEditorStore";
import type { ComponentNode, ComponentType } from "../types/editor";

interface ComponentLibraryProps {
  onAdd: (type: ComponentType) => void;
}

const LIBRARY_ITEMS: Array<{ type: ComponentType; label: string }> = [
  { type: "section", label: "Section" },
  { type: "container", label: "Container" },
  { type: "heading", label: "Heading" },
  { type: "paragraph", label: "Paragraph" },
  { type: "text", label: "Text" },
  { type: "button", label: "Button" },
  { type: "image", label: "Image" },
  { type: "input", label: "Input" },
];

const DraggableLibraryButton: React.FC<{
  type: ComponentType;
  label: string;
  onAdd: (type: ComponentType) => void;
}> = ({ type, label, onAdd }) => {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `lib-${type}`,
    data: { source: "library", componentType: type },
  });

  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={() => onAdd(type)}
      {...listeners}
      {...attributes}
      className={`flex items-center justify-between rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 hover:border-blue-400 hover:bg-blue-50/50 cursor-grab active:cursor-grabbing ${
        isDragging ? "opacity-50" : ""
      }`}
    >
      <span>{label}</span>
      <span className="text-[10px] text-slate-400">+ Add</span>
    </button>
  );
};

interface LayerRowProps {
  node: ComponentNode;
  depth: number;
}

const LayerRow: React.FC<LayerRowProps> = ({ node, depth }) => {
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const selectNode = useEditorStore((s) => s.selectNode);
  const isSelected = selectedIds.includes(node.id);

  const label = node.props.text || node.props.placeholder || node.id;

  return (
    <div>
      <div
        onClick={(e) => {
          e.stopPropagation();
          selectNode(node.id, { multi: e.shiftKey || e.metaKey || e.ctrlKey });
        }}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
        className={`flex cursor-pointer items-center justify-between rounded py-1 pr-2 text-xs transition-colors ${
          isSelected
            ? "bg-blue-600 text-white font-medium shadow-2xs"
            : "text-slate-700 hover:bg-slate-100"
        }`}
      >
        <span className="truncate">
          <span
            className={`mr-1.5 font-mono text-[10px] uppercase ${
              isSelected ? "text-blue-100" : "text-slate-400"
            }`}
          >
            {node.type}
          </span>
          {label}
        </span>
      </div>
      {node.children.map((child) => (
        <LayerRow key={child.id} node={child} depth={depth + 1} />
      ))}
    </div>
  );
};

export const ComponentLibrary: React.FC<ComponentLibraryProps> = ({
  onAdd,
}) => {
  const root = useEditorStore((s) => s.project.root);
  const setEditorMode = useEditorStore((s) => s.setEditorMode);

  return (
    <aside className="w-60 shrink-0 flex flex-col border-r border-slate-200 bg-white overflow-hidden">
      <div className="border-b border-slate-200 px-3 py-2">
        <button
          type="button"
          onClick={() => setEditorMode("logic")}
          className="w-full rounded border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-left text-xs font-medium text-indigo-700 hover:bg-indigo-100"
        >
          ← Pages &amp; Logic Graph
        </button>
      </div>

      <div className="border-b border-slate-200 p-3 space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Components
        </h2>
        <div className="grid grid-cols-2 gap-1.5">
          {LIBRARY_ITEMS.map((item) => (
            <DraggableLibraryButton
              key={item.type}
              type={item.type}
              label={item.label}
              onAdd={onAdd}
            />
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        <div className="flex items-center justify-between mb-1.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Layers
          </h2>
          <span className="text-[10px] text-slate-400">Shift+Click multi</span>
        </div>
        <LayerRow node={root} depth={0} />
      </div>
    </aside>
  );
};
