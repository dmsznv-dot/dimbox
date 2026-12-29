const test = require("node:test"),
  assert = require("node:assert/strict");
const { opening, qualify, deal } = require("./tournament");
const bots = require("./bots");
for (let n = 3; n <= 8; n++) {
  test("Независимые блоки по три коллекции · " + n, () => {
    const order = Array.from({ length: n }, (_, i) => i);
    const gallery = [];
    for (const block of [1, 2]) {
      const shows = [1, 2, 3].flatMap((i) =>
        opening(order, i + 3 * (block - 1)),
      );
      const ids = shows.flat();
      assert.equal(new Set(ids).size, 3 * n);
      assert.equal(ids.length, 3 * n);
      for (const show of shows) {
        assert.equal(
          new Set(show.map((id) => id.split("-")[1])).size,
          show.length,
        );
        for (const id of show) {
          const [r, author] = id.split("-").map(Number);
          assert.equal(Math.ceil(r / 3), block);
          gallery.push({
            id,
            author,
            block,
            support: n - author,
            wins: 1,
            points: 100,
            seed: gallery.length,
          });
        }
      }
    }
    const first = qualify(gallery, 1);
    const second = qualify(gallery, 2, JSON.parse(JSON.stringify(first)));
    assert.equal(first.author, 0);
    assert.equal(second.author, 1);
    assert.equal(second.skipped, true);
    assert.match(first.id, /^[123]-/);
    assert.match(second.id, /^[456]-/);
  });
}
test("Очки из первого блока не меняют отбор во втором", () => {
  const items = [
    { block: 1, author: 1, points: 9999 },
    { id: "4-1", block: 2, author: 1, support: 3, wins: 1, points: 300 },
    { id: "5-2", block: 2, author: 2, support: 3, wins: 1, points: 400 },
  ];
  assert.equal(qualify(items, 2, { author: 0 }).id, "5-2");
});
test("Одинаковые материалы и пустой запас — персональные наборы без дублей", () => {
  const players = Array.from({ length: 8 }, (_, i) => ({ i, hand: {} })),
    gallery = [],
    s = {};
  for (let r = 1; r <= 6; r++) {
    for (const [kind, key, values] of [
      ["art", "src", ["same", "same"]],
      ["lines", "text", ["Ёж", "еж "]],
    ]) {
      deal(
        players,
        values.map((v, by) => ({ [key]: v, by })),
        gallery,
        kind,
        (k) => bots.reserve(s, k),
      );
      const all = players.flatMap((p) => p.hand[kind]);
      assert.equal(all.length, 16);
      assert.equal(new Set(all.map((a) => a[key])).size, 16);
      for (const p of players)
        assert.ok(p.hand[kind].every((a) => a.by !== p.i));
    }
    players.forEach((p) =>
      gallery.push({
        shirt: { src: p.hand.art[0].src, text: p.hand.lines[0].text },
      }),
    );
  }
  assert.equal(new Set(gallery.map((d) => d.shirt.src)).size, 48);
  assert.equal(new Set(gallery.map((d) => d.shirt.text)).size, 48);
});
test("Тот же рисунок со сдвигом считается повтором, другой цвет сохраняется", () => {
  const { PNG } = require("pngjs");
  function line(dx, color) {
    const png = new PNG({ width: 420, height: 420 });
    png.data.fill(0);
    for (let i = 30; i < 180; i++)
      for (let j = 0; j < 10; j++)
        png.data.writeUInt32BE(color, 4 * (i * 420 + i + j + dx));
    return {
      src: "data:image/png;base64," + PNG.sync.write(png).toString("base64"),
    };
  }
  const a = line(0, 0x151723ff),
    b = line(52, 0x151723ff),
    c = line(0, 0xff3333ff);
  assert.deepEqual(require("./tournament").distinctArt([a, b, c]), [a, c]);
});
test("Победители показов имеют приоритет, а финал всегда у разных авторов", () => {
  const items = [
    { id: "a", block: 2, author: 0, support: 6, wins: 1, points: 600 },
    { id: "b", block: 2, author: 1, support: 4, wins: 0, points: 400 },
    { id: "c", block: 2, author: 2, support: 3, wins: 1, points: 300 },
  ];
  assert.equal(qualify(items, 2, { author: 0 }).id, "c");
  assert.equal(qualify(items.slice(0, 2), 2, { author: 0 }).id, "b");
});
