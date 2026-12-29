const test = require("node:test"),
  assert = require("node:assert/strict");
const { opening, finalPair, deal } = require("./tournament");
const bots = require("./bots");
for (let n = 3; n <= 8; n++) {
  test("Шесть показов и финал без реванша · " + n, () => {
    const order = Array.from({ length: n }, (_, i) => i);
    const pairs = [1, 2, 3, 4, 5, 6].flatMap((round) => opening(order, round));
    assert.equal(new Set(pairs.flat()).size, 6 * n);
    const gallery = pairs.flatMap((pair) =>
      pair.map((id, i) => ({
        id,
        author: Number(id.split("-")[1]),
        opponent: pair[1 - i],
        support: 1,
        wins: 1,
        seed: 0,
      })),
    );
    for (const [a, b] of pairs)
      assert.notEqual(a.split("-")[1], b.split("-")[1]);
    for (const a of order)
      for (const b of order) {
        if (a === b) continue;
        const players = order.map((i) => ({
          i,
          score: i === a ? 2 : i === b ? 1 : 0,
        }));
        const [x, y] = finalPair(gallery, players);
        assert.equal(Number(x.split("-")[1]), a);
        assert.equal(Number(y.split("-")[1]), b);
        assert.notEqual(gallery.find((d) => d.id === x).opponent, y);
      }
  });
}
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
