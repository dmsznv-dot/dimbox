const $ = (id) => document.getElementById(id);
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const join = new URLSearchParams(location.search).get("join");
const host = !join && ["localhost", "127.0.0.1"].includes(location.hostname);
const socket = io({ auth: { host, key: localStorage.dimKey } });
const stages = ["Обычный", "18+", "Без тормозов"],
  games = ["Вброс", "Шмот"];
const colors = [
  "#fffaf0",
  "#ff94c8",
  "#a996ff",
  "#8ae7fa",
  "#d3fc51",
  "#ff854d",
  "#ed5749",
  "#ffd254",
];
const faces = ["•ᴗ•", "¬‿¬", "°o°", ">ᴗ<", "^ω^", "×_×", "•_•", "^▽^"];
let s,
  links = [],
  ip = 0,
  last = "",
  draft = [],
  model,
  pen = "#171421";
document.body.className = host ? "tv" : "phone";
function act(type, value) {
  socket.emit("action", { seq: s.seq, type, value });
}
function send(value) {
  act("submit", value);
}
function button(text, fn, cls = "", off = false) {
  return (
    '<button class="' +
    cls +
    '" onclick="' +
    fn +
    '" ' +
    (off ? "disabled" : "") +
    ">" +
    text +
    "</button>"
  );
}
function control(text, type, value, cls = "", off = false) {
  return button(text, "act('" + type + "'," + value + ")", cls, off);
}
function name(i) {
  return i === -1 ? "Бип" : esc(s.players[i].name);
}
function people(remove = false) {
  return (
    '<div class="players">' +
    s.players
      .map(
        (p) =>
          `<div class="person"><span class="face" style="--t:${colors[p.i]}">${p.avatar ? '<img alt="" src="' + p.avatar + '">' : esc(faces[p.i])}</span>${name(p.i)} ${p.owner ? '<small class="good">Хозяин</small>' : ""} ${p.bot ? '<small class="good">БОТ</small>' : ""} ${!p.online ? "○" : p.ready ? '<b class="good">✓</b>' : ""}${remove ? control("×", "remove", p.i) : s.phase === "lobby" ? "" : " · " + p.score}</div>`,
      )
      .join("") +
    "</div>"
  );
}
function icon(i) {
  return `<svg viewBox="0 0 160 160" aria-hidden="true"><g stroke="#171421" stroke-width="5" stroke-linejoin="round">${i ? '<path fill="#9cdfff" d="M56 24Q80 52 104 24L155 47 137 90 116 81 116 148 44 148 44 81 23 90 5 47Z"/>' : '<path fill="#d3fc51" d="M80 5 94 33 126 13 123 49 157 55 130 81 154 111 117 112 121 150 88 130 65 157 55 125 20 141 32 102 3 92 30 68 10 39 48 42 46 8 68 30Z"/>'}<path fill="#171421" d="M56 82 Q80 94 105 74 Q89 130 56 82Z"/><path d="M62 59v9m27-12v9" stroke-width="10" stroke-linecap="round"/></g></svg>`;
}
function lobby() {
  const link = links[ip],
    ok = s.players.length >= 3 && s.players.every((p) => p.online);
  return `<div class="grid"><section class="box"><div class="row"><small>01　Выберите игру</small></div>
 <div class="cards">${games.map((g, i) => control(icon(i) + "<small>" + (i ? "15–22 мин" : s.personal ? "15–25 мин" : "10–18 мин") + "</small><strong>" + g.toUpperCase() + "</strong><em>" + (i ? "Рисунки и слоганы" : "Дуэли шуток") + "</em>", "game", i, "card " + (s.game === i ? "chosen" : ""))).join("")}</div>
 ${s.game ? '<p>Три принта, запас слоганов и один новый принт во втором раунде. Голосовать можно даже за свою футболку!</p><p class="muted">Сохраните любимые футболки и принты после финала.</p>' : '<p>Градус юмора</p><div class="actions">' + stages.map((t, i) => control(t, "level", i, s.level === i ? "on" : "")).join("") + '</div><p class="muted" style="margin-top:12px">' + ["Двусмысленности без мата и откровенных тем", "Секс, отношения и крепкие выражения", "Жёсткий юмор и мат · 18+"][s.level] + "</p>" + personalSwitch()}
 <div class="sep"></div><div class="row"><h3 style="margin:0 auto 0 0">В игре · ${s.players.length}/8</h3>${control("+ Бот", "bot", 0, "on", s.players.length >= 8 || s.players.filter((p) => p.bot).length >= 7)}</div>${people(true)}
 ${control(ok ? "Начать игру　→" : s.players.length < 3 ? "Ждём ещё " + (3 - s.players.length) : "Ждём подключения", "start", 0, "primary wide", !ok)}</section>
 <section class="box ticket"><span class="tag">Комната　${s.room}</span><h2>Залетай в игру!</h2><p>Подключись к тому же Wi-Fi<br>и наведи камеру на QR-код</p>
 ${link ? '<img alt="Вход в комнату" src="' + link.qr + '"><p>' + esc(link.url) + "</p>" : ""}
 ${links.length > 1 ? '<select aria-label="Сеть" onchange="ip=+this.value;render()">' + links.map((l, i) => '<option value="' + i + '" ' + (i === ip ? "selected" : "") + ">" + new URL(l.url).hostname + "</option>").join("") + "</select>" : ""}
 ${link?.url.includes("127.0.0.1") ? "<p>Подключите компьютер к сети и перезапустите сервер</p>" : ""}</section></div>`;
}
function enter(e) {
  e.preventDefault();
  socket.emit(
    "join",
    { room: join || s.room, name: $("nick").value },
    (key) => {
      if (!key) {
        $("error").textContent = "Имя занято, комната заполнена или QR устарел";
        return;
      }
      localStorage.dimKey = socket.auth.key = key;
    },
  );
}
const title = () =>
  '<span class="tag">' +
  games[s.game] +
  "　/　" +
  (s.game
    ? stagesOfShow[s.round]
    : s.round === 3
      ? "Финал"
      : s.special
        ? "Про своих"
        : "Сет " + s.round) +
  "</span>";
