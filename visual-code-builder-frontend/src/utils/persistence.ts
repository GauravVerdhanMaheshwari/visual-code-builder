import type { ComponentNode, ProjectDocument } from "../types/editor";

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

export function isValidProjectDocument(
  value: unknown,
): value is ProjectDocument {
  if (!value || typeof value !== "object") return false;
  const doc = value as Record<string, unknown>;
  return (
    typeof doc.id === "string" &&
    typeof doc.name === "string" &&
    isComponentNode(doc.root)
  );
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
    return isValidProjectDocument(parsed) ? parsed : null;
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
    if (!isValidProjectDocument(parsed)) {
      return {
        error: "JSON does not match a valid VisualForge project structure.",
      };
    }
    return { project: parsed };
  } catch {
    return { error: "Invalid JSON syntax." };
  }
}
