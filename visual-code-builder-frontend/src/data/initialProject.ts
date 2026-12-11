import type { ProjectDocument } from "../types/editor";

export const initialProject: ProjectDocument = {
  id: "proj-visualforge-starter",
  name: "Landing Page Draft",
  root: {
    id: "root-section",
    type: "section",
    props: {
      backgroundColor: "#ffffff",
      color: "#0f172a",
    },
    layout: {
      mode: "flex",
      direction: "column",
      gap: 16,
      padding: 32,
    },
    children: [
      {
        id: "hero-container",
        type: "container",
        props: {
          backgroundColor: "#f8fafc",
          color: "#0f172a",
          borderRadius: 12,
        },
        layout: {
          mode: "flex",
          direction: "column",
          gap: 12,
          padding: 24,
        },
        children: [
          {
            id: "hero-heading",
            type: "heading",
            props: {
              text: "Build interfaces visually",
              fontSize: 32,
              color: "#0f172a",
            },
            layout: { mode: "flex" },
            children: [],
          },
          {
            id: "hero-paragraph",
            type: "paragraph",
            props: {
              text: "Select any element on the canvas to update its text, colors, or layout.",
              fontSize: 16,
              color: "#475569",
            },
            layout: { mode: "flex" },
            children: [],
          },
          {
            id: "hero-button",
            type: "button",
            props: {
              text: "Get Started",
              fontSize: 14,
              backgroundColor: "#2563eb",
              color: "#ffffff",
              borderRadius: 8,
            },
            layout: { mode: "flex" },
            children: [],
          },
        ],
      },
    ],
  },
};
