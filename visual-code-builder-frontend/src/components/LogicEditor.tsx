import React, { useCallback, useEffect, useState } from "react";
import {
  addEdge,
  Background,
  Controls,
  ReactFlow,
  type Connection,
  type OnEdgesChange,
  type OnNodesChange,
} from "@xyflow/react";
import "@xyflow/react/style.css";
import { useEditorStore } from "../store/useEditorStore";
import type { LogicFlowEdge, LogicFlowNode } from "../types/editor";

export const LogicEditor: React.FC = () => {
  const logicNodes = useEditorStore((s) => s.project.logicNodes);
  const logicEdges = useEditorStore((s) => s.project.logicEdges);
  const pages = useEditorStore((s) => s.project.pages);
  const addLogicNode = useEditorStore((s) => s.addLogicNode);
  const setLogicGraph = useEditorStore((s) => s.setLogicGraph);
  const updateLogicNodeData = useEditorStore((s) => s.updateLogicNodeData);

  const [selectedLogicNodeId, setSelectedLogicNodeId] = useState<string | null>(
    logicNodes[0]?.id ?? null,
  );

  useEffect(() => {
    if (
      selectedLogicNodeId &&
      !logicNodes.some((n) => n.id === selectedLogicNodeId)
    ) {
      setSelectedLogicNodeId(logicNodes[0]?.id ?? null);
    }
  }, [logicNodes, selectedLogicNodeId]);

  const onNodesChange: OnNodesChange<LogicFlowNode> = useCallback(
    (changes) => {
      const nextNodes = changes.applyTo(logicNodes);
      setLogicGraph(nextNodes, logicEdges);
    },
    [logicNodes, logicEdges, setLogicGraph],
  );

  const onEdgesChange: OnEdgesChange<LogicFlowEdge> = useCallback(
    (changes) => {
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

  return (
    <div className="flex flex-1 overflow-hidden bg-slate-50">
      <div className="flex flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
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
              onClick={() => addLogicNode("notify")}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              + Notify
            </button>
          </div>
          <span className="text-xs text-slate-500">
            Drag from a node handle to another node to connect actions.
          </span>
        </div>

        <div className="flex-1">
          <ReactFlow
            nodes={logicNodes}
            edges={logicEdges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => setSelectedLogicNodeId(node.id)}
            fitView
          >
            <Background />
            <Controls />
          </ReactFlow>
        </div>
      </div>

      <aside className="w-72 shrink-0 border-l border-slate-200 bg-white p-4 space-y-3 overflow-y-auto">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Logic Inspector
        </h2>

        {!selectedLogicNode ? (
          <p className="text-xs text-slate-500">
            Click a node in the flow graph to configure its label, target page,
            or message.
          </p>
        ) : (
          <div className="space-y-3">
            <div>
              <span className="text-[11px] font-mono uppercase text-blue-600">
                {selectedLogicNode.data.kind}
              </span>
              <p className="text-xs text-slate-400 font-mono">
                {selectedLogicNode.id}
              </p>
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

            {selectedLogicNode.data.kind === "notify" && (
              <label className="block text-xs font-medium text-slate-700">
                Status Message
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
        )}
      </aside>
    </div>
  );
};
