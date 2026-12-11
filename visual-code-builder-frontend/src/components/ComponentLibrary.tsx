// src/components/ComponentLibrary.tsx
import React from "react";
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

export const ComponentLibrary: React.FC<{
  onAdd: (type: ComponentType) => void;
}> = ({ onAdd }) => (
  <aside className="w-60 shrink-0 border-r border-slate-200 bg-white p-4">
    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
      Components
    </h2>
    <div className="grid grid-cols-2 gap-2">
      {COMPONENTS.map((item) => (
        <button
          key={item.type}
          type="button"
          onClick={() => onAdd(item.type)}
          className="rounded border border-slate-200 bg-slate-50 px-2.5 py-2 text-left text-sm font-medium text-slate-700 hover:border-blue-500 hover:bg-blue-50"
        >
          + {item.label}
        </button>
      ))}
    </div>
  </aside>
);
