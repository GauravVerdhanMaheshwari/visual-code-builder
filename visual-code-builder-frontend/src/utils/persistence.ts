import type {
  ComponentNode,
  PageDocument,
  ProjectDocument,
} from "../types/editor";

const STORAGE_KEY = "visualforge.project.v1";

function isComponentNode(value: unknown): value is ComponentNode {
  if (!value || typeof value !== "object") return false;
  const node = value as Record<string, unknown>;
  return (
    typeof node.id === "string" &&
    typeof node.type === "string" &&
    typeof node.props === "object" &&
    node.props !== null &&
    typeof node.layout === "object" &&
    node.layout !== null &&
    Array.isArray(node.children) &&
    node.children.every(isComponentNode)
  );
}

function isPageDocument(value: unknown): value is PageDocument {
  if (!value || typeof value !== "object") return false;
  const page = value as Record<string, unknown>;
  return (
    typeof page.id === "string" &&
    typeof page.name === "string" &&
    typeof page.path === "string" &&
    isComponentNode(page.root)
  );
}

export function normalizeProjectDocument(raw: unknown): ProjectDocument | null {
  if (!raw || typeof raw !== "object") return null;
  const doc = raw as Record<string, unknown>;
  if (typeof doc.id !== "string" || typeof doc.name !== "string") return null;

  if (
    Array.isArray(doc.pages) &&
    doc.pages.every(isPageDocument) &&
    doc.pages.length > 0
  ) {
    const pages = doc.pages as PageDocument[];
    const activePageId =
      typeof doc.activePageId === "string" &&
      pages.some((p) => p.id === doc.activePageId)
        ? doc.activePageId
        : pages[0].id;
    const activePage = pages.find((p) => p.id === activePageId) ?? pages[0];
    return {
      id: doc.id,
      name: doc.name,
      activePageId: activePage.id,
      pages,
      root: activePage.root,
    };
  }

  if (isComponentNode(doc.root)) {
    const fallbackPage: PageDocument = {
      id: "page-home",
      name: "Home",
      path: "/",
      root: doc.root,
    };
    return {
      id: doc.id,
      name: doc.name,
      activePageId: fallbackPage.id,
      pages: [fallbackPage],
      root: doc.root,
    };
  }

  return null;
}

export function isValidProjectDocument(
  value: unknown,
): value is ProjectDocument {
  return normalizeProjectDocument(value) !== null;
}

export function saveProjectToStorage(project: ProjectDocument): {
  ok: boolean;
  error?: string;
} {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Failed to save to localStorage.",
    };
  }
}

export function loadProjectFromStorage(): ProjectDocument | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return normalizeProjectDocument(parsed);
  } catch {
    return null;
  }
}

export function parseImportedProjectJson(rawText: string): {
  project?: ProjectDocument;
  error?: string;
} {
  try {
    const parsed: unknown = JSON.parse(rawText);
    const normalized = normalizeProjectDocument(parsed);
    if (!normalized) {
      return {
        error: "JSON does not match a valid VisualForge project structure.",
      };
    }
    return { project: normalized };
  } catch {
    return { error: "Invalid JSON syntax." };
  }
}
