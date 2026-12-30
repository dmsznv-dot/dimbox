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
  "Мне только спросить",
  "Осуждаю, но участвую",
  "Мой адвокат в отпуске",
  "Стыдно будет завтра",
  "Всё по любви к скидкам",
  "Чужой среди трезвых",
  "Выход есть, я проверял",
  "Работаю за комплименты",
  "Я не подарок, я кэшбэк",
  "Сдачи не надо",
  "Кто здесь крайний?",
  "Лицо по подписке",
  "У мамы я один такой",
  "Люблю до зарплаты",
  "Примерно человек",
  "Флиртую по ГОСТу",
  "Ну и кто тут взрослый?",
  "Ваш бывший оптимист",
  "Отпуск за свой стыд",
  "Хожу по тонкому льду",
  "Почти без пробега",
  "Нельзя просто так взять",
  "В меру бесполезен",
  "Пока всё идёт не так",
  "Последний нормальный",
  "Вышел из чата красиво",
  "Режим инкогнито",
  "На свидание с диваном",
  "Шуметь после десяти",
  "Без меня не начинайте",
  "Не будите во мне HR",
  "Святой на полставки",
  "Трезвость не предлагать",
  "Всё уходит на терапию",
  "Беру вину на вынос",
  "Мне бы ваши проблемы",
  "Держи меня семеро",
  "Чек в кармане",
  "Не кантовать",
  "Вообще-то я начальство",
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
  "..k... ..kk.. ..kck. .kccck kccccc kkkkkk kwkwkw kwwwww .kkkkk".split(" "),
  ".....k ....kc ...kcc ..kcck .kcckc kcckcc .kkccc ...kcc ....kc .....k".split(
    " ",
  ),
  "..kkkk .kwwww kwwkkk kwkccc kwkcwk kwkccc kwwkkk .kwwww ..kkkk".split(" "),
  "...kk. ..kcck ..kcck .kcccc kccccc kckkkc .kccck ..kccc ...kkk".split(" "),
  ".....k ....kw ...kww ..kwww .kwwww kwwwww kkkkww ...kww ...kcc ...kkk".split(
    " ",
  ),
  ".k.... kck... kck..k kck.kc kckkcc kccccc .kcccc .kkkkk".split(" "),
  ".kkkkk kccccc kkkkkk kwwwww kwkkkw kwwwww kccccc .kkkkk".split(" "),
  "....kk ...kcw ..kcww .kcwwc kcwwcc kccccc .kkkkk ..kwwk ...kkk".split(" "),
  "..k..k .kckkc kccccc kckccc kccckk .kcccc ..kkcc ....kk".split(" "),
  ".....k ....kk ...kkk .kkccc kcckkk kwkwww kckwww .kkccc ...kkk".split(" "),
  ".kkkkk kwwwww kwwkkk kwkccc kwkcww kwkccc kwwkkk kwwwww .kkkkk".split(" "),
  "...kkk ..kccc .kcckk .kckww kcckww kcckww .kcckk ..kccc ...kkk".split(" "),
  "..kk.. .kcck. .kcck. ..kk.. .kwwkk kwwwww kwwkkw kccccc .kkkkk".split(" "),
  "...kkk .kkccc kwwccc .kkccc ..kccc ...kkk ...kwk ...kwk ...kkk".split(" "),
  ".....k .....k ..kkkk .kwwww kwwkkk kwwkkc .kwwww ..kkkk ...kck".split(" "),
  "..kkkk ..kccc ..kccc .kcccc kccccc kcckkk kccccc .kkkkk ...kk.".split(" "),
  "..k... .kkk.. kccckk kcccww .kkkww ...kww ...kww ...kcc ...kkk".split(" "),
  ".....k ...kkk .kkccc kccckk kccccc .kkccc ...kkk .....k".split(" "),
  "....kk ..kkww .kccww kcccww kcccww .kccww ..kkww ....kk".split(" "),
  "...... .kkkkk kccccc kwkkkw kwwkww kwwwww .kkkkk ..kc.k ..kk.k".split(" "),
  ".....k ...kkc .kkccc kcckcc kccccc kckccc .kkccc ...kkc .....k".split(" "),
  "....k. ...kck ..kcck .kccck kkkkkk kwwwww kwwkww .kwwww ..kkkk".split(" "),
  "...kkk ..kwww .kwwww kwwccw kwwccw .kwwww ..kwww ...kkk".split(" "),
  ".k...k kck.kc kckkcw kccccc kccccc .kcccc ..kkkk ..k..k".split(" "),
  "....kk ...kww ...kww ....kk ..kkkk .kcccc kccccc kcckkk .kkkkk".split(" "),
  ".kkkkk .kwwww .kwwww kkkkkk kccccc .kkkkk ..kwww ..kwkw ..kkkk".split(" "),
  "..kkkk .kcccc .kckcc .kcccc ..kkkk ...kww ...kww ...kww ...kkk".split(" "),
  "....kk ...kcc ..kccc .kckck kccccc kkkkkk kwckwc kccccc .kkkkk".split(" "),
  "....kk ....kw ....kw .kkkkw kccccw kcckww .kkwww ...kkk".split(" "),
  "..k..k .kckkc kccccc .kccck ..kkkw ..kwww ..kwwk ..kwww ...kkk".split(" "),
  "..kkkk .kwwww kwkcck kwkcck kwwwww .kkkkk ..kcck ..kcck ...kkk".split(" "),
  ".....k ....kc ...kcc .kkccc kccccc kckckk kccccc .kkkkk".split(" "),
  ".kk... kwwk.. kwwk.k .kk.kc ..kkkk .kwwww kwwkkw kwwwww .kkkkk".split(" "),
  ".....k .....k .kk..k kcckkk kccccc .kkccc ...kww ...kww ...kkk".split(" "),
  "...kkk ..kccc .kcccc kcckkk .kcccc ..kccc ...kkk ....kw ....kk".split(" "),
  "..k... ..kk.. ..kck. .kccck kccccc kwkwkw kwwwww .kkkkk".split(" "),
  "....kk ...kcw ..kccw .kcccw kkkkkk kwwwww .kkkkk ...kwk ...kwk ....kk".split(
    " ",
  ),
  "...kkk ..kwww ..kckc ..kwww .kcccc kcccck kkccck ..kkkk".split(" "),
  "...kkk ..kccc .kcccc kcckkc kcckwk kcckkc .kcccc ..kccc ...kkk".split(" "),
  ".kkkkk .kwwww .kwwww ..kccc ..kccc ..kccc .kwwww .kkkkk".split(" "),
  ".k.... kck... kck... kckkkk kccccc kckwkc kccccc .kkkkk".split(" "),
  ".....k ....kc ...kcc ..kccc .kccck kcccww .kccck ..kccc ...kcc ....kc".split(
    " ",
  ),
  "..kk.. .kcck. .kcck. ..kk.. ..kckk ..kccc .kcckc kccccc .kkkkk".split(" "),
  "..kkkk ..kwkw ..kwkw kkkkkk kccccc kckccc kccccc kkkkkk".split(" "),
  ".....k .kk..k kcckkk kccckw kccckw .kkkcc ....kk".split(" "),
  "....kk ...kcc ..kckk ..kccw ..kccw .kcccc kccccc kckckc .kkkkk".split(" "),
  ".kkk.. kccck. kccckk .kckcc .kckcc .kckcc kccckk .kkk..".split(" "),
  ".....k ....kc ..kkkc .kwwcc kwwkcc kwwccc .kcccc ..kkkk".split(" "),
  ".kkkkk kwwwww kwwwww kkkkkk .kcckk .kcckk .kcckk .kcccc .kkkkk".split(" "),
  "...kkk ..kwww .kwckc kwcccc .kwckc ..kwww ...kkk ...kck ..kkck".split(" "),
  "....kk ...kww ..kwww .kwwwk kwwwkc kwwkcc kwkccc kkcccc .kkkkk".split(" "),
  ".kkk.. kccck. kcwcwk kccckc .kkkcc ...kcc ...kkk".split(" "),
  "...kk. ..kwwk .kwwww .kkkkk ..kccc ..kwkw ..kccc ..kkkk".split(" "),
  ".....k ..kkkc .kcccc kckkkc .kccck ..kkkc ...kkk".split(" "),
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
// Shared reserve for bot turns and empty hands, persisted with the room.
function reserve(s, kind) {
  const isArt = kind === "art",
    n = isArt ? shapes.length : lines.length;
  const bag = ((s.used ??= {})["bot09" + kind] ??= []);
  if (!bag.length) {
    for (let i = 0; i < n; i++) bag.push(i);
    for (let i = n - 1; i > 0; i--) {
      const j = rand(i + 1);
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  const i = bag.pop();
  return isArt ? sprite(i) : lines[i];
}
function move(s, p) {
  switch (s.phase) {
    case "write":
      return p.tasks.map((i) => answer(s.questions[i], p, s));
    case "paint":
      return Array.from({ length: s.round === 1 ? 4 : 1 }, () => reserve(s, "art"));
    case "lines":
      return Array.from({ length: s.round === 1 ? 8 : 3 }, () => reserve(s, "lines"));
    case "make":
      return {
        a: rand(p.hand.art.length),
        l: rand(p.hand.lines.length),
        c: rand(6),
        f: rand(3),
        y: 0,
      };
    case "vote": {
      const options = s.duel
        .map((d, i) => (!s.game && d.author === p.i ? -1 : i))
        .filter((i) => i >= 0);
      return options[rand(options.length)];
    }
  }
}
module.exports = { botName, move, reserve };
