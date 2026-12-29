const test = require("node:test");
const assert = require("node:assert/strict");
const { lists, draw, settings, frames } = require("./questions");
test("Банк заданий", () => {
  assert.equal(new Set(lists.flat()).size, 96);
  assert.equal(
    settings.flatMap((x) => x.split("|")).length * frames.length,
    540,
  );
  for (let level = 0; level < 3; level++) {
    const s = { level, players: [{ name: "Дима" }], used: {} };
    for (let i = 0; i < 1000; i++) {
      const q = draw(s, i % 10 === 0);
      assert.doesNotMatch(q, /[@#]/);
      if (!level) assert.doesNotMatch(q, /ёб|еба|пизд|хуй|секс|бля/iu);
    }
  }
});
test("Имена появляются только в персональном сете", () => {
  for (let level = 0; level < 3; level++) {
    const s = { level, used: {}, players: [{ name: "Игрок" }] };
    for (let i = 0; i < 100; i++) {
      assert.match(draw(s, false, "Гость$&"), /Гость\$&/);
      assert.doesNotMatch(draw(s, i % 2 === 0), /Игрок|Гость|@|null/);
    }
  }
});
