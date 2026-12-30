const cues = {
  write: ["Ручки на старт!", "Два ответа. Один шанс рассмешить зал."],
  paint: ["Время рисовать!", "Нарисуй принты на телефоне."],
  lines: ["Нужна надпись!", "Пиши слоганы, пока есть время!"],
  make: ["На подиум!", "Соедини чужой рисунок и слоган."],
  drum: ["И побеждает…", ""],
  scores: ["Промежуточный счёт", ""],
  intro: ["", ""],
};
const lengths = {
  intro: 4,
  drum: 4,
  scores: 5,
  write: 90,
  paint: 150,
  lines: 70,
  make: 65,
  vote: 20,
  result: 6,
};
const banter = {
  lobby: [
    "Кто сегодня в игре?",
    "Придумай прозвище и залетай!",
    "Микрофон включён. Где звёзды?",
  ],
  write: [
    "Два ответа. Один шанс рассмешить зал.",
    "Шути так, будто чат не сохраняется!",
    "Первый ответ — в голову. Второй — в историю!",
  ],
  paint: [
    "Рисуй пальцем. Остальное спишем на стиль!",
    "Криво? Скажи, что так задумано.",
    "Где тут будущий шедевр?",
    "Смелее! Ластик на твоей стороне.",
  ],
  lines: [
    "Чем больше фраз, тем больше вариантов для сборки!",
    "Напиши то, что не скажешь начальнику.",
    "А теперь подпишем этот хаос!",
  ],
  make: [
    "Чужие идеи. Твоя коллекция!",
    "Рисунок плюс слоган. Решай!",
    "Что из этого ты бы надел?",
  ],
  scores: [
    "Кто вырвался вперёд?",
    "Сверим счёт перед следующим раундом!",
    "Смотрим, кто тут звезда!",
  ],
  drum: [
    "И побеждает…",
    "Слава достаётся…",
    "А вот и звезда вечера…",
    "Готовы? Встречайте…",
  ],
  intro: [
    "Собираем первую коллекцию!",
    "Ещё один шанс покорить зал!",
    "Два чемпиона. Одна корона!",
  ],
};
function lineFor(v) {
  if (v.phase === "qualifier")
    return v.round === 1 ? "Первая серия позади. Готовим новые футболки!"
      : v.finalCount === 1 ? "Один автор забрал всё!" : "На ринг возвращаются лучшие!";
  if (v.game && v.phase === "result") {
    const d = v.duel[v.winner];
    if (v.resolution)
      return v.resolution.includes("жребий")
        ? "Монетка выбрала подиум!"
        : "Решили голоса с показа!";
    if (v.streak >= 3) return "Кто-нибудь вообще может её снять?";
    if (v.index > 0 && v.winner === 1) return "Смена караула на ринге!";
    if (d.bonus)
      return [
        "Даже соперники хотят такую!",
        "Зал берёт оптом!",
        "Все в одной футболке!",
      ][v.round % 3];
    if (v.duel.length === 3) return "Трое на подиуме, один в моде!";
    if (d.count === 1 + Math.min(...v.duel.map((x) => x.count)))
      return ["На один голос!", "Победа на тоненького!", "Вот это примерка!"][
        v.round % 3
      ];
    return [
      "Заверните две!",
      "Жду на барахолке!",
      "Мама, я дизайнер!",
      "Это точно будут носить!",
      "Уже украли на маркетплейсах!",
      "Где мой размер?",
    ][(v.round + v.index) % 6];
  }
  if (v.game && v.phase === "paint")
    return v.round === 1 ? "По четыре рисунка с каждого — и будет из чего выбрать!"
      : "Рисуйте ещё или берите принты из запаса!";
  if (v.game && v.phase === "make" && v.round === 2)
    return "Новая футболка. Ринг снова свободен!";
  if (v.special && v.phase === "intro")
    return "Про своих! Каждый сегодня станет героем шутки!";
  if (v.special && v.phase === "write")
    return "По двести за голос. Друзей бережём, шутки не жалеем!";
  if (v.game && v.phase === "intro")
    return "Рисуем принты и пишем слоганы. По футболке с каждого в каждой серии. Победитель остаётся на ринге! Голосовать за себя можно. Мама уже гордится!";
  if (!v.game) {
    const pick = (a) => a[(v.seq - (v.index || 0) * 2) % a.length];
    if (v.phase === "drum")
      return pick([
        "Кому достанется золотой микрофон?",
        "И пусть весь зал услышит…",
        "Комик вечера — это…",
      ]);
    if (v.phase === "reveal")
      return pick([
        "Открываем микрофон!",
        "Так, минуточку…",
        "Сцену нашим комикам!",
        "Вопрос из зала!",
        "Набрали воздуха…",
      ]);
    if (v.phase === "vote")
      return pick([
        "Кто вас рассмешил?",
        "Зал, выбирайте!",
        "Чья шутка зашла?",
        "Голосуем!",
      ]);
    if (v.phase === "result") {
      const d = v.duel[v.winner];
      if (!d)
        return v.duel.some((d) => d.count)
          ? pick(["Зал раскололся пополам!", "Ничья! Никто не уступил."])
          : "В зале подозрительно тихо…";
      if (d.majority) return "Больше половины зала! Ещё двести сверху!";
      if (d.bonus)
        return pick([
          "Весь зал стоя!",
          "Ни одного голоса против!",
          "Вот это разнос!",
        ]);
      if (d.text.trim().split(/\s+/).length === 1)
        return "Одним словом. А как попал!";
      if (v.round === 3) return "Последний микрофон вечера!";
      return pick([
        "Эту шутку забираю домой!",
        "Слышите? Это успех!",
        "Есть контакт с залом!",
        "Вот это поворот!",
        "Так и запишем!",
      ]);
    }
    if (v.phase === "write" && v.round < 3)
      return pick([
        "Две шутки. И ни одной репетиции!",
        "Сначала смешно себе. Потом проверим на зале!",
        "Внутреннего критика оставьте в гардеробе!",
        "Сегодня можно шутить без разрешения!",
      ]);
  }

  const pool = banter[v.phase];
  if (v.phase === "intro")
    return v.game
      ? pool[v.round - 1]
      : [
          "Сто очков за голос!",
          "Теперь за голос вдвое больше!",
          "Один вопрос. Триста очков за голос!",
        ][v.round - 1];
  if (v.phase === "write" && v.round === 3) return "Один ответ. Рассмеши всех!";
  if (!pool) return "";
  return pool[(v.seq + v.round * 2 || v.seq) % pool.length];
}
function delivery(v) {
  let time = v.game && v.phase === "result" ? 2.03 : 0.12;
  return lineFor(v)
    .split(/ +/)
    .filter(Boolean)
    .map((word, i) => {
      const start = time,
        d = 0.115 + 0.027 * Math.min(9, word.length);
      time += d + (/[.!?…]$/.test(word) ? 0.15 : 0.045);
      return { word, start, d, i };
    });
}
function subtitleWords() {
  return delivery(s)
    .map(
      ({ word, start }) =>
        `<span class="spoken" style="animation-delay:${start}s">${esc(word)}</span>`,
    )
    .join(" ");
}
function expression() {
  if (
    s.phase === "drum" ||
    (!s.game && s.phase === "result" && s.winner === -1)
  )
    return '<g fill="#a8fefa" stroke="none"><circle cx="92" cy="99" r="13"/><circle cx="147" cy="99" r="13"/></g><ellipse class="mouth" cx="120" cy="133" rx="9" ry="12" fill="#ffb5d3" stroke="none"/>';
  if (["paint", "lines", "lobby"].includes(s.phase))
    return '<path d="M75 100 Q87 86 100 100" fill="none" stroke="#c6ff74" stroke-width="8"/><rect x="139" y="86" width="17" height="28" rx="8" fill="#c6ff74" stroke="none"/>';
  if (
    s.phase === "scores" ||
    s.round === 3 ||
    (!s.game && s.phase === "result")
  )
    return '<path fill="#ffe664" stroke="none" d="M90 76L97 91 113 94 100 106 103 122 90 114 75 122 79 105 67 94 83 91Z M149 76L156 91 172 94 159 106 162 122 149 114 134 122 138 105 126 94 142 91Z"/>';
  if (s.phase === "make")
    return '<path fill="#fe92d9" stroke="#fe92d9" d="M70 90H170L161 111H137L120 95 102 111H81Z"/>';
  return "";
}
function presenter() {
  return `<svg class="mc" viewBox="0 0 300 325" aria-hidden="true" stroke="#181329" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
<ellipse cx="145" cy="307" rx="98" ry="12" fill="#17103566" stroke="none"/>
<path d="M108 253L103 294 M172 253L181 294" stroke-width="23"/>
<path d="M111 305H66Q63 283 110 285ZM171 305H219Q220 282 171 285Z" fill="#fc7860"/>
<path d="M97 185Q13 209 71 251" fill="none" stroke-width="26"/><circle cx="77" cy="250" r="16" fill="#fff5da"/>
<g class="wave"><path d="M185 197Q242 250 250 183" fill="none" stroke-width="26"/>
<rect x="243" y="146" width="17" height="57" rx="8" fill="#fcb339"/><circle cx="251" cy="139" r="20" fill="#ffe391"/><path d="M234 139H268M242 129H260" stroke-width="4"/><circle cx="250" cy="184" r="16" fill="#fff5da"/></g>
<path d="M98 171H183L204 268H77Z" fill="#aa74ff"/><path d="M103 173L142 245L177 173" fill="#fff6de"/>
<path d="M118 192L162 213V192L118 213Z" fill="#ff6856"/>
<g class="nod"><path d="M110 57L88 18M150 55L184 17"/><circle cx="88" cy="18" r="9" fill="#b5fb4c"/><circle cx="184" cy="17" r="9" fill="#ff9270"/>
<rect x="35" y="46" width="199" height="135" rx="39" fill="#ef653e"/><rect x="30" y="39" width="199" height="133" rx="38" fill="#ffbe40"/>
<rect x="46" y="55" width="147" height="101" rx="33" fill="#211935"/>
<path d="M65 85Q71 69 96 69" stroke="#594d79" fill="none"/>
<circle cx="210" cy="82" r="8" fill="#ff725b"/><path d="M207 112H214 M207 123H214 M207 134H214" stroke-width="4"/>
${expression() || '<g class="blink" fill="#c6ff74" stroke="none"><rect x="84" y="87" width="15" height="28" rx="8"/><rect x="141" y="87" width="15" height="28" rx="8"/></g>'}
${s.phase === "drum" ? "" : '<path class="mouth" d="M101 125Q120 151 139 125Z" fill="#fc8ba4" stroke="#fc8ba4" stroke-width="4"/>'}</g></svg>`;
}
function winnerIds() {
  const max = Math.max(...s.players.map((p) => p.score));
  return s.game
    ? [s.gallery[0].author]
    : s.players.filter((p) => p.score === max).map((p) => p.i);
}
function contestant(p, champ = false) {
  const gain =
    !s.game && s.phase === "result"
      ? s.duel.reduce((n, d) => n + (d.author === p.i ? d.points : 0), 0)
      : 0;
  const win =
    champ || (s.phase === "result" && s.duel[s.winner]?.author === p.i);
  return `<div data-move="${(p.i + s.round) % 4}" class="contestant ${win ? "celebrating" : p.ready && s.phase !== "lobby" ? "lockedIn" : ""}" style="--cloth:${p.outfit && !champ ? colors[p.outfit.c] : colors[p.i]};--team:${colors[p.i]};--lag:-${p.i * 0.31}s">
 <div class="puppet"><div class="arm left"><i></i></div><div class="arm right"><i></i></div>
 ${p.outfit && !champ ? `<canvas class="worn" data-player="${p.i}"></canvas>` : '<div class="jersey">✦</div>'}
 <div class="monitor">${p.avatar ? '<img alt="" src="' + p.avatar + '">' : "<span>" + esc(faces[p.i]) + "</span>"}</div></div>
 <div class="desk"><div><span class="readyLamp" ${p.ready ? "" : "hidden"}>✓ </span>${name(p.i)}</div><b ${s.game && !["lobby", "end"].includes(s.phase) ? "hidden" : ""} data-total="${p.score}" data-add="${gain}">${s.phase === "lobby" ? (p.bot ? "БОТ" : p.owner ? "ХОЗЯИН" : "В ИГРЕ") : p.score - gain}</b></div>
 ${gain ? "<em>+" + gain + "</em>" : ""}</div>`;
}
function cast(list = s.players, champ = false) {
  return (
    '<div class="cast" style="--n:' +
    list.length +
    '">' +
    list.map((p) => contestant(p, champ)).join("") +
    "</div>"
  );
}
function confetti() {
  return (
    '<div class="confetti">' +
    Array.from(
      { length: 95 },
      (_, i) =>
        `<i style="left:${Math.random() * 100}%;background:${colors[i % 8]};animation-delay:-${Math.random() * 4}s;animation-duration:${2 + Math.random() * 3}s"></i>`,
    ).join("") +
    "</div>"
  );
}
function awardsShow() {
  const champions = winnerIds();
  const designs =
    s.game && host
      ? s.gallery
          .filter((d) => d.author === champions[0])
          .sort((a, b) =>
            a === s.gallery[0]
              ? -1
              : b === s.gallery[0]
                ? 1
                : b.wins - a.wins || b.support - a.support,
          )
      : [];
  const wing = (i) =>
    designs[i]
      ? `<aside class="wing"><canvas class="exhibit" data-exhibit="${designs[i].id}"></canvas><small>${i === 0 ? "Чемпион" : designs[i].wins ? "Побед · " + designs[i].wins : "Из коллекции"}</small></aside>`
      : "";
  return `<section class="ceremony">${confetti()}<small>★　${champions.length > 1 ? "Делят победу" : "Победитель"}　★</small><h1>${champions.map(name).join(" и ")}</h1><div class="exhibition">${wing(0)}${
    host
      ? cast(
          champions.map((i) => s.players[i]),
          true,
        )
      : ""
  }${wing(1)}</div></section>`;
}
function shirtStandings() {
  return [...s.players]
    .sort((a, b) => b.score - a.score)
    .map(
      (p, i) =>
        `<div class="rank" style="--team:${colors[p.i]};--row:${i}"><strong>${name(p.i)}</strong><b>${p.score}</b></div>`,
    )
    .join("");
}
function qualifier() {
  const cards = s.finalists.map((f, i) => {
    const title = f.champion ? "Чемпион серии" : "Рекорд серии";
    return `<article style="--team:${colors[f.author]}"><strong>${title}</strong>
      <canvas data-ticket="${i}"></canvas><h2>${name(f.author)}</h2>
      <b>${f.record && f.champion ? "Рекорд · " : ""}Побед подряд: ${f.wins}</b></article>`;
  }).join("");
  return `<section class="tickets"><small>Шмот · серия ${s.round} из 2</small>
    <h1>Лучшие на ринге</h1><div class="ticketRow">${cards}</div>
    <p>${s.round === 1 ? "Дальше — новые футболки. Неиспользованные работы остаются в запасе." : s.finalCount === 1 ? "Все награды у одного автора. Победитель уже определён!" : "Финалистов: " + s.finalCount + ". По одной работе от автора."}</p></section>`;
}
function interlude() {
  const info = [
    "100 очков за голос",
    "Удваиваем очки за голос",
    "Один вопрос на всех · 300 очков за голос",
  ];
  let [title, subtitle] =
    s.phase === "intro"
      ? [s.round === 3 ? "Финал!" : "Раунд " + s.round, info[s.round - 1]]
      : cues[s.phase];
  if (s.phase === "intro" && s.game) {
    return `<section class="announce brief"><small>Шмот · правила</small><h1>Свои принты.<br>Один чемпион.</h1>
    <p>Две серии. В каждой собери одну футболку из чужого рисунка и слогана. Победитель встречает следующую футболку, пока не выйдут все.</p>
    <p>В финал идут чемпионы и авторы самых длинных серий от двух побед подряд. За себя голосовать можно!</p>
    <strong>Дар рисования не нужен. Дар убеждения пригодится.</strong></section>`;
  }
  if (!s.game && s.phase === "intro")
    title = ["", "Открытый микрофон", "Двойной гонорар", "На бис!"][s.round];
  if (s.special && s.phase === "intro") {
    title = "Про своих";
    subtitle = "Каждому по шутке · 200 очков за голос";
  }
  const finalists =
    s.phase === "scores"
      ? [...s.players].sort((a, b) => b.score - a.score)
      : [];
  return `<section class="announce"><small>${games[s.game]}　•　DIMBOX</small><h1>${s.phase === "drum" ? subtitleWords() : title}</h1><p>${s.phase === "drum" ? "" : host ? subtitleWords() : subtitle}</p>
 ${s.finalists?.length ? `<small>Уже в финале · ${name(s.finalists[0].author)}</small>` : ""}
 ${finalists.map((p, i) => `<div class="rank" style="--team:${colors[p.i]};--row:${i}"><strong>${i + 1}　${name(p.i)}</strong><b>${p.score}</b></div>`).join("")}
 ${s.phase === "drum" ? '<div class="roll">●　●　●</div>' : ""}</section>`;
}
function readyText() {
  return (
    "Готовы　" +
    s.players.filter((p) => p.ready).length +
    " / " +
    s.players.length
  );
}
function telecast(html) {
  const phase = s.phase;

  if (phase === "lobby")
    return (
      '<div class="marquee">' +
      presenter() +
      "<div><small>Ведущий · Бип</small><h2>" +
      subtitleWords() +
      "</h2></div></div>" +
      html +
      '<footer class="musicCredits">Музыка · Kevin MacLeod (incompetech.com) · Carnivale Intrigue, Lagoa v1, Leblon, Suvaco do Cristo · <a style="color:inherit" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · Сведение и перекодирование для DIMBOX</footer>'
    );
  if (phase === "end" || phase === "qualifier") return html;
  if (!s.game && ["reveal", "vote", "result"].includes(phase))
    return '<div class="meter"><div id="progress"></div></div>' + html;

  if (cues[phase] && !["intro", "drum", "scores"].includes(phase)) {
    let [heading, detail] = cues[phase];
    if (phase === "write")
      heading = s.round === 3 ? "Последняя шутка" : "Пишем шутки!";
    if (phase === "write" && s.round === 3)
      detail = "Один ответ. Рассмеши всех!";
    html = `<section class="announce"><small>${games[s.game]}　/　${!s.game && s.round === 3 ? "Финал" : s.game ? s.stage.title : (s.special ? "Про своих · ×" : "Сет ") + s.round}</small><h1>${heading}</h1><p>${subtitleWords()}</p>${s.supply ? '<small id="supplyTotal">' + supplyText() + "</small>　" : ""}<strong id="readyTotal">${readyText()}</strong></section>`;
  }
  const scene = ["vote", "result"].includes(phase);
  return `<div class="meter"><div id="progress"></div></div><div class="set ${scene ? "duels" : ""}">${scene ? "" : presenter()}<div class="display">${html}</div></div>${["scores", "drum"].includes(phase) || (s.game && (scene || phase === "intro")) ? "" : cast()}`;
}
function updateMeter(t) {
  $("clock")?.classList.toggle("urgent", t <= 5 && lengths[s.phase] >= 20);
  if (!$("progress")) return;
  $("progress").style.width =
    Math.min(100, (t * 100) / (s.duration || lengths[s.phase])) + "%";
  $("progress").classList.toggle("urgent", t <= 5 && lengths[s.phase] >= 20);
}
function mountShow() {
  document
    .querySelectorAll("[data-ticket]")
    .forEach((el) => drawShirt(el, s.finalists[el.dataset.ticket].shirt));
  if (s.phase === "reveal") revealLines();
  if (!host) return;
  updateMeter(s.left);
  document.querySelectorAll(".exhibit").forEach((el) => {
    const d = s.gallery.find((x) => String(x.id) === el.dataset.exhibit);
    if (d) drawShirt(el, d.shirt);
  });
  document.querySelectorAll(".mouth").forEach((el) => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const { start, d } of delivery(s))
      el.animate(
        [
          { transform: "scaleY(.28)" },
          { transform: "scaleY(1.3)" },
          { transform: "scaleY(.3)" },
        ],
        { delay: start * 1000, duration: d * 1000 },
      );
  });

  document
    .querySelectorAll(".worn")
    .forEach((el) => drawShirt(el, s.players[el.dataset.player].outfit));
  document.querySelectorAll("[data-total]").forEach((el) => {
    const add = Number(el.dataset.add);
    if (!add) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = (el.closest(".receipt") ? "+" : "") + el.dataset.total;
      return;
    }
    let start = performance.now() + 400;
    function count(t) {
      if (!el.isConnected) return;
      const k = Math.max(0, 1 - (t - start) / 1150);
      el.textContent =
        (el.closest(".receipt") ? "+" : "") +
        (el.dataset.total - Math.round(add * Math.min(1, k) ** 3));
      if (k > 0) requestAnimationFrame(count);
    }
    requestAnimationFrame(count);
  });
}
function photoControls() {
  const a = s.players[s.me].avatar;
  return `<div class="profile"><div class="monitor">${a ? '<img alt="Аватар" src="' + a + '">' : esc(faces[s.me])}</div><div>${button(a ? "Изменить фото" : "Сделать аватар", "openCamera()") + button("Прозвище", "renamePlayer()")}${a ? button("Убрать", "act('avatar',null)") : ""}</div></div>`;
}
function renamePlayer() {
  const nickname = prompt(
    "Как тебя представить? До 16 символов",
    s.players[s.me].name,
  );
  if (nickname !== null) act("alias", nickname);
}
let portrait;
function openCamera() {
  if ($("camera")) return;
  document.body.insertAdjacentHTML(
    "beforeend",
    `<dialog id="camera"><h2>Твоё лицо в эфире</h2>
 <canvas id="portrait" width="192" height="192"></canvas>
 <div class="actions"><label>Камера<input type="file" accept="image/*" capture="user" onchange="loadPortrait(this)"></label><label>Галерея<input type="file" accept="image/*" onchange="loadPortrait(this)"></label></div>
 <div class="filters">${["Оригинал", "Зеркало ←", "Зеркало →", "Вихрь", "Лупа", "Волна", "Песочные часы"].map((n, i) => button(n, "applyFilter(" + i + ")")).join("")}</div>
 <p id="photoHint">На компьютер уйдёт только миниатюра. Она появится на общем экране и сохранится в комнате.</p>
 <div class="actions"><button onclick="$('camera').close()">Отмена</button><button class="on" id="acceptPhoto" disabled onclick="act('avatar',$('portrait').toDataURL('image/jpeg',.84));$('camera').close()">Применить</button></div></dialog>`,
  );
  const dialog = $("camera");
  portrait = null;
  dialog.onclose = () => {
    portrait = null;
    dialog.remove();
  };
  dialog.showModal();
}
async function loadPortrait(input) {
  const f = input.files[0];
  if (!f) return;
  const url = URL.createObjectURL(f);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (!input.isConnected) return;
    portrait = img;
    applyFilter(0);
    $("acceptPhoto").disabled = false;
  } catch {
    if ($("photoHint"))
      $("photoHint").textContent =
        "Не удалось открыть фото. Попробуй JPEG или PNG.";
  } finally {
    URL.revokeObjectURL(url);
  }
}
function applyFilter(i) {
  if (!portrait) return;
  const canvas = $("portrait"),
    c = canvas.getContext("2d"),
    img = portrait;
  const w = img.naturalWidth,
    h = img.naturalHeight,
    n = Math.min(w, h);
  c.drawImage(img, (w - n) / 2, (h - n) / 2, n, n, 0, 0, 192, 192);
  const pixels = c.getImageData(0, 0, 192, 192);
  const raw = new Uint32Array(pixels.data.slice().buffer),
    out = new Uint32Array(pixels.data.buffer);
  const clamp = (n) => Math.min(191, Math.max(0, Math.round(n)));
  for (let y = 0; y < 192; y++)
    for (let x = 0; x < 192; x++) {
      let dx = x - 95.5,
        dy = y - 95.5,
        r = Math.min(1, Math.hypot(dx, dy) / 96);
      if (i === 1) dx = -Math.abs(dx);
      if (i === 2) dx = Math.abs(dx);
      if (i === 3) {
        const a = 2.8 * (1 - r) ** 1.5;
        [dx, dy] = [
          dx * Math.cos(a) - dy * Math.sin(a),
          dy * Math.cos(a) + dx * Math.sin(a),
        ];
      }
      if (i === 4) {
        dx *= 0.3 + 0.7 * r * r;
        dy *= 0.3 + 0.7 * r * r;
      }
      if (i === 5) dx += Math.sin(y / 12) * 16 * (1 - Math.abs(dx) / 96);
      if (i === 6) dx *= 1 + 0.95 * Math.cos(dy / 40) * (1 - Math.abs(dx) / 96);
      out[y * 192 + x] = raw[clamp(dy + 95.5) * 192 + clamp(dx + 95.5)];
    }
  c.putImageData(pixels, 0, 0);
  document
    .querySelectorAll(".filters button")
    .forEach((el, k) => el.classList.toggle("on", i === k));
}

