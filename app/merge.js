// Joins changes made on two devices. `base` is what both last agreed on.
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
export function same(a, b) {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => same(v, b[i]));
  if (!isObj(a) || !isObj(b)) return false;
  const k = Object.keys(a);
  return k.length === Object.keys(b).length && k.every(x => x in b && same(a[x], b[x]));
}
// If both sides changed the same value, `mine` wins unless `theirsWins` is set.
export function merge(base, mine, theirs, theirsWins = false) {
  if (same(mine, theirs) || same(theirs, base)) return mine;
  if (same(mine, base)) return theirs;
  if (!isObj(mine) || !isObj(theirs)) return theirsWins && theirs !== undefined ? theirs : mine;
  const out = {};
  for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    const v = merge(isObj(base) ? base[k] : undefined, mine[k], theirs[k], theirsWins);
    if (v !== undefined) out[k] = v;
  }
  return out;
}
