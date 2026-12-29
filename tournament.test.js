const test = require("node:test"),
  assert = require("node:assert/strict");
const { opening, league, ranking, record } = require("./tournament");
for (let n = 3; n <= 8; n++)
  test("Уникальные пары и второй шанс · " + n, () => {
    const order = Array.from({ length: n }, (_, i) => i),
      first = opening(order, 1),
      lost = first.map(([id]) => ({ id, openingLoss: true })),
      matches = opening(order, 2, lost);
    assert.deepEqual(
      matches.slice(0, lost.length).map(([id]) => id),
      lost.map((d) => d.id),
    );
    assert.equal(new Set(first.flat()).size, 2 * Math.floor(n / 2));
    assert.equal(new Set(matches.flat()).size, 2 * n);
    const authors = matches.map((pair) =>
      pair
        .map((id) => id.split("-")[1])
        .sort()
        .join("/"),
    );
    assert.equal(new Set(authors).size, n);
    for (let mask = 0; mask < 2 ** n; mask++) {
      const group = matches.map((pair, i) => {
        const id = pair[(mask >> i) & 1];
        return { id, author: id.split("-")[1] };
      });
      const pairs = league(group);
      assert.equal(pairs.length, n);
      assert.equal(
        new Set(pairs.map((pair) => [...pair].sort().join("/"))).size,
        n,
      );
      for (const d of group)
        assert.equal(pairs.flat().filter((id) => id === d.id).length, 2);
      if (n >= 4)
        for (const [a, b] of pairs)
          assert.notEqual(a.split("-")[1], b.split("-")[1]);
    }
  });
test("Лига стартует с нуля, при равенстве важна доля голосов", () => {
  const a = { table: 0, share: 0, appearances: 0, support: 0 },
    b = { ...a, support: 20 };
  record(a, 3, 3, 3);
  record(b, 3, 4, 5);
  assert.equal(ranking([b, a])[0], a);
});
