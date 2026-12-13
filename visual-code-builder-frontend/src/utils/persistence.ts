import type {
  ComponentNode,
  LogicFlowEdge,
  LogicFlowNode,
  PageDocument,
  ProjectDocument,
  ServerField,
  ServerFieldType,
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

function normalizeServerFields(raw: unknown): ServerField[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter((f): f is Record<string, unknown> =>
      Boolean(f && typeof f === "object"),
    )
    .filter((f) => typeof f.id === "string" && typeof f.name === "string")
    .map((f) => {
      const fieldType: ServerFieldType =
        f.type === "number" || f.type === "boolean" || f.type === "json"
          ? f.type
          : "string";
      return {
        id: f.id as string,
        name: f.name as string,
        type: fieldType,
        required: typeof f.required === "boolean" ? f.required : false,
        defaultValue:
          typeof f.defaultValue === "string" ? f.defaultValue : undefined,
      };
    });
}

function normalizeLogicNodes(raw: unknown): LogicFlowNode[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((n): n is Record<string, unknown> =>
      Boolean(n && typeof n === "object"),
    )
    .filter(
      (n) =>
        typeof n.id === "string" &&
        typeof n.position === "object" &&
        n.position !== null &&
        typeof (n.position as Record<string, unknown>).x === "number" &&
        typeof (n.position as Record<string, unknown>).y === "number" &&
        typeof n.data === "object" &&
        n.data !== null,
    )
    .map((n) => {
      const pos = n.position as { x: number; y: number };
      const data = n.data as Record<string, unknown>;
      const kind =
        data.kind === "navigate" ||
        data.kind === "notify" ||
        data.kind === "alert" ||
        data.kind === "popup" ||
        data.kind === "page" ||
        data.kind === "api-get" ||
        data.kind === "api-post" ||
        data.kind === "backend-logic" ||
        data.kind === "server"
          ? data.kind
          : "trigger";

      const method =
        data.method === "GET" ||
        data.method === "POST" ||
        data.method === "CUSTOM"
          ? data.method
          : undefined;

      return {
        id: n.id as string,
        type: typeof n.type === "string" ? n.type : undefined,
        position: { x: pos.x, y: pos.y },
        data: {
          label: typeof data.label === "string" ? data.label : "Logic Node",
          kind,
          sourceComponentId:
            typeof data.sourceComponentId === "string"
              ? data.sourceComponentId
              : undefined,
          targetPageId:
            typeof data.targetPageId === "string"
              ? data.targetPageId
              : undefined,
          routePath:
            typeof data.routePath === "string" ? data.routePath : undefined,
          title: typeof data.title === "string" ? data.title : undefined,
          message: typeof data.message === "string" ? data.message : undefined,
          method,
          endpoint:
            typeof data.endpoint === "string" ? data.endpoint : undefined,
          handlerCode:
            typeof data.handlerCode === "string" ? data.handlerCode : undefined,
          targetServerId:
            typeof data.targetServerId === "string"
              ? data.targetServerId
              : undefined,
          fields: normalizeServerFields(data.fields),
        },
      };
    });
}

function normalizeLogicEdges(raw: unknown): LogicFlowEdge[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((e): e is Record<string, unknown> =>
      Boolean(e && typeof e === "object"),
    )
    .filter(
      (e) =>
        typeof e.id === "string" &&
        typeof e.source === "string" &&
        typeof e.target === "string",
    )
    .map((e) => ({
      id: e.id as string,
      source: e.source as string,
      target: e.target as string,
      label: typeof e.label === "string" ? e.label : undefined,
    }));
}

export function normalizeProjectDocument(raw: unknown): ProjectDocument | null {
  if (!raw || typeof raw !== "object") return null;
  const doc = raw as Record<string, unknown>;
  if (typeof doc.id !== "string" || typeof doc.name !== "string") return null;

  const logicNodes = normalizeLogicNodes(doc.logicNodes);
  const logicEdges = normalizeLogicEdges(doc.logicEdges);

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
      logicNodes,
      logicEdges,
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
      logicNodes,
      logicEdges,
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
