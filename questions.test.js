const test = require("node:test");
const assert = require("node:assert/strict");
const {
  lists,
  draw,
  settings,
  frames,
  personal,
  finals,
  encores,
} = require("./questions");
test("Банк заданий", () => {
  const authored = [
    ...lists.flat(),
    ...personal.flat(),
    ...finals,
    ...encores.flat(),
  ];
  assert.equal(authored.length, 223);
  assert.equal(new Set(authored).size, authored.length);
  for (const q of personal.flat()) assert.equal(q.split("@").length, 2);
  for (const q of [...lists.flat(), ...finals, ...encores.flat(), ...frames])
    assert.doesNotMatch(q, /@/);
  assert.equal(
    settings.flatMap((x) => x.split("|")).length * frames.length,
    315,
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
test("Партии по восемь человек без повторных завязок, в том числе после перезапуска", () => {
  for (let level = 0; level < 3; level++) {
    let room = { level, used: {} };
    const places = settings[level].split("|");
    for (let game = 0; game < 100; game++) {
      const setups = Array.from({ length: 16 }, () => {
        const q = draw(room);
        return (
          frames.find((f) =>
            places.some((place) => f.replace("#", place) === q),
          ) || q
        );
      });
      assert.equal(new Set(setups).size, 16);
      const names = Array.from({ length: 8 }, (_, i) =>
        draw(room, false, "Гость" + i).replace(/Гость\d/, "@"),
      );
      assert.equal(new Set(names).size, 8);
      draw(room, true);
      room = JSON.parse(JSON.stringify(room));
    }
  }
});
test("Весь личный набор за три полные партии и весь финальный набор за один цикл", () => {
  for (let level = 0; level < 3; level++) {
    const s = { level, used: {} };
    const run = (n, deal) =>
      assert.equal(new Set(Array.from({ length: n }, deal)).size, n);
    run(24, () => draw(s, false, "Дима"));
    run(11, () => draw(s, true));
    run(50, () => draw(s));
  }
});
