export type ComponentType =
  | "heading"
  | "paragraph"
  | "text"
  | "button"
  | "image"
  | "input"
  | "container"
  | "section";

export type LayoutMode = "flex" | "grid" | "absolute";

export interface LayoutConfig {
  mode: LayoutMode;
  direction?: "row" | "column";
  gap?: number;
  padding?: number;
  columns?: number;
  x?: number;
  y?: number;
}

export interface NodeProperties {
  text?: string;
  src?: string;
  alt?: string;
  placeholder?: string;
  fontSize?: number;
  backgroundColor?: string;
  color?: string;
  borderRadius?: number;
}

export interface ComponentNode {
  id: string;
  type: ComponentType;
  props: NodeProperties;
  layout: LayoutConfig;
  children: ComponentNode[];
}

export interface PageDocument {
  id: string;
  name: string;
  path: string;
  root: ComponentNode;
}

export type ServerFieldType = "string" | "number" | "boolean" | "json";

export interface ServerField {
  id: string;
  name: string;
  type: ServerFieldType;
  required?: boolean;
  defaultValue?: string;
}

export type LogicNodeKind =
  | "trigger"
  | "navigate"
  | "notify"
  | "alert"
  | "popup"
  | "page"
  | "api-get"
  | "api-post"
  | "backend-logic"
  | "server";

export interface LogicFlowNodeData {
  label: string;
  kind: LogicNodeKind;
  // Trigger & Page shape bindings
  sourceComponentId?: string;
  targetPageId?: string;
  routePath?: string;
  // Popup / Alert / Notify
  title?: string;
  message?: string;
  // Backend / API shape config
  method?: "GET" | "POST" | "CUSTOM";
  endpoint?: string;
  handlerCode?: string;
  targetServerId?: string;
  // Server shape schema
  fields?: ServerField[];
  [key: string]: unknown;
}

export interface LogicFlowNode {
  id: string;
  type?: string;
  position: { x: number; y: number };
  data: LogicFlowNodeData;
}

export interface LogicFlowEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface ProjectDocument {
  id: string;
  name: string;
  activePageId: string;
  pages: PageDocument[];
  root: ComponentNode;
  logicNodes: LogicFlowNode[];
  logicEdges: LogicFlowEdge[];
}
