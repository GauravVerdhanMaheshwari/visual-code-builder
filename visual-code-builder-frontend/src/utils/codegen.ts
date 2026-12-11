import type { ComponentNode, ProjectDocument } from "../types/editor";

function toPascalCaseComponentName(raw: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
  if (!cleaned) return "GeneratedPage";
  return /^[0-9]/.test(cleaned) ? `Page${cleaned}` : cleaned;
}

function escapeJsxText(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/{/g, "&#123;")
    .replace(/}/g, "&#125;");
}

function buildInlineStyleEntries(node: ComponentNode): string[] {
  const { props, layout } = node;
  const entries: string[] = [];

  if (props.fontSize !== undefined)
    entries.push(`fontSize: "${props.fontSize}px"`);
  if (props.backgroundColor)
    entries.push(`backgroundColor: ${JSON.stringify(props.backgroundColor)}`);
  if (props.color) entries.push(`color: ${JSON.stringify(props.color)}`);
  if (props.borderRadius !== undefined && props.borderRadius > 0) {
    entries.push(`borderRadius: "${props.borderRadius}px"`);
  }
  if (layout.padding !== undefined)
    entries.push(`padding: "${layout.padding}px"`);
  if (layout.gap !== undefined) entries.push(`gap: "${layout.gap}px"`);

  if (layout.mode === "grid") {
    const cols = Math.max(1, layout.columns ?? 2);
    entries.push(`gridTemplateColumns: "repeat(${cols}, minmax(0, 1fr))"`);
  } else if (layout.mode === "absolute") {
    entries.push(`position: "absolute"`);
    entries.push(`left: "${layout.x ?? 0}px"`);
    entries.push(`top: "${layout.y ?? 0}px"`);
  }

  return entries;
}

function buildClassName(node: ComponentNode): string {
  const classes: string[] = [];
  const { type, layout } = node;

  if (type === "container" || type === "section") {
    classes.push("w-full");
    if (layout.mode === "grid") {
      classes.push("grid");
    } else if (layout.mode === "flex") {
      classes.push(
        "flex",
        layout.direction === "row" ? "flex-row" : "flex-col",
      );
    }
  } else if (type === "button") {
    classes.push("w-fit", "px-4", "py-2", "font-medium");
  } else if (type === "image") {
    classes.push("max-w-full", "h-auto", "object-cover");
  } else if (type === "input") {
    classes.push("border", "border-slate-300", "px-3", "py-2", "bg-white");
  }

  return classes.join(" ");
}

function renderNodeToJsx(node: ComponentNode, indentLevel: number): string {
  const indent = "  ".repeat(indentLevel);
  const className = buildClassName(node);
  const styleEntries = buildInlineStyleEntries(node);

  const classAttr = className ? ` className=${JSON.stringify(className)}` : "";
  const styleAttr =
    styleEntries.length > 0 ? ` style={{ ${styleEntries.join(", ")} }}` : "";

  switch (node.type) {
    case "heading":
      return `${indent}<h2${classAttr}${styleAttr}>${escapeJsxText(node.props.text ?? "Heading")}</h2>`;
    case "paragraph":
      return `${indent}<p${classAttr}${styleAttr}>${escapeJsxText(node.props.text ?? "Paragraph")}</p>`;
    case "text":
      return `${indent}<span${classAttr}${styleAttr}>${escapeJsxText(node.props.text ?? "Text")}</span>`;
    case "button":
      return `${indent}<button type="button"${classAttr}${styleAttr}>${escapeJsxText(node.props.text ?? "Button")}</button>`;
    case "image": {
      const src = JSON.stringify(
        node.props.src || "https://placehold.co/400x200",
      );
      const alt = JSON.stringify(node.props.alt || "Component image");
      const imgStyle =
        node.props.borderRadius !== undefined && node.props.borderRadius > 0
          ? ` style={{ borderRadius: "${node.props.borderRadius}px" }}`
          : "";
      return `${indent}<img src=${src} alt=${alt}${classAttr}${imgStyle} />`;
    }
    case "input": {
      const placeholder = JSON.stringify(
        node.props.placeholder ?? "Type here...",
      );
      return `${indent}<input type="text" placeholder=${placeholder}${classAttr}${styleAttr} />`;
    }
    case "container":
    case "section": {
      const Tag = node.type === "section" ? "section" : "div";
      if (node.children.length === 0) {
        return `${indent}<${Tag}${classAttr}${styleAttr} />`;
      }
      const childrenJsx = node.children
        .map((child) => renderNodeToJsx(child, indentLevel + 1))
        .join("\n");
      return `${indent}<${Tag}${classAttr}${styleAttr}>\n${childrenJsx}\n${indent}</${Tag}>`;
    }
  }
}

export function generateReactComponentCode(project: ProjectDocument): string {
  const componentName = toPascalCaseComponentName(project.name);
  const treeJsx = renderNodeToJsx(project.root, 2);

  return [
    `import React from "react";`,
    ``,
    `export function ${componentName}() {`,
    `  return (`,
    treeJsx,
    `  );`,
    `}`,
    ``,
    `export default ${componentName};`,
    ``,
  ].join("\n");
}
