import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  addEdge,
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useReactFlow,
  type Connection,
  type EdgeChangeset,
  type NodeChangeset,
  type NodeProps,
  type NodeTypes,
  type OnSelectionChangeParams,
} from "@xyflow/react";
import "@xyflow/react/style.css";
import { useEditorStore } from "../store/useEditorStore";
import type {
  ComponentNode,
  LogicFlowEdge,
  LogicFlowNode,
  LogicFlowNodeData,
  LogicNodeKind,
  ServerFieldType,
} from "../types/editor";

const LOGIC_MIME = "application/x-visualforge-logic-kind";

function collectButtonNodes(
  node: ComponentNode,
  pageName: string,
): Array<{ id: string; label: string }> {
  const results: Array<{ id: string; label: string }> = [];
  if (node.type === "button") {
    results.push({
      id: node.id,
      label: `${node.props.text || "Button"} (${pageName} · ${node.id})`,
    });
  }
  for (const child of node.children) {
    results.push(...collectButtonNodes(child, pageName));
  }
  return results;
}

const PageShapeNode: React.FC<NodeProps> = ({ data, selected }) => {
  const nodeData = data as LogicFlowNodeData;
  const pages = useEditorStore((s) => s.project.pages);
  const linkedPage = pages.find((p) => p.id === nodeData.targetPageId);

  return (
    <div
      className={`flex h-36 w-36 flex-col justify-between rounded-xl border-2 bg-white p-3 shadow-sm transition ${
        selected
          ? "border-blue-600 ring-2 ring-blue-200"
          : "border-indigo-300 hover:border-indigo-500"
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!bg-indigo-600"
      />
      <div className="flex items-center justify-between gap-1">
        <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-indigo-700">
          PAGE
        </span>
        <span className="truncate font-mono text-[10px] text-slate-400">
          {nodeData.routePath || linkedPage?.path || "/"}
        </span>
      </div>
      <div className="my-auto">
        <p className="line-clamp-2 text-xs font-semibold text-slate-900">
          {linkedPage?.name || nodeData.label}
        </p>
        <p className="mt-0.5 truncate text-[10px] text-slate-500">
          {nodeData.label}
        </p>
      </div>
      <span className="text-[10px] font-medium text-indigo-600">
        Double-click to design
      </span>
      <Handle
        type="source"
        position={Position.Right}
        className="!bg-indigo-600"
      />
    </div>
  );
};

const BackendShapeNode: React.FC<NodeProps> = ({ data, selected }) => {
  const nodeData = data as LogicFlowNodeData;
  const method =
    nodeData.method ||
    (nodeData.kind === "api-get"
      ? "GET"
      : nodeData.kind === "api-post"
        ? "POST"
        : "CUSTOM");

  const badgeTone =
    method === "GET"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : method === "POST"
        ? "bg-amber-50 text-amber-800 border-amber-200"
        : "bg-purple-50 text-purple-700 border-purple-200";

  return (
    <div
      className={`min-w-48 max-w-60 rounded-lg border-2 bg-white p-3 shadow-sm transition ${
        selected
          ? "border-blue-600 ring-2 ring-blue-200"
          : "border-slate-300 hover:border-slate-500"
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!bg-slate-700"
      />
      <div className="flex items-center justify-between gap-2">
        <span
          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${badgeTone}`}
        >
          {method}
        </span>
        <span className="truncate font-mono text-[11px] text-slate-600">
          {nodeData.endpoint || "/api/..."}
        </span>
      </div>
      <p className="mt-2 text-xs font-semibold text-slate-900">
        {nodeData.label}
      </p>
      {(nodeData.mappedFieldIds?.length ?? 0) > 0 && (
        <p className="mt-1 font-mono text-[10px] text-teal-700">
          {nodeData.mappedFieldIds!.length} mapped field(s)
        </p>
      )}
      {nodeData.handlerCode && (
        <pre className="mt-1.5 max-h-14 overflow-hidden rounded bg-slate-950 p-1.5 font-mono text-[10px] text-slate-200">
          {nodeData.handlerCode}
        </pre>
      )}
      <Handle
        type="source"
        position={Position.Right}
        className="!bg-slate-700"
      />
    </div>
  );
};

const ServerShapeNode: React.FC<NodeProps> = ({ data, selected }) => {
  const nodeData = data as LogicFlowNodeData;
  const fields = nodeData.fields ?? [];
  const records = nodeData.mockRecords ?? [];

  return (
    <div
      className={`min-w-52 max-w-64 rounded-lg border-2 bg-white p-3 shadow-sm transition ${
        selected
          ? "border-blue-600 ring-2 ring-blue-200"
          : "border-teal-300 hover:border-teal-500"
      }`}
    >
      <Handle type="target" position={Position.Left} className="!bg-teal-600" />
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
        <span className="rounded bg-teal-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-teal-700">
          SERVER / SCHEMA
        </span>
        <span className="text-[10px] font-medium text-slate-400">
          {records.length} {records.length === 1 ? "row" : "rows"}
        </span>
      </div>
      <p className="mt-1.5 text-xs font-semibold text-slate-900">
        {nodeData.label}
      </p>
      <div className="mt-2 space-y-1">
        {fields.length === 0 ? (
          <p className="text-[11px] italic text-slate-400">
            No fields yet — click to add
          </p>
        ) : (
          fields.map((field) => (
            <div
              key={field.id}
              className="flex items-center justify-between rounded bg-slate-50 px-2 py-0.5 text-[11px]"
            >
              <span className="truncate font-mono text-slate-800">
                {field.name}
                {field.required ? "*" : ""}
              </span>
              <span className="ml-2 shrink-0 font-mono text-[10px] text-teal-700">
                {field.type}
              </span>
            </div>
          ))
        )}
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!bg-teal-600"
      />
    </div>
  );
};

const NODE_TYPES: NodeTypes = {
  pageShape: PageShapeNode,
  backendShape: BackendShapeNode,
  serverShape: ServerShapeNode,
};

const DraggableShapeButton: React.FC<{
  kind: LogicNodeKind;
  label: string;
  className: string;
  onAdd: (kind: LogicNodeKind) => void;
}> = ({ kind, label, className, onAdd }) => {
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(LOGIC_MIME, kind);
        e.dataTransfer.setData("text/plain", kind);
        e.dataTransfer.effectAllowed = "copy";
      }}
      onClick={() => onAdd(kind)}
      className={`${className} cursor-grab active:cursor-grabbing`}
    >
      {label}
    </button>
  );
};

const LogicEditorInner: React.FC = () => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const dragSnapshotRef = useRef<{
    nodes: LogicFlowNode[];
    edges: LogicFlowEdge[];
  } | null>(null);
  const { screenToFlowPosition } = useReactFlow();

  const logicNodes = useEditorStore((s) => s.project.logicNodes);
  const logicEdges = useEditorStore((s) => s.project.logicEdges);
  const pages = useEditorStore((s) => s.project.pages);
  const copiedLogicNodes = useEditorStore((s) => s.copiedLogicNodes);

  const addLogicNode = useEditorStore((s) => s.addLogicNode);
  const setLogicGraph = useEditorStore((s) => s.setLogicGraph);
  const updateLogicNodeData = useEditorStore((s) => s.updateLogicNodeData);
  const toggleMappedField = useEditorStore((s) => s.toggleMappedField);
  const addMockRecord = useEditorStore((s) => s.addMockRecord);
  const copySelectedLogicNodes = useEditorStore(
    (s) => s.copySelectedLogicNodes,
  );
  const pasteLogicNodes = useEditorStore((s) => s.pasteLogicNodes);
  const deleteLogicNode = useEditorStore((s) => s.deleteLogicNode);
  const deleteLogicEdge = useEditorStore((s) => s.deleteLogicEdge);
  const renamePage = useEditorStore((s) => s.renamePage);
  const setActivePage = useEditorStore((s) => s.setActivePage);
  const setEditorMode = useEditorStore((s) => s.setEditorMode);
  const addServerField = useEditorStore((s) => s.addServerField);
  const updateServerField = useEditorStore((s) => s.updateServerField);
  const removeServerField = useEditorStore((s) => s.removeServerField);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);

  const [selectedLogicNodeIds, setSelectedLogicNodeIds] = useState<string[]>(
    logicNodes[0] ? [logicNodes[0].id] : [],
  );
  const [selectedLogicEdgeIds, setSelectedLogicEdgeIds] = useState<string[]>(
    [],
  );

  useEffect(() => {
    setSelectedLogicNodeIds((prev) =>
      prev.filter((id) => logicNodes.some((n) => n.id === id)),
    );
  }, [logicNodes]);

  useEffect(() => {
    setSelectedLogicEdgeIds((prev) =>
      prev.filter((id) => logicEdges.some((e) => e.id === id)),
    );
  }, [logicEdges]);

  const syncNodeSelection = useCallback((ids: string[]) => {
    setSelectedLogicNodeIds(ids);
    setSelectedLogicEdgeIds([]);
    useEditorStore.setState((state) => ({
      project: {
        ...state.project,
        logicNodes: state.project.logicNodes.map((n) => ({
          ...n,
          selected: ids.includes(n.id),
        })),
        logicEdges: state.project.logicEdges.map((e) => ({
          ...e,
          selected: false,
        })),
      },
    }));
  }, []);

  const handlePasteAndSelect = useCallback(() => {
    if (copiedLogicNodes.length === 0) return;
    const created = pasteLogicNodes();
    if (created.length > 0) {
      syncNodeSelection(created.map((n) => n.id));
    }
  }, [copiedLogicNodes, pasteLogicNodes, syncNodeSelection]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedLogicNodeIds.length > 0) {
      const idSet = new Set(selectedLogicNodeIds);
      const nextNodes = logicNodes.filter((n) => !idSet.has(n.id));
      const nextEdges = logicEdges.filter(
        (e) => !idSet.has(e.source) && !idSet.has(e.target),
      );
      setLogicGraph(nextNodes, nextEdges);
      setSelectedLogicNodeIds([]);
      return;
    }

    if (selectedLogicEdgeIds.length > 0) {
      const edgeSet = new Set(selectedLogicEdgeIds);
      const nextEdges = logicEdges.filter((e) => !edgeSet.has(e.id));
      setLogicGraph(logicNodes, nextEdges);
      setSelectedLogicEdgeIds([]);
    }
  }, [
    selectedLogicNodeIds,
    selectedLogicEdgeIds,
    logicNodes,
    logicEdges,
    setLogicGraph,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        syncNodeSelection(logicNodes.map((n) => n.id));
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "c") {
        if (selectedLogicNodeIds.length > 0) {
          e.preventDefault();
          copySelectedLogicNodes(selectedLogicNodeIds);
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "v") {
        if (copiedLogicNodes.length > 0) {
          e.preventDefault();
          handlePasteAndSelect();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if (e.metaKey || e.ctrlKey) return;

      if (e.key === "Delete" || e.key === "Backspace") {
        if (
          selectedLogicNodeIds.length > 0 ||
          selectedLogicEdgeIds.length > 0
        ) {
          e.preventDefault();
          handleDeleteSelected();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    logicNodes,
    selectedLogicNodeIds,
    selectedLogicEdgeIds,
    copiedLogicNodes,
    syncNodeSelection,
    handlePasteAndSelect,
    handleDeleteSelected,
    copySelectedLogicNodes,
    undo,
    redo,
  ]);

  const onNodesChange = useCallback(
    (changes: NodeChangeset<LogicFlowNode>) => {
      const nextNodes = changes.applyTo(logicNodes);
      const hasPositionChange = nextNodes.some((nextNode) => {
        const prevNode = logicNodes.find((n) => n.id === nextNode.id);
        return (
          prevNode &&
          (prevNode.position.x !== nextNode.position.x ||
            prevNode.position.y !== nextNode.position.y)
        );
      });
      setLogicGraph(nextNodes, logicEdges, {
        recordHistory: !hasPositionChange,
      });
    },
    [logicNodes, logicEdges, setLogicGraph],
  );

  const onNodeDragStart = useCallback(() => {
    dragSnapshotRef.current = {
      nodes: structuredClone(logicNodes),
      edges: structuredClone(logicEdges),
    };
  }, [logicNodes, logicEdges]);

  const onNodeDragStop = useCallback(() => {
    const snap = dragSnapshotRef.current;
    dragSnapshotRef.current = null;
    if (!snap) return;

    const currentNodes = useEditorStore.getState().project.logicNodes;
    const moved = snap.nodes.some((prev) => {
      const curr = currentNodes.find((n) => n.id === prev.id);
      return (
        curr &&
        (curr.position.x !== prev.position.x ||
          curr.position.y !== prev.position.y)
      );
    });

    if (!moved) return;

    useEditorStore.setState((state) => ({
      project: {
        ...state.project,
        logicNodes: snap.nodes,
        logicEdges: snap.edges,
      },
    }));
    setLogicGraph(currentNodes, logicEdges, { recordHistory: true });
  }, [logicEdges, setLogicGraph]);

  const onEdgesChange = useCallback(
    (changes: EdgeChangeset<LogicFlowEdge>) => {
      const nextEdges = changes.applyTo(logicEdges);
      setLogicGraph(logicNodes, nextEdges);
    },
    [logicNodes, logicEdges, setLogicGraph],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      const nextEdges = addEdge<LogicFlowEdge>(
        { ...connection, label: "then" },
        logicEdges,
      );
      setLogicGraph(logicNodes, nextEdges);
    },
    [logicNodes, logicEdges, setLogicGraph],
  );

  const onSelectionChange = useCallback(
    (params: OnSelectionChangeParams<LogicFlowNode, LogicFlowEdge>) => {
      setSelectedLogicNodeIds(params.nodes.map((n) => n.id));
      setSelectedLogicEdgeIds(params.edges.map((e) => e.id));
    },
    [],
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const rawKind = (e.dataTransfer.getData(LOGIC_MIME) ||
        e.dataTransfer.getData("text/plain")) as LogicNodeKind;
      if (!rawKind) return;

      const position = screenToFlowPosition({
        x: e.clientX,
        y: e.clientY,
      });
      addLogicNode(rawKind, position);
    },
    [screenToFlowPosition, addLogicNode],
  );

  const primarySelectedNodeId =
    selectedLogicNodeIds[selectedLogicNodeIds.length - 1] ?? null;
  const selectedLogicNode =
    logicNodes.find((n) => n.id === primarySelectedNodeId) ?? null;

  const buttonOptions = pages.flatMap((page) =>
    collectButtonNodes(page.root, page.name),
  );

  const isBackendKind =
    selectedLogicNode?.data.kind === "api-get" ||
    selectedLogicNode?.data.kind === "api-post" ||
    selectedLogicNode?.data.kind === "backend-logic";

  const connectedServers = selectedLogicNode
    ? logicEdges
        .filter(
          (e) =>
            e.source === selectedLogicNode.id ||
            e.target === selectedLogicNode.id,
        )
        .map((e) =>
          logicNodes.find(
            (n) =>
              n.id ===
              (e.source === selectedLogicNode.id ? e.target : e.source),
          ),
        )
        .filter((n): n is LogicFlowNode =>
          Boolean(n && n.data.kind === "server"),
        )
    : [];

  return (
    <div className="flex flex-1 overflow-hidden bg-slate-50">
      <div className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mr-1">
              Drag or Click Shapes
            </span>
            <DraggableShapeButton
              kind="page"
              label="+ Page Shape"
              onAdd={addLogicNode}
              className="rounded border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
            />
            <DraggableShapeButton
              kind="api-get"
              label="+ GET API"
              onAdd={addLogicNode}
              className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
            />
            <DraggableShapeButton
              kind="api-post"
              label="+ POST API"
              onAdd={addLogicNode}
              className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
            />
            <DraggableShapeButton
              kind="backend-logic"
              label="+ Logic Block"
              onAdd={addLogicNode}
              className="rounded border border-purple-200 bg-purple-50 px-2.5 py-1 text-xs font-medium text-purple-700 hover:bg-purple-100"
            />
            <DraggableShapeButton
              kind="server"
              label="+ Server Schema"
              onAdd={addLogicNode}
              className="rounded border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-100"
            />
            <span className="mx-1 h-4 w-px bg-slate-200" />
            <DraggableShapeButton
              kind="trigger"
              label="+ Trigger"
              onAdd={addLogicNode}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            />
            <DraggableShapeButton
              kind="navigate"
              label="+ Navigate"
              onAdd={addLogicNode}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            />
            <DraggableShapeButton
              kind="popup"
              label="+ Popup"
              onAdd={addLogicNode}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            />
            <DraggableShapeButton
              kind="alert"
              label="+ Alert"
              onAdd={addLogicNode}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            />
            <DraggableShapeButton
              kind="notify"
              label="+ Notify"
              onAdd={addLogicNode}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            />
            <span className="mx-1 h-4 w-px bg-slate-200" />
            <button
              type="button"
              disabled={selectedLogicNodeIds.length === 0}
              onClick={() => copySelectedLogicNodes(selectedLogicNodeIds)}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Copy
              {selectedLogicNodeIds.length > 1
                ? ` (${selectedLogicNodeIds.length})`
                : ""}
            </button>
            <button
              type="button"
              disabled={copiedLogicNodes.length === 0}
              onClick={handlePasteAndSelect}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Paste
              {copiedLogicNodes.length > 1
                ? ` (${copiedLogicNodes.length})`
                : ""}
            </button>
            {(selectedLogicNodeIds.length > 0 ||
              selectedLogicEdgeIds.length > 0) && (
              <button
                type="button"
                onClick={handleDeleteSelected}
                className="rounded border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
              >
                Delete (
                {selectedLogicNodeIds.length + selectedLogicEdgeIds.length})
              </button>
            )}
          </div>
          <span className="text-xs text-slate-500">
            Shift/Drag multi-select · Ctrl+A all · Ctrl+C/V · Ctrl+Z full move
          </span>
        </div>

        <div
          ref={wrapperRef}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          className="flex-1"
        >
          <ReactFlow
            nodes={logicNodes}
            edges={logicEdges}
            nodeTypes={NODE_TYPES}
            selectionOnDrag
            selectionMode={SelectionMode.Partial}
            multiSelectionKeyCode={["Shift", "Meta", "Control"]}
            onNodesChange={onNodesChange}
            onNodeDragStart={onNodeDragStart}
            onNodeDragStop={onNodeDragStop}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onSelectionChange={onSelectionChange}
            onNodeDoubleClick={(_, node) => {
              const d = node.data as LogicFlowNodeData;
              if (d.kind === "page" && d.targetPageId) {
                setActivePage(d.targetPageId);
                setEditorMode("design");
              }
            }}
            fitView
          >
            <Background />
            <Controls />
          </ReactFlow>
        </div>
      </div>

      <aside className="w-80 shrink-0 border-l border-slate-200 bg-white p-4 space-y-4 overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Shape &amp; Logic Inspector
          </h2>
          {selectedLogicNodeIds.length > 1 && (
            <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
              {selectedLogicNodeIds.length} selected
            </span>
          )}
        </div>

        {selectedLogicNodeIds.length > 1 && (
          <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-2.5 space-y-2">
            <p className="text-xs font-medium text-slate-800">
              {selectedLogicNodeIds.length} nodes selected (inspecting last
              selected)
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => copySelectedLogicNodes(selectedLogicNodeIds)}
                className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Copy All ({selectedLogicNodeIds.length})
              </button>
              <button
                type="button"
                onClick={handleDeleteSelected}
                className="rounded border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
              >
                Delete All
              </button>
            </div>
          </div>
        )}

        {selectedLogicNode ? (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-mono uppercase text-blue-600">
                  {selectedLogicNode.data.kind}
                </span>
                <p className="text-xs text-slate-400 font-mono">
                  {selectedLogicNode.id}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => copySelectedLogicNodes(selectedLogicNodeIds)}
                  className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  Copy
                </button>
                <button
                  type="button"
                  onClick={() => deleteLogicNode(selectedLogicNode.id)}
                  className="rounded border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 hover:bg-red-100"
                >
                  Delete
                </button>
              </div>
            </div>

            <label className="block text-xs font-medium text-slate-700">
              Label
              <input
                type="text"
                value={selectedLogicNode.data.label}
                onChange={(e) =>
                  updateLogicNodeData(selectedLogicNode.id, {
                    label: e.target.value,
                  })
                }
                className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
              />
            </label>

            {selectedLogicNode.data.kind === "page" && (
              <div className="space-y-3 rounded-lg border border-indigo-100 bg-indigo-50/40 p-2.5">
                <label className="block text-xs font-medium text-slate-700">
                  Linked Page
                  <select
                    value={selectedLogicNode.data.targetPageId ?? ""}
                    onChange={(e) => {
                      const nextPageId = e.target.value;
                      const found = pages.find((p) => p.id === nextPageId);
                      updateLogicNodeData(selectedLogicNode.id, {
                        targetPageId: nextPageId,
                        label: found
                          ? `${found.name} Page`
                          : selectedLogicNode.data.label,
                        routePath:
                          found?.path ?? selectedLogicNode.data.routePath,
                      });
                    }}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm"
                  >
                    {pages.map((page) => (
                      <option key={page.id} value={page.id}>
                        {page.name} ({page.path})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-medium text-slate-700">
                  Route Path
                  <input
                    type="text"
                    value={selectedLogicNode.data.routePath ?? "/"}
                    onChange={(e) => {
                      const nextPath = e.target.value;
                      updateLogicNodeData(selectedLogicNode.id, {
                        routePath: nextPath,
                      });
                      if (selectedLogicNode.data.targetPageId) {
                        const page = pages.find(
                          (p) => p.id === selectedLogicNode.data.targetPageId,
                        );
                        if (page) {
                          renamePage(page.id, page.name, nextPath);
                        }
                      }
                    }}
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                  />
                </label>

                {selectedLogicNode.data.targetPageId && (
                  <button
                    type="button"
                    onClick={() => {
                      setActivePage(selectedLogicNode.data.targetPageId!);
                      setEditorMode("design");
                    }}
                    className="w-full rounded bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                  >
                    Open Page in Design Canvas
                  </button>
                )}
              </div>
            )}

            {isBackendKind && (
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                <label className="block text-xs font-medium text-slate-700">
                  Method
                  <select
                    value={
                      selectedLogicNode.data.method ||
                      (selectedLogicNode.data.kind === "api-get"
                        ? "GET"
                        : selectedLogicNode.data.kind === "api-post"
                          ? "POST"
                          : "CUSTOM")
                    }
                    onChange={(e) =>
                      updateLogicNodeData(selectedLogicNode.id, {
                        method: e.target.value as "GET" | "POST" | "CUSTOM",
                      })
                    }
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm"
                  >
                    <option value="GET">GET</option>
                    <option value="POST">POST</option>
                    <option value="CUSTOM">CUSTOM</option>
                  </select>
                </label>

                <label className="block text-xs font-medium text-slate-700">
                  Endpoint Route
                  <input
                    type="text"
                    value={selectedLogicNode.data.endpoint ?? "/api/endpoint"}
                    onChange={(e) =>
                      updateLogicNodeData(selectedLogicNode.id, {
                        endpoint: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                  />
                </label>

                <label className="block text-xs font-medium text-slate-700">
                  Logic / Handler Snippet
                  <textarea
                    rows={4}
                    value={selectedLogicNode.data.handlerCode ?? ""}
                    onChange={(e) =>
                      updateLogicNodeData(selectedLogicNode.id, {
                        handlerCode: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded border border-slate-300 bg-slate-950 p-2 font-mono text-xs text-slate-100"
                  />
                </label>

                <div className="border-t border-slate-200 pt-2 space-y-1.5">
                  <span className="block text-xs font-semibold text-slate-700">
                    Connected Server Field Mapping
                  </span>
                  {connectedServers.length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                      Connect this shape to a Server / Schema shape to map
                      fields.
                    </p>
                  ) : (
                    connectedServers.map((srv) => (
                      <div key={srv.id} className="space-y-1">
                        <p className="font-mono text-[11px] font-medium text-teal-700">
                          {srv.data.label}
                        </p>
                        {(srv.data.fields ?? []).map((fld) => {
                          const checked = (
                            selectedLogicNode.data.mappedFieldIds ?? []
                          ).includes(fld.id);
                          return (
                            <label
                              key={fld.id}
                              className="flex items-center justify-between rounded bg-white px-2 py-1 text-[11px] border border-slate-200"
                            >
                              <span className="flex items-center gap-1.5 font-mono text-slate-800">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    toggleMappedField(
                                      selectedLogicNode.id,
                                      fld.id,
                                    )
                                  }
                                />
                                {fld.name}
                              </span>
                              <span className="font-mono text-[10px] text-slate-400">
                                {fld.type}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {selectedLogicNode.data.kind === "server" && (
              <div className="space-y-3 rounded-lg border border-teal-100 bg-teal-50/40 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Server Fields
                  </span>
                  <button
                    type="button"
                    onClick={() => addServerField(selectedLogicNode.id)}
                    className="rounded bg-teal-600 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-teal-700"
                  >
                    + Add Field
                  </button>
                </div>

                {(selectedLogicNode.data.fields ?? []).map((field) => (
                  <div
                    key={field.id}
                    className="space-y-1.5 rounded border border-slate-200 bg-white p-2"
                  >
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={field.name}
                        onChange={(e) =>
                          updateServerField(selectedLogicNode.id, field.id, {
                            name: e.target.value,
                          })
                        }
                        aria-label="Field name"
                        className="w-full rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                      />
                      <select
                        value={field.type}
                        onChange={(e) =>
                          updateServerField(selectedLogicNode.id, field.id, {
                            type: e.target.value as ServerFieldType,
                          })
                        }
                        aria-label="Field type"
                        className="rounded border border-slate-300 bg-white px-1.5 py-1 font-mono text-xs"
                      >
                        <option value="string">string</option>
                        <option value="number">number</option>
                        <option value="boolean">boolean</option>
                        <option value="json">json</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          removeServerField(selectedLogicNode.id, field.id)
                        }
                        className="rounded px-1.5 py-1 text-[11px] text-red-600 hover:bg-red-50"
                      >
                        ×
                      </button>
                    </div>
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                      <input
                        type="checkbox"
                        checked={Boolean(field.required)}
                        onChange={(e) =>
                          updateServerField(selectedLogicNode.id, field.id, {
                            required: e.target.checked,
                          })
                        }
                      />
                      Required field
                    </label>
                  </div>
                ))}

                <div className="border-t border-teal-200/70 pt-2 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      Simulated Mock Data (
                      {(selectedLogicNode.data.mockRecords ?? []).length})
                    </span>
                    <button
                      type="button"
                      onClick={() => addMockRecord(selectedLogicNode.id)}
                      className="rounded border border-teal-600 bg-white px-2 py-0.5 text-[11px] font-medium text-teal-700 hover:bg-teal-50"
                    >
                      + Simulate Record
                    </button>
                  </div>
                  <pre className="max-h-36 overflow-auto rounded bg-slate-950 p-2 font-mono text-[10px] text-emerald-300">
                    {JSON.stringify(
                      selectedLogicNode.data.mockRecords ?? [],
                      null,
                      2,
                    )}
                  </pre>
                </div>
              </div>
            )}

            {selectedLogicNode.data.kind === "trigger" && (
              <label className="block text-xs font-medium text-slate-700">
                Source Button
                <select
                  value={selectedLogicNode.data.sourceComponentId ?? ""}
                  onChange={(e) =>
                    updateLogicNodeData(selectedLogicNode.id, {
                      sourceComponentId: e.target.value || undefined,
                    })
                  }
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm"
                >
                  <option value="">Any / First Trigger Fallback</option>
                  {buttonOptions.map((btn) => (
                    <option key={btn.id} value={btn.id}>
                      {btn.label}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {selectedLogicNode.data.kind === "navigate" && (
              <label className="block text-xs font-medium text-slate-700">
                Target Page
                <select
                  value={selectedLogicNode.data.targetPageId ?? ""}
                  onChange={(e) =>
                    updateLogicNodeData(selectedLogicNode.id, {
                      targetPageId: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm"
                >
                  {pages.map((page) => (
                    <option key={page.id} value={page.id}>
                      {page.name} ({page.path})
                    </option>
                  ))}
                </select>
              </label>
            )}

            {selectedLogicNode.data.kind === "popup" && (
              <label className="block text-xs font-medium text-slate-700">
                Popup Title
                <input
                  type="text"
                  value={selectedLogicNode.data.title ?? ""}
                  onChange={(e) =>
                    updateLogicNodeData(selectedLogicNode.id, {
                      title: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </label>
            )}

            {(selectedLogicNode.data.kind === "popup" ||
              selectedLogicNode.data.kind === "alert" ||
              selectedLogicNode.data.kind === "notify") && (
              <label className="block text-xs font-medium text-slate-700">
                Message
                <input
                  type="text"
                  value={selectedLogicNode.data.message ?? ""}
                  onChange={(e) =>
                    updateLogicNodeData(selectedLogicNode.id, {
                      message: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </label>
            )}
          </div>
        ) : selectedLogicEdgeIds.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-mono text-slate-500">
              Selected Edges: {selectedLogicEdgeIds.join(", ")}
            </p>
            <button
              type="button"
              onClick={handleDeleteSelected}
              className="rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              Delete Connection ({selectedLogicEdgeIds.length})
            </button>
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Drag a box across nodes, hold Shift/Ctrl+Click, or press Ctrl+A to
            select multiple shapes.
          </p>
        )}

        {logicEdges.length > 0 && (
          <div className="border-t border-slate-200 pt-3 space-y-1.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Connections ({logicEdges.length})
            </h3>
            {logicEdges.map((edge) => (
              <div
                key={edge.id}
                className="flex items-center justify-between rounded bg-slate-50 px-2 py-1 text-[11px] text-slate-600"
              >
                <span className="truncate font-mono">
                  {edge.source} → {edge.target}
                </span>
                <button
                  type="button"
                  onClick={() => deleteLogicEdge(edge.id)}
                  className="ml-2 text-red-600 hover:underline shrink-0"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
};

export const LogicEditor: React.FC = () => (
  <ReactFlowProvider>
    <LogicEditorInner />
  </ReactFlowProvider>
);