const prompts = {
  write: "Придумайте ответы",
  paint: "Нарисуйте до трёх принтов",
  lines: "Придумайте слоганы",
  make: "Соберите футболку",
};
function waiting() {
  return (
    '<section class="box">' +
    (s.phase === "lobby"
      ? "<h2>" +
        games[s.game] +
        "</h2><p>Ты в игре! " +
        (s.owner ? "Запусти партию, когда все соберутся." : "Ждём старта.") +
        "</p>"
      : title() +
        "<h2>" +
        (s.done ? "Готово!" : prompts[s.phase]) +
        "</h2><p>" +
        (host
          ? "На телефонах · " +
            s.players.filter((p) => p.ready).length +
            " из " +
            s.players.length
          : "Смотри на общий экран") +
        "</p>") +
    people() +
    "</section>"
  );
}
function fields() {
  const tasks =
    s.tasks || Array.from({ length: 3 }, (_, i) => "Слоган " + (i + 1));
  return (
    title() +
    "<h2>" +
    prompts[s.phase] +
    '</h2><form class="writing" onsubmit="submitText(event)">' +
    (s.tasks
      ? ""
      : '<p class="muted">Пиши сколько успеешь. Запас пойдёт во второй раунд.</p>') +
    tasks
      .map(
        (q, i) =>
          '<label class="prompt">' +
          esc(q) +
          '<span class="remaining"></span>' +
          '<input autocomplete="off" name="answer" ' +
          (s.tasks || !i ? "required" : "") +
          ' maxlength="' +
          (s.tasks ? 120 : 48) +
          '" placeholder="' +
          (s.tasks ? "Твой ответ" : "Надпись на футболке") +
          '"></label>',
      )
      .join("") +
    '<button class="primary wide">Отправить</button></form>'
  );
}
function submitText(e) {
  e.preventDefault();
  const a = new FormData(e.target).getAll("answer").map((x) => x.trim());
  const empty = a.findIndex((x) => !x);
  if (empty >= 0 && (s.tasks || empty === 0)) {
    const input = e.target.querySelectorAll("input")[empty];
    input.setCustomValidity("Напиши хотя бы одно слово");
    input.reportValidity();
    return;
  }
  send(a.filter(Boolean));
}
function runway() {
  if (s.winner === -1)
    return `<section class="matchup"><div class="duelBar">${title()}<h3>Ничья · по 1 баллу в лиге</h3></div><div class="match">${s.duel.map((d, i) => `<article class="look tied"><canvas class="shirt" id="shirt${i}"></canvas><div class="votes">${d.voters.map((v) => `<span style="--t:${colors[v]}">${name(v)} +${d.rate}</span>`).join("")}</div><b class="tally">${name(d.author)} · +${d.points}</b></article>`).join("")}</div></section>`;
  const d = s.duel[s.winner];
  return `<section class="reveal from${s.winner}">
 <div class="laurels"><small>${s.resolution || (s.round === 5 ? "Победа в гранд-финале" : s.round === 1 ? "Победа на первом показе" : s.round === 2 ? "Путёвка в лигу победителей" : "Победа · +3 балла в лиге")}</small><h2>${name(d.author)}</h2></div>
 <canvas class="shirt" id="shirt${s.winner}"></canvas>
 <div class="receipts"><div class="votes">${d.voters.map((v, j) => `<span style="--delay:${0.48 + j * 0.18}s;--t:${colors[v]}">${name(v)}　+${d.rate}</span>`).join("") || "<small>Без голосов</small>"}</div>
 ${d.bonus ? `<strong>Единогласно　+${d.bonus}</strong>` : ""}
 <b>+${d.points} очков</b></div>${s.round === 1 ? `<span class="nextRoute">Дальше — против новой коллекции</span>` : s.round === 2 ? `<span class="nextRoute">${name(s.duel[1 - s.winner].author)} → лига «Второй шанс»</span>` : ""}</section>`;
}
function faceOff() {
  return `<section class="matchup"><div class="duelBar">${title()}<h3>${s.round === 5 ? "Битва чемпионов" : "Дуэль " + (s.index + 1) + " / " + s.total}</h3><span id="ballots">${ballotText()}</span></div><div class="match">${s.duel.map((_, i) => `<article class="look"><canvas class="shirt" id="shirt${i}"></canvas></article>`).join("")}<i>VS</i></div></section>`;
}
function battle() {
  const result = s.phase === "result";
  if (s.game && host) return result ? runway() : faceOff();
  if (!s.game) return comedyStage();

  const block = !host && (result || s.done);
  return (
    title() +
    "<h2>" +
    esc(s.question) +
    "</h2><p>" +
    (result
      ? s.winner === -1
        ? "Ничья!"
        : s.game && s.duel[0].count === s.duel[1].count
          ? s.resolution || "Ничья"
          : "Результаты"
      : host
        ? '<span id="ballots">' + ballotText() + "</span>"
        : s.done
          ? "Голос принят"
          : s.mine.some(Boolean)
            ? "Можно голосовать и за свою футболку"
            : "Выбери фаворита") +
    "　" +
    (s.index + 1) +
    "/" +
    s.total +
    '</p><div class="answers">' +
    s.duel
      .map((d, i) => {
        const body =
          (d.shirt
            ? '<canvas class="shirt" id="shirt' + i + '"></canvas>'
            : esc(d.text)) +
          (result
            ? "<small>" +
              name(d.author) +
              " · ♥ " +
              d.count +
              " · +" +
              d.points +
              (d.bonus ? " (бонус +" + d.bonus + ")" : "") +
              "</small>"
            : s.mine?.[i]
              ? "<small>Твоя работа</small>"
              : "");
        const cls =
          "answer " +
          (s.winner === i ? "won" : "") +
          (s.choice === i ? " picked" : "");
        return host || block
          ? '<div class="' + cls + '">' + body + "</div>"
          : button(body, "send(" + i + ")", cls);
      })
      .join("") +
    "</div>" +
    (host ? people() : "")
  );
}
function finish() {
  const ranked = [...s.players].sort((a, b) => b.score - a.score);
  return (
    ranked
      .map(
        (p) =>
          "<p>" +
          name(p.i) +
          " · " +
          p.score +
          '　<span class="good">' +
          p.awards.map(esc).join(" · ") +
          "</span></p>",
      )
      .join("") +
    (host || s.owner
      ? control("Вернуться в лобби", "lobby", 0, "primary")
      : "") +
    '<div class="sep"></div>' +
    (s.game
      ? '<h2>Галерея · чемпион первым</h2><div class="gallery">' +
        s.gallery
          .map(
            ({ author, shirt: t }, i) =>
              `<section class="box"><canvas class="shirt" id="shirt${i}"></canvas><p>${name(author)}</p><p class="muted">Рисунок · ${name(t.artist)}<br>Слоган · ${name(t.writer)}</p><div class="actions">${button("↓ Футболка", "save(" + i + ",false)")}${button("↓ Принт", "save(" + i + ",true)")}</div></section>`,
          )
          .join("") +
        "</div>"
      : "<h2>Лучшие ответы</h2>" +
        s.best
          .slice(0, 5)
          .map(
            (d) =>
              '<section class="box"><p>' +
              esc(d.q) +
              "</p><h3>" +
              esc(d.text) +
              "</h3>" +
              name(d.author) +
              "</section>",
          )
          .join(""))
  );
}
function render() {
  let html;
  if (s.phase === "join")
    html =
      '<section class="box"><span class="tag">' +
      games[s.game] +
      " · " +
      (s.game ? "3–8 игроков" : stages[s.level]) +
      '</span><h1>Твоё прозвище?</h1><form onsubmit="enter(event)"><input id="nick" required maxlength="16" placeholder="Например, Граф Хруст"><button class="primary wide">Войти　→</button></form><p id="error"></p></section>';
  else if (s.phase === "locked")
    html = "<h2>Игра уже идёт</h2>Заходи в следующую партию";
  else if (s.phase === "lobby")
    html = host
      ? lobby()
      : waiting() +
        (!s.game && s.owner ? personalSwitch() : "") +
        (s.owner
          ? control(
              "Начать игру →",
              "start",
              0,
              "primary wide",
              s.players.length < 3 || s.players.some((p) => !p.online),
            )
          : "");
  else if (["intro", "scores", "drum"].includes(s.phase)) html = interlude();
  else if (s.phase === "standings") html = standings();
  else if (s.phase === "reveal") html = comedyStage();
  else if (s.phase === "end") html = awardsShow() + finish();
  else if (["vote", "result"].includes(s.phase)) html = battle();
  else if (host || s.done) html = waiting();
  else if (s.phase === "paint") html = paint();
  else if (s.phase === "make") html = make();
  else html = fields();
  document.body.classList.toggle(
    "drawing",
    !host && s.phase === "paint" && !s.done,
  );
  if (s.phase !== "lobby" && $("camera")) $("camera").close();
  if (!host && s.game && s.phase === "result" && s.round < 5) {
    const mine = s.duel.filter((d) => d.author === s.me);
    if (mine.length)
      html =
        mine
          .map(
            (d) =>
              '<p class="route">' +
              (s.round === 1
                ? "Впереди дуэль со второй коллекцией!"
                : s.round === 2
                  ? d.group === 4
                    ? "Твоя футболка идёт в «Второй шанс». Впереди ещё две дуэли!"
                    : "Ты в лиге победителей! Впереди ещё две дуэли."
                  : "Баллы дизайна в лиге · " + d.table) +
              "</p>",
          )
          .join("") + html;
  }
  if (!host && s.phase === "result") {
    const earned = s.duel.reduce(
      (n, d) => n + (d.author === s.me ? d.points : 0),
      0,
    );
    if (earned)
      html =
        '<div class="payout">+' +
        earned +
        " очков　·　Всего " +
        s.players[s.me].score +
        "</div>" +
        html;
  }
  document.body.classList.toggle("comedy", !s.game && !!s.round);
  if (host) html = telecast(html);
  else if (s.phase === "lobby") html += photoControls();
  $("stage").innerHTML = html;
  mountShow();
  if ($("pad")) setupPad();
  if (!host && !s.done && ["paint", "write", "lines", "make"].includes(s.phase))
    restoreDraft();
  if ($("preview")) preview();
  syncWriting();
  if (s.game)
    (s.phase === "end" ? s.gallery : s.duel)?.forEach((d, i) =>
      drawShirt($("shirt" + i), d.shirt),
    );
}
function update() {
  const playing = !!s.round && s.phase !== "end";
  $("status").innerHTML = host
    ? "●　" + (playing ? "В эфире" : "DIMBOX LIVE")
    : s.me != null
      ? name(s.me)
      : "● Онлайн";
  $("tools").innerHTML =
    (playing ? '<span id="clock">' + s.left + "</span> " : "") +
    (s.owner && playing ? control("Ⅱ Пауза", "pause", 0) : "") +
    (host && playing
      ? control("Ⅱ Пауза", "pause", 0) +
        button("Далее →", "if(confirm('Завершить этап досрочно?'))act('next')")
      : host
        ? button(
            "⛶ На весь экран",
            "document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()",
          )
        : "");
  if (host) {
    $("tools").insertAdjacentHTML(
      "afterbegin",
      button("", "sound.toggle()", "audioSwitch"),
    );
    sound.sync(s);
  }
  document.body.classList.toggle("freeze", !!s.paused);
  $("veil").hidden = !s.paused;
  if (s.paused)
    $("veil").innerHTML =
      "<h1>Пауза</h1><p>" +
      (s.players
        .filter((p) => !p.online)
        .map((p) => name(p.i))
        .join(", ") || "Игра приостановлена") +
      "</p><p>Для возврата откройте игру в том же браузере</p>" +
      (host || s.owner
        ? (s.players.some((p) => !p.online)
            ? s.players.filter((p) => p.online).length >= 2
              ? control("Играть без выбывших", "skip", 0, "primary")
              : ""
            : control("Продолжить", "pause", 0, "primary")) +
          button("В лобби", "if(confirm('Завершить партию?'))act('lobby')")
        : "");
  const key = [s.room, s.phase, s.seq, s.me, s.done, s.completed].join("/");
  if (playing) updateMeter(s.left);
  if ($("pad") && !s.paused)
    document.querySelector("#stage .primary").disabled = false;
  if (key === last && s.phase === "reveal") {
    revealLines();
    return;
  }
  if (key === last && host && s.phase !== "lobby") {
    if ($("ballots")) $("ballots").textContent = ballotText();
    if ($("readyTotal")) {
      $("readyTotal").textContent = readyText();
      document.querySelectorAll(".contestant").forEach((el, i) => {
        const ready = s.players[i].ready;
        el.classList.toggle("lockedIn", ready);
        el.querySelector(".readyLamp").hidden = !ready;
      });
    }
    return;
  }
  if (key !== last || host || s.phase === "lobby") {
    if (key !== last) {
      if (s.done || s.phase === "end" || s.phase === "lobby")
        localStorage.removeItem("dimDraft");
      cache.clear();
      draft = [];
      model = null;
      window.scrollTo(0, 0);
      $("stage")
        .getAnimations()
        .forEach((a) => a.cancel());
      $("stage").className = "enter";
      if (last && !matchMedia("(prefers-reduced-motion: reduce)").matches)
        $("stage").animate(
          [
            { opacity: 0, transform: "translateY(12px)" },
            { opacity: 1, transform: "none" },
          ],
          280,
        );
    }
    render();
    last = key;
  }
}
socket.on("state", (v) => {
  s = v;
  update();
  syncReactions();
});
socket.on("links", (v) => {
  links = v;
  if (s?.phase === "lobby") render();
});
socket.on("tick", (t) => {
  if ($("clock")) $("clock").textContent = t;
  if (t === 1 && !host && s.phase === "lines" && !s.done && !s.paused) {
    const values = phrases();
    if (values.length) send(values);
  }
  if (t === 1 && $("pad") && !s.paused) commit();
  if (host) sound.tick(t);
  updateMeter(t);
});
socket.on("disconnect", () => {
  if (host) sound.stop();
  $("veil").hidden = false;
  $("veil").innerHTML = "<h2>Восстанавливаем связь…</h2>";
});
let strokes = [],
  drag = false;
