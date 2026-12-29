const test = require("node:test");
const assert = require("node:assert/strict");
const bots = require("./bots");
const { PNG } = require("pngjs");
test("Имена не повторяются, в том числе с разным регистром", () => {
  const players = [{ name: "пОнЧиК" }];
  for (let i = 0; i < 7; i++) {
    const name = bots.botName(players);
    assert.ok(
      name && !players.some((p) => p.name.toLowerCase() === name.toLowerCase()),
    );
    players.push({ name });
  }
});
test("Боты отвечают на общий вопрос по-разному и не голосуют за себя", () => {
  const s = {
    phase: "write",
    seq: 42,
    questions: ["Что дальше?"],
    duel: Array.from({ length: 8 }, (_, author) => ({ author })),
  };
  const answers = new Set();
  for (let i = 0; i < 8; i++) {
    const p = { i, tasks: [0] };
    answers.add(bots.move(s, p)[0]);
    for (let n = 0; n < 50; n++)
      assert.notEqual(bots.move({ ...s, phase: "vote" }, p), i);
  }
  assert.equal(answers.size, 8);
});
test("Принты читаются как PNG с прозрачным фоном, дизайн использует доступные материалы", () => {
  for (let round = 1; round <= 2; round++)
    for (let i = 0; i < 8; i++) {
      const p = { i, hand: { art: [{}], lines: [{}] } };
      const images = bots.move({ phase: "paint", round }, p);
      assert.equal(new Set(images).size, 3);
      for (const src of images) {
        const img = PNG.sync.read(Buffer.from(src.split(",")[1], "base64"));
        assert.equal(img.data[3], 0);
        assert.ok(img.data.some((c, j) => j % 4 === 3 && c === 255));
      }
      const model = bots.move({ phase: "make" }, p);
      assert.equal(model.a, 0);
      assert.equal(model.l, 0);
    }
});
