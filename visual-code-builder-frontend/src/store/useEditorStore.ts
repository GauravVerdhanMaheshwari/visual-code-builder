import { create } from "zustand";
import { initialProject } from "../data/initialProject";
import type {
  ComponentNode,
  ComponentType,
  LogicFlowEdge,
  LogicFlowNode,
  LogicNodeKind,
  PageDocument,
  ProjectDocument,
  ServerField,
} from "../types/editor";
import {
  loadProjectFromStorage,
  parseImportedProjectJson,
  saveProjectToStorage,
} from "../utils/persistence";
import {
  clearNodeChildrenInTree,
  cloneNodeShallowWithNewId,
  cloneNodeWithNewIds,
  createNode,
  deleteNodeFromTree,
  findNodeById,
  insertNodeIntoTree,
  moveNodeInTree,
  resetNodeAppearanceInTree,
  updateNodeInTree,
} from "../utils/tree";

export type PreviewViewport = "desktop" | "tablet" | "mobile";
export type EditorMode = "design" | "logic";
export type SelectiveCopyMode = "subtree" | "self-only" | "style-only";
export type SelectiveDeleteMode = "node" | "children-only" | "reset-style";
export type QuickButtonActionKind = "navigate" | "popup" | "alert" | "notify";

const MAX_HISTORY = 50;

function cloneProject(project: ProjectDocument): ProjectDocument {
  return structuredClone(project);
}

function withUpdatedActiveRoot(
  project: ProjectDocument,
  nextRoot: ComponentNode,
): ProjectDocument {
  const nextPages = project.pages.map((page) =>
    page.id === project.activePageId ? { ...page, root: nextRoot } : page,
  );
  return {
    ...project,
    pages: nextPages,
    root: nextRoot,
  };
}

function createBlankRoot(): ComponentNode {
  return {
    id: "root-section",
    type: "section",
    props: {
      backgroundColor: "#ffffff",
      color: "#0f172a",
    },
    layout: {
      mode: "flex",
      direction: "column",
      gap: 16,
      padding: 32,
    },
    children: [],
  };
}

function buildSimulatedRecord(
  fields: ServerField[],
  index: number,
  selectedFieldIds?: string[],
): Record<string, unknown> {
  const activeFields =
    selectedFieldIds && selectedFieldIds.length > 0
      ? fields.filter((f) => selectedFieldIds.includes(f.id))
      : fields;

  const record: Record<string, unknown> = {};
  for (const field of activeFields) {
    if (field.defaultValue && field.defaultValue !== "auto") {
      record[field.name] = field.defaultValue;
      continue;
    }
    if (field.name === "id") {
      record[field.name] = `rec_${index}`;
    } else if (field.type === "number") {
      record[field.name] = index * 10;
    } else if (field.type === "boolean") {
      record[field.name] = index % 2 === 1;
    } else if (field.type === "json") {
      record[field.name] = { sample: index };
    } else {
      record[field.name] = `${field.name}_${index}`;
    }
  }
  return record;
}

interface EditorState {
  project: ProjectDocument;
  past: ProjectDocument[];
  future: ProjectDocument[];
  selectedId: string | null;
  selectedIds: string[];
  editorMode: EditorMode;
  isPreview: boolean;
  previewViewport: PreviewViewport;
  statusMessage: string | null;
  popupModal: { title: string; message: string } | null;

  copiedNode: ComponentNode | null;
  copiedNodes: ComponentNode[];
  copiedStyle: {
    props: ComponentNode["props"];
    layout: ComponentNode["layout"];
  } | null;
  copiedLogicNodes: LogicFlowNode[];

  setSelectedId: (id: string | null) => void;
  selectNode: (id: string | null, opts?: { multi?: boolean }) => void;
  setEditorMode: (mode: EditorMode) => void;
  setIsPreview: (preview: boolean) => void;
  setPreviewViewport: (viewport: PreviewViewport) => void;
  setProjectName: (name: string) => void;
  clearStatus: () => void;
  closePopupModal: () => void;

  setActivePage: (pageId: string) => void;
  addPage: () => void;
  renamePage: (pageId: string, name: string, path?: string) => void;
  deletePage: (pageId: string) => void;

