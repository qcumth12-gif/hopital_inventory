/**
 * SVG path through the points as a monotone cubic curve (Fritsch–Carlson): smooth like the mockup,
 * but never overshoots between points, so a quiet day cannot dip below zero.
 */
export function smoothPath(points: [number, number][]): string {
  const n = points.length;
  if (!n) return "";
  const fmt = (v: number) => String(Math.round(v * 100) / 100);
  let path = `M${fmt(points[0][0])},${fmt(points[0][1])}`;
  if (n === 1) return path;

  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(points[i + 1][0] - points[i][0]);
    slope.push(dx[i] === 0 ? 0 : (points[i + 1][1] - points[i][1]) / dx[i]);
  }
  const tangent: number[] = [slope[0]];
  for (let i = 1; i < n - 1; i++) {
    tangent.push(slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2);
  }
  tangent.push(slope[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      tangent[i] = 0;
      tangent[i + 1] = 0;
      continue;
    }
    const a = tangent[i] / slope[i];
    const b = tangent[i + 1] / slope[i];
    const size = Math.hypot(a, b);
    if (size > 3) {
      tangent[i] = (3 * a * slope[i]) / size;
      tangent[i + 1] = (3 * b * slope[i]) / size;
    }
  }
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const third = dx[i] / 3;
    path += `C${fmt(x0 + third)},${fmt(y0 + tangent[i] * third)},${fmt(x1 - third)},${fmt(y1 - tangent[i + 1] * third)},${fmt(x1)},${fmt(y1)}`;
  }
  return path;
}
