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
  createNode,
  deleteNodeFromTree,
  insertNodeIntoTree,
  moveNodeInTree,
  updateNodeInTree,
} from "../utils/tree";

export type PreviewViewport = "desktop" | "tablet" | "mobile";

interface EditorState {
  project: ProjectDocument;
  selectedId: string | null;
  isPreview: boolean;
  previewViewport: PreviewViewport;
  statusMessage: string | null;

  setSelectedId: (id: string | null) => void;
  setIsPreview: (preview: boolean) => void;
  setPreviewViewport: (viewport: PreviewViewport) => void;
  setProjectName: (name: string) => void;
  clearStatus: () => void;

  addComponent: (type: ComponentType, parentId?: string | null) => void;
  moveComponent: (sourceNodeId: string, dropTargetId: string) => void;
  updateNodeProps: (id: string, patch: Partial<ComponentNode["props"]>) => void;
  updateNodeLayout: (
    id: string,
    patch: Partial<ComponentNode["layout"]>,
  ) => void;
  deleteNode: (id: string) => void;

  saveProject: () => void;
  loadSavedProject: () => void;
  importProjectJson: (rawText: string) => void;
  resetProject: () => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  project: initialProject,
  selectedId: "hero-heading",
  isPreview: false,
  previewViewport: "desktop",
  statusMessage: null,

  setSelectedId: (id) => set({ selectedId: id }),
  setIsPreview: (preview) => set({ isPreview: preview }),
  setPreviewViewport: (previewViewport) => set({ previewViewport }),
  clearStatus: () => set({ statusMessage: null }),

  setProjectName: (name) =>
    set((state) => ({
      project: { ...state.project, name },
      statusMessage: null,
    })),

  addComponent: (type, parentId) => {
    const newNode = createNode(type);
    const targetParentId = parentId ?? get().project.root.id;

    set((state) => ({
      project: {
        ...state.project,
        root: insertNodeIntoTree(state.project.root, targetParentId, newNode),
      },
      selectedId: newNode.id,
      statusMessage: null,
    }));
  },

  moveComponent: (sourceNodeId, dropTargetId) =>
    set((state) => ({
      project: {
        ...state.project,
        root: moveNodeInTree(state.project.root, sourceNodeId, dropTargetId),
      },
      statusMessage: null,
    })),

  updateNodeProps: (id, patch) =>
    set((state) => ({
      project: {
        ...state.project,
        root: updateNodeInTree(state.project.root, id, (node) => ({
          ...node,
          props: { ...node.props, ...patch },
        })),
      },
    })),

  updateNodeLayout: (id, patch) =>
    set((state) => ({
      project: {
        ...state.project,
        root: updateNodeInTree(state.project.root, id, (node) => ({
          ...node,
          layout: { ...node.layout, ...patch },
        })),
      },
    })),

  deleteNode: (id) =>
    set((state) => ({
      project: {
        ...state.project,
        root: deleteNodeFromTree(state.project.root, id),
      },
      selectedId: state.selectedId === id ? null : state.selectedId,
    })),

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
    set({
      project: loaded,
      selectedId: loaded.root.id,
      statusMessage: `Loaded "${loaded.name}" from browser storage.`,
    });
  },

  importProjectJson: (rawText) => {
    const { project, error } = parseImportedProjectJson(rawText);
    if (!project) {
      set({ statusMessage: `Import failed: ${error}` });
      return;
    }
    set({
      project,
      selectedId: project.root.id,
      statusMessage: `Imported "${project.name}".`,
    });
  },

  resetProject: () => {
    const fresh: ProjectDocument = {
      ...initialProject,
      id: `proj-${crypto.randomUUID().slice(0, 8)}`,
    };
    set({
      project: fresh,
      selectedId: fresh.root.id,
      statusMessage: "Reset to starter template.",
    });
  },
}));
