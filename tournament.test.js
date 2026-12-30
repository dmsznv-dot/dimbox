const test = require("node:test"),
  assert = require("node:assert/strict");
const { tickets, finalQueue, deal, capacity, materials, availableCount } = require("./tournament");

function series(block, wins, authors = wins.map((_,i) => i)) {
  return wins.map((w,i) => ({ id: block+"-"+i, block, author: authors[i],
    wins: w, support: w*3, seed: i }));
}
test("Держатель ринга и рекордсмен возвращаются, одиночная победа не даёт рекорд", () => {
  const first = tickets(series(1,[2,0,0,1]),1,"1-3");
  const second = tickets(series(2,[1,1,1,0]),2,"2-2");
  assert.deepEqual(finalQueue([...first,...second]),["1-0","2-2","1-3"]);
});
test("Четыре финалиста выходят попеременно из двух серий", () => {
  const a = tickets(series(1,[2,0,0,1]),1,"1-3");
  const b = tickets(series(2,[2,0,0,1],[1,0,3,2]),2,"2-3");
  assert.deepEqual(finalQueue([...a,...b]),["1-0","2-3","1-3","2-0"]);
});
test("Один автор выиграл всё · никакого боя с собой", () => {
  const a = tickets(series(1,[2,0,0]),1,"1-0");
  assert.equal(a.length, 1);
  assert.ok(a[0].champion && a[0].record);
  assert.deepEqual(finalQueue([...a,...tickets(series(2,[2,0,0]),2,"2-0")]),["2-0"]);
});
test("Одинаковые принты двух серий имеют независимые номера", () => {
  const players = [{i:0, savedArt:["a"]}];
  const pool = [1,2].flatMap(b => materials(players,"art",b));
  assert.equal(availableCount(pool,[{shirt:pool[0]}],"art"),1);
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

test("Каждая отправка одинакового рисунка участвует один раз", () => {
  const players = [0, 1, 2].map((i) => ({
    i, hand: {}, savedArt: ["same", "same"],
  }));
  const pool = materials(players, "art");
  const gallery = [];
  for (let r = 2; r > 0; r--) {
    assert.equal(capacity(players, pool, "art", gallery), r);
    deal(players, pool, gallery, "art");
    for (const p of players) {
      const shirt = p.hand.art[0];
      assert.notEqual(shirt.by, p.i);
      gallery.push({ shirt });
    }
  }
  assert.equal(new Set(gallery.map(d => d.shirt.artId)).size, 6);
  assert.equal(capacity(players, pool, "art", gallery), 0);
});

test("Счётчик слоганов и раздача учитывают одинаковые фразы один раз", () => {
  const pool = materials([
    { i: 0, savedLines: ["Ёж тут"] },
    { i: 1, input: ["еж  ТУТ", "Вторая"], savedLines: ["черновик"] },
  ], "lines");
  assert.equal(availableCount(pool, [], "lines"), 2);
});

test("У троих по четыре рисунка и двенадцать слоганов, запас остаётся для второй серии", () => {
  const players = [0, 1, 2].map(i => ({ i, hand: {},
    savedArt: Array(4).fill("same"),
    savedLines: Array.from({length: 15}, (_,j) => i + "-" + j),
  }));
  const art = materials(players, "art"), lines = materials(players, "lines");
  const gallery = [];
  for (const n of [4, 3]) {
    deal(players, art, gallery, "art");
    deal(players, lines, gallery, "lines");
    for (const p of players) {
      assert.equal(p.hand.art.length, n);
      assert.equal(p.hand.lines.length, 12);
      assert.ok([...p.hand.art,...p.hand.lines].every(item => item.by !== p.i));
      gallery.push({shirt:{...p.hand.art[0], text:p.hand.lines[0].text}});
    }
  }
  assert.equal(new Set(gallery.map(d => d.shirt.artId)).size, 6);
  assert.equal(new Set(gallery.map(d => d.shirt.text)).size, 6);
});