function palette(list, fn) {
  return (
    '<div class="palette">' +
    list
      .map(
        (c, i) =>
          '<button aria-label="Цвет ' +
          (i + 1) +
          '" style="background:' +
          c +
          '" class="swatch" onclick="' +
          fn +
          "(" +
          i +
          ',this)"></button>',
      )
      .join("") +
    "</div>"
  );
}
const inks = [
  "#171421",
  "#ef355a",
  "#6a45f7",
  "#168ef9",
  "#03ac70",
  "#ff983d",
  "#ffd423",
];
function ink(i, b) {
  pen = inks[i];
  document
    .querySelectorAll(".swatch")
    .forEach((t) => t.classList.remove("selected"));
  b.classList.add("selected");
}
function paint() {
  strokes = [];
  pen = inks[0];
  return (
    title() +
    `<h2>Принт <span id="num">${s.completed + 1}</span> из ${s.quota}</h2><canvas width="420" height="420" id="pad"></canvas>` +
    palette(inks, "ink") +
    '<div class="actions">' +
    button("↶ Назад", "undo()") +
    button("Ластик", "pen=null") +
    button("Очистить", "clearPad()") +
    '</div><input aria-label="Размер кисти" type="range" min="3" max="40" value="10" id="size"><div class="actions">' +
    button(
      s.completed + 1 === s.quota
        ? "Готово · отправить"
        : "Сохранить и рисовать дальше →",
      "commit()",
      "primary",
    ) +
    '</div><p id="hint"></p>'
  );
}
function clearPad() {
  $("pad").getContext("2d").clearRect(0, 0, 420, 420);
}
function undo() {
  if (strokes.length)
    $("pad").getContext("2d").putImageData(strokes.pop(), 0, 0);
}
function setupPad() {
  const pad = $("pad"),
    ctx = pad.getContext("2d");
  window.getSelection()?.removeAllRanges();
  pad.oncontextmenu = pad.onselectstart = () => false;
  for (const event of ["touchstart", "touchmove"])
    pad.addEventListener(event, (e) => e.preventDefault(), { passive: false });
  function point(e) {
    const r = pad.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * 420) / r.width,
      ((e.clientY - r.top) * 420) / r.height,
    ];
  }
  let prev;
  pad.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    drag = true;
    strokes.push(ctx.getImageData(0, 0, 420, 420));
    if (strokes.length > 20) strokes.shift();
    ctx.globalCompositeOperation = pen ? "source-over" : "destination-out";
    ctx.lineCap = "round";
    ctx.lineWidth = +$("size").value;
    ctx.strokeStyle = pen || "#000";
    prev = point(e);
    pad.onpointermove(e);
  };
  pad.onpointermove = (e) => {
    if (!drag || !e.isPrimary) return;
    ctx.beginPath();
    ctx.moveTo(...prev);
    prev = point(e);
    ctx.lineTo(...prev);
    ctx.stroke();
  };
  pad.onlostpointercapture = () => {
    drag = false;
    persistDraft();
  };
}
function commit() {
  const pad = $("pad");
  if (
    !pad ||
    !pad
      .getContext("2d")
      .getImageData(0, 0, 420, 420)
      .data.some((x) => x)
  ) {
    if ($("hint")) $("hint").textContent = "Нарисуй что-нибудь";
    return;
  }
  const btn = document.querySelector("#stage .primary");
  if (btn.disabled || s.paused || !socket.connected) return;
  btn.disabled = true;
  act("sketch", pad.toDataURL());
}
function make() {
  model = { a: 0, l: 0, c: 0, f: 0, y: 0 };
  return (
    title() +
    `<section class="studio"><canvas class="shirt" id="preview"></canvas><div class="rack" aria-label="Принты">${s.hand.art.map((art, i) => `<button data-a="${i}" onclick="choose('a',${i})"><img src="${art.src}" alt="Принт ${i + 1}"></button>`).join("")}</div></section>
    <div class="strip" aria-label="Слоганы">${s.hand.lines.map((l, i) => `<button data-l="${i}" onclick="choose('l',${i})">${esc(l.text)}</button>`).join("")}</div>` +
    palette(colors.slice(0, 6), "fabric") +
    '<div class="actions">' +
    button("Шрифт ↻", "cycle('f',3)") +
    button("Сдвиг ↕", "model.y=model.y===1?-1:model.y+1;preview()") +
    "</div>" +
    button("На подиум →", "send(model)", "wide primary")
  );
}
function choose(k, i) {
  model[k] = i;
  preview();
}
function cycle(key, n) {
  model[key] = (model[key] + 1) % n;
  preview();
}
function fabric(i) {
  model.c = i;
  preview();
}
function preview() {
  for (const k of ["a", "l"])
    document
      .querySelectorAll("[data-" + k + "]")
      .forEach((el) =>
        el.setAttribute("aria-pressed", Number(el.dataset[k]) === model[k]),
      );
  document
    .querySelectorAll(".swatch")
    .forEach((el, i) => el.classList.toggle("selected", i === model.c));
  drawShirt($("preview"), {
    ...model,
    src: s.hand.art[model.a].src,
    text: s.hand.lines[model.l].text,
  });
}
const cache = new Map();
function drawShirt(canvas, t, print = false) {
  if (!canvas || !t) return;
  const img = cache.get(t.src) || new Image();
  if (!cache.has(t.src)) {
    img.src = t.src;
    cache.set(t.src, img);
  }
  canvas.dataset.version = String(+canvas.dataset.version + 1 || 1);
  const version = canvas.dataset.version;
  function renderImage() {
    if (canvas.dataset.version !== version) return;
    canvas.width = print ? 640 : 1200;
    canvas.height = print ? 760 : 1200;
    const ctx = canvas.getContext("2d");
    ctx.scale(2, 2);
    if (print) ctx.translate(-140, -134 - t.y * 24);
    else {
      fabricShape(ctx, colors[t.c]);
    }
    ctx.translate(0, t.y * 24);
    ctx.drawImage(img, 171, 140, 258, 258);
    ctx.fillStyle = "#171421";
    ctx.textAlign = "center";
    lettering(ctx, t);
  }
  if (img.complete && img.naturalWidth) renderImage();
  else img.addEventListener("load", renderImage, { once: true });
}
function save(i, print) {
  const canvas = document.createElement("canvas");
  drawShirt(canvas, s.gallery[i].shirt, print);
  const link = document.createElement("a");
  link.download = "DIMBOX-" + (print ? "print" : "shirt") + "-" + i + ".png";
  link.href = canvas.toDataURL();
  link.click();
}

