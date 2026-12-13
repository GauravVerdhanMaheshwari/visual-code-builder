import React, { useCallback, useEffect, useState } from "react";
import {
  addEdge,
  Background,
  Controls,
  ReactFlow,
  type Connection,
  type EdgeChangeset,
  type NodeChangeset,
} from "@xyflow/react";
import "@xyflow/react/style.css";
import { useEditorStore } from "../store/useEditorStore";
import type {
  ComponentNode,
  LogicFlowEdge,
  LogicFlowNode,
} from "../types/editor";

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

export const LogicEditor: React.FC = () => {
  const logicNodes = useEditorStore((s) => s.project.logicNodes);
  const logicEdges = useEditorStore((s) => s.project.logicEdges);
  const pages = useEditorStore((s) => s.project.pages);
  const addLogicNode = useEditorStore((s) => s.addLogicNode);
  const setLogicGraph = useEditorStore((s) => s.setLogicGraph);
  const updateLogicNodeData = useEditorStore((s) => s.updateLogicNodeData);
  const deleteLogicNode = useEditorStore((s) => s.deleteLogicNode);
  const deleteLogicEdge = useEditorStore((s) => s.deleteLogicEdge);

  const [selectedLogicNodeId, setSelectedLogicNodeId] = useState<string | null>(
    logicNodes[0]?.id ?? null,
  );
  const [selectedLogicEdgeId, setSelectedLogicEdgeId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (
      selectedLogicNodeId &&
      !logicNodes.some((n) => n.id === selectedLogicNodeId)
    ) {
      setSelectedLogicNodeId(logicNodes[0]?.id ?? null);
    }
  }, [logicNodes, selectedLogicNodeId]);

  useEffect(() => {
    if (
      selectedLogicEdgeId &&
      !logicEdges.some((e) => e.id === selectedLogicEdgeId)
    ) {
      setSelectedLogicEdgeId(null);
    }
  }, [logicEdges, selectedLogicEdgeId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedLogicNodeId) {
          e.preventDefault();
          deleteLogicNode(selectedLogicNodeId);
        } else if (selectedLogicEdgeId) {
          e.preventDefault();
          deleteLogicEdge(selectedLogicEdgeId);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    selectedLogicNodeId,
    selectedLogicEdgeId,
    deleteLogicNode,
    deleteLogicEdge,
  ]);

  const onNodesChange = useCallback(
    (changes: NodeChangeset<LogicFlowNode>) => {
      const nextNodes = changes.applyTo(logicNodes);
      setLogicGraph(nextNodes, logicEdges);
    },
    [logicNodes, logicEdges, setLogicGraph],
  );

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

  const selectedLogicNode =
    logicNodes.find((n) => n.id === selectedLogicNodeId) ?? null;

  const buttonOptions = pages.flatMap((page) =>
    collectButtonNodes(page.root, page.name),
  );

  return (
    <div className="flex flex-1 overflow-hidden bg-slate-50">
      <div className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mr-1">
              Logic Nodes
            </span>
            <button
              type="button"
              onClick={() => addLogicNode("trigger")}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              + Trigger
            </button>
            <button
              type="button"
              onClick={() => addLogicNode("navigate")}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              + Navigate
            </button>
            <button
              type="button"
              onClick={() => addLogicNode("popup")}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              + Popup
            </button>
            <button
              type="button"
              onClick={() => addLogicNode("alert")}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              + Alert
            </button>
            <button
              type="button"
              onClick={() => addLogicNode("notify")}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              + Notify
            </button>
          </div>
          <span className="text-xs text-slate-500">
            Drag from a handle to connect a Trigger to an Action.
          </span>
        </div>

        <div className="flex-1">
          <ReactFlow
            nodes={logicNodes}
            edges={logicEdges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => {
              setSelectedLogicNodeId(node.id);
              setSelectedLogicEdgeId(null);
            }}
            onEdgeClick={(_, edge) => {
              setSelectedLogicEdgeId(edge.id);
              setSelectedLogicNodeId(null);
            }}
            fitView
          >
            <Background />
            <Controls />
          </ReactFlow>
        </div>
      </div>

      <aside className="w-72 shrink-0 border-l border-slate-200 bg-white p-4 space-y-4 overflow-y-auto">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Logic Inspector
        </h2>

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
              <button
                type="button"
                onClick={() => deleteLogicNode(selectedLogicNode.id)}
                className="rounded border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 hover:bg-red-100"
              >
                Delete
              </button>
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
        ) : selectedLogicEdgeId ? (
          <div className="space-y-2">
            <p className="text-xs font-mono text-slate-500">
              Edge: {selectedLogicEdgeId}
            </p>
            <button
              type="button"
              onClick={() => deleteLogicEdge(selectedLogicEdgeId)}
              className="rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
            >
              Delete Connection
            </button>
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Click a node or connection in the flow graph to inspect or delete
            it.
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
