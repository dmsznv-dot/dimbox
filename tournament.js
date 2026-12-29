// The first and second collections use adjacent edges of the same player cycle.
// For an odd table, one shirt waits for the next collection.
function opening(order, round) {
  const pool = order
    .map((i) => "1-" + i)
    .concat(
      (order.length % 2 ? order : [...order.slice(1), order[0]]).map(
        (i) => "2-" + i,
      ),
    );
  const pairs = order.map((_, i) => pool.slice(i * 2, i * 2 + 2));
  const split = Math.floor(order.length / 2);
  return round === 1 ? pairs.slice(0, split) : pairs.slice(split);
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
