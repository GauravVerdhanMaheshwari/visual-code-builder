// src/components/PropertiesPanel.tsx
import React from "react";
import type { ComponentNode, LayoutMode } from "../types/editor";

interface PropertiesPanelProps {
  selectedNode: ComponentNode | null;
  onUpdateProps: (patch: Partial<ComponentNode["props"]>) => void;
  onUpdateLayout: (patch: Partial<ComponentNode["layout"]>) => void;
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  selectedNode,
  onUpdateProps,
  onUpdateLayout,
}) => {
  if (!selectedNode) {
    return (
      <aside className="w-72 shrink-0 border-l border-slate-200 bg-white p-4 text-sm text-slate-500">
        Select a component on the canvas to edit its properties.
      </aside>
    );
  }

  const { props, layout, type } = selectedNode;
  const hasText =
    type === "heading" ||
    type === "paragraph" ||
    type === "text" ||
    type === "button";
  const isContainer = type === "container" || type === "section";

  return (
    <aside className="w-72 shrink-0 border-l border-slate-200 bg-white p-4 space-y-4 overflow-y-auto">
      <div>
        <span className="text-[11px] font-mono uppercase text-blue-600">
          {type}
        </span>
        <h2 className="text-sm font-semibold text-slate-900">Properties</h2>
      </div>

      {hasText && (
        <label className="block text-xs font-medium text-slate-700">
          Text
          <input
            type="text"
            value={props.text ?? ""}
            onChange={(e) => onUpdateProps({ text: e.target.value })}
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </label>
      )}

      {type === "image" && (
        <>
          <label className="block text-xs font-medium text-slate-700">
            Image URL
            <input
              type="text"
              value={props.src ?? ""}
              onChange={(e) => onUpdateProps({ src: e.target.value })}
              className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
            />
          </label>
          <label className="block text-xs font-medium text-slate-700">
            Alt Text
            <input
              type="text"
              value={props.alt ?? ""}
              onChange={(e) => onUpdateProps({ alt: e.target.value })}
              className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
            />
          </label>
        </>
      )}

      {type === "input" && (
        <label className="block text-xs font-medium text-slate-700">
          Placeholder
          <input
            type="text"
            value={props.placeholder ?? ""}
            onChange={(e) => onUpdateProps({ placeholder: e.target.value })}
            className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </label>
      )}

      <div className="grid grid-cols-2 gap-2">
        <label className="block text-xs font-medium text-slate-700">
          Text Color
          <input
            type="color"
            value={props.color ?? "#0f172a"}
            onChange={(e) => onUpdateProps({ color: e.target.value })}
            className="mt-1 h-8 w-full cursor-pointer rounded border border-slate-300"
          />
        </label>
        <label className="block text-xs font-medium text-slate-700">
          Background
          <input
            type="color"
            value={props.backgroundColor ?? "#ffffff"}
            onChange={(e) => onUpdateProps({ backgroundColor: e.target.value })}
            className="mt-1 h-8 w-full cursor-pointer rounded border border-slate-300"
          />
        </label>
      </div>

      <label className="block text-xs font-medium text-slate-700">
        Font Size (px)
        <input
          type="number"
          value={props.fontSize ?? 16}
          onChange={(e) => onUpdateProps({ fontSize: Number(e.target.value) })}
          className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
        />
      </label>

      {isContainer && (
        <div className="border-t border-slate-200 pt-3 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Layout
          </h3>
          <label className="block text-xs font-medium text-slate-700">
            Mode
            <select
              value={layout.mode}
              onChange={(e) =>
                onUpdateLayout({ mode: e.target.value as LayoutMode })
              }
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm bg-white"
            >
              <option value="flex">Flexbox</option>
              <option value="grid">Grid</option>
              <option value="absolute">Absolute</option>
            </select>
          </label>

          {layout.mode === "flex" && (
            <label className="block text-xs font-medium text-slate-700">
              Direction
              <select
                value={layout.direction ?? "column"}
                onChange={(e) =>
                  onUpdateLayout({
                    direction: e.target.value as "row" | "column",
                  })
                }
                className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm bg-white"
              >
                <option value="column">Column</option>
                <option value="row">Row</option>
              </select>
            </label>
          )}

          {layout.mode === "grid" && (
            <label className="block text-xs font-medium text-slate-700">
              Columns
              <input
                type="number"
                min={1}
                max={6}
                value={layout.columns ?? 2}
                onChange={(e) =>
                  onUpdateLayout({ columns: Number(e.target.value) })
                }
                className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </label>
          )}

          {layout.mode === "absolute" && (
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-medium text-slate-700">
                X (px)
                <input
                  type="number"
                  value={layout.x ?? 0}
                  onChange={(e) =>
                    onUpdateLayout({ x: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Y (px)
                <input
                  type="number"
                  value={layout.y ?? 0}
                  onChange={(e) =>
                    onUpdateLayout({ y: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm"
                />
              </label>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <label className="block text-xs font-medium text-slate-700">
              Gap (px)
              <input
                type="number"
                value={layout.gap ?? 12}
                onChange={(e) =>
                  onUpdateLayout({ gap: Number(e.target.value) })
                }
                className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Padding (px)
              <input
                type="number"
                value={layout.padding ?? 16}
                onChange={(e) =>
                  onUpdateLayout({ padding: Number(e.target.value) })
                }
                className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm"
              />
            </label>
          </div>
        </div>
      )}
    </aside>
  );
};
