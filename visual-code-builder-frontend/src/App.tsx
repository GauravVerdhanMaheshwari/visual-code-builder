import React, { useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CanvasRenderer } from "./components/CanvasRenderer";
import { ComponentLibrary } from "./components/ComponentLibrary";
import { LogicEditor } from "./components/LogicEditor";
import { PropertiesPanel } from "./components/PropertiesPanel";
import { useEditorStore, type PreviewViewport } from "./store/useEditorStore";
import type { ComponentType } from "./types/editor";
import { generateReactComponentCode } from "./utils/codegen";
import { findNodeById } from "./utils/tree";

const VIEWPORT_WIDTHS: Record<PreviewViewport, string> = {
  desktop: "max-w-5xl",
  tablet: "max-w-3xl",
  mobile: "max-w-sm",
};

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeDragLabel, setActiveDragLabel] = useState<string | null>(null);
  const [isCodeModalOpen, setIsCodeModalOpen] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);

  const project = useEditorStore((s) => s.project);
  const selectedId = useEditorStore((s) => s.selectedId);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const editorMode = useEditorStore((s) => s.editorMode);
  const isPreview = useEditorStore((s) => s.isPreview);
  const previewViewport = useEditorStore((s) => s.previewViewport);
  const statusMessage = useEditorStore((s) => s.statusMessage);
  const pastCount = useEditorStore((s) => s.past.length);
  const futureCount = useEditorStore((s) => s.future.length);

  const selectNode = useEditorStore((s) => s.selectNode);
  const setEditorMode = useEditorStore((s) => s.setEditorMode);
  const setIsPreview = useEditorStore((s) => s.setIsPreview);
  const setPreviewViewport = useEditorStore((s) => s.setPreviewViewport);
  const setProjectName = useEditorStore((s) => s.setProjectName);
  const setActivePage = useEditorStore((s) => s.setActivePage);
  const addPage = useEditorStore((s) => s.addPage);
  const renamePage = useEditorStore((s) => s.renamePage);
  const newProject = useEditorStore((s) => s.newProject);
  const addComponent = useEditorStore((s) => s.addComponent);
  const moveComponent = useEditorStore((s) => s.moveComponent);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const saveProject = useEditorStore((s) => s.saveProject);
  const loadSavedProject = useEditorStore((s) => s.loadSavedProject);
  const importProjectJson = useEditorStore((s) => s.importProjectJson);
  const resetProject = useEditorStore((s) => s.resetProject);
  const copiedNode = useEditorStore((s) => s.copiedNode);
  const copiedNodes = useEditorStore((s) => s.copiedNodes);
  const copiedStyle = useEditorStore((s) => s.copiedStyle);
  const copySelectedNode = useEditorStore((s) => s.copySelectedNode);
  const pasteNode = useEditorStore((s) => s.pasteNode);
  const selectiveDelete = useEditorStore((s) => s.selectiveDelete);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping) return;

      const mod = e.metaKey || e.ctrlKey;
      if (!mod) {
        if (
          editorMode === "design" &&
          (e.key === "Delete" || e.key === "Backspace")
        ) {
          const primaryTarget =
            selectedId ??
            selectedIds.find((id) => id !== project.root.id) ??
            null;
          if (primaryTarget && primaryTarget !== project.root.id) {
            e.preventDefault();
            selectiveDelete(primaryTarget, "node");
          }
        }
        return;
      }

      if (e.key.toLowerCase() === "c") {
        e.preventDefault();
        copySelectedNode("subtree");
      } else if (e.key.toLowerCase() === "v") {
        e.preventDefault();
        pasteNode();
      } else if (e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (
        e.key.toLowerCase() === "y" ||
        (e.key.toLowerCase() === "z" && e.shiftKey)
      ) {
        e.preventDefault();
        redo();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    editorMode,
    copySelectedNode,
    pasteNode,
    undo,
    redo,
    selectiveDelete,
    selectedId,
    selectedIds,
    project.root.id,
  ]);

  const activePage =
    project.pages.find((p) => p.id === project.activePageId) ??
    project.pages[0];
  const selectedNode = findNodeById(project.root, selectedId);

  const handleAdd = (type: ComponentType) => {
    const parentId =
      selectedNode &&
      (selectedNode.type === "container" || selectedNode.type === "section")
        ? selectedNode.id
        : project.root.id;
    addComponent(type, parentId);
  };

  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current as
      | { source: "library"; componentType: ComponentType }
      | { source: "canvas"; nodeId: string }
      | undefined;

    if (!data) return;
    if (data.source === "library") {
      setActiveDragLabel(`+ ${data.componentType}`);
    } else {
      const node = findNodeById(project.root, data.nodeId);
      setActiveDragLabel(node ? `Move ${node.type}` : "Move component");
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragLabel(null);
    const { active, over } = event;
    if (!over) return;

    const data = active.data.current as
      | { source: "library"; componentType: ComponentType }
      | { source: "canvas"; nodeId: string }
      | undefined;

    if (!data) return;

    const overId = String(over.id);

    if (data.source === "library") {
      const targetParentId = overId.startsWith("drop-")
        ? overId.slice("drop-".length)
        : project.root.id;
      addComponent(data.componentType, targetParentId);
      return;
    }

    if (data.source === "canvas") {
      moveComponent(data.nodeId, overId);
    }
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
      <div className="min-h-screen bg-slate-100 p-4">
        <div className="mx-auto mb-4 flex max-w-5xl items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-2 shadow-sm">
          <div className="flex items-center gap-2">
            {(["desktop", "tablet", "mobile"] as PreviewViewport[]).map(
              (vp) => (
                <button
                  key={vp}
                  type="button"
                  onClick={() => setPreviewViewport(vp)}
                  className={`rounded px-2.5 py-1 text-xs font-medium capitalize ${
                    previewViewport === vp
                      ? "bg-blue-600 text-white"
                      : "border border-slate-300 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {vp}
                </button>
              ),
            )}
            <select
              value={project.activePageId}
              onChange={(e) => setActivePage(e.target.value)}
              aria-label="Preview Page"
              className="ml-2 rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
            >
              {project.pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.path})
                </option>
              ))}
            </select>
            {statusMessage && (
              <span className="ml-2 rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-700">
                {statusMessage}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsPreview(false)}
            className="rounded bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-800"
          >
            Exit Preview
          </button>
        </div>

        <div
          className={`mx-auto ${VIEWPORT_WIDTHS[previewViewport]} rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden transition-all`}
        >
          <CanvasRenderer node={project.root} />
        </div>
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex h-screen flex-col bg-slate-100 text-slate-900">
        <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-bold tracking-tight text-slate-900 shrink-0">
              VisualForge
            </span>
            <span className="text-xs text-slate-400">/</span>
            <input
              type="text"
              value={project.name}
              onChange={(e) => setProjectName(e.target.value)}
              aria-label="Project Name"
              className="rounded border border-transparent px-1.5 py-0.5 text-sm text-slate-700 hover:border-slate-200 focus:border-blue-500 focus:outline-none truncate max-w-32"
            />
            <select
              value={project.activePageId}
              onChange={(e) => setActivePage(e.target.value)}
              aria-label="Active Page"
              className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700"
            >
              {project.pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.path})
                </option>
              ))}
            </select>
            {activePage && (
              <input
                type="text"
                value={activePage.name}
                onChange={(e) => renamePage(activePage.id, e.target.value)}
                aria-label="Active Page Name"
                placeholder="Page name"
                className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none w-24"
              />
            )}
            <button
              type="button"
              onClick={addPage}
              className="rounded border border-slate-300 px-2 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
            >
              + Page
            </button>

            <div className="ml-1 flex rounded border border-slate-300 bg-slate-100 p-0.5 text-xs shrink-0">
              <button
                type="button"
                onClick={() => setEditorMode("design")}
                className={`rounded px-2 py-0.5 font-medium ${
                  editorMode === "design"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Design
              </button>
              <button
                type="button"
                onClick={() => setEditorMode("logic")}
                className={`rounded px-2 py-0.5 font-medium ${
                  editorMode === "logic"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Logic
              </button>
            </div>

            {statusMessage && (
              <span className="text-xs text-blue-700 bg-blue-50 px-2 py-0.5 rounded truncate">
                {statusMessage}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={undo}
              disabled={pastCount === 0}
              className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={futureCount === 0}
              className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none"
            >
              Redo
            </button>
            <button
              type="button"
              onClick={() => copySelectedNode("subtree")}
              disabled={
                selectedIds.length === 0 ||
                (selectedIds.length === 1 && selectedIds[0] === project.root.id)
              }
              className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none"
            >
              Copy
            </button>
            <button
              type="button"
              onClick={pasteNode}
              disabled={!copiedNode && copiedNodes.length === 0 && !copiedStyle}
              className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none"
            >
              Paste
            </button>
            <button
              type="button"
              onClick={saveProject}
              className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Save
            </button>
            <button
              type="button"
              onClick={loadSavedProject}
              className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Load
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
              className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => {
                setCodeCopied(false);
                setIsCodeModalOpen(true);
              }}
              className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Export React
            </button>
            <button
              type="button"
              onClick={resetProject}
              className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={newProject}
              className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              New
            </button>
            <button
              type="button"
              onClick={() => setIsPreview(true)}
              className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
            >
              Preview
            </button>
          </div>
        </header>

        {editorMode === "logic" ? (
          <LogicEditor />
        ) : (
          <div className="flex flex-1 overflow-hidden">
            <ComponentLibrary onAdd={handleAdd} />
            <main
              onClick={() => selectNode(null)}
              className="flex-1 overflow-auto p-6"
            >
              <div className="mx-auto max-w-4xl rounded-lg bg-white shadow-sm border border-slate-200 overflow-hidden">
                <CanvasRenderer node={project.root} />
              </div>
            </main>
            <PropertiesPanel />
          </div>
        )}
      </div>

      {isCodeModalOpen && (
        <div
          onClick={() => setIsCodeModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-lg border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Generated React Component (.tsx)
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(
                      generateReactComponentCode(project),
                    );
                    setCodeCopied(true);
                  }}
                  className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {codeCopied ? "Copied!" : "Copy Code"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const code = generateReactComponentCode(project);
                    const blob = new Blob([code], {
                      type: "text/plain;charset=utf-8",
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `${
                      (project.name || "GeneratedPage").replace(
                        /[^a-zA-Z0-9]+/g,
                        "",
                      ) || "GeneratedPage"
                    }.tsx`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Download .tsx
                </button>
                <button
                  type="button"
                  onClick={() => setIsCodeModalOpen(false)}
                  className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto bg-slate-950 p-4 text-xs text-slate-100 font-mono leading-relaxed">
              <code>{generateReactComponentCode(project)}</code>
            </pre>
          </div>
        </div>
      )}

      <DragOverlay>
        {activeDragLabel ? (
          <div className="rounded bg-slate-900 px-3 py-1.5 text-xs font-medium text-white shadow-lg">
            {activeDragLabel}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
