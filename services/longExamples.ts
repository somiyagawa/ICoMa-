/**
 * Long examples: complete texts (thousands to tens of thousands of words), kept out of the
 * page's code and fetched from /examples/<id>.json only when one is chosen. Built from openly
 * licensed sources by scripts/examples/build_long_examples.py; sources and licences in
 * docs/examples.md. Every line of both witnesses opens with its reference ("1:1 …").
 */
export interface LongExampleMeta {
  id: string;
  /** Menu label (English, like the short examples). */
  label: string;
  alphaName: string;
  betaName: string;
  /** Words of α and of β (without the references). */
  words: [number, number];
  verses: [number, number];
  license: string;
}

export interface LongExample extends LongExampleMeta {
  a: string;
  b: string;
  licenseUrl: string;
  source: { alpha: string; beta: string };
  note: string;
}

export const LONG_EXAMPLES: readonly LongExampleMeta[] = [
  {
    id: 'coptic_psalter',
    label: 'Coptic Psalter (Sahidic & Bohairic, complete)',
    alphaName: 'Psalms, Sahidic',
    betaName: 'Psalms, Bohairic',
    words: [22101, 25553],
    verses: [2531, 2314],
    license: 'CC BY-SA 4.0',
  },
  {
    id: 'coptic_gospels',
    label: 'Coptic Gospels (Mark & Matthew, Bohairic, complete)',
    alphaName: 'Mark, Bohairic',
    betaName: 'Matthew, Bohairic',
    words: [9630, 15692],
    verses: [676, 1071],
    license: 'CC BY-SA 4.0',
  },
  {
    id: 'greek_gospels',
    label: 'Greek Gospels (Mark & Matthew, Nestle 1904, complete)',
    alphaName: 'Mark (Nestle 1904)',
    betaName: 'Matthew (Nestle 1904)',
    words: [11277, 18299],
    verses: [674, 1068],
    license: 'CC0 1.0 / public domain',
  },
  {
    id: 'english_bibles',
    label: 'English Bibles (John: Tyndale & King James, complete)',
    alphaName: 'John, Tyndale',
    betaName: 'John, King James',
    words: [19100, 19165],
    verses: [879, 879],
    license: 'Public domain',
  },
];

export const longExampleMeta = (id: string | null | undefined): LongExampleMeta | undefined =>
  id ? LONG_EXAMPLES.find(e => e.id === id) : undefined;

/** Is `id` the name of a long example (used to check ids that come from links). */
export const isLongExampleId = (id: unknown): id is string => typeof id === 'string' && LONG_EXAMPLES.some(e => e.id === id);

const cache = new Map<string, Promise<LongExample>>();

/** Fetch a long example (once per page; a failed fetch may be tried again). */
export function fetchLongExample(id: string): Promise<LongExample> {
  const meta = longExampleMeta(id);
  if (!meta) return Promise.reject(new Error(`unknown example ${id}`));
  const hit = cache.get(id);
  if (hit) return hit;
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const p = fetch(`${base}examples/${id}.json`)
    .then(async res => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const o = (await res.json()) as Partial<LongExample> & { v?: number };
      if (o.v !== 1 || o.id !== id || typeof o.a !== 'string' || typeof o.b !== 'string' || !o.a || !o.b) throw new Error('not an ICoMa example');
      return {
        ...meta,
        a: o.a,
        b: o.b,
        alphaName: typeof o.alphaName === 'string' ? o.alphaName : meta.alphaName,
        betaName: typeof o.betaName === 'string' ? o.betaName : meta.betaName,
        licenseUrl: typeof o.licenseUrl === 'string' ? o.licenseUrl : '',
        source: {
          alpha: typeof o.source?.alpha === 'string' ? o.source.alpha : '',
          beta: typeof o.source?.beta === 'string' ? o.source.beta : '',
        },
        note: typeof o.note === 'string' ? o.note : '',
      };
    })
    .catch(err => {
      cache.delete(id);
      throw err;
    });
  cache.set(id, p);
  return p;
}
