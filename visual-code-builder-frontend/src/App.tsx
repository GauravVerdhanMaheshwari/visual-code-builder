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
import {
  useEditorStore,
  type PreviewViewport,
  type QuickButtonActionKind,
} from "./store/useEditorStore";
import type { ComponentNode, ComponentType } from "./types/editor";
import { generateReactComponentCode } from "./utils/codegen";
import { findNodeById } from "./utils/tree";

const VIEWPORT_WIDTHS: Record<PreviewViewport, string> = {
  desktop: "max-w-5xl",
  tablet: "max-w-3xl",
  mobile: "max-w-sm",
};

function collectPageButtons(
  node: ComponentNode,
): Array<{ id: string; label: string }> {
  const list: Array<{ id: string; label: string }> = [];
  if (node.type === "button") {
    list.push({ id: node.id, label: node.props.text || node.id });
  }
  for (const child of node.children) {
    list.push(...collectPageButtons(child));
  }
  return list;
}

export default function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeDragLabel, setActiveDragLabel] = useState<string | null>(null);
  const [isCodeModalOpen, setIsCodeModalOpen] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [isToolbarExpanded, setIsToolbarExpanded] = useState(false);
  const [isHeaderCollapsed, setIsHeaderCollapsed] = useState(false);
  const [isQuickLogicOpen, setIsQuickLogicOpen] = useState(true);

  const project = useEditorStore((s) => s.project);
  const selectedId = useEditorStore((s) => s.selectedId);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const editorMode = useEditorStore((s) => s.editorMode);
  const isPreview = useEditorStore((s) => s.isPreview);
  const previewViewport = useEditorStore((s) => s.previewViewport);
  const statusMessage = useEditorStore((s) => s.statusMessage);
  const popupModal = useEditorStore((s) => s.popupModal);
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
  const deletePage = useEditorStore((s) => s.deletePage);
  const closePopupModal = useEditorStore((s) => s.closePopupModal);
  const wireButtonAction = useEditorStore((s) => s.wireButtonAction);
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
  const runLogicForTrigger = useEditorStore((s) => s.runLogicForTrigger);

  const pageButtons = collectPageButtons(project.root);
  const [quickButtonId, setQuickButtonId] = useState<string>(
    pageButtons[0]?.id ?? "hero-button",
  );
  const [quickActionKind, setQuickActionKind] =
    useState<QuickButtonActionKind>("navigate");
  const [quickTargetPageId, setQuickTargetPageId] = useState<string>(
    project.pages.find((p) => p.id !== project.activePageId)?.id ??
      project.pages[0]?.id ??
      "page-about",
  );
  const [quickTitle, setQuickTitle] = useState("Popup Notice");
  const [quickMessage, setQuickMessage] = useState("Button clicked!");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  React.useEffect(() => {
    if (
      pageButtons.length > 0 &&
      !pageButtons.some((b) => b.id === quickButtonId)
    ) {
      setQuickButtonId(pageButtons[0].id);
    }
  }, [pageButtons, quickButtonId]);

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
          onClickCapture={(e) => {
            const target = e.target as HTMLElement | null;
            const btn = target?.closest("button");
            if (!btn) return;
            const nodeId = btn.dataset.nodeId;
            runLogicForTrigger(nodeId, btn.textContent ?? undefined);
          }}
          className={`mx-auto ${VIEWPORT_WIDTHS[previewViewport]} rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden transition-all`}
        >
          <CanvasRenderer node={project.root} />
        </div>

        {popupModal && (
          <div
            onClick={closePopupModal}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-xl space-y-3"
            >
              <h3 className="text-base font-semibold text-slate-900">
                {popupModal.title}
              </h3>
              <p className="text-sm text-slate-600">{popupModal.message}</p>
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={closePopupModal}
                  className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  OK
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
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex h-screen flex-col bg-slate-100 text-slate-900">
        {isHeaderCollapsed ? (
          <div className="flex h-8 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-3 text-xs">
            <span className="font-semibold text-slate-700">
              VisualForge — {project.name} ({activePage?.name})
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsPreview(true)}
                className="rounded bg-blue-600 px-2 py-0.5 font-medium text-white hover:bg-blue-700"
              >
                Preview
              </button>
              <button
                type="button"
                onClick={() => setIsHeaderCollapsed(false)}
                className="rounded border border-slate-300 px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-50"
              >
                Expand Header
              </button>
            </div>
          </div>
        ) : (
          <header className="shrink-0 border-b border-slate-200 bg-white">
            <div className="flex h-11 items-center justify-between gap-2 px-3">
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
                  className="rounded border border-transparent px-1.5 py-0.5 text-sm text-slate-700 hover:border-slate-200 focus:border-blue-500 focus:outline-none truncate max-w-36"
                />

                <div className="flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5">
                  <select
                    value={project.activePageId}
                    onChange={(e) => setActivePage(e.target.value)}
                    aria-label="Active Page"
                    className="bg-transparent text-xs font-medium text-slate-700 focus:outline-none"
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
                      onChange={(e) =>
                        renamePage(activePage.id, e.target.value)
                      }
                      aria-label="Active Page Name"
                      placeholder="Page name"
                      className="w-24 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none"
                    />
                  )}
                  <button
                    type="button"
                    onClick={addPage}
                    title="Add page"
                    className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    + Page
                  </button>
                  <button
                    type="button"
                    onClick={() => activePage && deletePage(activePage.id)}
                    disabled={project.pages.length <= 1}
                    title="Delete current page"
                    className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:pointer-events-none"
                  >
                    Delete Page
                  </button>
                </div>

                <div className="flex rounded border border-slate-300 bg-slate-100 p-0.5 text-xs shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditorMode("logic")}
                    className={`rounded px-2 py-0.5 font-medium ${
                      editorMode === "logic"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Pages &amp; Logic
                  </button>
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
                </div>

                {statusMessage && (
                  <span className="text-xs text-blue-700 bg-blue-50 px-2 py-0.5 rounded truncate">
                    {statusMessage}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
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
                  onClick={() => setIsToolbarExpanded((prev) => !prev)}
                  className={`rounded border px-2.5 py-1 text-xs font-medium ${
                    isToolbarExpanded
                      ? "border-blue-300 bg-blue-50 text-blue-700"
                      : "border-slate-300 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {isToolbarExpanded ? "Hide Tools ▲" : "Tools ▼"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsPreview(true)}
                  className="rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Preview
                </button>
                <button
                  type="button"
                  onClick={() => setIsHeaderCollapsed(true)}
                  title="Collapse header"
                  className="rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  ▲
                </button>
              </div>
            </div>

            {isToolbarExpanded && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Clipboard:
                  </span>
                  <button
                    type="button"
                    onClick={() => copySelectedNode("subtree")}
                    disabled={
                      selectedIds.length === 0 ||
                      (selectedIds.length === 1 &&
                        selectedIds[0] === project.root.id)
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none"
                  >
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={pasteNode}
                    disabled={
                      !copiedNode && copiedNodes.length === 0 && !copiedStyle
                    }
                    className="rounded border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none"
                  >
                    Paste
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Project:
                  </span>
                  <button
                    type="button"
                    onClick={saveProject}
                    className="rounded border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={loadSavedProject}
                    className="rounded border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-50"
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
                    className="rounded border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Export JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCodeCopied(false);
                      setIsCodeModalOpen(true);
                    }}
                    className="rounded border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Export React
                  </button>
                  <button
                    type="button"
                    onClick={resetProject}
                    className="rounded border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={newProject}
                    className="rounded border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    New
                  </button>
                </div>
              </div>
            )}
          </header>
        )}

        {editorMode === "logic" ? (
          <LogicEditor />
        ) : (
          <div className="flex flex-1 overflow-hidden">
            <ComponentLibrary onAdd={handleAdd} />
            <div className="flex flex-1 flex-col overflow-hidden">
              <main
                onClick={() => selectNode(null)}
                className="flex-1 overflow-auto p-6"
              >
                <div className="mx-auto max-w-4xl rounded-lg bg-white shadow-sm border border-slate-200 overflow-hidden">
                  <CanvasRenderer node={project.root} />
                </div>
              </main>

              {/* Quick Logic Connector Strip inside Design Mode */}
              <div className="shrink-0 border-t border-slate-200 bg-white">
                <div className="flex items-center justify-between px-4 py-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setIsQuickLogicOpen((prev) => !prev)}
                    className="font-semibold text-slate-700 hover:text-blue-600"
                  >
                    {isQuickLogicOpen
                      ? "Quick Button Logic ▼"
                      : "Quick Button Logic ▲"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode("logic")}
                    className="text-xs font-medium text-indigo-600 hover:underline"
                  >
                    Open Full Logic &amp; Schema Graph →
                  </button>
                </div>

                {isQuickLogicOpen && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2 text-xs">
                    <span className="text-slate-500 font-medium">Button:</span>
                    <select
                      value={quickButtonId}
                      onChange={(e) => setQuickButtonId(e.target.value)}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      {pageButtons.length === 0 ? (
                        <option value="">No buttons on page</option>
                      ) : (
                        pageButtons.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.label} ({b.id})
                          </option>
                        ))
                      )}
                    </select>

                    <span className="text-slate-500 font-medium">Action:</span>
                    <select
                      value={quickActionKind}
                      onChange={(e) =>
                        setQuickActionKind(
                          e.target.value as QuickButtonActionKind,
                        )
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      <option value="navigate">Redirect to Page</option>
                      <option value="popup">Popup Modal</option>
                      <option value="alert">Browser Alert</option>
                      <option value="notify">Status Notification</option>
                    </select>

                    {quickActionKind === "navigate" ? (
                      <select
                        value={quickTargetPageId}
                        onChange={(e) => setQuickTargetPageId(e.target.value)}
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        {project.pages.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.path})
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
                            placeholder="Popup title"
                            className="w-32 rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          />
                        )}
                        <input
                          type="text"
                          value={quickMessage}
                          onChange={(e) => setQuickMessage(e.target.value)}
                          placeholder="Message..."
                          className="w-44 rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        />
                      </>
                    )}

                    <button
                      type="button"
                      disabled={pageButtons.length === 0}
                      onClick={() => {
                        const btn = pageButtons.find(
                          (b) => b.id === quickButtonId,
                        );
                        if (!btn) return;
                        wireButtonAction({
                          buttonId: btn.id,
                          buttonLabel: btn.label,
                          actionKind: quickActionKind,
                          targetPageId: quickTargetPageId,
                          title: quickTitle,
                          message: quickMessage,
                        });
                      }}
                      className="rounded bg-blue-600 px-3 py-1 font-medium text-white hover:bg-blue-700 disabled:opacity-40"
                    >
                      Connect Action
                    </button>
                  </div>
                )}
              </div>
            </div>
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
