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
  cloneNodeWithNewIds,
  createNode,
  findNodeById,
  deleteNodeFromTree,
  insertNodeIntoTree,
  moveNodeInTree,
  updateNodeInTree,
} from "../utils/tree";

export type PreviewViewport = "desktop" | "tablet" | "mobile";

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

  undo: () => void;
  redo: () => void;

  saveProject: () => void;
  loadSavedProject: () => void;
  importProjectJson: (rawText: string) => void;
  resetProject: () => void;

  copiedNode: ComponentNode | null;
  copySelectedNode: () => void;
  pasteNode: () => void;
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

  copiedNode: null,

  copySelectedNode: () => {
    const { project, selectedId } = get();
    if (!selectedId || selectedId === project.root.id) return;
    const target = findNodeById(project.root, selectedId);
    if (!target) return;
    set({
      copiedNode: structuredClone(target),
      statusMessage: `Copied ${target.type}.`,
    });
  },

  pasteNode: () => {
    const { project, selectedId, copiedNode } = get();
    if (!copiedNode) return;

    const selectedNode = findNodeById(project.root, selectedId);
    const targetParentId =
      selectedNode &&
      (selectedNode.type === "container" || selectedNode.type === "section")
        ? selectedNode.id
        : project.root.id;

    const pasted = cloneNodeWithNewIds(copiedNode);

    set((state) =>
      commitProjectChange(
        state,
        {
          ...state.project,
          root: insertNodeIntoTree(state.project.root, targetParentId, pasted),
        },
        {
          selectedId: pasted.id,
          statusMessage: `Pasted ${pasted.type} into ${targetParentId}.`,
        },
      ),
    );
  },
}));
