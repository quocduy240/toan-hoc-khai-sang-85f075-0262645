import type {
  WhiteboardNote,
  WhiteboardPoint,
  WhiteboardStroke,
  WhiteboardTool,
} from '../types/zpdWhiteboard';

export interface BeautifiedShapeResult {
  tool: WhiteboardTool;
  points: WhiteboardPoint[];
  recognizedLabel: string | null;
}

/**
 * Analyzes a freehand stroke drawn with Smart Math Pen and snaps clean geometric
 * primitives (straight line, circle, triangle, rectangle) while preserving organic handwriting.
 * Coordinates are normalized 0..1 on a 2:1 (1000x500) whiteboard stage.
 */
export function beautifyFreehandMathStroke(points: WhiteboardPoint[]): BeautifiedShapeResult {
  if (points.length < 5) {
    return { tool: 'pen', points, recognizedLabel: null };
  }

  // Convert to aspect-corrected space (x in 0..2, y in 0..1)
  const scaled = points.map((p) => ({ x: p.x * 2, y: p.y }));
  const first = scaled[0];
  const last = scaled[scaled.length - 1];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let pathLen = 0;

  for (let i = 0; i < scaled.length; i += 1) {
    const p = scaled[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) {
      pathLen += Math.hypot(p.x - scaled[i - 1].x, p.y - scaled[i - 1].y);
    }
  }

  const bboxW = maxX - minX;
  const bboxH = maxY - minY;
  const diag = Math.hypot(bboxW, bboxH);
  if (diag < 0.05 || pathLen < 0.06) {
    return { tool: 'pen', points, recognizedLabel: null };
  }

  const startEndDist = Math.hypot(last.x - first.x, last.y - first.y);

  // 1. Check Straight Line: path length very close to start->end distance
  if (startEndDist > diag * 0.78 && pathLen / Math.max(startEndDist, 0.001) < 1.14) {
    // Verify low max perpendicular deviation
    const vx = last.x - first.x;
    const vy = last.y - first.y;
    const len = Math.max(startEndDist, 0.0001);
    let maxDev = 0;
    for (const p of scaled) {
      const cross = Math.abs((p.x - first.x) * vy - (p.y - first.y) * vx) / len;
      if (cross > maxDev) maxDev = cross;
    }
    if (maxDev < Math.max(0.025, len * 0.075)) {
      return {
        tool: 'line',
        points: [points[0], points[points.length - 1]],
        recognizedLabel: 'Đã nắn thành Đoạn thẳng chuẩn',
      };
    }
  }

  // 2. Closed shapes: start and end reasonably close
  const isClosed = startEndDist < Math.max(0.14, diag * 0.42);
  if (!isClosed) {
    return { tool: 'pen', points, recognizedLabel: null };
  }

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const radii = scaled.map((p) => Math.hypot(p.x - cx, p.y - cy));
  const avgR = radii.reduce((a, b) => a + b, 0) / radii.length;
  const variance =
    radii.reduce((acc, r) => acc + Math.pow(r - avgR, 2), 0) / Math.max(radii.length, 1);
  const relStd = Math.sqrt(variance) / Math.max(avgR, 0.001);
  const aspectRatio = Math.max(bboxW, bboxH) / Math.max(Math.min(bboxW, bboxH), 0.001);

  // Circle check
  if (relStd < 0.16 && aspectRatio < 1.38 && avgR > 0.03) {
    const centerNorm: WhiteboardPoint = { x: cx / 2, y: cy };
    const edgeNorm: WhiteboardPoint = {
      x: Math.min(0.99, (cx + avgR) / 2),
      y: cy,
    };
    return {
      tool: 'circle',
      points: [centerNorm, edgeNorm],
      recognizedLabel: 'Đã nắn thành Đường tròn chuẩn tâm O',
    };
  }

  // Simplify closed polyline via Ramer-Douglas-Peucker to count corners
  const simplified = rdpSimplify(scaled, diag * 0.075);
  // Drop duplicate end vertex if closed
  const corners =
    simplified.length > 2 &&
    Math.hypot(
      simplified[0].x - simplified[simplified.length - 1].x,
      simplified[0].y - simplified[simplified.length - 1].y
    ) < diag * 0.18
      ? simplified.slice(0, -1)
      : simplified;

  if (corners.length === 3) {
    return {
      tool: 'triangle',
      points: [
        { x: minX / 2, y: minY },
        { x: maxX / 2, y: maxY },
      ],
      recognizedLabel: 'Đã nắn thành Hình tam giác chuẩn',
    };
  }

  if (corners.length === 4 || corners.length === 5) {
    return {
      tool: 'rect',
      points: [
        { x: minX / 2, y: minY },
        { x: maxX / 2, y: maxY },
      ],
      recognizedLabel: 'Đã nắn thành Hình chữ nhật / Hình vuông chuẩn',
    };
  }

  return { tool: 'pen', points, recognizedLabel: null };
}