  addLogicNode: (
    kind: LogicNodeKind,
    position?: { x: number; y: number },
  ) => void;
  setLogicGraph: (
    nodes: LogicFlowNode[],
    edges: LogicFlowEdge[],
    opts?: { recordHistory?: boolean },
  ) => void;
  updateLogicNodeData: (
    nodeId: string,
    patch: Partial<LogicFlowNode["data"]>,
  ) => void;
  toggleMappedField: (backendNodeId: string, fieldId: string) => void;
  addMockRecord: (serverNodeId: string) => void;
  copySelectedLogicNodes: (nodeIds: string[]) => void;
  pasteLogicNodes: () => LogicFlowNode[];
  deleteLogicNode: (nodeId: string) => void;
  deleteLogicEdge: (edgeId: string) => void;
  wireButtonAction: (opts: {
    buttonId: string;
    buttonLabel: string;
    actionKind: QuickButtonActionKind;
    targetPageId?: string;
    title?: string;
    message?: string;
  }) => void;
  runLogicForTrigger: (buttonId?: string, buttonTextHint?: string) => void;

  addServerField: (nodeId: string) => void;
  updateServerField: (
    nodeId: string,
    fieldId: string,
    patch: Partial<ServerField>,
  ) => void;
  removeServerField: (nodeId: string, fieldId: string) => void;

  newProject: () => void;
  addComponent: (type: ComponentType, parentId?: string | null) => void;
  moveComponent: (sourceNodeId: string, dropTargetId: string) => void;
  updateNodeProps: (id: string, patch: Partial<ComponentNode["props"]>) => void;
  updateNodeLayout: (
    id: string,
    patch: Partial<ComponentNode["layout"]>,
  ) => void;
  deleteNode: (id: string) => void;
  selectiveDelete: (id: string, mode?: SelectiveDeleteMode) => void;

  copySelectedNode: (mode?: SelectiveCopyMode) => void;
  pasteNode: () => void;

  undo: () => void;
  redo: () => void;

  saveProject: () => void;
  loadSavedProject: () => void;
  importProjectJson: (rawText: string) => void;
  resetProject: () => void;
}

function commitProjectChange(
  state: EditorState,
  nextProject: ProjectDocument,
  extra?: Partial<EditorState>,
): Partial<EditorState> {
  const nextPast = [...state.past, cloneProject(state.project)].slice(
    -MAX_HISTORY,
  );
  return {
    project: nextProject,
    past: nextPast,
    future: [],
    statusMessage: null,
    ...extra,
  };
}

