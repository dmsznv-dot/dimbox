const test = require("node:test");
const assert = require("node:assert/strict");
const {
  draw,
  lists,
  personal,
  hints,
  personalHints,
  finals,
  darkFinals,
} = require("./questions");
test("Все завязки уникальны, имя встречается только в персональных и ровно один раз", () => {
  const ordinary = [...lists.flat(), ...hints.flat(), ...finals, ...darkFinals];
  const named = [...personal.flat(), ...personalHints.flat()];
  const bank = [...ordinary, ...named];
  assert.equal(bank.length, 276);
  assert.equal(new Set(bank).size, bank.length);
  for (const q of ordinary) assert.doesNotMatch(q, /@/);
  for (const q of named) assert.equal(q.split("@").length, 2);
  for (const q of bank) {
    assert.ok(q.trim() === q && q.length > 0 && q.length <= 110, q);
    assert.doesNotMatch(q, /#|хуй|хуё|пизд|ебан|заеб|бляд/iu);
  }
  for (const q of [
    ...lists[0],
    ...hints[0],
    ...personal[0],
    ...personalHints[0],
    ...finals,
  ])
    assert.doesNotMatch(q, /секс|оргия|порно|фетиш/iu);
});
for (const [level, period] of [8, 6, 5].entries()) {
  test(
    "Режим " + level + " — полный цикл без повторов и равномерные намёки",
    () => {
      for (let start = 0; start < period; start++) {
        const s = {
          level,
          used: {
            ["stage" + level + "Pace"]: start,
            ["friends" + level + "Pace"]: start,
          },
        };
        for (const named of [false, true]) {
          const cards = Array.from({ length: named ? 24 : 50 }, () =>
            draw(s, false, named ? "Гость$&" : null),
          );
          assert.equal(new Set(cards).size, cards.length);
          const spicy = named ? personalHints[level] : hints[level];
          cards.forEach((card, i) => {
            if (named) assert.match(card, /Гость\$&/);
            const plain = card.replace("Гость$&", "@");
            assert.equal(spicy.includes(plain), (start + i + 1) % period === 0);
          });
        }
        assert.equal(
          new Set(Array.from({ length: 12 }, () => draw(s, true))).size,
          12,
        );
      }
    },
  );
  test(
    "Режим " + level + " — смена имени и перезапуск не сбрасывают историю",
    () => {
      let s = { level, used: { pace0: 4, personal0: ["старый вопрос"] } };
      for (let game = 0; game < 100; game++) {
        const regular = Array.from({ length: 16 }, () => draw(s));
        const friends = Array.from({ length: 8 }, (_, i) =>
          draw(s, false, "Гость" + i).replace(/Гость\d/, "@"),
        );
        assert.equal(new Set(regular).size, 16);
        assert.equal(new Set(friends).size, 8);
        draw(s, true);
        s = JSON.parse(JSON.stringify(s));
      }
    },
  );
}

test("Тёмные финалы доступны только в режиме «Без тормозов»", () => {
  const room = { level: 2, used: {} };
  for (const level of [2, 0, 1, 2]) {
    room.level = level;
    const deck = level === 2 ? darkFinals : finals;
    for (let i = 0; i < 24; i++) assert.ok(deck.includes(draw(room, true)));
  }
});

test("В завязках нет притяжательного «мой» от лица неизвестного рассказчика", () => {
  const possessive =
    /^мо(?:й|я|ё|е|ю|и|его|ему|ей|ёй|ею|ёю|ём|ем|им|их|ими)$/iu;
  for (const q of [
    lists,
    personal,
    hints,
    personalHints,
    finals,
    darkFinals,
  ].flat(2)) {
    const words = q.match(/\p{L}+/gu);
    assert.ok(!words.some((word) => possessive.test(word)), q);
  }
});
