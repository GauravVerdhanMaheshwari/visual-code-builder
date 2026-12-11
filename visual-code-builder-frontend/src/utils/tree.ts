import type { ComponentNode, ComponentType } from "../types/editor";

export function createNode(type: ComponentType): ComponentNode {
  const id = `${type}-${crypto.randomUUID().slice(0, 8)}`;

  const defaultsByType: Record<ComponentType, ComponentNode> = {
    heading: {
      id,
      type,
      props: { text: "New Heading", fontSize: 24, color: "#0f172a" },
      layout: { mode: "flex" },
      children: [],
    },
    paragraph: {
      id,
      type,
      props: {
        text: "Edit this paragraph in the properties panel.",
        fontSize: 15,
        color: "#334155",
      },
      layout: { mode: "flex" },
      children: [],
    },
    text: {
      id,
      type,
      props: { text: "Inline text block", fontSize: 14, color: "#334155" },
      layout: { mode: "flex" },
      children: [],
    },
    button: {
      id,
      type,
      props: {
        text: "Click Me",
        fontSize: 14,
        backgroundColor: "#2563eb",
        color: "#ffffff",
        borderRadius: 6,
      },
      layout: { mode: "flex" },
      children: [],
    },
    image: {
      id,
      type,
      props: {
        src: "https://placehold.co/600x240/e2e8f0/334155?text=Image+Placeholder",
        alt: "Placeholder image",
        borderRadius: 8,
      },
      layout: { mode: "flex" },
      children: [],
    },
    input: {
      id,
      type,
      props: { placeholder: "Enter text...", fontSize: 14, borderRadius: 6 },
      layout: { mode: "flex" },
      children: [],
    },
    container: {
      id,
      type,
      props: { backgroundColor: "#f1f5f9", borderRadius: 8 },
      layout: { mode: "flex", direction: "column", gap: 12, padding: 16 },
      children: [],
    },
    section: {
      id,
      type,
      props: { backgroundColor: "#ffffff", borderRadius: 0 },
      layout: { mode: "flex", direction: "column", gap: 16, padding: 24 },
      children: [],
    },
  };

  return defaultsByType[type];
}

export function findNodeById(
  root: ComponentNode,
  targetId: string | null,
): ComponentNode | null {
  if (!targetId) return null;
  if (root.id === targetId) return root;
  for (const child of root.children) {
    const found = findNodeById(child, targetId);
    if (found) return found;
  }
  return null;
}

export function insertNodeIntoTree(
  root: ComponentNode,
  parentId: string,
  newNode: ComponentNode,
): ComponentNode {
  const canAcceptChildren =
    root.type === "container" || root.type === "section";
  if (root.id === parentId && canAcceptChildren) {
    return { ...root, children: [...root.children, newNode] };
  }
  return {
    ...root,
    children: root.children.map((child) =>
      insertNodeIntoTree(child, parentId, newNode),
    ),
  };
}

export function updateNodeInTree(
  root: ComponentNode,
  targetId: string,
  updater: (node: ComponentNode) => ComponentNode,
): ComponentNode {
  if (root.id === targetId) {
    return updater(root);
  }
  return {
    ...root,
    children: root.children.map((child) =>
      updateNodeInTree(child, targetId, updater),
    ),
  };
}

export function deleteNodeFromTree(
  root: ComponentNode,
  targetId: string,
): ComponentNode {
  if (root.id === targetId) return root; // Protect root section
  return {
    ...root,
    children: root.children
      .filter((child) => child.id !== targetId)
      .map((child) => deleteNodeFromTree(child, targetId)),
  };
}
