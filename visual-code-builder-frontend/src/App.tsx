// src/App.tsx
import { useState } from "react";
import { initialProject } from "./data/initialProject";
import type { ComponentType, ProjectDocument } from "./types/editor";
import {
  createNode,
  deleteNodeFromTree,
  findNodeById,
  insertNodeIntoTree,
  updateNodeInTree,
} from "./utils/tree";
import { ComponentLibrary } from "./components/ComponentLibrary";
import { CanvasRenderer } from "./components/CanvasRenderer";
import { PropertiesPanel } from "./components/PropertiesPanel";

export default function App() {
  const [project, setProject] = useState<ProjectDocument>(initialProject);
  const [selectedId, setSelectedId] = useState<string | null>("hero-heading");
  const [isPreview, setIsPreview] = useState(false);

  const selectedNode = findNodeById(project.root, selectedId);

  const handleAddComponent = (type: ComponentType) => {
    const newNode = createNode(type);
    const targetParentId =
      selectedNode &&
      (selectedNode.type === "container" || selectedNode.type === "section")
        ? selectedNode.id
        : project.root.id;

    setProject((prev) => ({
      ...prev,
      root: insertNodeIntoTree(prev.root, targetParentId, newNode),
    }));
    setSelectedId(newNode.id);
  };

  const handleUpdateProps = (
    patch: Partial<ProjectDocument["root"]["props"]>,
  ) => {
    if (!selectedId) return;
    setProject((prev) => ({
      ...prev,
      root: updateNodeInTree(prev.root, selectedId, (node) => ({
        ...node,
        props: { ...node.props, ...patch },
      })),
    }));
  };

  const handleUpdateLayout = (
    patch: Partial<ProjectDocument["root"]["layout"]>,
  ) => {
    if (!selectedId) return;
    setProject((prev) => ({
      ...prev,
      root: updateNodeInTree(prev.root, selectedId, (node) => ({
        ...node,
        layout: { ...node.layout, ...patch },
      })),
    }));
  };

  const handleDeleteNode = (id: string) => {
    setProject((prev) => ({
      ...prev,
      root: deleteNodeFromTree(prev.root, id),
    }));
    if (selectedId === id) setSelectedId(null);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/\s+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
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
        <CanvasRenderer
          node={project.root}
          selectedId={null}
          isPreview={true}
          onSelect={() => {}}
          onDelete={() => {}}
        />
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-slate-100 text-slate-900">
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4">
        <div className="flex items-center gap-3">
          <span className="font-bold tracking-tight text-slate-900">
            VisualForge
          </span>
          <span className="text-xs text-slate-400">/</span>
          <span className="text-sm text-slate-600">{project.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="rounded border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Export JSON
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
        <ComponentLibrary onAdd={handleAddComponent} />
        <main
          onClick={() => setSelectedId(null)}
          className="flex-1 overflow-auto p-6"
        >
          <div className="mx-auto max-w-4xl rounded-lg bg-white shadow-sm border border-slate-200 overflow-hidden">
            <CanvasRenderer
              node={project.root}
              selectedId={selectedId}
              isPreview={false}
              onSelect={setSelectedId}
              onDelete={handleDeleteNode}
            />
          </div>
        </main>
        <PropertiesPanel
          selectedNode={selectedNode}
          onUpdateProps={handleUpdateProps}
          onUpdateLayout={handleUpdateLayout}
        />
      </div>
    </div>
  );
}
