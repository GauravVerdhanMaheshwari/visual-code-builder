import { create } from "zustand";
import { initialProject } from "../data/initialProject";
import type {
  ComponentNode,
  ComponentType,
  ProjectDocument,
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
export type SelectiveCopyMode = "subtree" | "self-only" | "style-only";
export type SelectiveDeleteMode = "node" | "children-only" | "reset-style";

const MAX_HISTORY = 50;

function cloneProject(project: ProjectDocument): ProjectDocument {
  return structuredClone(project);
}

interface EditorState {
  project: ProjectDocument;
  past: ProjectDocument[];
  future: ProjectDocument[];
  selectedId: string | null;
  isPreview: boolean;
  previewViewport: PreviewViewport;
  statusMessage: string | null;

  copiedNode: ComponentNode | null;
  copiedStyle: {
    props: ComponentNode["props"];
    layout: ComponentNode["layout"];
  } | null;

  setSelectedId: (id: string | null) => void;
  setIsPreview: (preview: boolean) => void;
  setPreviewViewport: (viewport: PreviewViewport) => void;
  setProjectName: (name: string) => void;
  clearStatus: () => void;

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

  selectedIds: string[];
  copiedNodes: ComponentNode[];
  selectNode: (id: string | null, opts?: { multi?: boolean }) => void;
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
  isPreview: false,
  previewViewport: "desktop",
  statusMessage: null,
  copiedNode: null,
  copiedStyle: null,

  setSelectedId: (id) => set({ selectedId: id }),
  setIsPreview: (preview) => set({ isPreview: preview }),
  setPreviewViewport: (previewViewport) => set({ previewViewport }),
  clearStatus: () => set({ statusMessage: null }),

  newProject: () => {
    const blank: ProjectDocument = {
      id: `proj-${crypto.randomUUID().slice(0, 8)}`,
      name: "Untitled Project",
      root: {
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
      },
    };
    set((state) =>
      commitProjectChange(state, blank, {
        selectedId: blank.root.id,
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

    set((state) =>
      commitProjectChange(
        state,
        {
          ...state.project,
          root: insertNodeIntoTree(state.project.root, targetParentId, newNode),
        },
        { selectedId: newNode.id },
      ),
    );
  },

  moveComponent: (sourceNodeId, dropTargetId) =>
    set((state) =>
      commitProjectChange(state, {
        ...state.project,
        root: moveNodeInTree(state.project.root, sourceNodeId, dropTargetId),
      }),
    ),

  updateNodeProps: (id, patch) =>
    set((state) =>
      commitProjectChange(state, {
        ...state.project,
        root: updateNodeInTree(state.project.root, id, (node) => ({
          ...node,
          props: { ...node.props, ...patch },
        })),
      }),
    ),

  updateNodeLayout: (id, patch) =>
    set((state) =>
      commitProjectChange(state, {
        ...state.project,
        root: updateNodeInTree(state.project.root, id, (node) => ({
          ...node,
          layout: { ...node.layout, ...patch },
        })),
      }),
    ),

  deleteNode: (id) =>
    set((state) =>
      commitProjectChange(
        state,
        {
          ...state.project,
          root: deleteNodeFromTree(state.project.root, id),
        },
        { selectedId: state.selectedId === id ? null : state.selectedId },
      ),
    ),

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
            { ...state.project, root: nextRoot },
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
        { ...state.project, root: nextRoot },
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
        statusMessage: "Reset to starter template.",
      }),
    );
  },

  selectedIds: ["hero-heading"],
  copiedNodes: [],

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
        return commitProjectChange(state, { ...state.project, root: nextRoot });
      });
      return;
    }

    if (mode === "reset-style") {
      set((state) => {
        let nextRoot = state.project.root;
        for (const targetId of idsToActOn) {
          nextRoot = resetNodeAppearanceInTree(nextRoot, targetId);
        }
        return commitProjectChange(state, { ...state.project, root: nextRoot });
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
        { ...state.project, root: nextRoot },
        {
          selectedIds: remainingSelected,
          selectedId: remainingSelected[remainingSelected.length - 1] ?? null,
        },
      );
    });
  },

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
}));
