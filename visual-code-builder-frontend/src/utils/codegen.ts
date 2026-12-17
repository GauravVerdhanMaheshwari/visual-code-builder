import type {
  ComponentNode,
  LogicFlowEdge,
  LogicFlowNode,
  ProjectDocument,
  ServerField,
} from "../types/editor";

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
  return cleaned || "SchemaModel";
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

function buildSchemasBlock(logicNodes: LogicFlowNode[]): string {
  const servers = logicNodes.filter((n) => n.data.kind === "server");
  if (servers.length === 0) return "";

  const interfaces = servers.map((srv) => {
    const typeName = toPascalCase(srv.data.label || srv.id);
    const fields = srv.data.fields ?? [];
    const lines =
      fields.length > 0
        ? fields.map((f) => {
            const opt = f.required ? "" : "?";
            return `  ${f.name}${opt}: ${mapFieldTypeToTs(f.type)};`;
          })
        : ["  // No fields defined"];

    return `export interface ${typeName} {\n${lines.join("\n")}\n}`;
  });

  return `// --- Generated Server Schemas ---\n${interfaces.join("\n\n")}\n\n`;
}

function buildEndpointsBlock(
  logicNodes: LogicFlowNode[],
  logicEdges: LogicFlowEdge[],
): string {
  const backends = logicNodes.filter(
    (n) =>
      n.data.kind === "api-get" ||
      n.data.kind === "api-post" ||
      n.data.kind === "backend-logic",
  );
  if (backends.length === 0) return "";

  const stubs = backends.map((node) => {
    const method =
      node.data.method ||
      (node.data.kind === "api-get"
        ? "GET"
        : node.data.kind === "api-post"
          ? "POST"
          : "CUSTOM");
    const route = node.data.endpoint || "/api/resource";
    const connectedServer = logicEdges
      .filter((e) => e.source === node.id || e.target === node.id)
      .map((e) =>
        logicNodes.find(
          (n) => n.id === (e.source === node.id ? e.target : e.source),
        ),
      )
      .find((n): n is LogicFlowNode => Boolean(n && n.data.kind === "server"));

    const mappedNames = (node.data.mappedFieldIds ?? [])
      .map(
        (fid) => connectedServer?.data.fields?.find((f) => f.id === fid)?.name,
      )
      .filter((name): name is string => Boolean(name));

    const handlerBody = (node.data.handlerCode || "// Handler logic")
      .split("\n")
      .map((line) => `  ${line}`)
      .join("\n");

    return [
      `// [${method}] ${route} (${node.data.label})`,
      connectedServer
        ? `// Connected Schema: ${connectedServer.data.label}`
        : null,
      mappedNames.length > 0
        ? `// Mapped Fields: ${mappedNames.join(", ")}`
        : null,
      `export async function handle${toPascalCase(`${method}_${node.data.label}`)}(input?: Record<string, unknown>) {`,
      handlerBody,
      `}`,
    ]
      .filter(Boolean)
      .join("\n");
  });

  return `// --- Generated Backend Endpoints & Logic ---\n${stubs.join("\n\n")}\n\n`;
}
function isProjectDocument(
  input: ComponentNode | ProjectDocument,
): input is ProjectDocument {
  return "root" in input && "logicNodes" in input && "logicEdges" in input;
}

export function generateReactComponentCode(
  source: ComponentNode | ProjectDocument,
  projectArg?: ProjectDocument,
): string {
  const project = isProjectDocument(source) ? source : projectArg;
  const root = isProjectDocument(source) ? source.root : source;

  const componentName = toPascalCase(project?.name || "GeneratedPage");
  const schemasSection = project ? buildSchemasBlock(project.logicNodes) : "";
  const endpointsSection = project
    ? buildEndpointsBlock(project.logicNodes, project.logicEdges)
    : "";
  const jsxTree = renderNodeToJsx(root, 2);

  return `import React from "react";

${schemasSection}${endpointsSection}export default function ${componentName}() {
  return (
${jsxTree}
  );
}
`;
}
