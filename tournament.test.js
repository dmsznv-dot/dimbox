const test = require("node:test"),
  assert = require("node:assert/strict");
const { opening, qualify, deal, capacity, distinctArt } = require("./tournament");

for (let n = 3; n <= 8; n++) {
  test("Независимые блоки по три коллекции · " + n, () => {
    const order = Array.from({ length: n }, (_, i) => i);
    const gallery = [];
    for (const block of [1, 2]) {
      const start = (block - 1) * 3 + 1;
      const end = start + 2;
      const shows = [0, 1, 2].flatMap((offset) =>
        opening(order, start + offset, start, end),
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

test("Сокращённые блоки (1–5 коллекций) честно разыгрывают все футболки", () => {
  for (let total = 1; total <= 5; total++) {
    const split = Math.floor(total / 2);
    const blocks =
      total === 1
        ? [[1, 1]]
        : [
            [1, split],
            [split + 1, total],
          ];
    for (let n = 3; n <= 7; n++) {
      const order = Array.from({ length: n }, (_, i) => i);
      const allIds = [];
      for (const [start, end] of blocks) {
        const blockIds = [];
        for (let r = start; r <= end; r++) {
          const shows = opening(order, r, start, end);
          for (const show of shows) {
            assert.ok(show.length === 2 || show.length === 3);
            assert.equal(
              new Set(show.map((id) => id.split("-")[1])).size,
              show.length,
            );
            blockIds.push(...show);
          }
        }
        assert.equal(blockIds.length, (end - start + 1) * n);
        assert.equal(new Set(blockIds).size, blockIds.length);
        allIds.push(...blockIds);
      }
      assert.equal(allIds.length, total * n);
    }
  }
});

test("Очки из первого блока не меняют отбор во втором", () => {
  const items = [
    { block: 1, author: 1, points: 9999 },
    { id: "4-1", block: 2, author: 1, support: 3, wins: 1, points: 300 },
    { id: "5-2", block: 2, author: 2, support: 3, wins: 1, points: 400 },
  ];
  assert.equal(qualify(items, 2, { author: 0 }).id, "5-2");
});

test("Раздача без подмен — только работы игроков и точное сокращение раундов", () => {
  const players = Array.from({ length: 3 }, (_, i) => ({ i, hand: {} }));
  // Player 0 drew 4, players 1 and 2 drew 1 each => total 6, non-self for p0 = 2 => max 2 rounds.
  const art = [
    { src: "a0-1", by: 0 },
    { src: "a0-2", by: 0 },
    { src: "a0-3", by: 0 },
    { src: "a0-4", by: 0 },
    { src: "a1-1", by: 1 },
    { src: "a2-1", by: 2 },
  ];
  const lines = [
    { text: "Слоган 1", by: 0 },
    { text: "слоган  1 ", by: 1 }, // duplicate normalized
    { text: "Слоган 2", by: 0 },
    { text: "Слоган 3", by: 1 },
    { text: "Слоган 4", by: 1 },
    { text: "Слоган 5", by: 2 },
    { text: "Слоган 6", by: 2 },
  ];
  assert.equal(capacity(players, art, "art"), 2);
  assert.equal(capacity(players, lines, "lines"), 2);

  const gallery = [];
  for (let r = 1; r <= 2; r++) {
    deal(players, art, gallery, "art");
    deal(players, lines, gallery, "lines");
    for (const p of players) {
      assert.ok(p.hand.art.length >= 1);
      assert.ok(p.hand.lines.length >= 1);
      assert.ok(p.hand.art.every((a) => a.by !== p.i && a.by !== -1));
      assert.ok(p.hand.lines.every((l) => l.by !== p.i && l.by !== -1));
    }
    players.forEach((p) =>
      gallery.push({
        shirt: { src: p.hand.art[0].src, text: p.hand.lines[0].text },
      }),
    );
  }
  assert.equal(new Set(gallery.map((d) => d.shirt.src)).size, 6);
  assert.equal(new Set(gallery.map((d) => d.shirt.text)).size, 6);
  assert.equal(capacity(players, art, "art", gallery), 0);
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
  assert.deepEqual(distinctArt([a, b, c]), [a, c]);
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
