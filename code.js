// Design System Skeleton Loader Plugin
//
// Non-destructive: creates a new frame to the right of the selected node
// and fills it with skeleton placeholders.
//
// Rules (for now):
// - TEXT, RECTANGLE, FRAME, COMPONENT, INSTANCE, GROUP -> rounded rect placeholder
// - ICONS -> circular placeholder (ellipse)
//   * treated as icons if:
//     - node.type === "ELLIPSE", OR
//     - node.name contains "icon" (case-insensitive), OR
//     - node is square-ish and small (<= 48px)
//
// Everything is fixed style for now:
// - Color: #F2F2F2
// - Rect corner radius: 6px

(function () {
  // -----------------------------
  // Helpers
  // -----------------------------

  /** Check if node is visible enough to matter */
  function isRenderable(node) {
    // Some nodes (e.g. PAGE) don’t have visible/locked/opacity
    if (!('visible' in node) || !('locked' in node)) return false;
    if (!node.visible || node.locked) return false;
    if ('opacity' in node && node.opacity === 0) return false;
    return true;
  }

  /** Check if node has children (frames, groups, components, instances, etc.) */
  function hasChildren(node) {
    return 'children' in node && Array.isArray(node.children);
  }

  /** Rough heuristic: should this node be treated as an icon? */
  function isIconLike(node) {
    // Obvious cases
    if (node.type === 'ELLIPSE') return true;
    const name = (node.name || '').toLowerCase();
    if (name.includes('icon')) return true;

    // Square-ish + small => icon-ish
    if ('width' in node && 'height' in node) {
      const w = node.width;
      const h = node.height;
      const size = Math.max(w, h);
      const isSquareish = Math.abs(w - h) < 1;
      if (isSquareish && size <= 48) return true;
    }
    return false;
  }

  /** Create a skeleton placeholder (rect or circle) in the target frame */
  function createSkeletonForNode(node, parentFrame, offsetX, offsetY) {
    if (!isRenderable(node)) return;
    if (!('width' in node && 'height' in node)) return;

    const width = node.width;
    const height = node.height;

    // Use absoluteTransform to calculate position relative to the skeleton frame
    const abs = node.absoluteTransform;
    const x = abs[0][2] - offsetX;
    const y = abs[1][2] - offsetY;

    // Skeleton style
    const fill = {
      type: 'SOLID',
      color: { r: 0.949, g: 0.949, b: 0.949 } // #F2F2F2
    };

    let skeletonNode;

    if (isIconLike(node)) {
      // Circular placeholder for icons
      skeletonNode = figma.createEllipse();
      skeletonNode.resize(width, height);
      skeletonNode.fills = [fill];
    } else {
      // Rounded rectangle for everything else
      skeletonNode = figma.createRectangle();
      skeletonNode.resize(width, height);
      skeletonNode.cornerRadius = 6;
      skeletonNode.fills = [fill];
    }

    skeletonNode.x = x;
    skeletonNode.y = y;

    parentFrame.appendChild(skeletonNode);
  }

  /** Traverse node tree and create skeleton placeholders for leaves */
  function traverse(node, skeletonFrame, offsetX, offsetY) {
    if (!isRenderable(node)) return;

    // If node has children and is a container, traverse into it
    if (hasChildren(node) &&
        (node.type === 'FRAME' ||
         node.type === 'GROUP' ||
         node.type === 'COMPONENT' ||
         node.type === 'INSTANCE')) {

      for (const child of node.children) {
        traverse(child, skeletonFrame, offsetX, offsetY);
      }
      return;
    }

    // Leaf nodes of interest
    switch (node.type) {
      case 'RECTANGLE':
      case 'ELLIPSE':
      case 'TEXT':
      case 'VECTOR':
      case 'LINE':
      case 'POLYGON':
      case 'STAR':
      case 'COMPONENT':
      case 'INSTANCE':
        createSkeletonForNode(node, skeletonFrame, offsetX, offsetY);
        break;
      default:
        // Ignore other node types for now (e.g. SLICE, BOOLEAN_OPERATION, etc.)
        break;
    }
  }

  // -----------------------------
  // Entry point
  // -----------------------------

  const selection = figma.currentPage.selection;

  if (selection.length === 0) {
    figma.notify('Select a frame, group, component or instance to create a skeleton loader.');
    figma.closePlugin();
    return;
  }

  const root = selection[0];

  if (
    root.type !== 'FRAME' &&
    root.type !== 'GROUP' &&
    root.type !== 'COMPONENT' &&
    root.type !== 'INSTANCE'
  ) {
    figma.notify('Selected node must be a Frame, Group, Component, or Instance.');
    figma.closePlugin();
    return;
  }

  if (!('width' in root && 'height' in root)) {
    figma.notify('Selected node has no dimensions.');
    figma.closePlugin();
    return;
  }

  // Create the skeleton frame beside the original (non-destructive)
  const skeletonFrame = figma.createFrame();
  skeletonFrame.resize(root.width, root.height);

  // Position: 200px to the right of the original
  skeletonFrame.x = root.x + root.width + 200;
  skeletonFrame.y = root.y;

  skeletonFrame.name = `${root.name} – Skeleton Loader`;
  skeletonFrame.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];

  // Use absolute position of root as offset for children
  const rootAbs = root.absoluteTransform;
  const offsetX = rootAbs[0][2];
  const offsetY = rootAbs[1][2];

  figma.currentPage.appendChild(skeletonFrame);

  // Traverse and generate placeholders
  traverse(root, skeletonFrame, offsetX, offsetY);

  figma.notify('Skeleton loader created.');
  figma.closePlugin();
})();
