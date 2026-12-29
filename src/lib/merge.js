// Two people can save the same thing at the same time (58 students handing in one capstone, or a student
// and Fidelia both changing one record). So a save never puts back a whole old copy: only what this person
// actually changed is laid over the newest saved copy.
export const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const plain = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const withIds = (l) => l.every((x) => plain(x) && x.id !== undefined);
function mergeList(fresh, before, item) {
  if (![fresh, before, item].every(withIds)) {
    const has = (l, x) => l.some((y) => same(x, y));
    return [...fresh.filter((x) => !(has(before, x) && !has(item, x))), ...item.filter((x) => !has(before, x) && !has(fresh, x))];
  }
  const get = (l, id) => l.find((x) => x.id === id);
  return [...fresh.filter((x) => !(get(before, x.id) && !get(item, x.id))).map((x) => { const b = get(before, x.id), n = get(item, x.id); return b && n ? mergeChange(x, b, n) : n && !b ? { ...x, ...n } : x; }), ...item.filter((x) => !get(before, x.id) && !get(fresh, x.id))];
}
function mergeValue(fresh, before, item) {
  if (item === undefined || same(fresh, before)) return item;
  if ([fresh, before, item].every(Array.isArray)) return mergeList(fresh, before, item);
  if ([fresh, before, item].every(plain)) return mergeChange(fresh, before, item);
  return item;
}
export function mergeChange(fresh, before, item) {
  const out = { ...fresh };
  for (const k of new Set([...Object.keys(before), ...Object.keys(item)])) {
    if (same(before[k], item[k])) continue;
    const v = mergeValue(fresh[k], before[k], item[k]); if (v === undefined) delete out[k]; else out[k] = v;
  }
  return out;
}