function persistDraft() {
  if (host || !s || s.done) return;
  try {
    const item = {
      id: last,
      model,
      draft,
      src: $("pad")?.toDataURL(),
      fields: [...document.querySelectorAll("input[name=answer]")].map(
        (e) => e.value,
      ),
    };
    localStorage.dimDraft = JSON.stringify(item);
  } catch {}
}
function restoreDraft() {
  try {
    const item = JSON.parse(localStorage.dimDraft || "null");
    if (
      item?.id !== [s.room, s.phase, s.seq, s.me, s.done, s.completed].join("/")
    )
      return;
    if (s.phase === "lines") moreFields(item.fields.length);
    document
      .querySelectorAll("input[name=answer]")
      .forEach((e, i) => (e.value = item.fields[i] || ""));
    if ($("pad")) {
      draft = item.draft;
      $("num").textContent = s.completed + 1;
      const img = new Image(),
        pad = $("pad");
      img.onload = () => pad.getContext("2d").drawImage(img, 0, 0);
      img.src = item.src;
    }
    if (s.phase === "make" && item.model) model = item.model;
  } catch {}
}
document.addEventListener("input", (e) => {
  if (e.target.name === "answer") {
    e.target.setCustomValidity("");
    syncWriting();
    persistDraft();
  }
});
document.addEventListener("click", () => {
  if ($("pad") || $("preview")) persistDraft();
});

