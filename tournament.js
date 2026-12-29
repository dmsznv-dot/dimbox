// Each pair of collections uses every design exactly once, including odd tables.
function opening(order, round) {
  const ids = order.map((i) => round + "-" + i);
  if (round % 2 && ids.length % 2) ids.pop();
  if (!(round % 2) && ids.length % 2)
    ids.unshift(round - 1 + "-" + order.at(-1));
  const pairs = [];
  for (let i = 0; i < ids.length; i += 2) pairs.push(ids.slice(i, i + 2));
  return pairs;
}
function seed(gallery) {
  for (const author of new Set(gallery.map((d) => d.author))) {
    const entries = gallery
      .filter((d) => d.author === author)
      .sort(
        (a, b) => b.wins - a.wins || b.support - a.support || a.seed - b.seed,
      );
    entries.forEach((d, i) => (d.group = i < 2 ? 5 : 6));
  }
}
function compatible(a, b) {
  return a.author !== b.author && a.opponent !== b.id && b.opponent !== a.id;
}
// Two entries per designer. Each vertex excludes at most its sibling and
// its qualifier opponent. With 6+ vertices a Hamiltonian cycle always exists.
function league(entries, previous = []) {
  const path = [entries[0]],
    rest = new Set(entries.slice(1));
  function close() {
    const a = path.at(-1);
    if (!rest.size) return compatible(a, path[0]);
    const options = [...rest].filter((b) => compatible(a, b));
    const degree = (b) => [...rest].filter((c) => compatible(b, c)).length;
    options.sort((a, b) => degree(a) - degree(b));
    for (const b of options) {
      rest.delete(b);
      path.push(b);
      if (close()) return true;
      path.pop();
      rest.add(b);
    }
    return false;
  }
  if (!close()) throw Error("Некорректный состав лиги");
  const pairs = path.map((d, i) => [d.id, path[(i + 1) % path.length].id]);
  // Rotate the cycle away from the last qualifying duel.
  const start = pairs.findIndex((pair) =>
    pair.every((id) => !previous.includes(id)),
  );
  if (start > 0) pairs.push(...pairs.splice(0, start));
  const odd = pairs.filter((_, i) => i % 2);
  // Start the second pass away from both shirts in the last duel.
  return [...pairs.filter((_, i) => !(i % 2)), ...odd];
}
function finalist(entries, first) {
  return ranking(entries).find((d) => !first || compatible(first, d));
}
function record(entry, points, count, total) {
  entry.table += points;
  entry.share += total ? Math.round((10000 * count) / total) : 0;
  entry.appearances++;
}
function ranking(entries) {
  return [...entries].sort(
    (a, b) => b.table - a.table || b.share - a.share || a.seed - b.seed,
  );
}
module.exports = { opening, league, record, ranking, seed, finalist };

// Give each asset to at most one designer per collection. Unchosen cards
// return to the pool for the next collection; printed ones are retired.
function deal(players, pool, gallery, kind, reserve) {
  const art = kind === "art",
    key = art ? "src" : "text";
  const fingerprint = (value) =>
    art
      ? value
      : value.trim().toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ");
  const taken = new Set(gallery.map((d) => fingerprint(d.shirt[key])));
  const available = new Map();
  for (const item of pool) {
    const id = fingerprint(item[key]);
    if (!taken.has(id) && !available.has(id)) available.set(id, item);
  }
  for (const p of players) p.hand[kind] = [];
  for (let pass = 0; pass < (art ? 4 : 8); pass++) {
    const pending = players.slice();
    const count = (p) =>
      [...available.values()].filter((item) => item.by !== p.i).length;
    while (pending.length) {
      pending.sort((a, b) => count(a) - count(b));
      const p = pending.shift();
      const options = [...available.values()].filter((item) => item.by !== p.i);
      let item = options.find((a) => !a.seenBy?.includes(p.i)) || options[0];
      if (!item && pass < 2) {
        do item = { by: -1, [key]: reserve(kind) };
        while (taken.has(fingerprint(item[key])));
      }
      if (!item) continue;
      const id = fingerprint(item[key]);
      taken.add(id);
      available.delete(id);
      (item.seenBy ??= []).push(p.i);
      p.hand[kind].push({ [key]: item[key], by: item.by });
    }
  }
}
module.exports.deal = deal;

// Compare painted pixels rather than PNG encodings or empty margins.
// Bot sprites already come from a unique deck.
function thumbnail(src) {
  const bytes = Buffer.from(src.slice(src.indexOf(",") + 1), "base64");
  if (
    bytes.length < 33 ||
    bytes.readUInt32BE(16) !== 420 ||
    bytes.readUInt32BE(20) !== 420
  )
    return;
  try {
    const { data } = require("pngjs").PNG.sync.read(bytes);
    let left = 420,
      right = 0,
      top = 420,
      bottom = 0;
    for (let i = 0; i < 420 * 420; i++) {
      if (data[i * 4 + 3] < 64) continue;
      const x = i % 420,
        y = Math.floor(i / 420);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    if (left > right) return;
    const scale = 24 / Math.max(right - left + 1, bottom - top + 1);
    const cells = new Float32Array(24 * 24 * 4);
    for (let x = left; x <= right; x++)
      for (let y = top; y <= bottom; y++) {
        const i = (y * 420 + x) * 4;
        if (data[i + 3] < 64) continue;
        const j =
          4 *
          (Math.floor((x - left) * scale) + 24 * Math.floor((y - top) * scale));
        for (let c = 0; c < 4; c++)
          cells[j + c] += (data[i + c] / 255) * scale * scale;
      }
    return cells;
  } catch {
    return;
  }
}
function similar(a, b) {
  let total = 0,
    error = 0;
  for (let i = 0; i < a.length; i++) {
    total += a[i] + b[i];
    error += Math.abs(a[i] - b[i]);
  }
  return error < total * 0.11;
}
function distinctArt(items) {
  const seen = new Set(),
    masks = [];
  return items.filter(({ src }) => {
    if (seen.has(src)) return false;
    seen.add(src);
    const mask = thumbnail(src);
    if (!mask) return true;
    if (masks.some((other) => similar(other, mask))) return false;
    masks.push(mask);
    return true;
  });
}
module.exports.distinctArt = distinctArt;
