import React from "react";
import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import type { ComponentType } from "../types/editor";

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
      className="rounded border border-slate-200 bg-slate-50 px-2.5 py-2 text-left text-sm font-medium text-slate-700 hover:border-blue-500 hover:bg-blue-50 cursor-grab active:cursor-grabbing"
    >
      + {label}
    </button>
  );
};

export const ComponentLibrary: React.FC<{
  onAdd: (type: ComponentType) => void;
}> = ({ onAdd }) => (
  <aside className="w-60 shrink-0 border-r border-slate-200 bg-white p-4">
    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
      Components
    </h2>
    <div className="grid grid-cols-2 gap-2">
      {COMPONENTS.map((item) => (
        <LibraryItem
          key={item.type}
          type={item.type}
          label={item.label}
          onAdd={onAdd}
        />
      ))}
    </div>
    <p className="mt-3 text-[11px] text-slate-400">
      Click to add or drag onto a container/section.
    </p>
  </aside>
);
