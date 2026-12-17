import type {
  ComponentNode,
  LogicFlowEdge,
  LogicFlowNode,
  PageDocument,
  ProjectDocument,
  ServerField,
} from "../types/editor";

export interface FullStackExportBundle {
  projectName: string;
  reactComponent: string;
  serverSchemas: string;
  backendRoutes: string;
  combined: string;
}

interface WiredButtonAction {
  kind:
    | "navigate"
    | "popup"
    | "alert"
    | "notify"
    | "api-get"
    | "api-post"
    | "backend-logic";
  targetPath?: string;
  title?: string;
  message?: string;
  endpoint?: string;
  method?: string;
  schemaCollectionName?: string;
  mappedFieldNames?: string[];
  handlerCode?: string;
}

function mapFieldTypeToTs(type: ServerField["type"]): string {
  switch (type) {
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "json":
      return "Record<string, unknown>";
    case "string":
    default:
      return "string";
  }
}

function toPascalCase(raw: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join("");
  return cleaned || "GeneratedModule";
}

function toCamelCase(raw: string): string {
  const pascal = toPascalCase(raw);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

function isProjectDocument(
  input: ComponentNode | ProjectDocument,
): input is ProjectDocument {
  return "root" in input && "logicNodes" in input && "logicEdges" in input;
}

function buildInlineStyleEntries(node: ComponentNode): string[] {
  const { props, layout } = node;
  const entries: string[] = [];

  if (layout.mode === "flex") {
    entries.push('display: "flex"');
    if (layout.direction) {
      entries.push(`flexDirection: ${JSON.stringify(layout.direction)}`);
    }
    if (layout.justifyContent) {
      entries.push(`justifyContent: ${JSON.stringify(layout.justifyContent)}`);
    }
    if (layout.alignItems) {
      entries.push(`alignItems: ${JSON.stringify(layout.alignItems)}`);
    }
  } else if (layout.mode === "grid") {
    const cols = Math.max(1, layout.columns ?? 2);
    entries.push('display: "grid"');
    entries.push(
      `gridTemplateColumns: ${JSON.stringify(`repeat(${cols}, minmax(0, 1fr))`)}`,
    );
  } else if (layout.mode === "absolute") {
    entries.push('position: "absolute"');
    entries.push(`left: ${JSON.stringify(`${layout.x ?? 0}px`)}`);
    entries.push(`top: ${JSON.stringify(`${layout.y ?? 0}px`)}`);
  } else {
    entries.push('display: "block"');
  }

  if (typeof layout.gap === "number" && layout.gap > 0) {
    entries.push(`gap: ${layout.gap}`);
  }
  if (typeof layout.padding === "number" && layout.padding > 0) {
    entries.push(`padding: ${layout.padding}`);
  }

  if (props.backgroundColor) {
    entries.push(`backgroundColor: ${JSON.stringify(props.backgroundColor)}`);
  }
  if (props.color) {
    entries.push(`color: ${JSON.stringify(props.color)}`);
  }
  if (typeof props.fontSize === "number" && props.fontSize > 0) {
    entries.push(`fontSize: ${props.fontSize}`);
  }
  if (typeof props.borderRadius === "number" && props.borderRadius > 0) {
    entries.push(`borderRadius: ${props.borderRadius}`);
  }

  return entries;
}

function formatStyleAttr(node: ComponentNode): string {
  const entries = buildInlineStyleEntries(node);
  if (entries.length === 0) return "";
  return ` style={{ ${entries.join(", ")} }}`;
}

function resolveButtonAction(
  buttonNode: ComponentNode,
  project: ProjectDocument,
): WiredButtonAction | null {
  const triggers = project.logicNodes.filter((n) => n.data.kind === "trigger");
  const matchedTrigger =
    triggers.find((t) => t.data.sourceComponentId === buttonNode.id) ??
    (buttonNode.props.text
      ? triggers.find((t) =>
          t.data.label
            .toLowerCase()
            .includes(buttonNode.props.text!.toLowerCase()),
        )
      : undefined);

  if (!matchedTrigger) return null;

  const outgoingEdges = project.logicEdges.filter(
    (e) => e.source === matchedTrigger.id,
  );
  const firstTarget = outgoingEdges
    .map((e) => project.logicNodes.find((n) => n.id === e.target))
    .find((n): n is LogicFlowNode => Boolean(n));

  if (!firstTarget) return null;

  if (
    firstTarget.data.kind === "navigate" ||
    firstTarget.data.kind === "page"
  ) {
    const linkedPage = project.pages.find(
      (p) => p.id === firstTarget.data.targetPageId,
    );
    const targetPath = linkedPage?.path || firstTarget.data.routePath || "/";
    return {
      kind: "navigate",
      targetPath,
    };
  }

  if (
    firstTarget.data.kind === "popup" ||
    firstTarget.data.kind === "alert" ||
    firstTarget.data.kind === "notify"
  ) {
    return {
      kind: firstTarget.data.kind,
      title: firstTarget.data.title || "Notice",
      message:
        firstTarget.data.message || `${firstTarget.data.label} triggered`,
    };
  }

  if (
    firstTarget.data.kind === "api-get" ||
    firstTarget.data.kind === "api-post" ||
    firstTarget.data.kind === "backend-logic"
  ) {
    const connectedServer = project.logicEdges
      .filter((e) => e.source === firstTarget.id || e.target === firstTarget.id)
      .map((e) =>
        project.logicNodes.find(
          (n) => n.id === (e.source === firstTarget.id ? e.target : e.source),
        ),
      )
      .find((n): n is LogicFlowNode => Boolean(n && n.data.kind === "server"));

    const collectionName = connectedServer
      ? `${toCamelCase(connectedServer.data.label || connectedServer.id)}Records`
      : undefined;

    const mappedFieldNames = (firstTarget.data.mappedFieldIds ?? [])
      .map(
        (fid) => connectedServer?.data.fields?.find((f) => f.id === fid)?.name,
      )
      .filter((name): name is string => Boolean(name));

    return {
      kind: firstTarget.data.kind,
      method:
        firstTarget.data.method ||
        (firstTarget.data.kind === "api-get"
          ? "GET"
          : firstTarget.data.kind === "api-post"
            ? "POST"
            : "CUSTOM"),
      endpoint: firstTarget.data.endpoint || "/api/resource",
      schemaCollectionName: collectionName,
      mappedFieldNames,
      handlerCode: firstTarget.data.handlerCode,
    };
  }

  return null;
}

function buildOnClickExpression(action: WiredButtonAction | null): string {
  if (!action) return "";

  if (action.kind === "navigate") {
    return ` onClick={() => onNavigate(${JSON.stringify(action.targetPath || "/")})}`;
  }

  if (action.kind === "alert") {
    return ` onClick={() => alert(${JSON.stringify(action.message || "Triggered!")})}`;
  }

  if (action.kind === "popup") {
    return ` onClick={() => onOpenPopup({ title: ${JSON.stringify(action.title || "Popup")}, message: ${JSON.stringify(action.message || "Triggered!")} })}`;
  }

  if (action.kind === "notify") {
    return ` onClick={() => onNotify(${JSON.stringify(action.message || "Action executed.")})}`;
  }

  if (action.kind === "api-post" && action.schemaCollectionName) {
    const mappedList =
      action.mappedFieldNames && action.mappedFieldNames.length > 0
        ? action.mappedFieldNames.join(", ")
        : "all fields";
    return ` onClick={() => onCreateRecord(${JSON.stringify(action.schemaCollectionName)}, ${JSON.stringify(action.endpoint || "/api/resource")}, ${JSON.stringify(mappedList)})}`;
  }

  return ` onClick={() => onNotify(${JSON.stringify(`${action.method || "API"} ${action.endpoint || "/api/resource"} invoked`)})}`;
}

function renderNodeToJsx(
  node: ComponentNode,
  indentLevel: number,
  project?: ProjectDocument,
): string {
  const pad = "  ".repeat(indentLevel);
  const styleAttr = formatStyleAttr(node);
  const text = JSON.stringify(node.props.text ?? "");

  switch (node.type) {
    case "section": {
      const childrenCode = node.children
        .map((child) => renderNodeToJsx(child, indentLevel + 1, project))
        .join("\n");
      return childrenCode
        ? `${pad}<section${styleAttr}>\n${childrenCode}\n${pad}</section>`
        : `${pad}<section${styleAttr} />`;
    }
    case "container": {
      const childrenCode = node.children
        .map((child) => renderNodeToJsx(child, indentLevel + 1, project))
        .join("\n");
      return childrenCode
        ? `${pad}<div${styleAttr}>\n${childrenCode}\n${pad}</div>`
        : `${pad}<div${styleAttr} />`;
    }
    case "heading":
      return `${pad}<h2${styleAttr}>{${text}}</h2>`;
    case "paragraph":
      return `${pad}<p${styleAttr}>{${text}}</p>`;
    case "text":
      return `${pad}<span${styleAttr}>{${text}}</span>`;
    case "button": {
      const action = project ? resolveButtonAction(node, project) : null;
      const onClickAttr = buildOnClickExpression(action);
      return `${pad}<button type="button"${styleAttr}${onClickAttr}>{${text}}</button>`;
    }
    case "image": {
      const src = JSON.stringify(
        node.props.src || "https://placehold.co/400x200",
      );
      const alt = JSON.stringify(node.props.alt || "Component image");
      return `${pad}<img src={${src}} alt={${alt}}${styleAttr} />`;
    }
    case "input": {
      const placeholder = JSON.stringify(
        node.props.placeholder ?? "Type here...",
      );
      const bindField = node.props.bindField?.trim();
      if (bindField && project) {
        const keyLiteral = JSON.stringify(bindField);
        return `${pad}<input type="text" data-bind-field={${keyLiteral}} placeholder={${placeholder}} value={formValues[${keyLiteral}] ?? ""} onChange={(e) => onFieldChange(${keyLiteral}, e.target.value)}${styleAttr} />`;
      }
      return `${pad}<input type="text" placeholder={${placeholder}}${styleAttr} />`;
    }
    default:
      return `${pad}<div${styleAttr}>{${text}}</div>`;
  }
}

export function generateServerSchemasCode(project: ProjectDocument): string {
  const servers = project.logicNodes.filter((n) => n.data.kind === "server");
  if (servers.length === 0) {
    return `// No Server / Schema shapes defined in "${project.name}".\nexport {};\n`;
  }

  const blocks = servers.map((srv) => {
    const modelName = toPascalCase(srv.data.label || srv.id);
    const collectionName = `${toCamelCase(srv.data.label || srv.id)}Records`;
    const fields = srv.data.fields ?? [];

    const propLines =
      fields.length > 0
        ? fields.map((f) => {
            const opt = f.required ? "" : "?";
            return `  ${f.name}${opt}: ${mapFieldTypeToTs(f.type)};`;
          })
        : ["  // Add fields in VisualForge Server / Schema inspector"];

    const requiredNames = fields
      .filter((f) => f.required)
      .map((f) => JSON.stringify(f.name));

    const seedJson = JSON.stringify(srv.data.mockRecords ?? [], null, 2);

    return [
      `export interface ${modelName} {`,
      ...propLines,
      `}`,
      ``,
      `export const ${modelName}RequiredFields = [${requiredNames.join(", ")}] as const;`,
      ``,
      `export const ${collectionName}: ${modelName}[] = ${seedJson};`,
    ].join("\n");
  });

  return `// Auto-generated Server Schemas for ${project.name}\n\n${blocks.join("\n\n")}\n`;
}

export function generateBackendRoutesCode(project: ProjectDocument): string {
  const backends = project.logicNodes.filter(
    (n) =>
      n.data.kind === "api-get" ||
      n.data.kind === "api-post" ||
      n.data.kind === "backend-logic",
  );

  if (backends.length === 0) {
    return `// No GET / POST / Backend Logic shapes defined in "${project.name}".\nexport {};\n`;
  }

  const routeEntries = backends.map((node, idx) => {
    const method = (
      node.data.method ||
      (node.data.kind === "api-get"
        ? "GET"
        : node.data.kind === "api-post"
          ? "POST"
          : "CUSTOM")
    ).toLowerCase();
    const endpoint = node.data.endpoint || `/api/resource-${idx + 1}`;
    const fnName = `${method}_${toCamelCase(node.data.label || node.id)}`;

    const connectedServer = project.logicEdges
      .filter(
        (e: LogicFlowEdge) => e.source === node.id || e.target === node.id,
      )
      .map((e) =>
        project.logicNodes.find(
          (n) => n.id === (e.source === node.id ? e.target : e.source),
        ),
      )
      .find((n): n is LogicFlowNode => Boolean(n && n.data.kind === "server"));

    const schemaType = connectedServer
      ? toPascalCase(connectedServer.data.label || connectedServer.id)
      : "Record<string, unknown>";

    const mappedFields = (node.data.mappedFieldIds ?? [])
      .map(
        (fid) => connectedServer?.data.fields?.find((f) => f.id === fid)?.name,
      )
      .filter((name): name is string => Boolean(name));

    const normalizedSnippet = (
      node.data.handlerCode || "// Implement handler logic"
    ).replace(/\bbody\b/g, "payload");

    const handlerBody = normalizedSnippet
      .split("\n")
      .map((line) => `  ${line}`)
      .join("\n");

    return [
      `// Route: [${method.toUpperCase()}] ${endpoint}`,
      connectedServer
        ? `// Schema: ${connectedServer.data.label} (${schemaType})`
        : `// Schema: unlinked`,
      mappedFields.length > 0
        ? `// Mapped Fields: ${mappedFields.join(", ")}`
        : null,
      `export async function ${fnName}(req: { body?: Partial<${schemaType}>; query?: Record<string, string> }) {`,
      `  const payload = req.body ?? {};`,
      handlerBody,
      `}`,
    ]
      .filter(Boolean)
      .join("\n");
  });

  return [
    `// Auto-generated Backend Route Handlers for ${project.name}`,
    ``,
    ...routeEntries,
    ``,
  ].join("\n");
}

function getUniquePageComponentNames(
  pages: PageDocument[],
): Map<string, string> {
  const counts = new Map<string, number>();
  const map = new Map<string, string>();
  pages.forEach((page, index) => {
    const base = `${toPascalCase(page.name || `Page${index + 1}`)}Page`;
    const nextCount = (counts.get(base) ?? 0) + 1;
    counts.set(base, nextCount);
    map.set(page.id, nextCount === 1 ? base : `${base}${nextCount}`);
  });
  return map;
}

export function generateReactComponentCode(
  source: ComponentNode | ProjectDocument,
  projectArg?: ProjectDocument,
): string {
  const project = isProjectDocument(source) ? source : projectArg;
  const baseName = toPascalCase(project?.name || "GeneratedPage");

  if (!project || !Array.isArray(project.pages) || project.pages.length === 0) {
    const root = isProjectDocument(source) ? source.root : source;
    const jsxTree = renderNodeToJsx(root, 2);
    return `import React from "react";

export default function ${baseName}() {
  return (
${jsxTree}
  );
}
`;
  }

  const nameMap = getUniquePageComponentNames(project.pages);
  const servers = project.logicNodes.filter((n) => n.data.kind === "server");

  const pageComponents = project.pages.map((page) => {
    const fnName = nameMap.get(page.id) ?? "GeneratedPage";
    const jsxTree = renderNodeToJsx(page.root, 2, project);

    return [
      `// Page: ${page.name} (${page.path})`,
      `export function ${fnName}({`,
      `  formValues,`,
      `  onFieldChange,`,
      `  onNavigate,`,
      `  onOpenPopup,`,
      `  onNotify,`,
      `  onCreateRecord,`,
      `}: {`,
      `  formValues: Record<string, string>;`,
      `  onFieldChange: (field: string, value: string) => void;`,
      `  onNavigate: (path: string) => void;`,
      `  onOpenPopup: (popup: { title: string; message: string }) => void;`,
      `  onNotify: (msg: string) => void;`,
      `  onCreateRecord: (collectionKey: string, endpoint: string, mappedSummary: string) => void;`,
      `}) {`,
      `  return (`,
      jsxTree,
      `  );`,
      `}`,
    ].join("\n");
  });

  const initialPath =
    project.pages.find((p) => p.id === project.activePageId)?.path ||
    project.pages[0]?.path ||
    "/";

  const navButtons = project.pages
    .map((page) => {
      return `        <button type="button" onClick={() => setCurrentPath(${JSON.stringify(page.path)})}>${page.name} (${page.path})</button>`;
    })
    .join("\n");

  const routeBranches = project.pages
    .map((page) => {
      const fnName = nameMap.get(page.id) ?? "GeneratedPage";
      return `      currentPath === ${JSON.stringify(page.path)} && <${fnName} formValues={formValues} onFieldChange={handleFieldChange} onNavigate={setCurrentPath} onOpenPopup={setPopup} onNotify={setStatusNote} onCreateRecord={handleCreateRecord} />`;
    })
    .join("\n");

  const schemaImports =
    servers.length > 0
      ? `import { ${servers
          .map((srv) => `${toCamelCase(srv.data.label || srv.id)}Records`)
          .join(", ")} } from "./schemas";\n`
      : "";

  const seedSyncLines = servers
    .map((srv) => {
      const collectionName = `${toCamelCase(srv.data.label || srv.id)}Records`;
      return `    ${JSON.stringify(collectionName)}: ${collectionName},`;
    })
    .join("\n");

  return `import React, { useState } from "react";
${schemaImports}
${pageComponents.join("\n\n")}

export default function ${baseName}() {
  const [currentPath, setCurrentPath] = useState<string>(${JSON.stringify(initialPath)});
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [popup, setPopup] = useState<{ title: string; message: string } | null>(null);
  const [recordsByCollection, setRecordsByCollection] = useState<Record<string, Array<Record<string, unknown>>>>(${
    servers.length > 0 ? `() => ({\n${seedSyncLines}\n  })` : `{}`
  });

  function handleFieldChange(field: string, value: string) {
    setFormValues((prev) => ({ ...prev, [field]: value }));
  }

  function handleCreateRecord(collectionKey: string, endpoint: string, mappedSummary: string) {
    setRecordsByCollection((prev) => {
      const existing = prev[collectionKey] ?? [];
      const nextIndex = existing.length + 1;
      const newRecord: Record<string, unknown> = {
        id: "rec_" + nextIndex,
        ...formValues,
        mapped: mappedSummary,
        createdAt: new Date().toISOString(),
      };
      setStatusNote(\`POST \${endpoint} added record #\${nextIndex} to \${collectionKey}\`);
      return {
        ...prev,
        [collectionKey]: [...existing, newRecord],
      };
    });
  }

  return (
    <main>
      <nav style={{ display: "flex", gap: 8, padding: 12, borderBottom: "1px solid #e2e8f0" }}>
${navButtons}
      </nav>
      {statusNote && (
        <div style={{ padding: "8px 12px", background: "#0f172a", color: "#34d399", fontSize: 12 }}>
          {statusNote}
        </div>
      )}
${routeBranches}
      {popup && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#ffffff", padding: 20, borderRadius: 8, maxWidth: 400 }}>
            <h3>{popup.title}</h3>
            <p>{popup.message}</p>
            <button type="button" onClick={() => setPopup(null)}>Close</button>
          </div>
        </div>
      )}
      {Object.keys(recordsByCollection).length > 0 && (
        <pre style={{ margin: 12, padding: 12, background: "#0f172a", color: "#e2e8f0", fontSize: 12, overflow: "auto" }}>
          {JSON.stringify(recordsByCollection, null, 2)}
        </pre>
      )}
    </main>
  );
}
`;
}

export function generateFullStackExport(
  project: ProjectDocument,
): FullStackExportBundle {
  const reactComponent = generateReactComponentCode(project.root, project);
  const serverSchemas = generateServerSchemasCode(project);
  const backendRoutes = generateBackendRoutesCode(project);

  const combined = [
    `// === 1. REACT COMPONENT ===\n${reactComponent.trim()}`,
    `// === 2. SERVER SCHEMAS ===\n${serverSchemas.trim()}`,
    `// === 3. BACKEND ROUTES ===\n${backendRoutes.trim()}`,
  ].join("\n\n");

  return {
    projectName: project.name,
    reactComponent,
    serverSchemas,
    backendRoutes,
    combined,
  };
}
