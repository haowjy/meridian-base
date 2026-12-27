// Keeps the labels on a graph's arrows readable. A label sits at the middle of its arrow;
// one that would cover another label or a node slides along its own arrow to the nearest
// clear spot. Placement depends only on where nodes and arrows are, so it is the same on
// every load and follows a drag.
import {
  BaseEdge,
  EdgeLabelRenderer,
  EdgeText,
  getBezierPath,
  Position,
  useStore,
} from "https://esm.sh/@xyflow/react@12.6.0?deps=react@18.3.1,react-dom@18.3.1";
import React, { createContext, useContext, useMemo } from "https://esm.sh/react@18.3.1";

const h = React.createElement;

export const LABEL_FONT_SIZE = 11;
export const LABEL_PADDING = [5, 3];

const GAP = 3;
const STEP = 0.02;
// Near its ends an arrow meets the others that share its node, where a label names none of them.
const REACH = 0.38;

const SpotsContext = createContext(new Map());

function pointAt([x0, y0, x1, y1, x2, y2, x3, y3], t) {
  const u = 1 - t;
  const [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return { x: a * x0 + b * x1 + c * x2 + d * x3, y: a * y0 + b * y1 + c * y2 + d * y3 };
}

/** The area two center-anchored boxes share once `gap` is kept between them. */
function overlap(a, b, gap) {
  const w = (a.w + b.w) / 2 + gap - Math.abs(a.x - b.x);
  const ht = (a.h + b.h) / 2 + gap - Math.abs(a.y - b.y);
  return w > 0 && ht > 0 ? w * ht : 0;
}

/**
 * Where to draw the labels that can't stay in the middle: edge id -> { x, y }.
 * `labels` are { id, curve, w, h }, `nodes` are center-anchored { x, y, w, h } boxes.
 */
function placeLabels(labels, nodes) {
  const spots = new Map();
  const middles = labels.map((l) => ({ ...pointAt(l.curve, 0.5), w: l.w, h: l.h }));
  const covered = (box, others, gap) => others.reduce((sum, o) => sum + overlap(box, o, gap), 0);
  const taken = [];
  const crowded = [];
  middles.forEach((box, i) => {
    const others = middles.filter((_, j) => j !== i);
    if (covered(box, others, 0) + covered(box, nodes, 0) === 0) taken.push(box);
    else crowded.push(i);
  });
  for (const i of crowded) {
    const { id, curve, w, h: height } = labels[i];
    let best = null;
    for (let d = 0; d <= REACH && best?.cost !== 0; d += STEP) {
      for (const t of d === 0 ? [0.5] : [0.5 - d, 0.5 + d]) {
        const box = { ...pointAt(curve, t), w, h: height };
        const cost = covered(box, taken, GAP) + covered(box, nodes, GAP);
        // Moving further has to buy something visible.
        if (!best || cost === 0 || cost < best.cost - 1) best = { box, cost };
        if (cost === 0) break;
      }
    }
    taken.push(best.box);
    spots.set(id, best.box);
  }
  return spots;
}

function handlePoint(node, type) {
  const handle = node?.internals.handleBounds?.[type]?.[0];
  if (!handle) return null;
  const { x, y } = node.internals.positionAbsolute;
  const { position, width, height } = handle;
  const across = position === Position.Left || position === Position.Right;
  return {
    x: x + handle.x + (across ? (position === Position.Right ? width : 0) : width / 2),
    y: y + handle.y + (across ? height / 2 : position === Position.Bottom ? height : 0),
    position,
  };
}

// The store changes on every pan and zoom frame too; `key` says whether anything moved.
function readGeometry({ nodeLookup, edges, domNode }) {
  const nodes = [];
  for (const { internals, measured } of nodeLookup.values()) {
    if (!measured.width || !measured.height) continue;
    const { x, y } = internals.positionAbsolute;
    const { width: w, height } = measured;
    nodes.push({ x: x + w / 2, y: y + height / 2, w, h: height });
  }
  const arrows = [];
  for (const { id, label, source, target } of edges) {
    if (!label) continue;
    const from = handlePoint(nodeLookup.get(source), "source");
    const to = handlePoint(nodeLookup.get(target), "target");
    if (from && to) arrows.push({ id, label, from, to });
  }
  return { nodes, arrows, domNode, key: JSON.stringify([nodes, arrows]) };
}

const sameGeometry = (a, b) => a.key === b.key && a.domNode === b.domNode;

let measureContext = null;
function labelMeasurer(domNode) {
  measureContext ||= document.createElement("canvas").getContext("2d");
  // The weight a selected arrow's label takes, so selecting one moves nothing.
  measureContext.font = `700 ${LABEL_FONT_SIZE}px ${getComputedStyle(domNode).fontFamily}`;
  return (label) => {
    const m = measureContext.measureText(label);
    return {
      w: m.width + 2 * LABEL_PADDING[0],
      h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent + 2 * LABEL_PADDING[1],
    };
  };
}

/** Wraps a React Flow canvas whose edges draw with `LabeledEdge`. */
export function EdgeLabelSpots({ children }) {
  const geometry = useStore(readGeometry, sameGeometry);
  const spots = useMemo(() => {
    const { nodes, arrows, domNode } = geometry;
    if (!domNode || arrows.length === 0) return new Map();
    const measure = labelMeasurer(domNode);
    const labels = arrows.map(({ id, label, from, to }) => {
      const [path] = getBezierPath({
        sourceX: from.x,
        sourceY: from.y,
        sourcePosition: from.position,
        targetX: to.x,
        targetY: to.y,
        targetPosition: to.position,
      });
      return { id, curve: path.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number), ...measure(label) };
    });
    return placeLabels(labels, nodes);
  }, [geometry]);
  return h(SpotsContext.Provider, { value: spots }, children);
}

/**
 * React Flow's default edge, with its label where `EdgeLabelSpots` put it and above every arrow:
 * inside the edge, an arrow drawn later would run through the words. React still passes a click on
 * the label up to its edge.
 */
export function LabeledEdge(props) {
  const spot = useContext(SpotsContext).get(props.id);
  const [path, middleX, middleY] = getBezierPath(props);
  return h(
    React.Fragment,
    null,
    h(BaseEdge, {
      id: props.id,
      path,
      style: props.style,
      markerEnd: props.markerEnd,
      interactionWidth: props.interactionWidth,
    }),
    props.label
      ? h(
          EdgeLabelRenderer,
          null,
          h(
            "svg",
            { className: "atlas-edge-label" },
            h(EdgeText, {
              x: spot?.x ?? middleX,
              y: spot?.y ?? middleY,
              label: props.label,
              labelStyle: props.labelStyle,
              labelBgStyle: props.labelBgStyle,
              labelBgPadding: LABEL_PADDING,
              labelBgBorderRadius: props.labelBgBorderRadius,
            }),
          ),
        )
      : null,
  );
}