function lettering(ctx, t) {
  const words = t.text.trim().split(/\s+/);
  const family = [
    "900 SIZEpx Arial",
    "italic bold SIZEpx Georgia",
    "bold SIZEpx monospace",
  ][t.f];
  let rows, size;
  for (size = 36; size >= 8; size--) {
    ctx.font = family.replace("SIZE", size);
    rows = [];
    let line = "";
    for (const word of words) {
      const next = line ? line + " " + word : word;
      if (line && ctx.measureText(next).width > 292) {
        rows.push(line);
        line = word;
      } else line = next;
    }
    rows.push(line);
    if (
      rows.length * size * 1.07 <= 99 &&
      rows.every((r) => ctx.measureText(r).width <= 292)
    )
      break;
  }
  ctx.textBaseline = "middle";
  rows.forEach((r, i) =>
    ctx.fillText(r, 300, 449 + (i - (rows.length - 1) / 2) * size * 1.07, 292),
  );
}
function fabricShape(c, color) {
  c.save();
  const edge = "#201929";
  const path = new Path2D(
    "M213 25 Q300 54 387 25 L505 60 Q530 67 595 235 L510 282 L495 245 L501 549 Q300 567 99 549 L105 245 L90 282 L5 235 Q70 67 95 60Z",
  );
  c.lineJoin = "round";
  c.lineWidth = 6;
  c.strokeStyle = edge;
  c.fillStyle = color;
  c.fill(path);
  c.save();
  c.clip(path);
  const light = c.createLinearGradient(10, 0, 590, 0);
  for (const [x, a] of [
    [0, -0.17],
    [0.12, 0.14],
    [0.15, -0.08],
    [0.17, -0.28],
    [0.29, 0.05],
    [0.45, 0.12],
    [0.65, 0],
    [0.75, -0.1],
    [0.83, -0.26],
    [0.84, 0.06],
    [1, -0.16],
  ])
    light.addColorStop(
      x,
      "rgba(" + (a > 0 ? "255,255,255" : "27,12,43") + "," + Math.abs(a) + ")",
    );
  c.fillStyle = light;
  c.fillRect(0, 0, 600, 600);
  const fill = (d, col) => {
    c.fillStyle = col;
    c.fill(new Path2D(d));
  };
  const seam = (d, col, w) => {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke(new Path2D(d));
  };
  for (let i = 0; i < 2; i++) {
    c.save();
    if (i) {
      c.translate(600, 0);
      c.scale(-1, 1);
    }
    c.translate(-30, 0);
    fill(
      "M134 217 Q110 156 120 97 Q126 156 138 185 Q133 128 161 76 Q136 160 148 260Z",
      "#23153940",
    );
    fill("M128 209 Q95 170 57 155 Q105 166 135 192Z", "#2315392c");
    fill("M137 336 Q143 287 203 255 Q157 289 137 373Z", "#27143b1c");
    fill("M141 482 Q164 503 218 511 Q166 513 134 498Z", "#2417372b");
    fill("M134 508 Q158 535 228 535 Q168 545 134 526Z", "#29174921");
    fill("M141 507 Q175 516 223 514 Q178 524 141 514Z", "#ffffff42");
    fill("M134 73 Q161 66 213 39 L190 67Z", "#ffffff42");
    seam("M43 213 L127 259", "#20152785", 3);
    seam("M45 208 L129 254", "#ffffff69", 2);
    c.restore();
  }
  fill("M210 20 Q300 142 390 20Z", "#1b152d95");
  seam("M206 24 C236 111 364 111 394 24", edge, 5);
  seam("M192 29 C230 133 370 133 408 29", "#26183380", 3);
  seam("M198 29 C233 124 367 124 402 29", "#ffffff90", 4);
  seam("M99 533 Q302 550 501 533", "#21163880", 3);
  c.setLineDash([5, 4]);
  seam("M99 538 Q302 555 501 538", "#28163966", 2);
  c.restore();
  c.stroke(path);
  c.restore();
}

