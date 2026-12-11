import React, { useRef } from "react";
import { CanvasRenderer } from "./components/CanvasRenderer";
import { ComponentLibrary } from "./components/ComponentLibrary";
import { PropertiesPanel } from "./components/PropertiesPanel";
import { useEditorStore } from "./store/useEditorStore";
import type { ComponentType } from "./types/editor";
import { findNodeById } from "./utils/tree";

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const project = useEditorStore((s) => s.project);
  const selectedId = useEditorStore((s) => s.selectedId);
  const isPreview = useEditorStore((s) => s.isPreview);
  const statusMessage = useEditorStore((s) => s.statusMessage);

  const setSelectedId = useEditorStore((s) => s.setSelectedId);
  const setIsPreview = useEditorStore((s) => s.setIsPreview);
  const setProjectName = useEditorStore((s) => s.setProjectName);
  const addComponent = useEditorStore((s) => s.addComponent);
  const saveProject = useEditorStore((s) => s.saveProject);
  const loadSavedProject = useEditorStore((s) => s.loadSavedProject);
  const importProjectJson = useEditorStore((s) => s.importProjectJson);
  const resetProject = useEditorStore((s) => s.resetProject);

  const selectedNode = findNodeById(project.root, selectedId);

  const handleAdd = (type: ComponentType) => {
    const parentId =
      selectedNode &&
      (selectedNode.type === "container" || selectedNode.type === "section")
        ? selectedNode.id
        : project.root.id;
    addComponent(type, parentId);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(project.name || "visualforge-project")
      .toLowerCase()
      .replace(/\s+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    importProjectJson(text);
    e.target.value = "";
  };

  if (isPreview) {
    return (
      <div className="min-h-screen bg-white">
        <div className="fixed bottom-4 right-4 z-50">
          <button
            type="button"
            onClick={() => setIsPreview(false)}
            className="rounded-full bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-lg"
          >
            Exit Preview
          </button>
        </div>
        <CanvasRenderer node={project.root} />
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-slate-100 text-slate-900">
      <header className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-bold tracking-tight text-slate-900 shrink-0">
            VisualForge
          </span>
          <span className="text-xs text-slate-400">/</span>
          <input
            type="text"
            value={project.name}
            onChange={(e) => setProjectName(e.target.value)}
            aria-label="Project Name"
            className="rounded border border-transparent px-1.5 py-0.5 text-sm text-slate-700 hover:border-slate-200 focus:border-blue-500 focus:outline-none truncate max-w-48"
          />
          {statusMessage && (
            <span className="text-xs text-blue-700 bg-blue-50 px-2 py-0.5 rounded truncate">
              {statusMessage}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={saveProject}
            className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Save
          </button>
          <button
            type="button"
            onClick={loadSavedProject}
            className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Load
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleExportJson}
            className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Export JSON
          </button>
          <button
            type="button"
            onClick={resetProject}
            className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => setIsPreview(true)}
            className="rounded bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700"
          >
            Preview
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <ComponentLibrary onAdd={handleAdd} />
        <main
          onClick={() => setSelectedId(null)}
          className="flex-1 overflow-auto p-6"
        >
          <div className="mx-auto max-w-4xl rounded-lg bg-white shadow-sm border border-slate-200 overflow-hidden">
            <CanvasRenderer node={project.root} />
          </div>
        </main>
        <PropertiesPanel />
      </div>
    </div>
  );
}