export const useEditorStore = create<EditorState>((set, get) => ({
  project: cloneProject(initialProject),
  past: [],
  future: [],
  selectedId: "hero-heading",
  selectedIds: ["hero-heading"],
  editorMode: "logic",
  isPreview: false,
  previewViewport: "desktop",
  statusMessage: null,
  popupModal: null,
  copiedNode: null,
  copiedNodes: [],
  copiedStyle: null,
  copiedLogicNodes: [],

  setSelectedId: (id) =>
    set({
      selectedId: id,
      selectedIds: id ? [id] : [],
    }),

  selectNode: (id, opts) =>
    set((state) => {
      if (!id) {
        return { selectedId: null, selectedIds: [] };
      }

      if (opts?.multi) {
        const exists = state.selectedIds.includes(id);
        const nextIds = exists
          ? state.selectedIds.filter((item) => item !== id)
          : [...state.selectedIds, id];
        const nextPrimary = exists ? (nextIds[nextIds.length - 1] ?? null) : id;
        return {
          selectedIds: nextIds,
          selectedId: nextPrimary,
        };
      }

      return {
        selectedId: id,
        selectedIds: [id],
      };
    }),

  setEditorMode: (editorMode) => set({ editorMode }),
  setIsPreview: (preview) => set({ isPreview: preview, popupModal: null }),
  setPreviewViewport: (previewViewport) => set({ previewViewport }),
  clearStatus: () => set({ statusMessage: null }),
  closePopupModal: () => set({ popupModal: null }),

  setActivePage: (pageId) =>
    set((state) => {
      const targetPage = state.project.pages.find((p) => p.id === pageId);
      if (!targetPage) return state;
      return {
        project: {
          ...state.project,
          activePageId: targetPage.id,
          root: targetPage.root,
        },
        selectedId: targetPage.root.id,
        selectedIds: [targetPage.root.id],
        statusMessage: `Switched to page "${targetPage.name}".`,
      };
    }),

  addPage: () =>
    set((state) => {
      const index = state.project.pages.length + 1;
      const pageId = `page-${crypto.randomUUID().slice(0, 8)}`;
      const name = `Page ${index}`;
      const path = `/page-${index}`;
      const root = createBlankRoot();
      const newPage: PageDocument = { id: pageId, name, path, root };
      const pageShapeNode: LogicFlowNode = {
        id: `shape-${pageId}`,
        type: "pageShape",
        position: { x: 40, y: 70 + state.project.logicNodes.length * 40 },
        data: {
          label: `${name} Page`,
          kind: "page",
          targetPageId: pageId,
          routePath: path,
        },
      };
      const nextProject: ProjectDocument = {
        ...state.project,
        pages: [...state.project.pages, newPage],
        activePageId: newPage.id,
        root: newPage.root,
        logicNodes: [...state.project.logicNodes, pageShapeNode],
      };
      return commitProjectChange(state, nextProject, {
        selectedId: root.id,
        selectedIds: [root.id],
        statusMessage: `Created "${name}" (${path}) and added a Page shape.`,
      });
    }),

  renamePage: (pageId, name, path) =>
    set((state) => {
      const nextPages = state.project.pages.map((page) => {
        if (page.id !== pageId) return page;
        const slug =
          name
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "") || "page";
        const nextPath =
          path !== undefined ? path : page.path === "/" ? "/" : `/${slug}`;
        return {
          ...page,
          name,
          path: nextPath,
        };
      });

      return commitProjectChange(state, {
        ...state.project,
        pages: nextPages,
      });
    }),

  deletePage: (pageId) =>
    set((state) => {
      if (state.project.pages.length <= 1) {
        return {
          statusMessage: "At least one page is required in a project.",
        };
      }

      const remainingPages = state.project.pages.filter((p) => p.id !== pageId);
      if (remainingPages.length === state.project.pages.length) return state;

      const nextActivePage =
        state.project.activePageId === pageId
          ? remainingPages[0]
          : (remainingPages.find((p) => p.id === state.project.activePageId) ??
            remainingPages[0]);

      const nextProject: ProjectDocument = {
        ...state.project,
        pages: remainingPages,
        activePageId: nextActivePage.id,
        root: nextActivePage.root,
      };

      return commitProjectChange(state, nextProject, {
        selectedId: nextActivePage.root.id,
        selectedIds: [nextActivePage.root.id],
        statusMessage: `Deleted page and switched to "${nextActivePage.name}".`,
      });
    }),

  addLogicNode: (kind, position) =>
    set((state) => {
      const count = state.project.logicNodes.length;
      const id = `logic-${kind}-${crypto.randomUUID().slice(0, 6)}`;
      const activePage =
        state.project.pages.find((p) => p.id === state.project.activePageId) ??
        state.project.pages[0];
      const defaultTargetPageId =
        state.project.pages.find((p) => p.id !== state.project.activePageId)
          ?.id ?? activePage?.id;

      const labelMap: Record<LogicNodeKind, string> = {
        trigger: "On Button Click",
        navigate: "Navigate to Page",
        notify: "Show Status Message",
        alert: "Browser Alert",
        popup: "Show Popup Modal",
        page: activePage ? `${activePage.name} Page` : "Page Shape",
        "api-get": "GET Endpoint",
        "api-post": "POST Endpoint",
        "backend-logic": "Backend Logic",
        server: "Server Model",
      };

      const resolvedPosition = position ?? {
        x: 80 + (count % 4) * 210,
        y: 120 + (count % 3) * 140,
      };

      const newNode: LogicFlowNode = {
        id,
        type:
          kind === "page"
            ? "pageShape"
            : kind === "api-get" ||
                kind === "api-post" ||
                kind === "backend-logic"
              ? "backendShape"
              : kind === "server"
                ? "serverShape"
                : undefined,
        position: resolvedPosition,
        data: {
          label: labelMap[kind],
          kind,
          sourceComponentId: kind === "trigger" ? "hero-button" : undefined,
          targetPageId:
            kind === "navigate"
              ? defaultTargetPageId
              : kind === "page"
                ? activePage?.id
                : undefined,
          routePath:
            kind === "page" ? (activePage?.path ?? "/page") : undefined,
          title: kind === "popup" ? "Popup Notice" : undefined,
          message:
            kind === "alert"
              ? "Alert from VisualForge!"
              : kind === "popup"
                ? "This popup was triggered by your flow."
                : kind === "notify"
                  ? "Action triggered in preview!"
                  : undefined,
          method:
            kind === "api-get"
              ? "GET"
              : kind === "api-post"
                ? "POST"
                : kind === "backend-logic"
                  ? "CUSTOM"
                  : undefined,
          endpoint:
            kind === "api-get" ||
            kind === "api-post" ||
            kind === "backend-logic"
              ? `/api/resource-${count + 1}`
              : undefined,
          handlerCode:
            kind === "api-get"
              ? "return db.items.list();"
              : kind === "api-post"
                ? "const item = db.items.create(input);\nreturn { ok: true, item };"
                : kind === "backend-logic"
                  ? "// Validate input and transform data\nreturn input;"
                  : undefined,
          fields:
            kind === "server"
              ? [
                  {
                    id: `fld-${crypto.randomUUID().slice(0, 6)}`,
                    name: "id",
                    type: "string",
                    required: true,
                    defaultValue: "auto",
                  },
                  {
                    id: `fld-${crypto.randomUUID().slice(0, 6)}`,
                    name: "title",
                    type: "string",
                    required: true,
                    defaultValue: "",
                  },
                ]
              : undefined,
          mappedFieldIds:
            kind === "api-get" ||
            kind === "api-post" ||
            kind === "backend-logic"
              ? []
              : undefined,
          mockRecords: kind === "server" ? [] : undefined,
        },
      };

      return commitProjectChange(state, {
        ...state.project,
        logicNodes: [...state.project.logicNodes, newNode],
      });
    }),

  setLogicGraph: (nodes, edges, opts) =>
    set((state) => {
      if (opts?.recordHistory === false) {
        return {
          project: {
            ...state.project,
            logicNodes: nodes,
            logicEdges: edges,
          },
        };
      }
      return commitProjectChange(state, {
        ...state.project,
        logicNodes: nodes,
        logicEdges: edges,
      });
    }),

  updateLogicNodeData: (nodeId, patch) =>
    set((state) => {
      const nextNodes = state.project.logicNodes.map((n) =>
        n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n,
      );
      return commitProjectChange(state, {
        ...state.project,
        logicNodes: nextNodes,
      });
    }),

  toggleMappedField: (backendNodeId, fieldId) =>
    set((state) => {
      const nextNodes = state.project.logicNodes.map((n) => {
        if (n.id !== backendNodeId) return n;
        const current = n.data.mappedFieldIds ?? [];
        const exists = current.includes(fieldId);
        const nextMapped = exists
          ? current.filter((id) => id !== fieldId)
          : [...current, fieldId];
        return {
          ...n,
          data: { ...n.data, mappedFieldIds: nextMapped },
        };
      });
      return commitProjectChange(state, {
        ...state.project,
        logicNodes: nextNodes,
      });
    }),

  addMockRecord: (serverNodeId) =>
    set((state) => {
      const nextNodes = state.project.logicNodes.map((n) => {
        if (n.id !== serverNodeId) return n;
        const fields = n.data.fields ?? [];
        const existingRecords = n.data.mockRecords ?? [];
        const nextRecord = buildSimulatedRecord(
          fields,
          existingRecords.length + 1,
        );
        return {
          ...n,
          data: {
            ...n.data,
            mockRecords: [...existingRecords, nextRecord],
          },
        };
      });
      return commitProjectChange(
        state,
        { ...state.project, logicNodes: nextNodes },
        { statusMessage: "Added simulated record to server schema." },
      );
    }),

  copySelectedLogicNodes: (nodeIds) => {
    if (nodeIds.length === 0) return;
    const { logicNodes } = get().project;
    const found = logicNodes.filter((n) => nodeIds.includes(n.id));
    if (found.length === 0) return;

    set({
      copiedLogicNodes: structuredClone(found),
      statusMessage:
        found.length === 1
          ? `Copied logic node "${found[0].data.label}".`
          : `Copied ${found.length} logic nodes.`,
    });
  },

  pasteLogicNodes: () => {
    const { copiedLogicNodes, project } = get();
    if (copiedLogicNodes.length === 0) return [];

    const createdNodes: LogicFlowNode[] = copiedLogicNodes.map((srcNode) => {
      const newId = `logic-${srcNode.data.kind}-${crypto.randomUUID().slice(0, 6)}`;
      const clonedData = structuredClone(srcNode.data);

      if (Array.isArray(clonedData.fields)) {
        clonedData.fields = clonedData.fields.map((f) => ({
          ...f,
          id: `fld-${crypto.randomUUID().slice(0, 6)}`,
        }));
        clonedData.mappedFieldIds = [];
      }

      return {
        ...structuredClone(srcNode),
        id: newId,
        position: {
          x: srcNode.position.x + 48,
          y: srcNode.position.y + 48,
        },
        data: clonedData,
      };
    });

    set((state) =>
      commitProjectChange(
        state,
        {
          ...state.project,
          logicNodes: [...project.logicNodes, ...createdNodes],
        },
        {
          statusMessage:
            createdNodes.length === 1
              ? `Pasted "${createdNodes[0].data.label}".`
              : `Pasted ${createdNodes.length} logic nodes.`,
        },
      ),
    );

    return createdNodes;
  },

  deleteLogicNode: (nodeId) =>
    set((state) =>
      commitProjectChange(state, {
        ...state.project,
        logicNodes: state.project.logicNodes.filter((n) => n.id !== nodeId),
        logicEdges: state.project.logicEdges.filter(
          (e) => e.source !== nodeId && e.target !== nodeId,
        ),
      }),
    ),

  deleteLogicEdge: (edgeId) =>
    set((state) =>
      commitProjectChange(state, {
        ...state.project,
        logicEdges: state.project.logicEdges.filter((e) => e.id !== edgeId),
      }),
    ),

  wireButtonAction: ({
    buttonId,
    buttonLabel,
    actionKind,
    targetPageId,
    title,
    message,
  }) =>
    set((state) => {
      const existingTrigger = state.project.logicNodes.find(
        (n) =>
          n.data.kind === "trigger" && n.data.sourceComponentId === buttonId,
      );
      const triggerId =
        existingTrigger?.id ??
        `logic-trigger-${crypto.randomUUID().slice(0, 6)}`;

      const nextNodes: LogicFlowNode[] = existingTrigger
        ? state.project.logicNodes.map((n) =>
            n.id === triggerId
              ? {
                  ...n,
                  data: { ...n.data, label: `On Click: ${buttonLabel}` },
                }
              : n,
          )
        : [
            ...state.project.logicNodes,
            {
              id: triggerId,
              position: {
                x: 220,
                y: 90 + state.project.logicNodes.length * 45,
              },
              data: {
                label: `On Click: ${buttonLabel}`,
                kind: "trigger",
                sourceComponentId: buttonId,
              },
            },
          ];

      const actionId = `logic-${actionKind}-${crypto.randomUUID().slice(0, 6)}`;
      const linkedPage = state.project.pages.find((p) => p.id === targetPageId);
      const actionNode: LogicFlowNode = {
        id: actionId,
        position: {
          x: 460,
          y: 90 + state.project.logicNodes.length * 45,
        },
        data: {
          label:
            actionKind === "navigate"
              ? `Go to ${linkedPage?.name || "Page"}`
              : actionKind === "popup"
                ? title || "Popup"
                : actionKind === "alert"
                  ? "Alert"
                  : "Notification",
          kind: actionKind,
          targetPageId: actionKind === "navigate" ? targetPageId : undefined,
          title: actionKind === "popup" ? title || "Notice" : undefined,
          message:
            actionKind !== "navigate"
              ? message || `${buttonLabel} action`
              : undefined,
        },
      };

      const nextEdges: LogicFlowEdge[] = [
        ...state.project.logicEdges,
        {
          id: `edge-${crypto.randomUUID().slice(0, 6)}`,
          source: triggerId,
          target: actionId,
          label: actionKind,
        },
      ];

      return commitProjectChange(
        state,
        {
          ...state.project,
          logicNodes: [...nextNodes, actionNode],
          logicEdges: nextEdges,
        },
        {
          statusMessage: `Wired "${buttonLabel}" -> ${actionNode.data.label}.`,
        },
      );
    }),

  runLogicForTrigger: (buttonId, buttonTextHint) => {
    const { project } = get();
    const triggers = project.logicNodes.filter(
      (n) => n.data.kind === "trigger",
    );
    if (triggers.length === 0) return;

    const matchedTrigger =
      (buttonId
        ? triggers.find((t) => t.data.sourceComponentId === buttonId)
        : undefined) ??
      (buttonTextHint
        ? triggers.find((t) =>
            t.data.label.toLowerCase().includes(buttonTextHint.toLowerCase()),
          )
        : undefined) ??
      triggers[0];

    const outgoingEdges = project.logicEdges.filter(
      (e) => e.source === matchedTrigger.id,
    );
    const downstreamNodes = outgoingEdges
      .map((edge) => project.logicNodes.find((n) => n.id === edge.target))
      .filter((n): n is LogicFlowNode => Boolean(n));

    for (const actionNode of downstreamNodes) {
      const pageIdToOpen =
        actionNode.data.kind === "navigate"
          ? actionNode.data.targetPageId
          : actionNode.data.kind === "page"
            ? actionNode.data.targetPageId
            : undefined;

      if (pageIdToOpen) {
        const targetPage = project.pages.find((p) => p.id === pageIdToOpen);
        if (targetPage) {
          set((state) => ({
            project: {
              ...state.project,
              activePageId: targetPage.id,
              root: targetPage.root,
            },
            statusMessage: `Logic: navigated to "${targetPage.name}".`,
          }));
          return;
        }
      }

      if (actionNode.data.kind === "alert") {
        window.alert(actionNode.data.message || "Alert triggered!");
        set({
          statusMessage: `Logic: showed alert "${actionNode.data.message || "Alert triggered!"}".`,
        });
        return;
      }

      if (actionNode.data.kind === "popup") {
        set({
          popupModal: {
            title: actionNode.data.title || "Popup",
            message: actionNode.data.message || "Popup triggered!",
          },
          statusMessage: `Logic: opened popup "${actionNode.data.title || "Popup"}".`,
        });
        return;
      }

      if (actionNode.data.kind === "notify") {
        set({
          statusMessage: actionNode.data.message || "Logic action executed.",
        });
        return;
      }

      if (
        actionNode.data.kind === "api-get" ||
        actionNode.data.kind === "api-post" ||
        actionNode.data.kind === "backend-logic"
      ) {
        const connectedServer = project.logicEdges
          .filter(
            (e) => e.source === actionNode.id || e.target === actionNode.id,
          )
          .map((e) =>
            project.logicNodes.find(
              (n) =>
                n.id === (e.source === actionNode.id ? e.target : e.source),
            ),
          )
          .find((n): n is LogicFlowNode =>
            Boolean(n && n.data.kind === "server"),
          );

        const methodLabel = actionNode.data.method || "API";
        const endpointLabel = actionNode.data.endpoint || actionNode.data.label;

        if (!connectedServer) {
          set({
            statusMessage: `Logic: ran ${methodLabel} ${endpointLabel}.`,
          });
          return;
        }

        const fields = connectedServer.data.fields ?? [];
        const existingRecords = connectedServer.data.mockRecords ?? [];

        if (actionNode.data.kind === "api-post") {
          const created = buildSimulatedRecord(
            fields,
            existingRecords.length + 1,
            actionNode.data.mappedFieldIds,
          );
          const nextRecords = [...existingRecords, created];
          set((state) => ({
            project: {
              ...state.project,
              logicNodes: state.project.logicNodes.map((n) =>
                n.id === connectedServer.id
                  ? { ...n, data: { ...n.data, mockRecords: nextRecords } }
                  : n,
              ),
            },
            statusMessage: `POST ${endpointLabel} created mock record #${nextRecords.length} in "${connectedServer.data.label}".`,
          }));
          return;
        }

        set({
          statusMessage: `${methodLabel} ${endpointLabel} read ${existingRecords.length} mock record(s) from "${connectedServer.data.label}".`,
        });
        return;
      }
    }
  },

  addServerField: (nodeId) =>
    set((state) => {
      const nextNodes = state.project.logicNodes.map((n) => {
        if (n.id !== nodeId) return n;
        const existing = n.data.fields ?? [];
        const nextField: ServerField = {
          id: `fld-${crypto.randomUUID().slice(0, 6)}`,
          name: `field_${existing.length + 1}`,
          type: "string",
          required: false,
          defaultValue: "",
        };
        return {
          ...n,
          data: { ...n.data, fields: [...existing, nextField] },
        };
      });
      return commitProjectChange(state, {
        ...state.project,
        logicNodes: nextNodes,
      });
    }),

  updateServerField: (nodeId, fieldId, patch) =>
    set((state) => {
      const nextNodes = state.project.logicNodes.map((n) => {
        if (n.id !== nodeId || !n.data.fields) return n;
        const nextFields = n.data.fields.map((f) =>
          f.id === fieldId ? { ...f, ...patch } : f,
        );
        return {
          ...n,
          data: { ...n.data, fields: nextFields },
        };
      });
      return commitProjectChange(state, {
        ...state.project,
        logicNodes: nextNodes,
      });
    }),

  removeServerField: (nodeId, fieldId) =>
    set((state) => {
      const nextNodes = state.project.logicNodes.map((n) => {
        if (n.id !== nodeId || !n.data.fields) return n;
        return {
          ...n,
          data: {
            ...n.data,
            fields: n.data.fields.filter((f) => f.id !== fieldId),
            mappedFieldIds: (n.data.mappedFieldIds ?? []).filter(
              (id) => id !== fieldId,
            ),
          },
        };
      });
      return commitProjectChange(state, {
        ...state.project,
        logicNodes: nextNodes,
      });
    }),

  newProject: () => {
    const root = createBlankRoot();
    const homePage: PageDocument = {
      id: "page-home",
      name: "Home",
      path: "/",
      root,
    };
    const blank: ProjectDocument = {
      id: `proj-${crypto.randomUUID().slice(0, 8)}`,
      name: "Untitled Project",
      activePageId: homePage.id,
      pages: [homePage],
      root,
      logicNodes: [],
      logicEdges: [],
    };
    set((state) =>
      commitProjectChange(state, blank, {
        selectedId: blank.root.id,
        selectedIds: [blank.root.id],
        statusMessage: "Created a new blank project.",
      }),
    );
  },

  setProjectName: (name) =>
    set((state) =>
      commitProjectChange(state, {
        ...state.project,
        name,
      }),
    ),

  addComponent: (type, parentId) => {
    const newNode = createNode(type);
    const targetParentId = parentId ?? get().project.root.id;

    set((state) => {
      const nextRoot = insertNodeIntoTree(
        state.project.root,
        targetParentId,
        newNode,
      );
      return commitProjectChange(
        state,
        withUpdatedActiveRoot(state.project, nextRoot),
        {
          selectedId: newNode.id,
          selectedIds: [newNode.id],
        },
      );
    });
  },

  moveComponent: (sourceNodeId, dropTargetId) =>
    set((state) => {
      const nextRoot = moveNodeInTree(
        state.project.root,
        sourceNodeId,
        dropTargetId,
      );
      return commitProjectChange(
        state,
        withUpdatedActiveRoot(state.project, nextRoot),
      );
    }),

  updateNodeProps: (id, patch) =>
    set((state) => {
      const nextRoot = updateNodeInTree(state.project.root, id, (node) => ({
        ...node,
        props: { ...node.props, ...patch },
      }));
      return commitProjectChange(
        state,
        withUpdatedActiveRoot(state.project, nextRoot),
      );
    }),

  updateNodeLayout: (id, patch) =>
    set((state) => {
      const nextRoot = updateNodeInTree(state.project.root, id, (node) => ({
        ...node,
        layout: { ...node.layout, ...patch },
      }));
      return commitProjectChange(
        state,
        withUpdatedActiveRoot(state.project, nextRoot),
      );
    }),

  deleteNode: (id) =>
    set((state) => {
      const nextRoot = deleteNodeFromTree(state.project.root, id);
      const remainingSelected = state.selectedIds.filter((sid) => sid !== id);
      return commitProjectChange(
        state,
        withUpdatedActiveRoot(state.project, nextRoot),
        {
          selectedIds: remainingSelected,
          selectedId: remainingSelected[remainingSelected.length - 1] ?? null,
        },
      );
    }),

  selectiveDelete: (id, mode = "node") => {
    const { project, selectedIds } = get();
    const idsToActOn =
      selectedIds.length > 1 && selectedIds.includes(id) ? selectedIds : [id];

    if (mode === "children-only") {
      set((state) => {
        let nextRoot = state.project.root;
        for (const targetId of idsToActOn) {
          nextRoot = clearNodeChildrenInTree(nextRoot, targetId);
        }
        return commitProjectChange(
          state,
          withUpdatedActiveRoot(state.project, nextRoot),
        );
      });
      return;
    }

    if (mode === "reset-style") {
      set((state) => {
        let nextRoot = state.project.root;
        for (const targetId of idsToActOn) {
          nextRoot = resetNodeAppearanceInTree(nextRoot, targetId);
        }
        return commitProjectChange(
          state,
          withUpdatedActiveRoot(state.project, nextRoot),
        );
      });
      return;
    }

    const deletableIds = idsToActOn.filter(
      (targetId) => targetId !== project.root.id,
    );
    if (deletableIds.length === 0) return;

    set((state) => {
      let nextRoot = state.project.root;
      for (const targetId of deletableIds) {
        nextRoot = deleteNodeFromTree(nextRoot, targetId);
      }
      const remainingSelected = state.selectedIds.filter(
        (sid) => !deletableIds.includes(sid),
      );
      return commitProjectChange(
        state,
        withUpdatedActiveRoot(state.project, nextRoot),
        {
          selectedIds: remainingSelected,
          selectedId: remainingSelected[remainingSelected.length - 1] ?? null,
        },
      );
    });
  },

  copySelectedNode: (mode = "subtree") => {
    const { project, selectedId, selectedIds } = get();
    const idsToCopy =
      selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];
    if (idsToCopy.length === 0) return;

    if (mode === "style-only") {
      const primaryId = selectedId ?? idsToCopy[idsToCopy.length - 1];
      const target = findNodeById(project.root, primaryId);
      if (!target) return;
      set({
        copiedNode: null,
        copiedNodes: [],
        copiedStyle: structuredClone({
          props: target.props,
          layout: target.layout,
        }),
        statusMessage: `Copied style from ${target.type}.`,
      });
      return;
    }

    const targets = idsToCopy
      .filter((id) => id !== project.root.id)
      .map((id) => findNodeById(project.root, id))
      .filter((n): n is ComponentNode => n !== null);

    if (targets.length === 0) {
      set({ statusMessage: "Root section cannot be copied as a node." });
      return;
    }

    const snapshots = targets.map((t) =>
      mode === "self-only"
        ? { ...structuredClone(t), children: [] }
        : structuredClone(t),
    );

    set({
      copiedNode: snapshots[0] ?? null,
      copiedNodes: snapshots,
      copiedStyle: null,
      statusMessage:
        snapshots.length === 1
          ? mode === "self-only"
            ? `Copied ${snapshots[0].type} (without children).`
            : `Copied ${snapshots[0].type} and its children.`
          : `Copied ${snapshots.length} selected components.`,
    });
  },

  pasteNode: () => {
    const {
      project,
      selectedId,
      selectedIds,
      copiedNode,
      copiedNodes,
      copiedStyle,
    } = get();
    const selectedNode = findNodeById(project.root, selectedId);

    if (copiedStyle) {
      const targetIds =
        selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];
      if (targetIds.length > 0) {
        set((state) => {
          let nextRoot = state.project.root;
          for (const targetId of targetIds) {
            nextRoot = updateNodeInTree(nextRoot, targetId, (n) => ({
              ...n,
              props: { ...n.props, ...structuredClone(copiedStyle.props) },
              layout: { ...n.layout, ...structuredClone(copiedStyle.layout) },
            }));
          }
          return commitProjectChange(
            state,
            withUpdatedActiveRoot(state.project, nextRoot),
            {
              statusMessage: `Applied copied style to ${targetIds.length} component(s).`,
            },
          );
        });
        return;
      }
    }

    const itemsToPaste =
      copiedNodes.length > 0 ? copiedNodes : copiedNode ? [copiedNode] : [];
    if (itemsToPaste.length === 0) return;

    const targetParentId =
      selectedNode &&
      (selectedNode.type === "container" || selectedNode.type === "section")
        ? selectedNode.id
        : project.root.id;

    const clones = itemsToPaste.map((item) =>
      item.children.length === 0
        ? cloneNodeShallowWithNewId(item)
        : cloneNodeWithNewIds(item),
    );

    set((state) => {
      let nextRoot = state.project.root;
      for (const clone of clones) {
        nextRoot = insertNodeIntoTree(nextRoot, targetParentId, clone);
      }
      const lastClone = clones[clones.length - 1];
      return commitProjectChange(
        state,
        withUpdatedActiveRoot(state.project, nextRoot),
        {
          selectedId: lastClone.id,
          selectedIds: clones.map((c) => c.id),
          statusMessage: `Pasted ${clones.length} component(s) into ${targetParentId}.`,
        },
      );
    });
  },

  undo: () =>
    set((state) => {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      const nextPast = state.past.slice(0, -1);
      return {
        project: previous,
        past: nextPast,
        future: [cloneProject(state.project), ...state.future],
        statusMessage: "Undid last change.",
      };
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return state;
      const [next, ...restFuture] = state.future;
      return {
        project: next,
        past: [...state.past, cloneProject(state.project)].slice(-MAX_HISTORY),
        future: restFuture,
        statusMessage: "Redid change.",
      };
    }),

  saveProject: () => {
    const result = saveProjectToStorage(get().project);
    set({
      statusMessage: result.ok
        ? "Saved project to browser storage."
        : `Save failed: ${result.error}`,
    });
  },

  loadSavedProject: () => {
    const loaded = loadProjectFromStorage();
    if (!loaded) {
      set({
        statusMessage: "No valid saved project found in browser storage.",
      });
      return;
    }
    set((state) =>
      commitProjectChange(state, cloneProject(loaded), {
        selectedId: loaded.root.id,
        selectedIds: [loaded.root.id],
        statusMessage: `Loaded "${loaded.name}" from browser storage.`,
      }),
    );
  },

  importProjectJson: (rawText) => {
    const { project, error } = parseImportedProjectJson(rawText);
    if (!project) {
      set({ statusMessage: `Import failed: ${error}` });
      return;
    }
    set((state) =>
      commitProjectChange(state, cloneProject(project), {
        selectedId: project.root.id,
        selectedIds: [project.root.id],
        statusMessage: `Imported "${project.name}".`,
      }),
    );
  },

  resetProject: () => {
    const fresh: ProjectDocument = {
      ...cloneProject(initialProject),
      id: `proj-${crypto.randomUUID().slice(0, 8)}`,
    };
    set((state) =>
      commitProjectChange(state, fresh, {
        selectedId: fresh.root.id,
        selectedIds: [fresh.root.id],
        statusMessage: "Reset to starter template.",
      }),
    );
  },
}));
