// Within a series a design leaves on its first defeat, so wins are consecutive.
function tickets(gallery, block, championId) {
  const designs = gallery.filter(d => d.block === block);
  const champion = designs.find(d => d.id === championId);
  const record = designs.filter(d => d.wins >= 2)
    .sort((a,b) => b.wins - a.wins || b.support - a.support || a.seed - b.seed)[0];
  return [...new Set([champion, record].filter(Boolean))].map(d => ({
    id: d.id, author: d.author, block, wins: d.wins, votes: d.support,
    champion: d === champion, record: d === record,
  }));
}

// One lane per designer. Prefer a series title, then the longer run.
// Open across series and introduce the remaining champions as challengers.
function finalQueue(tickets) {
  const ranked = [...tickets].sort((a,b) =>
    Number(b.champion) - Number(a.champion) || b.wins - a.wins ||
    b.votes - a.votes || b.block - a.block);
  const unique = ranked.filter((d,i) => ranked.findIndex(x => x.author === d.author) === i);
  const first = unique.filter(d => d.block === 1).reverse();
  const second = unique.filter(d => d.block === 2);
  return [first[0], second[0], first[1], second[1]].filter(Boolean).map(d => d.id);
}

// A submission keeps its identity across shuffles. Older saved games only have src.
function fingerprintOf(kind, item) {
  return kind === "art"
    ? item.artId ?? item.src
    : item.text.trim().toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ");
}

function uniqueAvailable(pool, gallery, kind) {
  const taken = new Set(
    (gallery || []).map((d) => fingerprintOf(kind, d.shirt)),
  );
  const available = new Map();
  for (const item of pool || []) {
    const id = fingerprintOf(kind, item);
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
const choices = { art: 4, lines: 12 };
function deal(players, pool, gallery, kind) {
  const art = kind === "art",
    key = art ? "src" : "text";
  const { taken, available } = uniqueAvailable(pool, gallery, kind);
  const authorCounts = new Map();
  for (const item of available.values())
    authorCounts.set(item.by, (authorCounts.get(item.by) || 0) + 1);

  for (const p of players) p.hand[kind] = [];
  for (let pass = 0; pass < choices[kind]; pass++) {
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
      const id = fingerprintOf(kind, item);
      taken.add(id);
      available.delete(id);
      authorCounts.set(item.by, (authorCounts.get(item.by) || 1) - 1);
      (item.seenBy ??= []).push(p.i);
      p.hand[kind].push({ [key]: item[key], by: item.by, ...(art && { artId: item.artId }) });
    }
  }
}

function materials(players, kind, series = 1) {
  return players.flatMap((p) =>
    kind === "art"
      ? (p.input || p.savedArt || []).map((src, i) => ({
          src, by: p.i, artId: [series, p.i, i].join(":"),
        }))
      : (p.input || p.savedLines || []).map((text) => ({ text, by: p.i })),
  );
}

function availableCount(pool, gallery, kind) {
  return uniqueAvailable(pool, gallery, kind).available.size;
}

module.exports = { choices, tickets, finalQueue, capacity, deal, materials, availableCount };
