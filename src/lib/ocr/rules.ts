import type { PageLayout } from "@/lib/extractors/circular-table";
import type { Bitmap } from "./raster";

/** Longer than any Bengali word's headline stroke, which would otherwise look like a rule. */
const MIN_HORIZONTAL = 340;
const MIN_VERTICAL = 170;
const MAX_GAP = 5;
const THICKEN = 2;

interface Segment {
  at: number;
  from: number;
  to: number;
}

/** Finds long straight ink runs along one axis. `at` is the position across the run. */
function longRuns(ink: Bitmap, vertical: boolean, minLength: number): Segment[] {
  const along = vertical ? ink.height : ink.width;
  const across = vertical ? ink.width : ink.height;
  const dark = (a: number, c: number) => {
    // Thickening keeps a slightly slanted line unbroken.
    for (let d = -THICKEN; d <= THICKEN; d++) {
      const k = c + d;
      if (k >= 0 && k < across && ink.data[vertical ? a * ink.width + k : k * ink.width + a]) return true;
    }
    return false;
  };
  const clusters: { lastAt: number; from: number; to: number; sum: number; n: number }[] = [];
  for (let c = 0; c < across; c++) {
    let start = -1;
    let last = -1;
    const close = () => {
      if (start >= 0 && last - start >= minLength) {
        const cluster = clusters.find((k) => c - k.lastAt <= 2 && k.from <= last && k.to >= start);
        if (cluster) {
          cluster.lastAt = c;
          cluster.from = Math.min(cluster.from, start);
          cluster.to = Math.max(cluster.to, last);
          cluster.sum += c;
          cluster.n++;
        } else clusters.push({ lastAt: c, from: start, to: last, sum: c, n: 1 });
      }
      start = -1;
    };
    for (let a = 0; a < along; a++) {
      if (dark(a, c)) {
        if (start < 0) start = a;
        last = a;
      } else if (start >= 0 && a - last > MAX_GAP) close();
    }
    close();
  }
  return clusters.map((k) => ({ at: k.sum / k.n, from: k.from, to: k.to }));
}

/** Reads a scanned page's ruling lines in the same coordinates the PDF table parser uses: points, y upwards. */
export function detectRules(ink: Bitmap, pxPerPoint: number): Pick<PageLayout, "horizontal" | "vertical"> {
  const flip = (y: number) => (ink.height - y) / pxPerPoint;
  return {
    horizontal: longRuns(ink, false, MIN_HORIZONTAL).map((s) => ({ y: flip(s.at), from: s.from / pxPerPoint, to: s.to / pxPerPoint })),
    vertical: longRuns(ink, true, MIN_VERTICAL).map((s) => ({ x: s.at / pxPerPoint, from: flip(s.to), to: flip(s.from) })),
  };
}
