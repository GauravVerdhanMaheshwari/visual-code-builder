import React, { useCallback, useEffect, useState } from "react";
import {
  addEdge,
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  type Connection,
  type EdgeChangeset,
  type NodeChangeset,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/style.css";
import { useEditorStore } from "../store/useEditorStore";
import type {
  ComponentNode,
  LogicFlowEdge,
  LogicFlowNode,
  ServerFieldType,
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

const PageShapeNode: React.FC<NodeProps<LogicFlowNode>> = ({
  data,
  selected,
}) => {
  const pages = useEditorStore((s) => s.project.pages);
  const linkedPage = pages.find((p) => p.id === data.targetPageId);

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
          {data.routePath || linkedPage?.path || "/"}
        </span>
      </div>
      <div className="my-auto">
        <p className="line-clamp-2 text-xs font-semibold text-slate-900">
          {linkedPage?.name || data.label}
        </p>
        <p className="mt-0.5 truncate text-[10px] text-slate-500">
          {data.label}
        </p>
      </div>
      <span className="text-[10px] text-indigo-600 font-medium">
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

const BackendShapeNode: React.FC<NodeProps<LogicFlowNode>> = ({
  data,
  selected,
}) => {
  const method =
    data.method ||
    (data.kind === "api-get"
      ? "GET"
      : data.kind === "api-post"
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
          {data.endpoint || "/api/..."}
        </span>
      </div>
      <p className="mt-2 text-xs font-semibold text-slate-900">{data.label}</p>
      {data.handlerCode && (
        <pre className="mt-1.5 max-h-14 overflow-hidden rounded bg-slate-950 p-1.5 font-mono text-[10px] text-slate-200">
          {data.handlerCode}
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

const ServerShapeNode: React.FC<NodeProps<LogicFlowNode>> = ({
  data,
  selected,
}) => {
  const fields = data.fields ?? [];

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
          {fields.length} {fields.length === 1 ? "field" : "fields"}
        </span>
      </div>
      <p className="mt-1.5 text-xs font-semibold text-slate-900">
        {data.label}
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

const NODE_TYPES = {
  pageShape: PageShapeNode,
  backendShape: BackendShapeNode,
  serverShape: ServerShapeNode,
};

export const LogicEditor: React.FC = () => {
  const logicNodes = useEditorStore((s) => s.project.logicNodes);
  const logicEdges = useEditorStore((s) => s.project.logicEdges);
  const pages = useEditorStore((s) => s.project.pages);
  const addLogicNode = useEditorStore((s) => s.addLogicNode);
  const setLogicGraph = useEditorStore((s) => s.setLogicGraph);
  const updateLogicNodeData = useEditorStore((s) => s.updateLogicNodeData);
  const deleteLogicNode = useEditorStore((s) => s.deleteLogicNode);
  const deleteLogicEdge = useEditorStore((s) => s.deleteLogicEdge);
  const renamePage = useEditorStore((s) => s.renamePage);
  const setActivePage = useEditorStore((s) => s.setActivePage);
  const setEditorMode = useEditorStore((s) => s.setEditorMode);
  const addServerField = useEditorStore((s) => s.addServerField);
  const updateServerField = useEditorStore((s) => s.updateServerField);
  const removeServerField = useEditorStore((s) => s.removeServerField);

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

  const isBackendKind =
    selectedLogicNode?.data.kind === "api-get" ||
    selectedLogicNode?.data.kind === "api-post" ||
    selectedLogicNode?.data.kind === "backend-logic";

  return (
    <div className="flex flex-1 overflow-hidden bg-slate-50">
      <div className="flex flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mr-1">
              Shapes &amp; Logic
            </span>
            <button
              type="button"
              onClick={() => addLogicNode("page")}
              className="rounded border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
            >
              + Page Shape
            </button>
            <button
              type="button"
              onClick={() => addLogicNode("api-get")}
              className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
            >
              + GET API
            </button>
            <button
              type="button"
              onClick={() => addLogicNode("api-post")}
              className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
            >
              + POST API
            </button>
            <button
              type="button"
              onClick={() => addLogicNode("backend-logic")}
              className="rounded border border-purple-200 bg-purple-50 px-2.5 py-1 text-xs font-medium text-purple-700 hover:bg-purple-100"
            >
              + Logic Block
            </button>
            <button
              type="button"
              onClick={() => addLogicNode("server")}
              className="rounded border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-100"
            >
              + Server Schema
            </button>
            <span className="mx-1 h-4 w-px bg-slate-200" />
            <button
              type="button"
              onClick={() => addLogicNode("trigger")}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              + Trigger
            </button>
            <button
              type="button"
              onClick={() => addLogicNode("navigate")}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              + Navigate
            </button>
            <button
              type="button"
              onClick={() => addLogicNode("popup")}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              + Popup
            </button>
            <button
              type="button"
              onClick={() => addLogicNode("alert")}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              + Alert
            </button>
            <button
              type="button"
              onClick={() => addLogicNode("notify")}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              + Notify
            </button>
          </div>
          <span className="text-xs text-slate-500">
            Double-click a Page shape to edit its UI · Delete/Backspace removes
            selected
          </span>
        </div>

        <div className="flex-1">
          <ReactFlow
            nodes={logicNodes}
            edges={logicEdges}
            nodeTypes={NODE_TYPES}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => {
              setSelectedLogicNodeId(node.id);
              setSelectedLogicEdgeId(null);
            }}
            onNodeDoubleClick={(_, node) => {
              if (node.data.kind === "page" && node.data.targetPageId) {
                setActivePage(node.data.targetPageId);
                setEditorMode("design");
              }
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

      <aside className="w-80 shrink-0 border-l border-slate-200 bg-white p-4 space-y-4 overflow-y-auto">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Shape &amp; Logic Inspector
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
              </div>
            )}

            {selectedLogicNode.data.kind === "server" && (
              <div className="space-y-2 rounded-lg border border-teal-100 bg-teal-50/40 p-2.5">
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
            Click a Page, GET/POST, Logic, Server, or Trigger shape to inspect
            or edit it.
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