function rdpSimplify(
  pts: Array<{ x: number; y: number }>,
  epsilon: number
): Array<{ x: number; y: number }> {
  if (pts.length <= 2) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  let maxDist = 0;
  let index = 0;
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const len = Math.hypot(dx, dy) || 0.0001;

  for (let i = 1; i < pts.length - 1; i += 1) {
    const d = Math.abs((pts[i].x - first.x) * dy - (pts[i].y - first.y) * dx) / len;
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }

  if (maxDist > epsilon) {
    const left = rdpSimplify(pts.slice(0, index + 1), epsilon);
    const right = rdpSimplify(pts.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

/**
 * Generates clean 1-click Calculus Variation Table (Bảng biến thiên) strokes + KaTeX notes.
 */
export function createVariationTableTemplate(
  authorRole: 'teacher' | 'student',
  authorName: string
): { strokes: WhiteboardStroke[]; notes: WhiteboardNote[] } {
  const now = Date.now();
  const base = `bbt-${now}`;
  const mkLine = (
    suffix: string,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    tool: 'line' | 'arrow' = 'line',
    color = '#0F2D52'
  ): WhiteboardStroke => ({
    id: `${base}-${suffix}`,
    tool,
    color,
    width: 2.2,
    points: [
      { x: x1, y: y1 },
      { x: x2, y: y2 },
    ],
    authorRole,
    authorName,
    createdAt: now,
  });

  const mkNote = (
    suffix: string,
    x: number,
    y: number,
    text: string,
    color = '#0F2D52'
  ): WhiteboardNote => ({
    id: `${base}-n-${suffix}`,
    x,
    y,
    text,
    isFormula: true,
    color,
    fontSize: 13,
    authorRole,
    authorName,
    createdAt: now,
  });

  return {
    strokes: [
      // Outer table borders & row dividers
      mkLine('top', 0.1, 0.18, 0.88, 0.18),
      mkLine('r1', 0.1, 0.32, 0.88, 0.32),
      mkLine('r2', 0.1, 0.48, 0.88, 0.48),
      mkLine('bot', 0.1, 0.78, 0.88, 0.78),
      mkLine('c0', 0.1, 0.18, 0.1, 0.78),
      mkLine('c1', 0.2, 0.18, 0.2, 0.78),
      mkLine('c2', 0.88, 0.18, 0.88, 0.78),
      // Variation arrows in y row
      mkLine('arr1', 0.25, 0.7, 0.44, 0.56, 'arrow', '#059669'),
      mkLine('arr2', 0.49, 0.56, 0.65, 0.7, 'arrow', '#C8102E'),
      mkLine('arr3', 0.7, 0.7, 0.84, 0.56, 'arrow', '#059669'),
    ],
    notes: [
      mkNote('x', 0.13, 0.25, '$x$'),
      mkNote('yp', 0.13, 0.4, "$y'$"),
      mkNote('y', 0.13, 0.63, '$y$'),
      mkNote('minf', 0.22, 0.25, '$-\\infty$'),
      mkNote('x1', 0.45, 0.25, '$x_1$'),
      mkNote('x2', 0.66, 0.25, '$x_2$'),
      mkNote('pinf', 0.82, 0.25, '$+\\infty$'),
      mkNote('s1', 0.33, 0.4, '$+$', '#059669'),
      mkNote('z1', 0.45, 0.4, '$0$'),
      mkNote('s2', 0.56, 0.4, '$-$', '#C8102E'),
      mkNote('z2', 0.66, 0.4, '$0$'),
      mkNote('s3', 0.76, 0.4, '$+$', '#059669'),
      mkNote('ycd', 0.44, 0.54, '$y_{CĐ}$', '#059669'),
      mkNote('yct', 0.65, 0.72, '$y_{CT}$', '#C8102E'),
    ],
  };
}

/**
 * Generates clean 1-click Algebra Sign Number Line (Trục số xét dấu) strokes + KaTeX notes.
 */
export function createSignNumberLineTemplate(
  authorRole: 'teacher' | 'student',
  authorName: string
): { strokes: WhiteboardStroke[]; notes: WhiteboardNote[] } {
  const now = Date.now();
  const base = `ts-${now}`;
  const mkStroke = (
    suffix: string,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    tool: 'line' | 'arrow' = 'line',
    color = '#0F2D52'
  ): WhiteboardStroke => ({
    id: `${base}-${suffix}`,
    tool,
    color,
    width: 2.4,
    points: [
      { x: x1, y: y1 },
      { x: x2, y: y2 },
    ],
    authorRole,
    authorName,
    createdAt: now,
  });

  const mkNote = (
    suffix: string,
    x: number,
    y: number,
    text: string,
    color = '#0F2D52'
  ): WhiteboardNote => ({
    id: `${base}-n-${suffix}`,
    x,
    y,
    text,
    isFormula: true,
    color,
    fontSize: 13,
    authorRole,
    authorName,
    createdAt: now,
  });

  return {
    strokes: [
      mkStroke('axis', 0.12, 0.52, 0.88, 0.52, 'arrow'),
      mkStroke('t1', 0.36, 0.46, 0.36, 0.58),
      mkStroke('t2', 0.64, 0.46, 0.64, 0.58),
    ],
    notes: [
      mkNote('lbl', 0.12, 0.36, 'Trục số xét dấu $f(x)$:'),
      mkNote('minf', 0.13, 0.62, '$-\\infty$'),
      mkNote('x1', 0.35, 0.62, '$x_1$'),
      mkNote('x2', 0.63, 0.62, '$x_2$'),
      mkNote('pinf', 0.83, 0.62, '$+\\infty$'),
      mkNote('p1', 0.24, 0.45, '$+$', '#059669'),
      mkNote('m1', 0.5, 0.45, '$-$', '#C8102E'),
      mkNote('p2', 0.74, 0.45, '$+$', '#059669'),
    ],
  };
}
