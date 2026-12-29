const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  opening,
  seed,
  league,
  ranking,
  record,
  finalist,
  deal,
} = require("./tournament");
const bots = require("./bots");
for (let n = 3; n <= 8; n++) {
  test("Четыре сборки без повторов и дуэлей с собой · " + n, () => {
    const order = Array.from({ length: n }, (_, i) => i);
    const shows = [1, 2, 3, 4].flatMap((round) => opening(order, round));
    assert.equal(new Set(shows.flat()).size, 4 * n);
    for (let trial = 0; trial < 128; trial++) {
      const seen = new Set(),
        gallery = [];
      function check([a, b]) {
        const key = [a, b].sort().join("/");
        assert.notEqual(a.split("-")[1], b.split("-")[1]);
        assert.ok(!seen.has(key), key);
        seen.add(key);
      }
      for (const [j, pair] of shows.entries()) {
        check(pair);
        pair.forEach((id, i) =>
          gallery.push({
            id,
            author: Number(id.split("-")[1]),
            opponent: pair[1 - i],
            wins: Number(((trial >> (j % 7)) & 1) === i),
            support: trial % 4,
            seed: gallery.length,
            table: 0,
            share: 0,
          }),
        );
      }
      seed(gallery);
      let champ;
      for (const group of [5, 6]) {
        const pool = gallery.filter((d) => d.group === group);
        assert.equal(pool.length, 2 * n);
        const previous = shows.at(-1);
        const pairs = league(pool, previous);
        assert.ok(pairs[0].every((id) => !previous.includes(id)));
        pairs.forEach(check);
        for (const d of pool) {
          assert.equal(pairs.flat().filter((id) => id === d.id).length, 2);
          if (d.author === (champ?.author ?? trial % n)) d.table = 6;
        }
        const next = finalist(pool, champ);
        if (champ) check([champ.id, next.id]);
        champ = next;
      }
      assert.equal(seen.size, 6 * n + 1);
    }
  });
}
test("Одинаковые материалы и пустой запас — персональные наборы без дублей", () => {
  const players = Array.from({ length: 8 }, (_, i) => ({ i, hand: {} })),
    gallery = [],
    s = {};
  for (let r = 1; r <= 4; r++) {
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
  assert.equal(new Set(gallery.map((d) => d.shirt.src)).size, 32);
  assert.equal(new Set(gallery.map((d) => d.shirt.text)).size, 32);
});
test("Лига стартует с нуля, при равенстве важна доля голосов", () => {
  const a = { table: 0, share: 0, appearances: 0, support: 0 },
    b = { ...a, support: 20 };
  record(a, 3, 3, 3);
  record(b, 3, 4, 5);
  assert.equal(ranking([b, a])[0], a);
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
