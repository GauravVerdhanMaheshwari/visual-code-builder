export type ComponentType =
  | "section"
  | "container"
  | "heading"
  | "paragraph"
  | "text"
  | "button"
  | "image"
  | "input";

export type LayoutMode = "block" | "flex" | "grid" | "absolute";
export type FlexDirection = "row" | "column";
export type JustifyContent =
  | "flex-start"
  | "center"
  | "flex-end"
  | "space-between";
export type AlignItems = "stretch" | "flex-start" | "center" | "flex-end";

export interface ComponentProps {
  text?: string;
  fontSize?: number;
  color?: string;
  backgroundColor?: string;
  borderRadius?: number;
  src?: string;
  alt?: string;
  placeholder?: string;
}

export interface ComponentLayout {
  mode: LayoutMode;
  direction?: FlexDirection;
  gap?: number;
  padding?: number;
  justifyContent?: JustifyContent;
  alignItems?: AlignItems;
  columns?: number;
  x?: number;
  y?: number;
}

export interface ComponentNode {
  id: string;
  type: ComponentType;
  props: ComponentProps;
  layout: ComponentLayout;
  children: ComponentNode[];
}

export interface PageDocument {
  id: string;
  name: string;
  path: string;
  root: ComponentNode;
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

export type ServerFieldType = "string" | "number" | "boolean" | "json";

export interface ServerField {
  id: string;
  name: string;
  type: ServerFieldType;
  required?: boolean;
  defaultValue?: string;
}

export interface LogicFlowNodeData extends Record<string, unknown> {
  label: string;
  kind: LogicNodeKind;
  sourceComponentId?: string;
  targetPageId?: string;
  routePath?: string;
  title?: string;
  message?: string;
  method?: "GET" | "POST" | "CUSTOM";
  endpoint?: string;
  handlerCode?: string;
  targetServerId?: string;
  fields?: ServerField[];
  mappedFieldIds?: string[];
  mockRecords?: Array<Record<string, unknown>>;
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

export interface ComponentProps {
  text?: string;
  fontSize?: number;
  color?: string;
  backgroundColor?: string;
  borderRadius?: number;
  src?: string;
  alt?: string;
  placeholder?: string;
  bindField?: string;
}
