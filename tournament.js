// Shift new designs by one seat so nobody faces their own first design.
function opening(order, round, gallery = []) {
  const first = order.map((i) => "1-" + i);
  if (round === 1)
    return Array.from({ length: Math.floor(order.length / 2) }, (_, i) =>
      first.slice(2 * i, 2 * i + 2),
    );
  const priority = (id) =>
    gallery.find((d) => d.id === id)?.openingLoss ? 0 : 1;
  return first
    .map((id, i) => [id, "2-" + order[(i + 1) % order.length]])
    .sort(([a], [b]) => priority(a) - priority(b));
}

// Find a cycle with as few same-designer pairings as possible (at most eight nodes).
function league(entries) {
  let best,
    penalty = Infinity;
  function search(path, rest, cost) {
    if (cost >= penalty) return;
    const prev = path.at(-1);
    if (!rest.length) {
      const value = cost + Number(prev.author === path[0].author);
      if (value < penalty) {
        best = path;
        penalty = value;
      }
      return;
    }
    rest.forEach((v, i) =>
      search(
        [...path, v],
        rest.filter((_, k) => k !== i),
        cost + Number(prev.author === v.author),
      ),
    );
  }
  search([entries[0]], entries.slice(1), 0);
  const pairs = best.map((d, i) => [d.id, best[(i + 1) % best.length].id]);
  return [
    ...pairs.filter((_, i) => i % 2 === 0),
    ...pairs.filter((_, i) => i % 2),
  ];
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
module.exports = { opening, league, record, ranking };
