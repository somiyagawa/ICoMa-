/**
 * Bit-parallel Levenshtein distance (Myers 1999, multi-block form of Hyyrö 2003).
 *
 * The pattern (one α window) is encoded once as per-character bit masks; every
 * candidate β window is then scanned in O(⌈m/32⌉ · n) word operations instead of the
 * O(m · n) cells of the dynamic programme. For the usual 5-word windows (≈ 25–40
 * UTF-16 units) that is one or two 32-bit blocks per character — some ten to thirty
 * times faster than the table, with exactly the same distance.
 */
/** Longer patterns use the plain table (the bit masks would need 256 kB per 32 characters). */
const MAX_BIT_PATTERN = 256;

function dpDistance(a: string, b: string): number {
  if (a.length > b.length) [a, b] = [b, a];
  const la = a.length,
    lb = b.length;
  if (la === 0) return lb;
  let v0 = new Int32Array(lb + 1),
    v1 = new Int32Array(lb + 1);
  for (let j = 0; j <= lb; j++) v0[j] = j;
  for (let i = 0; i < la; i++) {
    v1[0] = i + 1;
    const c = a.charCodeAt(i);
    for (let j = 0; j < lb; j++) {
      const del = v0[j + 1] + 1,
        ins = v1[j] + 1,
        sub = v0[j] + (c === b.charCodeAt(j) ? 0 : 1);
      v1[j + 1] = del < ins ? (del < sub ? del : sub) : ins < sub ? ins : sub;
    }
    [v0, v1] = [v1, v0];
  }
  return v0[lb];
}

export class BitEdit {
  private long = false;
  private pattern = '';
  private m = 0;
  private blocks = 0;
  /** peq[b * 65536 + c]: bit k set where pattern[b*32 + k] === c. */
  private peq = new Int32Array(65536 * 2);
  private touched: number[] = [];
  private P = new Int32Array(2);
  private M = new Int32Array(2);

  /** Encode a pattern (no-op when it is the current one). */
  setPattern(p: string) {
    if (p === this.pattern && this.m === p.length) return;
    if (p.length > MAX_BIT_PATTERN) {
      this.long = true;
      this.pattern = p;
      this.m = p.length;
      return;
    }
    this.long = false;
    // clear the previous pattern's masks
    const peq = this.peq;
    for (const x of this.touched) peq[x] = 0;
    this.touched.length = 0;
    this.pattern = p;
    this.m = p.length;
    this.blocks = Math.max(1, Math.ceil(p.length / 32));
    if (this.peq.length < this.blocks * 65536) {
      this.peq = new Int32Array(this.blocks * 65536);
    }
    if (this.P.length < this.blocks) {
      this.P = new Int32Array(this.blocks);
      this.M = new Int32Array(this.blocks);
    }
    const q = this.peq;
    for (let i = 0; i < p.length; i++) {
      const idx = (i >> 5) * 65536 + p.charCodeAt(i);
      if (q[idx] === 0) this.touched.push(idx);
      q[idx] |= 1 << (i & 31);
    }
  }

  /** Edit distance between the current pattern and `t`. */
  distance(t: string): number {
    const m = this.m;
    const n = t.length;
    if (m === 0) return n;
    if (n === 0) return m;
    if (this.long) return dpDistance(this.pattern, t);
    const peq = this.peq;
    if (this.blocks === 1) {
      // single block
      const high = 1 << (m - 1);
      let Pv = m === 32 ? -1 : (1 << m) - 1;
      let Mv = 0;
      let score = m;
      for (let j = 0; j < n; j++) {
        const Eq = peq[t.charCodeAt(j)];
        const Xv = Eq | Mv;
        const Xh = ((((Eq & Pv) + Pv) | 0) ^ Pv) | Eq;
        let Ph = Mv | ~(Xh | Pv);
        let Mh = Pv & Xh;
        if (Ph & high) score++;
        else if (Mh & high) score--;
        Ph = (Ph << 1) | 1;
        Mh = Mh << 1;
        Pv = Mh | ~(Xv | Ph);
        Mv = Ph & Xv;
      }
      return score;
    }
    // several blocks: horizontal deltas carried between blocks
    const B = this.blocks;
    const P = this.P;
    const M = this.M;
    for (let b = 0; b < B; b++) {
      P[b] = -1;
      M[b] = 0;
    }
    const lastBits = m - (B - 1) * 32;
    P[B - 1] = lastBits === 32 ? -1 : (1 << lastBits) - 1;
    const lastHigh = 1 << (lastBits - 1);
    let score = m;
    for (let j = 0; j < n; j++) {
      const c = t.charCodeAt(j);
      let hin = 1; // first row: D[0][j] = j
      for (let b = 0; b < B; b++) {
        let Eq = peq[b * 65536 + c];
        const Pv = P[b];
        const Mv = M[b];
        const Xv = Eq | Mv;
        if (hin < 0) Eq |= 1;
        const Xh = ((((Eq & Pv) + Pv) | 0) ^ Pv) | Eq;
        let Ph = Mv | ~(Xh | Pv);
        let Mh = Pv & Xh;
        const high = b === B - 1 ? lastHigh : -2147483648;
        const hout = Ph & high ? 1 : Mh & high ? -1 : 0;
        Ph <<= 1;
        Mh <<= 1;
        if (hin < 0) Mh |= 1;
        else if (hin > 0) Ph |= 1;
        P[b] = Mh | ~(Xv | Ph);
        M[b] = Ph & Xv;
        hin = hout;
      }
      score += hin;
    }
    return score;
  }
}

/** Edit similarity (0–100) of the current pattern and `t`, 0 below `minSim` — as editSimilarity(). */
export function bitEditSimilarity(be: BitEdit, a: string, b: string, minSim = 0): number {
  if (a === b) return 100;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 100;
  const maxDist = Math.floor((maxLen * (100 - minSim)) / 100 + 1e-9);
  if (Math.abs(a.length - b.length) > maxDist) return 0;
  be.setPattern(a);
  const d = be.distance(b);
  if (d > maxDist) return 0;
  return (1 - d / maxLen) * 100;
}
