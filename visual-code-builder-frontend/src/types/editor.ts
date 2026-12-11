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

export interface ProjectDocument {
  id: string;
  name: string;
  activePageId: string;
  pages: PageDocument[];
  root: ComponentNode;
}
