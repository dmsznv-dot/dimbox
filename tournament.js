// Supports blocks of 1, 2, or 3 collections without leaving orphan designs.
function opening(order, round, blockStart, blockEnd) {
  const start = blockStart ?? Math.floor((round - 1) / 3) * 3 + 1;
  const end = blockEnd ?? start + 2;
  const pos = round - start + 1;
  const ids = order.map((i) => round + "-" + i);
  if (order.length % 2 && start < end) {
    if (pos === 1) ids.pop();
    if (pos === 2) ids.unshift(round - 1 + "-" + order.at(-1));
  }
  const matches = [];
  for (let i = 0; i < ids.length; i += 2) {
    if (ids.length - i === 3) {
      matches.push(ids.slice(i));
      break;
    }
    matches.push(ids.slice(i, i + 2));
  }
  return matches;
}

function qualify(gallery, block, previous) {
  const entries = gallery.filter((d) => d.block === block);
  const totals = new Map();
  for (const d of entries)
    totals.set(d.author, (totals.get(d.author) || 0) + d.points);
  entries.sort(
    (a, b) =>
      b.support - a.support ||
      b.wins - a.wins ||
      totals.get(b.author) - totals.get(a.author) ||
      a.seed - b.seed,
  );
  const eligible = entries.filter((d) => d.author !== previous?.author);
  const winner = eligible.find((d) => d.wins) || eligible[0];
  return {
    id: winner.id,
    author: winner.author,
    votes: winner.support,
    block,
    skipped: winner !== entries[0],
  };
}

function fingerprintOf(kind, value) {
  return kind === "art"
    ? value
    : value.trim().toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ");
}

function uniqueAvailable(pool, gallery, kind) {
  const key = kind === "art" ? "src" : "text";
  const taken = new Set(
    (gallery || []).map((d) => fingerprintOf(kind, d.shirt[key])),
  );
  const available = new Map();
  for (const item of pool || []) {
    const id = fingerprintOf(kind, item[key]);
    if (!taken.has(id) && !available.has(id)) available.set(id, item);
  }
  return { taken, available };
}

// Maximum number of full rounds supportable purely by player-made items,
// guaranteeing every player gets a distinct non-self item in every round.
function capacity(players, pool, kind, gallery = [], cap = 6) {
  const n = players.length;
  if (n < 2) return 0;
  const { available } = uniqueAvailable(pool, gallery, kind);
  const items = [...available.values()];
  const total = items.length;
  if (total < n) return 0;
  const byCount = new Map();
  for (const item of items)
    byCount.set(item.by, (byCount.get(item.by) || 0) + 1);
  let maxNonSelf = Infinity;
  for (const p of players) {
    const nonSelf = total - (byCount.get(p.i) || 0);
    if (nonSelf < maxNonSelf) maxNonSelf = nonSelf;
  }
  return Math.max(0, Math.min(cap, Math.floor(total / n), maxNonSelf));
}

// Give each asset to at most one designer per collection. Unchosen cards
// return to the pool for the next collection; printed ones are retired.
// Never injects built-in/reserve items — only player/participant assets.
function deal(players, pool, gallery, kind) {
  const art = kind === "art",
    key = art ? "src" : "text";
  const { taken, available } = uniqueAvailable(pool, gallery, kind);
  const authorCounts = new Map();
  for (const item of available.values())
    authorCounts.set(item.by, (authorCounts.get(item.by) || 0) + 1);

  for (const p of players) p.hand[kind] = [];
  for (let pass = 0; pass < (art ? 4 : 8); pass++) {
    const pending = players.slice();
    const count = (p) =>
      [...available.values()].filter((item) => item.by !== p.i).length;
    while (pending.length) {
      pending.sort((a, b) => count(a) - count(b));
      const p = pending.shift();
      const options = [...available.values()].filter((item) => item.by !== p.i);
      if (!options.length) continue;
      // Prefer items from authors with the largest remaining supply so minority
      // authors are not starved on later rounds; break ties by unseen items.
      options.sort(
        (a, b) =>
          (authorCounts.get(b.by) || 0) - (authorCounts.get(a.by) || 0) ||
          Number(!!a.seenBy?.includes(p.i)) - Number(!!b.seenBy?.includes(p.i)),
      );
      const item = options[0];
      const id = fingerprintOf(kind, item[key]);
      taken.add(id);
      available.delete(id);
      authorCounts.set(item.by, (authorCounts.get(item.by) || 1) - 1);
      (item.seenBy ??= []).push(p.i);
      p.hand[kind].push({ [key]: item[key], by: item.by });
    }
  }
}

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

module.exports = { opening, qualify, capacity, deal, distinctArt };