function jokeText(text) {
  return `<q class="${text.length > 75 ? "long" : ""}">${esc(text)}</q>`;
}
function revealLines() {
  s.duel.forEach((d, i) => {
    const slot = $("joke" + i);
    if (slot && d.text != null && slot.classList.contains("secret")) {
      slot.classList.remove("secret");
      slot.querySelector(".jokeLine").innerHTML = jokeText(d.text);
    }
  });
}
function comedyStage() {
  const result = s.phase === "result",
    reveal = s.phase === "reveal";
  const crowd = host
    ? `<div class="compere">${presenter()}<p>${subtitleWords()}</p></div><div class="audience" aria-hidden="true">${Array.from({ length: 22 }, (_, i) => `<i style="--lift:${[12, 0, 20, 6, 9, 16, 2][i % 7]}px;--wait:-${(i * 0.17) % 1}s"></i>`).join("")}</div>`
    : "";
  const status = result
    ? s.winner === -1
      ? "Ничья"
      : "Аплодисменты!"
    : reveal
      ? "Слушаем ответы"
      : host
        ? '<span id="ballots">' + ballotText() + "</span>"
        : s.done
          ? s.choice != null
            ? "Голос принят"
            : "Твоя шутка на сцене. Голосует зал."
          : s.round === 3
            ? "Выбирай чужую шутку"
            : "За кого ты?";
  const cards = s.duel
    .map((d, i) => {
      const pick = !host && !result && !reveal && !s.done && !s.mine[i];
      const winner = result && i === s.winner;
      const cls =
        "answer punch " +
        (reveal ? "secret " : "") +
        (winner ? "star " : "") +
        (i === s.choice ? "picked" : "");
      const label = String.fromCharCode(1040 + i);
      const body = `<span class="letter">${label}</span><div class="jokeLine">${reveal ? '<span class="dots">● ● ●</span>' : jokeText(d.text)}</div>
 ${
   result
     ? `<div class="receipt"><span class="byline"><b style="background:${colors[d.author]}">${esc(faces[d.author])}</b> ${name(d.author)}</span><span>${d.count} × ${d.rate}${d.bonus ? " + " + d.bonus + (d.majority ? " за большинство" : " за единогласие") : ""}</span><strong data-total="${d.points}" data-add="${d.points}">+${d.points}</strong></div><i class="laughBar" style="--pct:${
         (100 * d.count) /
         Math.max(
           1,
           s.duel.reduce((n, x) => n + x.count, 0),
         )
       }%"></i>`
     : !reveal && s.mine?.[i]
       ? "<small>Твой ответ</small>"
       : ""
 }`;
      return pick
        ? button(body, "send(" + i + ")", cls)
        : `<div id="joke${i}" class="${cls}">${body}</div>`;
    })
    .join("");
  return `<section class="club ${s.round === 3 ? "encore" : ""} ${result ? "settled" : ""}" style="--cols:${s.duel.length >= 7 ? 4 : s.duel.length === 3 || s.duel.length > 4 ? 3 : 2}">
 <div class="clubLine"><b>ВБРОС</b><span>${s.special ? "Про своих" : s.round === 3 ? "На бис" : "Сет " + s.round + " · " + (s.index + 1) + "/" + s.total}</span><strong>${status}</strong></div>
 <h2>${esc(s.question)}</h2><div class="answers">${cards}</div>${crowd}</section>`;
}

// Keep the scenery mounted across socket updates and round changes.
function lightStage(v) {
  const body = document.body;
  const final = v.phase === "end" || v.phase === "drum" ||
    (v.game ? v.finalShow : v.round === 3);
  body.dataset.scene = v.phase;
  body.dataset.lights = final ? "gold" : !v.round ? "lobby" :
    !v.game ? (v.special ? "afterhours" : "club") : v.round === 2 ? "lagoon" : "electric";
  body.classList.toggle("showPaused", !!v.paused);
  if (!host) return;
  if (!document.getElementById("scenery")) {
    const set = document.createElement("div");
    set.id = "scenery";
    set.setAttribute("aria-hidden", "true");
    const sparks = Array.from({length: 32}, (_, i) =>
      `<i style="left:${(37*i+4)%100}%;top:${(i*53+7)%100}%;--size:${4+i%5*2}px;animation-delay:-${i*.89}s;animation-duration:${5+i%6}s"></i>`).join("");
    set.innerHTML = `<div class="vault"></div><div class="vault inner"></div>
      <div class="horizon"></div><div class="sparkSky">${sparks}</div>
      <div class="beamBank"><i></i><i></i><i></i><i></i></div>`;
    body.prepend(set);
  }
  // Round bumpers belong to the shared screen. Never delay a controller.
  const key = [v.room, v.seq, v.phase].join("/");
  const set = document.getElementById("scenery");
  if (set.dataset.shot === key) return;
  const previous = set.dataset.shot;
  set.dataset.shot = key;
  document.getElementById("bumper")?.remove();
  if (!previous || v.paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let title = "";
  if (v.game && v.phase === "paint") title = v.round === 1 ? "Серия 01" : "Серия 02";
  if (v.game && v.phase === "vote" && !v.index)
    title = v.finalShow ? "Финал" : "На ринг!";
  if (!v.game && v.phase === "intro")
    title = final ? "На бис!" : v.special ? "Про своих" : "Сет 0" + v.round;
  if (!title) return;
  const band = document.createElement("div");
  band.id = "bumper";
  band.setAttribute("aria-hidden", "true");
  band.innerHTML = `<div><small>✦　${v.game ? "ШМОТ" : "ВБРОС"}　✦</small><strong>${title}</strong></div>`;
  body.append(band);
  band.addEventListener("animationend", e => {
    if (e.target === band) band.remove();
  });
  setTimeout(() => band.remove(), 1500);
}