function moreFields(count) {
  const form = document.querySelector("form.writing");
  if (!form) return;
  let n = form.querySelectorAll("input").length;
  while (n < Math.min(128, count)) {
    const label = form.querySelector("label:last-of-type").cloneNode(true);
    label.firstChild.textContent = "Слоган " + ++n;
    label.querySelector("input").value = "";
    form.querySelector("button").before(label);
  }
}
function syncWriting() {
  if (s.phase === "lines") {
    const last = document.querySelector(".writing label:last-of-type input");
    if (last?.value.trim())
      moreFields(document.querySelectorAll(".writing input").length + 1);
  }
  const inputs = [...document.querySelectorAll(".writing input")];
  let last = -1;
  inputs.forEach((input, i) => {
    if (input.value.trim()) last = i;
    else if (input === document.activeElement) last = Math.max(last, i - 1);
  });
  inputs.forEach((input, i) => {
    const label = input.parentElement;
    label.hidden = s.phase === "lines" && i > last + 1;
    const left = input.maxLength - input.value.length;
    const counter = label.querySelector(".remaining");
    counter.textContent =
      left <= 15 ? left + " из " + input.maxLength + " осталось" : "";
    counter.classList.toggle("limit", left === 0);
  });
}
function ballotText() {
  const { cast, total } = s.ballots;
  return total ? "Голоса · " + cast + " из " + total : "Нет доступных голосов";
}
socket.on("aliasResult", (ok) => {
  if (!ok) alert("Прозвище пустое или уже занято. Выбери другое.");
});

