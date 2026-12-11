import React from "react";
import { useEditorStore } from "../store/useEditorStore";
import type { ComponentNode, LayoutMode } from "../types/editor";
import { findNodeById, getNodePath } from "../utils/tree";

export const PropertiesPanel: React.FC = () => {
  const root = useEditorStore((s) => s.project.root);
  const selectedId = useEditorStore((s) => s.selectedId);
  const setSelectedId = useEditorStore((s) => s.setSelectedId);
  const updateNodeProps = useEditorStore((s) => s.updateNodeProps);
  const updateNodeLayout = useEditorStore((s) => s.updateNodeLayout);

  const selectedNode: ComponentNode | null = findNodeById(root, selectedId);
  const path = getNodePath(root, selectedId);

  if (!selectedNode) {
    return (
      <aside className="w-72 shrink-0 border-l border-slate-200 bg-white p-4 text-sm text-slate-500">
        Select a component on the canvas to edit its properties.
      </aside>
    );
  }

  const { id, props, layout, type } = selectedNode;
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

      <div className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500 bg-slate-50 rounded p-2 border border-slate-200">
        {path.map((n, index) => (
          <React.Fragment key={n.id}>
            {index > 0 && <span>/</span>}
            <button
              type="button"
              onClick={() => setSelectedId(n.id)}
              className={`font-mono hover:underline ${
                n.id === selectedNode.id ? "font-semibold text-blue-600" : ""
              }`}
            >
              {n.type}
            </button>
          </React.Fragment>
        ))}
      </div>

      {hasText && (
        <label className="block text-xs font-medium text-slate-700">
          Text
          <input
            type="text"
            value={props.text ?? ""}
            onChange={(e) => updateNodeProps(id, { text: e.target.value })}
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
              onChange={(e) => updateNodeProps(id, { src: e.target.value })}
              className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
            />
          </label>
          <label className="block text-xs font-medium text-slate-700">
            Alt Text
            <input
              type="text"
              value={props.alt ?? ""}
              onChange={(e) => updateNodeProps(id, { alt: e.target.value })}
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
            onChange={(e) =>
              updateNodeProps(id, { placeholder: e.target.value })
            }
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
            onChange={(e) => updateNodeProps(id, { color: e.target.value })}
            className="mt-1 h-8 w-full cursor-pointer rounded border border-slate-300"
          />
        </label>
        <label className="block text-xs font-medium text-slate-700">
          Background
          <input
            type="color"
            value={props.backgroundColor ?? "#ffffff"}
            onChange={(e) =>
              updateNodeProps(id, { backgroundColor: e.target.value })
            }
            className="mt-1 h-8 w-full cursor-pointer rounded border border-slate-300"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="block text-xs font-medium text-slate-700">
          Font Size (px)
          <input
            type="number"
            value={props.fontSize ?? 16}
            onChange={(e) =>
              updateNodeProps(id, { fontSize: Number(e.target.value) })
            }
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm"
          />
        </label>
        <label className="block text-xs font-medium text-slate-700">
          Radius (px)
          <input
            type="number"
            min={0}
            value={props.borderRadius ?? 0}
            onChange={(e) =>
              updateNodeProps(id, { borderRadius: Number(e.target.value) })
            }
            className="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-sm"
          />
        </label>
      </div>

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
                updateNodeLayout(id, { mode: e.target.value as LayoutMode })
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
                  updateNodeLayout(id, {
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
                  updateNodeLayout(id, { columns: Number(e.target.value) })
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
                    updateNodeLayout(id, { x: Number(e.target.value) })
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
                    updateNodeLayout(id, { y: Number(e.target.value) })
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
                  updateNodeLayout(id, { gap: Number(e.target.value) })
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
                  updateNodeLayout(id, { padding: Number(e.target.value) })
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
