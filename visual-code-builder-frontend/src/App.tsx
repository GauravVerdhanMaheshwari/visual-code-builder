import React, { useCallback, useEffect, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { ComponentLibrary } from "./components/ComponentLibrary";
import { CanvasRenderer } from "./components/CanvasRenderer";
import { PropertiesPanel } from "./components/PropertiesPanel";
import { LogicEditor } from "./components/LogicEditor";
import {
  useEditorStore,
  type PreviewViewport,
  type QuickButtonActionKind,
} from "./store/useEditorStore";
import type { ComponentType } from "./types/editor";
import { generateFullStackExport } from "./utils/codegen";
import { findNodeById } from "./utils/tree";
import { downloadProjectZip } from "./utils/zipExporter";

type ExportTab = "react" | "schemas" | "routes" | "all";

const VIEWPORT_WIDTHS: Record<PreviewViewport, string> = {
  desktop: "w-full max-w-5xl",
  tablet: "w-full max-w-2xl",
  mobile: "w-full max-w-sm",
};

function collectButtonNodes(
  node: ReturnType<typeof useEditorStore.getState>["project"]["root"],
): Array<{ id: string; label: string }> {
  const list: Array<{ id: string; label: string }> = [];
  if (node.type === "button") {
    list.push({ id: node.id, label: node.props.text || node.id });
  }
  for (const child of node.children) {
    list.push(...collectButtonNodes(child));
  }
  return list;
}

export function App() {
  const project = useEditorStore((s) => s.project);
  const past = useEditorStore((s) => s.past);
  const future = useEditorStore((s) => s.future);
  const selectedId = useEditorStore((s) => s.selectedId);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const editorMode = useEditorStore((s) => s.editorMode);
  const isPreview = useEditorStore((s) => s.isPreview);
  const previewViewport = useEditorStore((s) => s.previewViewport);
  const statusMessage = useEditorStore((s) => s.statusMessage);
  const popupModal = useEditorStore((s) => s.popupModal);

  const setSelectedId = useEditorStore((s) => s.setSelectedId);
  const setEditorMode = useEditorStore((s) => s.setEditorMode);
  const setIsPreview = useEditorStore((s) => s.setIsPreview);
  const setPreviewViewport = useEditorStore((s) => s.setPreviewViewport);
  const setProjectName = useEditorStore((s) => s.setProjectName);
  const clearStatus = useEditorStore((s) => s.clearStatus);
  const closePopupModal = useEditorStore((s) => s.closePopupModal);

  const setActivePage = useEditorStore((s) => s.setActivePage);
  const addPage = useEditorStore((s) => s.addPage);
  const renamePage = useEditorStore((s) => s.renamePage);
  const deletePage = useEditorStore((s) => s.deletePage);
  const wireButtonAction = useEditorStore((s) => s.wireButtonAction);
  const runLogicForTrigger = useEditorStore((s) => s.runLogicForTrigger);

  const newProject = useEditorStore((s) => s.newProject);
  const addComponent = useEditorStore((s) => s.addComponent);
  const moveComponent = useEditorStore((s) => s.moveComponent);
  const deleteNode = useEditorStore((s) => s.deleteNode);
  const selectiveDelete = useEditorStore((s) => s.selectiveDelete);
  const copySelectedNode = useEditorStore((s) => s.copySelectedNode);
  const pasteNode = useEditorStore((s) => s.pasteNode);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const saveProject = useEditorStore((s) => s.saveProject);
  const loadSavedProject = useEditorStore((s) => s.loadSavedProject);
  const importProjectJson = useEditorStore((s) => s.importProjectJson);
  const resetProject = useEditorStore((s) => s.resetProject);

  const [activeDragLabel, setActiveDragLabel] = useState<string | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportTab, setExportTab] = useState<ExportTab>("all");
  const [copiedCode, setCopiedCode] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [editingPageName, setEditingPageName] = useState("");

  const [quickBtnId, setQuickBtnId] = useState<string>("hero-button");
  const [quickActionKind, setQuickActionKind] =
    useState<QuickButtonActionKind>("navigate");
  const [quickTargetPageId, setQuickTargetPageId] = useState<string>("");
  const [quickTitle, setQuickTitle] = useState<string>("Popup Notice");
  const [quickMessage, setQuickMessage] = useState<string>(
    "Triggered via VisualForge!",
  );

  const buttonTargets = collectButtonNodes(project.root);
  const activePage =
    project.pages.find((p) => p.id === project.activePageId) ??
    project.pages[0];

  useEffect(() => {
    if (
      buttonTargets.length > 0 &&
      !buttonTargets.some((b) => b.id === quickBtnId)
    ) {
      setQuickBtnId(buttonTargets[0].id);
    }
  }, [buttonTargets, quickBtnId]);

  useEffect(() => {
    const otherPages = project.pages.filter(
      (p) => p.id !== project.activePageId,
    );
    const fallbackId = otherPages[0]?.id ?? project.pages[0]?.id ?? "";
    if (!quickTargetPageId && fallbackId) {
      setQuickTargetPageId(fallbackId);
    }
  }, [project.pages, project.activePageId, quickTargetPageId]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
  );

  useEffect(() => {
    if (!statusMessage) return;
    const timer = window.setTimeout(() => clearStatus(), 4000);
    return () => window.clearTimeout(timer);
  }, [statusMessage, clearStatus]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (editorMode !== "design") return;

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "c") {
        e.preventDefault();
        copySelectedNode(e.shiftKey ? "self-only" : "subtree");
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "v") {
        e.preventDefault();
        pasteNode();
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        const targets =
          selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];
        if (targets.length > 0) {
          e.preventDefault();
          selectiveDelete(targets[targets.length - 1], "node");
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    editorMode,
    selectedId,
    selectedIds,
    selectiveDelete,
    copySelectedNode,
    pasteNode,
    undo,
    redo,
  ]);

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      const data = event.active.data.current as
        | {
            source?: "library" | "canvas";
            componentType?: ComponentType;
            nodeId?: string;
          }
        | undefined;

      if (data?.source === "library" && data.componentType) {
        setActiveDragLabel(`+ ${data.componentType}`);
      } else if (data?.source === "canvas" && data.nodeId) {
        const found = findNodeById(project.root, data.nodeId);
        setActiveDragLabel(found ? `Move ${found.type}` : "Move node");
      }
    },
    [project.root],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveDragLabel(null);
      const { active, over } = event;
      if (!over) return;

      const overId = String(over.id);
      if (!overId.startsWith("drop-")) return;
      const dropTargetId = overId.replace(/^drop-/, "");

      const data = active.data.current as
        | {
            source?: "library" | "canvas";
            componentType?: ComponentType;
            nodeId?: string;
          }
        | undefined;

      if (data?.source === "library" && data.componentType) {
        addComponent(data.componentType, dropTargetId);
      } else if (data?.source === "canvas" && data.nodeId) {
        if (data.nodeId !== dropTargetId) {
          moveComponent(data.nodeId, dropTargetId);
        }
      }
    },
    [addComponent, moveComponent],
  );

  const exportBundle = generateFullStackExport(project);

  const activeExportCode =
    exportTab === "react"
      ? exportBundle.reactComponent
      : exportTab === "schemas"
        ? exportBundle.serverSchemas
        : exportTab === "routes"
          ? exportBundle.backendRoutes
          : exportBundle.combined;

  const activeExportFilename =
    exportTab === "react"
      ? "GeneratedPage.tsx"
      : exportTab === "schemas"
        ? "schemas.ts"
        : exportTab === "routes"
          ? "routes.ts"
          : "fullstack-export.ts";

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeExportCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDownloadCode = () => {
    const blob = new Blob([activeExportCode], {
      type: "text/typescript;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = activeExportFilename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const jsonStr = JSON.stringify(project, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/\s+/g, "-") || "project"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleConfirmImport = () => {
    importProjectJson(importText);
    setImportModalOpen(false);
    setImportText("");
  };

  const handleApplyQuickLogic = (e: React.FormEvent) => {
    e.preventDefault();
    const matchedBtn = buttonTargets.find((b) => b.id === quickBtnId);
    wireButtonAction({
      buttonId: quickBtnId,
      buttonLabel: matchedBtn?.label || quickBtnId,
      actionKind: quickActionKind,
      targetPageId:
        quickActionKind === "navigate" ? quickTargetPageId : undefined,
      title: quickActionKind === "popup" ? quickTitle : undefined,
      message: quickActionKind !== "navigate" ? quickMessage : undefined,
    });
  };

  if (isPreview) {
    return (
      <div className="min-h-screen bg-slate-100 flex flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 shadow-2xs">
          <div className="flex items-center gap-3">
            <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
              Preview
            </span>
            <span className="text-sm font-semibold text-slate-800">
              {project.name}
            </span>
            <div className="flex items-center gap-1 border-l border-slate-200 pl-3">
              {project.pages.map((page) => (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => setActivePage(page.id)}
                  className={`rounded px-2 py-1 text-xs font-medium ${
                    page.id === project.activePageId
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {page.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(["desktop", "tablet", "mobile"] as PreviewViewport[]).map(
              (vp) => (
                <button
                  key={vp}
                  type="button"
                  onClick={() => setPreviewViewport(vp)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition ${
                    previewViewport === vp
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {vp}
                </button>
              ),
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsPreview(false)}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
          >
            Exit Preview
          </button>
        </header>

        {statusMessage && (
          <div className="bg-slate-900 px-4 py-1.5 text-center text-xs font-medium text-emerald-300">
            {statusMessage}
          </div>
        )}

        <main className="flex-1 p-6 flex justify-center items-start overflow-auto">
          <div
            onClickCapture={(e) => {
              const target = e.target as HTMLElement | null;
              const btn = target?.closest("button");
              if (!btn) return;
              runLogicForTrigger(
                btn.dataset.nodeId,
                btn.textContent ?? undefined,
              );
            }}
            className={`mx-auto ${VIEWPORT_WIDTHS[previewViewport]} rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden transition-all`}
          >
            <CanvasRenderer node={project.root} />
          </div>
        </main>

        {popupModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">
                  {popupModal.title}
                </h3>
                <button
                  type="button"
                  onClick={closePopupModal}
                  className="text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>
              <p className="text-sm text-slate-600">{popupModal.message}</p>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={closePopupModal}
                  className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="h-screen flex flex-col bg-slate-100 text-slate-900 overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm tracking-tight text-blue-600">
              VisualForge
            </span>
            <input
              type="text"
              value={project.name}
              onChange={(e) => setProjectName(e.target.value)}
              aria-label="Project name"
              className="rounded border border-transparent px-2 py-0.5 text-sm font-medium text-slate-800 hover:border-slate-300 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setEditorMode("logic")}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                editorMode === "logic"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Pages &amp; Logic
            </button>
            <button
              type="button"
              onClick={() => setEditorMode("design")}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                editorMode === "design"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Design
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={newProject}
              className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              New
            </button>
            <button
              type="button"
              onClick={undo}
              disabled={past.length === 0}
              className="rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={future.length === 0}
              className="rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Redo
            </button>
            <span className="mx-0.5 h-4 w-px bg-slate-200" />
            <button
              type="button"
              onClick={saveProject}
              className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Save
            </button>
            <button
              type="button"
              onClick={loadSavedProject}
              className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Load
            </button>
            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Import JSON
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => {
                setCopiedCode(false);
                setExportModalOpen(true);
              }}
              className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Export Code
            </button>
            <button
              type="button"
              onClick={resetProject}
              className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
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

        {editorMode === "design" && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-1.5 shrink-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mr-1">
                Pages:
              </span>
              {project.pages.map((page) => {
                const isCurrent = page.id === project.activePageId;
                return editingPageId === page.id ? (
                  <span
                    key={page.id}
                    className="inline-flex items-center gap-1 rounded border border-blue-400 bg-white px-1.5 py-0.5"
                  >
                    <input
                      type="text"
                      value={editingPageName}
                      onChange={(e) => setEditingPageName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          renamePage(
                            page.id,
                            editingPageName.trim() || page.name,
                          );
                          setEditingPageId(null);
                        } else if (e.key === "Escape") {
                          setEditingPageId(null);
                        }
                      }}
                      className="w-24 text-xs focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => {
                        renamePage(
                          page.id,
                          editingPageName.trim() || page.name,
                        );
                        setEditingPageId(null);
                      }}
                      className="text-[11px] font-semibold text-blue-600"
                    >
                      OK
                    </button>
                  </span>
                ) : (
                  <div
                    key={page.id}
                    className={`inline-flex items-center rounded border text-xs ${
                      isCurrent
                        ? "border-blue-600 bg-blue-600 text-white font-medium"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActivePage(page.id)}
                      onDoubleClick={() => {
                        setEditingPageId(page.id);
                        setEditingPageName(page.name);
                      }}
                      title="Click to switch, double-click to rename"
                      className="px-2.5 py-0.5"
                    >
                      {page.name}
                    </button>
                    {project.pages.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deletePage(page.id)}
                        title={`Delete ${page.name}`}
                        className={`pr-1.5 text-[11px] ${
                          isCurrent
                            ? "text-blue-100 hover:text-white"
                            : "text-slate-400 hover:text-red-600"
                        }`}
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
              <button
                type="button"
                onClick={addPage}
                className="rounded border border-dashed border-slate-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-600 hover:border-blue-400 hover:text-blue-600"
              >
                + Page
              </button>
              {activePage && (
                <span className="ml-1 font-mono text-[11px] text-slate-400">
                  {activePage.path}
                </span>
              )}
            </div>

            <form
              onSubmit={handleApplyQuickLogic}
              className="flex flex-wrap items-center gap-1.5 text-xs"
            >
              <span className="text-[11px] font-semibold text-slate-500">
                Button Logic:
              </span>
              <select
                value={quickBtnId}
                onChange={(e) => setQuickBtnId(e.target.value)}
                aria-label="Button to wire"
                className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs"
              >
                {buttonTargets.length === 0 ? (
                  <option value="hero-button">No buttons on page</option>
                ) : (
                  buttonTargets.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))
                )}
              </select>
              <select
                value={quickActionKind}
                onChange={(e) =>
                  setQuickActionKind(e.target.value as QuickButtonActionKind)
                }
                aria-label="Action type"
                className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs"
              >
                <option value="navigate">Go to Page</option>
                <option value="popup">Popup Modal</option>
                <option value="alert">Alert</option>
                <option value="notify">Status Note</option>
              </select>

              {quickActionKind === "navigate" ? (
                <select
                  value={quickTargetPageId}
                  onChange={(e) => setQuickTargetPageId(e.target.value)}
                  aria-label="Target page"
                  className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs"
                >
                  {project.pages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  {quickActionKind === "popup" && (
                    <input
                      type="text"
                      value={quickTitle}
                      onChange={(e) => setQuickTitle(e.target.value)}
                      placeholder="Title"
                      className="w-24 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs"
                    />
                  )}
                  <input
                    type="text"
                    value={quickMessage}
                    onChange={(e) => setQuickMessage(e.target.value)}
                    placeholder="Message"
                    className="w-32 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs"
                  />
                </>
              )}

              <button
                type="submit"
                disabled={buttonTargets.length === 0}
                className="rounded bg-slate-800 px-2 py-0.5 text-xs font-medium text-white hover:bg-slate-900 disabled:opacity-40"
              >
                Wire
              </button>
            </form>
          </div>
        )}

        {statusMessage && (
          <div className="flex items-center justify-between bg-slate-800 px-4 py-1 text-xs text-slate-100 shrink-0">
            <span>{statusMessage}</span>
            <button
              type="button"
              onClick={clearStatus}
              className="text-slate-400 hover:text-white ml-4"
            >
              ✕
            </button>
          </div>
        )}

        {editorMode === "logic" ? (
          <LogicEditor />
        ) : (
          <div className="flex flex-1 overflow-hidden">
            <ComponentLibrary onAdd={(type) => addComponent(type)} />

            <main
              onClick={() => setSelectedId(null)}
              className="flex-1 overflow-auto p-6 bg-slate-100"
            >
              <div className="mx-auto max-w-4xl rounded-lg border border-slate-200 bg-white shadow-2xs overflow-hidden">
                <CanvasRenderer node={project.root} />
              </div>
            </main>

            <PropertiesPanel
              selectedId={selectedId}
              selectedIds={selectedIds}
              onDelete={deleteNode}
            />
          </div>
        )}

        <DragOverlay>
          {activeDragLabel ? (
            <div className="rounded-md border border-blue-500 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 shadow-md">
              {activeDragLabel}
            </div>
          ) : null}
        </DragOverlay>

        {exportModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-3xl rounded-xl bg-white shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadProjectZip(project)}
                    className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    Download .zip
                  </button>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Export Full-Stack Code
                  </h2>
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                    {activeExportFilename}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {copiedCode ? "Copied!" : "Copy"}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCode}
                    className="rounded bg-slate-800 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-900"
                  >
                    Download .ts
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportModalOpen(false)}
                    className="text-slate-400 hover:text-slate-600 ml-1"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1 border-b border-slate-200 bg-slate-50 px-4 py-2">
                {(
                  [
                    { id: "all", label: "Full Bundle" },
                    { id: "react", label: "React UI" },
                    { id: "schemas", label: "Server Schemas" },
                    { id: "routes", label: "Backend Routes" },
                  ] as Array<{ id: ExportTab; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setExportTab(tab.id);
                      setCopiedCode(false);
                    }}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      exportTab === tab.id
                        ? "bg-blue-600 text-white"
                        : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <pre className="flex-1 overflow-auto bg-slate-950 p-4 text-xs text-slate-100 font-mono">
                <code>{activeExportCode}</code>
              </pre>
            </div>
          </div>
        )}

        {importModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-xl rounded-xl bg-white shadow-xl overflow-hidden flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Import Project JSON
                </h2>
                <button
                  type="button"
                  onClick={() => setImportModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>
              <div className="p-4 space-y-3">
                <textarea
                  rows={10}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="Paste exported project JSON here..."
                  className="w-full rounded-lg border border-slate-300 p-2.5 font-mono text-xs focus:border-blue-500 focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setImportModalOpen(false)}
                    className="rounded border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    Import
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {popupModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">
                  {popupModal.title}
                </h3>
                <button
                  type="button"
                  onClick={closePopupModal}
                  className="text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>
              <p className="text-sm text-slate-600">{popupModal.message}</p>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={closePopupModal}
                  className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DndContext>
  );
}

export default App;
