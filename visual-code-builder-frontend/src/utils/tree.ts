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

export function isDescendantOrSelf(
  root: ComponentNode,
  ancestorId: string,
  targetId: string,
): boolean {
  const ancestor = findNodeById(root, ancestorId);
  if (!ancestor) return false;
  return findNodeById(ancestor, targetId) !== null;
}

function removeNodeWithExtract(
  root: ComponentNode,
  targetId: string,
): { nextRoot: ComponentNode; removed: ComponentNode | null } {
  if (root.id === targetId) {
    return { nextRoot: root, removed: null }; // Root cannot be moved
  }

  let removed: ComponentNode | null = null;
  const nextChildren: ComponentNode[] = [];

  for (const child of root.children) {
    if (child.id === targetId) {
      removed = child;
      continue;
    }
    const res = removeNodeWithExtract(child, targetId);
    if (res.removed) {
      removed = res.removed;
    }
    nextChildren.push(res.nextRoot);
  }

  return {
    nextRoot: { ...root, children: nextChildren },
    removed,
  };
}

function insertBeforeTarget(
  root: ComponentNode,
  targetSiblingId: string,
  nodeToInsert: ComponentNode,
): { nextRoot: ComponentNode; inserted: boolean } {
  const idx = root.children.findIndex((c) => c.id === targetSiblingId);
  if (idx !== -1) {
    const nextChildren = [...root.children];
    nextChildren.splice(idx, 0, nodeToInsert);
    return { nextRoot: { ...root, children: nextChildren }, inserted: true };
  }

  let inserted = false;
  const nextChildren = root.children.map((child) => {
    if (inserted) return child;
    const res = insertBeforeTarget(child, targetSiblingId, nodeToInsert);
    if (res.inserted) {
      inserted = true;
      return res.nextRoot;
    }
    return child;
  });

  return { nextRoot: { ...root, children: nextChildren }, inserted };
}

/**
 * Moves an existing non-root node either into a container/section (`drop-{containerId}`)
 * or right before another node (`node-{targetId}`).
 */
export function moveNodeInTree(
  root: ComponentNode,
  sourceNodeId: string,
  dropTargetId: string,
): ComponentNode {
  if (sourceNodeId === root.id) return root;

  // Case 1: Dropped onto a container/section droppable zone
  if (dropTargetId.startsWith("drop-")) {
    const targetParentId = dropTargetId.slice("drop-".length);
    if (sourceNodeId === targetParentId) return root;
    if (isDescendantOrSelf(root, sourceNodeId, targetParentId)) return root;

    const { nextRoot: withoutSource, removed } = removeNodeWithExtract(
      root,
      sourceNodeId,
    );
    if (!removed) return root;
    return insertNodeIntoTree(withoutSource, targetParentId, removed);
  }

  // Case 2: Dropped onto a specific node to reorder/place before it
  if (dropTargetId.startsWith("node-")) {
    const targetNodeId = dropTargetId.slice("node-".length);
    if (sourceNodeId === targetNodeId || targetNodeId === root.id) return root;
    if (isDescendantOrSelf(root, sourceNodeId, targetNodeId)) return root;

    const { nextRoot: withoutSource, removed } = removeNodeWithExtract(
      root,
      sourceNodeId,
    );
    if (!removed) return root;

    const { nextRoot: insertedRoot, inserted } = insertBeforeTarget(
      withoutSource,
      targetNodeId,
      removed,
    );
    return inserted ? insertedRoot : root;
  }

  return root;
}

export function getNodePath(
  root: ComponentNode,
  targetId: string | null,
): ComponentNode[] {
  if (!targetId) return [];
  if (root.id === targetId) return [root];

  for (const child of root.children) {
    const childPath = getNodePath(child, targetId);
    if (childPath.length > 0) {
      return [root, ...childPath];
    }
  }
  return [];
}

export function cloneNodeWithNewIds(node: ComponentNode): ComponentNode {
  return {
    ...structuredClone(node),
    id: `${node.type}-${crypto.randomUUID().slice(0, 8)}`,
    children: node.children.map(cloneNodeWithNewIds),
  };
}

export function cloneNodeShallowWithNewId(node: ComponentNode): ComponentNode {
  return {
    ...structuredClone(node),
    id: `${node.type}-${crypto.randomUUID().slice(0, 8)}`,
    children: [],
  };
}

export function clearNodeChildrenInTree(
  root: ComponentNode,
  targetId: string,
): ComponentNode {
  return updateNodeInTree(root, targetId, (node) => ({
    ...node,
    children: [],
  }));
}

export function resetNodeAppearanceInTree(
  root: ComponentNode,
  targetId: string,
): ComponentNode {
  return updateNodeInTree(root, targetId, (node) => {
    const freshDefault = createNode(node.type);
    return {
      ...node,
      props: freshDefault.props,
      layout: freshDefault.layout,
    };
  });
}