function personalSwitch() {
  return control(
    "Раунд «Про своих» · " + (s.personal ? "вкл" : "выкл"),
    "personal",
    !s.personal,
    s.personal ? "on" : "",
  );
}
function phrases() {
  return [...document.querySelectorAll(".writing input")]
    .map((e) => e.value.trim())
    .filter(Boolean);
}
document.addEventListener("input", (e) => {
  if (s?.phase === "lines" && e.target.name === "answer")
    act("phrases", phrases());
});
const reactions = ["😂", "🔥", "👏", "💀", "❤️", "😱"];
function syncReactions() {
  if (host) return;
  const show =
    s.round &&
    !s.paused &&
    (s.done || !["write", "lines", "paint", "make"].includes(s.phase));
  if (!show) {
    $("cheers")?.remove();
    return;
  }
  if ($("cheers")) return;
  const bar = document.createElement("nav");
  bar.id = "cheers";
  bar.setAttribute("aria-label", "Реакции на общий экран");
  bar.innerHTML = reactions
    .map((icon, i) => button(icon, "cheer(" + i + ")"))
    .join("");
  document.body.append(bar);
}
function cheer(i) {
  if (!socket.connected || $("cheers").classList.contains("cool")) return;
  act("react", i);
  const bar = $("cheers");
  bar.classList.add("cool");
  setTimeout(() => bar.classList.remove("cool"), 760);
}
const cheerLanes = [0, 0, 0, 0];
socket.on("reaction", ({ i, icon }) => {
  if (
    !host ||
    !s?.players[i] ||
    !s.round ||
    document.querySelectorAll(".cheer").length >= 16
  )
    return;
  const pop = document.createElement("div");
  pop.className = "cheer";
  pop.style.setProperty("--team", colors[i]);
  const lane = cheerLanes.indexOf(Math.min(...cheerLanes));
  const now = performance.now();
  const delay = Math.max(0, cheerLanes[lane] - now);
  if (delay > 750) return;
  cheerLanes[lane] = now + delay + 560;
  pop.style.animationDelay = delay + "ms";
  pop.style[lane % 2 ? "right" : "left"] = (lane < 2 ? 1 : 13) + "vw";
  pop.innerHTML = reactions[icon] + "<b>" + name(i) + "</b>";
  document.body.append(pop);
  setTimeout(() => pop.remove(), 1850 + delay);
});
