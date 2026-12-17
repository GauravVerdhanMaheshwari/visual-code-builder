import type {
  ComponentNode,
  ComponentProps,
  ComponentType,
} from "../types/editor";

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function createNode(type: ComponentType): ComponentNode {
  const id = makeId(type);
  const baseLayout: ComponentNode["layout"] = {
    mode: "flex",
    direction: "column",
    gap: 12,
    padding: 16,
  };

  switch (type) {
    case "section":
      return {
        id,
        type,
        props: { backgroundColor: "#ffffff", color: "#0f172a" },
        layout: { ...baseLayout, padding: 24 },
        children: [],
      };
    case "container":
      return {
        id,
        type,
        props: {
          backgroundColor: "#f8fafc",
          color: "#0f172a",
          borderRadius: 12,
        },
        layout: { ...baseLayout, padding: 16 },
        children: [],
      };
    case "heading":
      return {
        id,
        type,
        props: { text: "Heading", fontSize: 24, color: "#0f172a" },
        layout: { mode: "flex", direction: "row" },
        children: [],
      };
    case "paragraph":
      return {
        id,
        type,
        props: {
          text: "Write your paragraph copy here.",
          fontSize: 16,
          color: "#475569",
        },
        layout: { mode: "flex", direction: "row" },
        children: [],
      };
    case "text":
      return {
        id,
        type,
        props: { text: "Text block", fontSize: 14, color: "#334155" },
        layout: { mode: "flex", direction: "row" },
        children: [],
      };
    case "button":
      return {
        id,
        type,
        props: {
          text: "Button",
          fontSize: 14,
          backgroundColor: "#2563eb",
          color: "#ffffff",
          borderRadius: 8,
        },
        layout: { mode: "flex", direction: "row", padding: 10 },
        children: [],
      };
    case "image":
      return {
        id,
        type,
        props: {
          src: "https://placehold.co/480x220",
          alt: "Placeholder visual",
          borderRadius: 8,
        },
        layout: { mode: "flex", direction: "row" },
        children: [],
      };
    case "input":
      return {
        id,
        type,
        props: {
          placeholder: "Enter value...",
          bindField: "",
          fontSize: 14,
          backgroundColor: "#ffffff",
          color: "#0f172a",
          borderRadius: 6,
        },
        layout: { mode: "flex", direction: "row", padding: 8 },
        children: [],
      };
  }
}

export function findNodeById(
  root: ComponentNode,
  id: string | null | undefined,
): ComponentNode | null {
  if (!id) return null;
  if (root.id === id) return root;
  for (const child of root.children) {
    const found = findNodeById(child, id);
    if (found) return found;
  }
  return null;
}

export function getNodePath(
  root: ComponentNode,
  targetId: string | null | undefined,
): ComponentNode[] {
  if (!targetId) return [];
  if (root.id === targetId) return [root];
  for (const child of root.children) {
    const sub = getNodePath(child, targetId);
    if (sub.length > 0) return [root, ...sub];
  }
  return [];
}

function isContainerType(type: ComponentType): boolean {
  return type === "section" || type === "container";
}

function findParentContainerId(
  root: ComponentNode,
  targetId: string,
  currentParentId: string = root.id,
): string {
  if (root.id === targetId) {
    return isContainerType(root.type) ? root.id : currentParentId;
  }
  for (const child of root.children) {
    if (child.id === targetId) {
      return isContainerType(child.type) ? child.id : currentParentId;
    }
    const found = findParentContainerId(child, targetId, currentParentId);
    if (found !== currentParentId) return found;
  }
  return currentParentId;
}

export function insertNodeIntoTree(
  root: ComponentNode,
  targetId: string,
  newNode: ComponentNode,
): ComponentNode {
  const resolvedContainerId = findParentContainerId(root, targetId);

  function insertRec(node: ComponentNode): ComponentNode {
    if (node.id === resolvedContainerId && isContainerType(node.type)) {
      return {
        ...node,
        children: [...node.children, newNode],
      };
    }
    if (node.children.length === 0) return node;
    return {
      ...node,
      children: node.children.map(insertRec),
    };
  }

  return insertRec(root);
}

export function removeNodeFromTree(
  root: ComponentNode,
  nodeId: string,
): { nextRoot: ComponentNode; removed: ComponentNode | null } {
  if (root.id === nodeId) {
    return { nextRoot: root, removed: null };
  }

  let removedNode: ComponentNode | null = null;
  const nextChildren: ComponentNode[] = [];

  for (const child of root.children) {
    if (child.id === nodeId) {
      removedNode = child;
      continue;
    }
    const res = removeNodeFromTree(child, nodeId);
    if (res.removed) {
      removedNode = res.removed;
    }
    nextChildren.push(res.nextRoot);
  }

  return {
    nextRoot: { ...root, children: nextChildren },
    removed: removedNode,
  };
}

export function deleteNodeFromTree(
  root: ComponentNode,
  id: string,
): ComponentNode {
  return removeNodeFromTree(root, id).nextRoot;
}

export function moveNodeInTree(
  root: ComponentNode,
  sourceNodeId: string,
  dropTargetId: string,
): ComponentNode {
  if (sourceNodeId === root.id || sourceNodeId === dropTargetId) {
    return root;
  }

  const sourceSubtree = findNodeById(root, sourceNodeId);
  if (!sourceSubtree) return root;

  // Prevent moving an ancestor into one of its own descendants
  if (findNodeById(sourceSubtree, dropTargetId)) {
    return root;
  }

  const { nextRoot: withoutSource, removed } = removeNodeFromTree(
    root,
    sourceNodeId,
  );
  if (!removed) return root;

  return insertNodeIntoTree(withoutSource, dropTargetId, removed);
}

export function updateNodeInTree(
  root: ComponentNode,
  id: string,
  updater: (node: ComponentNode) => ComponentNode,
): ComponentNode {
  if (root.id === id) {
    return updater(root);
  }
  if (root.children.length === 0) return root;
  return {
    ...root,
    children: root.children.map((child) =>
      updateNodeInTree(child, id, updater),
    ),
  };
}

export function clearNodeChildrenInTree(
  root: ComponentNode,
  id: string,
): ComponentNode {
  return updateNodeInTree(root, id, (node) => ({
    ...node,
    children: [],
  }));
}

export function resetNodeAppearanceInTree(
  root: ComponentNode,
  id: string,
): ComponentNode {
  const defaultProps: ComponentProps = {
    backgroundColor: "#ffffff",
    color: "#0f172a",
    fontSize: 16,
    borderRadius: 0,
  };
  return updateNodeInTree(root, id, (node) => ({
    ...node,
    props: { ...node.props, ...defaultProps },
  }));
}

export function cloneNodeShallowWithNewId(node: ComponentNode): ComponentNode {
  return {
    ...structuredClone(node),
    id: makeId(node.type),
    children: [],
  };
}

export function cloneNodeWithNewIds(node: ComponentNode): ComponentNode {
  return {
    ...structuredClone(node),
    id: makeId(node.type),
    children: node.children.map(cloneNodeWithNewIds),
  };
}
