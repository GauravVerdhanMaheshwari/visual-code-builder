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
        text: "Switch pages from the top bar to design multiple views within one project.",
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
  name: "Landing Page Draft",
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
      id: "logic-trigger-hero-btn",
      position: { x: 60, y: 110 },
      data: {
        label: "On Click: Get Started",
        kind: "trigger",
        sourceComponentId: "hero-button",
      },
    },
    {
      id: "logic-nav-about",
      position: { x: 360, y: 110 },
      data: {
        label: "Navigate to About",
        kind: "navigate",
        targetPageId: "page-about",
      },
    },
  ],
  logicEdges: [
    {
      id: "edge-hero-btn-about",
      source: "logic-trigger-hero-btn",
      target: "logic-nav-about",
      label: "click",
    },
  ],
};
