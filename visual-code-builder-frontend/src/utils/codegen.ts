import type {
  ComponentNode,
  LogicFlowEdge,
  LogicFlowNode,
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

function renderNodeToJsx(node: ComponentNode, indentLevel: number): string {
  const pad = "  ".repeat(indentLevel);
  const styleAttr = formatStyleAttr(node);
  const text = JSON.stringify(node.props.text ?? "");

  switch (node.type) {
    case "section": {
      const childrenCode = node.children
        .map((child) => renderNodeToJsx(child, indentLevel + 1))
        .join("\n");
      return childrenCode
        ? `${pad}<section${styleAttr}>\n${childrenCode}\n${pad}</section>`
        : `${pad}<section${styleAttr} />`;
    }
    case "container": {
      const childrenCode = node.children
        .map((child) => renderNodeToJsx(child, indentLevel + 1))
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
    case "button":
      return `${pad}<button type="button"${styleAttr}>{${text}}</button>`;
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

    const handlerBody = (node.data.handlerCode || "// Implement handler logic")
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

export function generateReactComponentCode(
  source: ComponentNode | ProjectDocument,
  projectArg?: ProjectDocument,
): string {
  const project = isProjectDocument(source) ? source : projectArg;
  const baseName = toPascalCase(project?.name || "GeneratedPage");

  // Single-node fallback when called with a ComponentNode directly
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

  const usedNames = new Set<string>();
  const pageComponents = project.pages.map((page, index) => {
    let fnName = `${toPascalCase(page.name || `Page${index + 1}`)}Page`;
    if (usedNames.has(fnName)) {
      fnName = `${fnName}${index + 1}`;
    }
    usedNames.add(fnName);

    const jsxTree = renderNodeToJsx(page.root, 2);
    return [
      `// Page: ${page.name} (${page.path})`,
      `export function ${fnName}() {`,
      `  return (`,
      jsxTree,
      `  );`,
      `}`,
    ].join("\n");
  });

  const renderedPages = project.pages
    .map((page, index) => {
      const fnName = `${toPascalCase(page.name || `Page${index + 1}`)}Page`;
      const uniqueFn =
        project.pages.filter(
          (p) =>
            `${toPascalCase(p.name || "")}Page` ===
            `${toPascalCase(page.name || "")}Page`,
        ).length > 1
          ? `${fnName}${index + 1}`
          : fnName;
      return `      <section data-route=${JSON.stringify(page.path)}>\n        <${uniqueFn} />\n      </section>`;
    })
    .join("\n");

  return `import React from "react";

${pageComponents.join("\n\n")}

export default function ${baseName}() {
  return (
    <main>
${renderedPages}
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
