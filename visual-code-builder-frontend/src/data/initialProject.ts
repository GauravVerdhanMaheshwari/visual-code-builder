import type { ProjectDocument } from "../types/editor";

const homeRoot = {
  id: "root-section",
  type: "section" as const,
  props: {
    backgroundColor: "#ffffff",
    color: "#0f172a",
  },
  layout: {
    mode: "flex" as const,
    direction: "column" as const,
    gap: 16,
    padding: 32,
  },
  children: [
    {
      id: "hero-container",
      type: "container" as const,
      props: {
        backgroundColor: "#f8fafc",
        color: "#0f172a",
        borderRadius: 12,
      },
      layout: {
        mode: "flex" as const,
        direction: "column" as const,
        gap: 12,
        padding: 24,
      },
      children: [
        {
          id: "hero-heading",
          type: "heading" as const,
          props: {
            text: "Build interfaces visually",
            fontSize: 32,
            color: "#0f172a",
          },
          layout: { mode: "flex" as const },
          children: [],
        },
        {
          id: "hero-paragraph",
          type: "paragraph" as const,
          props: {
            text: "Select any element on the canvas to update its text, colors, or layout.",
            fontSize: 16,
            color: "#475569",
          },
          layout: { mode: "flex" as const },
          children: [],
        },
        {
          id: "hero-button",
          type: "button" as const,
          props: {
            text: "Get Started",
            fontSize: 14,
            backgroundColor: "#2563eb",
            color: "#ffffff",
            borderRadius: 8,
          },
          layout: { mode: "flex" as const },
          children: [],
        },
      ],
    },
  ],
};

const aboutRoot = {
  id: "root-section",
  type: "section" as const,
  props: {
    backgroundColor: "#ffffff",
    color: "#0f172a",
  },
  layout: {
    mode: "flex" as const,
    direction: "column" as const,
    gap: 16,
    padding: 32,
  },
  children: [
    {
      id: "about-heading",
      type: "heading" as const,
      props: {
        text: "About VisualForge",
        fontSize: 28,
        color: "#0f172a",
      },
      layout: { mode: "flex" as const },
      children: [],
    },
    {
      id: "about-paragraph",
      type: "paragraph" as const,
      props: {
        text: "Switch pages from the top bar or double-click a Page shape in the architecture graph.",
        fontSize: 16,
        color: "#475569",
      },
      layout: { mode: "flex" as const },
      children: [],
    },
  ],
};

export const initialProject: ProjectDocument = {
  id: "proj-visualforge-starter",
  name: "VisualForge Architecture",
  activePageId: "page-home",
  pages: [
    {
      id: "page-home",
      name: "Home",
      path: "/",
      root: homeRoot,
    },
    {
      id: "page-about",
      name: "About",
      path: "/about",
      root: aboutRoot,
    },
  ],
  root: homeRoot,
  logicNodes: [
    {
      id: "shape-page-home",
      type: "pageShape",
      position: { x: 40, y: 70 },
      data: {
        label: "Home Page",
        kind: "page",
        targetPageId: "page-home",
        routePath: "/",
      },
    },
    {
      id: "shape-page-about",
      type: "pageShape",
      position: { x: 40, y: 260 },
      data: {
        label: "About Page",
        kind: "page",
        targetPageId: "page-about",
        routePath: "/about",
      },
    },
    {
      id: "logic-trigger-hero-btn",
      position: { x: 240, y: 110 },
      data: {
        label: "On Click: Get Started",
        kind: "trigger",
        sourceComponentId: "hero-button",
      },
    },
    {
      id: "shape-api-signup",
      type: "backendShape",
      position: { x: 470, y: 80 },
      data: {
        label: "Create Lead",
        kind: "api-post",
        method: "POST",
        endpoint: "/api/leads",
        handlerCode: "const created = db.leads.insert(body);\nreturn created;",
      },
    },
    {
      id: "shape-server-leads",
      type: "serverShape",
      position: { x: 740, y: 80 },
      data: {
        label: "Leads Schema",
        kind: "server",
        fields: [
          { id: "f-1", name: "id", type: "string", required: true },
          { id: "f-2", name: "email", type: "string", required: true },
          { id: "f-3", name: "subscribed", type: "boolean", required: false },
        ],
      },
    },
  ],
  logicEdges: [
    {
      id: "edge-trigger-to-api",
      source: "logic-trigger-hero-btn",
      target: "shape-api-signup",
      label: "POST",
    },
    {
      id: "edge-api-to-server",
      source: "shape-api-signup",
      target: "shape-server-leads",
      label: "writes",
    },
  ],
};
