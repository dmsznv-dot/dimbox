const { PNG } = require("pngjs");
const rand = (n) => Math.floor(Math.random() * n);
const names = [
  "Пончик",
  "Кефир",
  "Жужа",
  "Шпрот",
  "Мята",
  "Гусь",
  "Батон",
  "Фикус",
  "Плюша",
];
function botName(players) {
  return names.find(
    (n) => !players.some((p) => p.name.toLowerCase() === n.toLowerCase()),
  );
}
const lines = [
  "Я тут по акции",
  "Отмените утро",
  "Мой план — плед",
  "Папа, я в принтере",
  "Зато с дипломом",
  "Слишком свеж для офиса",
  "Верните мой выходной",
  "Гусь ошибок не прощает",
  "Хрущу на людях",
  "Кофе вместо крови",
  "Сел и поехал домой",
  "Режим экономии сил",
  "Премия за опоздание",
  "Пельмени решают",
  "Я так и задумал",
  "Доставка тревоги",
  "Сначала чай",
  "Всё по ГОСТу",
  "Спросите у кота",
  "Прогулка до кухни",
  "На созвоне с собой",
  "Не гладить против шерсти",
  "Здесь был пресс",
  "Отпуск внутри",
];
const replies = [
  [
    "Я с мамой, она просто за дверью",
    "У меня купон ещё на двоих",
    "А можно это всё в ипотеку?",
    "Зато на фото было красиво",
    "Сейчас покажу, где тут выключатель",
    "Кто-нибудь умеет выключать прямой эфир?",
    "Я думал, тут шведский стол",
    "А гарантия после этого слетает?",
  ],
  [
    "Свидание с собственной кредиткой",
    "Кружок анонимных голубей",
    "Гусь с правом подписи",
    "Три литра уверенности",
    "Справка о временной адекватности",
    "Платная подписка на тишину",
    "Пельмени ручной тревоги",
    "Шаурма с предсказанием",
  ],
  [
    "Жизнь кота хороша",
    "Жутко красивые хомяки",
    "Ждём конца хоровода",
    "Жирный кот хитрит",
    "Журнал кринжовых хобби",
    "Жених купил холодильник",
    "Желе крайне хитрое",
    "Жарим кабачки хором",
  ],
];
function answer(q, p, s) {
  const bank = /ЖКХ/.test(q)
    ? 2
    : /названи|девиз|слоган|сувенир|продать|подар|что .*хранит/i.test(q)
      ? 1
      : 0;
  return replies[bank][(p.i + s.seq + q.length) % 8];
}
// Pixel-art characters. Mirror each half across the middle of the sprite.
const shapes = [
  [
    ".k....",
    "kck...",
    "kcckkk",
    "kccccc",
    "kcwkcc",
    "kcwkcc",
    "kccccc",
    ".kccck",
    "..kkkk",
  ],
  [
    "..kkkk",
    ".kcccc",
    "kccccc",
    "kcwkcc",
    "kcwkcc",
    "kccccc",
    "kccckk",
    "kccccc",
    "kckckc",
    ".k.k.k",
  ],
  [
    "..k...",
    "...k..",
    "..kkkk",
    ".kcccc",
    "kckkcc",
    "kccccc",
    "kkccck",
    "..kkkk",
    ".kck.k",
  ],
  [
    ".....k",
    "....kc",
    "...kcc",
    "..kccc",
    ".kcckc",
    "kccccc",
    "kkkcck",
    "..kccc",
    "..kckk",
  ],
  [
    ".kkkk.",
    "kcccck",
    "kccccc",
    "kckkcc",
    "kccccc",
    ".kccck",
    "..kccc",
    "...kcc",
    "....kc",
    ".....k",
  ],
  [
    ".....k",
    "..kkkk",
    ".kcccc",
    "kccccc",
    "kkkkkk",
    "kwkwww",
    "kwkwww",
    "kwwwwk",
    ".kkkkk",
    "..k..k",
  ],
];
function sprite(i) {
  const rows = shapes[i % shapes.length];
  const png = new PNG({ width: 168, height: 168 });
  png.data.fill(0);
  const palette = {
    k: 0x20172fff,
    w: 0xffffffff,
    c: [0xf95677ff, 0xffac20ff, 0x33d5a4ff, 0x8357ffff, 0x419affff][i % 5],
  };
  rows.forEach((row, y) =>
    [...row, ...Array.from(row).reverse()].forEach((ch, x) => {
      if (ch === ".") return;
      for (let a = 0; a < 12; a++)
        for (let b = 0; b < 12; b++)
          png.data.writeUInt32BE(
            palette[ch],
            4 * ((24 + y * 12 + a) * 168 + 12 + x * 12 + b),
          );
    }),
  );
  return "data:image/png;base64," + PNG.sync.write(png).toString("base64");
}
function move(s, p) {
  switch (s.phase) {
    case "write":
      return p.tasks.map((i) => answer(s.questions[i], p, s));
    case "paint":
      return [
        sprite(p.i + s.round * 7),
        sprite(p.i + s.round * 7 + 3),
        sprite(p.i + s.round * 7 + 6),
      ];
    case "lines":
      return [0, 1, 2].map(
        (n) => lines[(3 * p.i + n + 11 * s.round) % lines.length],
      );
    case "make":
      return {
        a: rand(p.hand.art.length),
        l: rand(p.hand.lines.length),
        c: rand(6),
        f: rand(3),
        y: rand(3) - 1,
      };
    case "vote": {
      const options = s.duel
        .map((d, i) => (!s.game && d.author === p.i ? -1 : i))
        .filter((i) => i >= 0);
      return options[rand(options.length)];
    }
  }
}
module.exports = { botName, move };
