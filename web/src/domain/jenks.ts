// Fisher–Jenks optimal classification: minimises within-class variance by dynamic programming.
export function jenksBreaks(values: number[], classes: number): number[] {
  if (values.length === 0) throw new Error("Jenks needs at least one value");
  const data = [...values].sort((a, b) => a - b);
  const n = data.length;
  const k = Math.min(classes, new Set(data).size);
  const min = data[0] as number;
  const max = data[n - 1] as number;
  if (k <= 1) return [min, ...Array<number>(classes).fill(max)];

  // cost[c][i]: best variance sum splitting the first i values into c classes; cut[c][i]: where the last class starts.
  const cost = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(Infinity));
  const cut = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(0));
  const prefix = [0];
  const prefixSq = [0];
  for (const v of data) {
    prefix.push((prefix.at(-1) as number) + v);
    prefixSq.push((prefixSq.at(-1) as number) + v * v);
  }
  // Sum of squared deviations of data[from..to) around its mean.
  const ssd = (from: number, to: number) => {
    const count = to - from;
    const sum = (prefix[to] as number) - (prefix[from] as number);
    return (prefixSq[to] as number) - (prefixSq[from] as number) - (sum * sum) / count;
  };
  (cost[0] as number[])[0] = 0;
  for (let c = 1; c <= k; c++) {
    for (let i = c; i <= n; i++) {
      for (let j = c - 1; j < i; j++) {
        const candidate = ((cost[c - 1] as number[])[j] as number) + ssd(j, i);
        if (candidate < ((cost[c] as number[])[i] as number)) {
          (cost[c] as number[])[i] = candidate;
          (cut[c] as number[])[i] = j;
        }
      }
    }
  }

  const upper: number[] = [];
  let end = n;
  for (let c = k; c >= 1; c--) {
    upper.unshift(data[end - 1] as number);
    end = (cut[c] as number[])[end] as number;
  }
  // Fewer distinct values than classes leaves trailing classes empty.
  return [min, ...upper, ...Array<number>(classes - k).fill(max)];
}

const twoSignificant = (v: number) => (v === 0 ? 0 : Number(v.toPrecision(2)));

export function roundBreaks(breaks: number[]): number[] {
  const last = breaks.length - 1;
  const rounded = breaks.map((b, i) => (i === 0 ? Math.floor(b) : i === last ? Math.ceil(b) : twoSignificant(b)));
  for (let i = 1; i < rounded.length; i++) rounded[i] = Math.max(rounded[i] as number, rounded[i - 1] as number);
  return rounded;
}

// Class i covers (breaks[i], breaks[i+1]]; the first class also includes its lower bound.
export function classify(value: number, breaks: number[]): number {
  const classes = breaks.length - 1;
  for (let i = 0; i < classes; i++) if (value <= (breaks[i + 1] as number)) return i;
  return classes - 1;
}
