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
if (!host) document.body.className = "phone";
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
  return esc(s.players[i].name);
}
function people(remove = false) {
  return (
    '<div class="players">' +
    s.players
      .map(
        (p) =>
          `<div class="person"><span class="face" style="--t:${colors[p.i]}">${esc(faces[p.i])}</span>${name(p.i)} ${p.bot ? '<small class="good">БОТ</small>' : ""} ${!p.online ? "○" : p.ready ? '<b class="good">✓</b>' : ""}${remove ? control("×", "remove", p.i) : s.phase === "lobby" ? "" : " · " + p.score}</div>`,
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
 <div class="cards">${games.map((g, i) => control(icon(i) + "<small>" + (i ? "~ 30 мин" : "~ 15 мин") + "</small><strong>" + g.toUpperCase() + "</strong><em>" + (i ? "Рисунки и слоганы" : "Дуэли шуток") + "</em>", "game", i, "card " + (s.game === i ? "chosen" : ""))).join("")}</div>
 ${s.game ? '<p>Нарисуйте принты, придумайте слоганы и соберите футболку из чужих идей. Победителя выберет зал.</p><p class="muted">Сохраните любимые футболки и принты после финала.</p>' : '<p>Градус юмора</p><div class="actions">' + stages.map((t, i) => control(t, "level", i, s.level === i ? "on" : "")).join("") + '</div><p class="muted" style="margin-top:12px">' + ["Двусмысленности без мата и откровенных тем", "Секс, отношения и крепкие выражения", "Жёсткий юмор, мат и личные вопросы · 18+"][s.level] + "</p>"}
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
  (s.round === 3 ? "Финал" : "Раунд " + s.round + " из 3") +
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
      ? "<h2>" + games[s.game] + "</h2><p>Ты в игре! Ждём старта.</p>"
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
    s.tasks || Array.from({ length: 6 }, (_, i) => "Слоган " + (i + 1));
  return (
    title() +
    "<h2>" +
    prompts[s.phase] +
    '</h2><form onsubmit="submitText(event)">' +
    tasks
      .map(
        (q, i) =>
          "<label>" +
          esc(q) +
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
  if (s.tasks && a.some((x) => !x)) return;
  send(a.filter(Boolean));
}
function battle() {
  const result = s.phase === "result";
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
          ? "Ничья · чемпион остаётся"
          : "Результаты"
      : host
        ? "Голосуйте на телефонах"
        : s.done
          ? s.mine.some(Boolean) && !(s.round === 3 && !s.game)
            ? "Твоя дуэль · ждём голосов"
            : "Голос принят"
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
              "</small>"
            : s.mine?.[i]
              ? "<small>Твоя работа</small>"
              : "");
        const cls = "answer " + (s.winner === i ? "won" : "");
        return host || block || s.mine?.[i]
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
  const winners = s.game
    ? [s.gallery[0].author]
    : ranked.filter((p) => p.score === ranked[0].score).map((p) => p.i);
  return (
    '<span class="tag">Победа</span><h1>' +
    winners.map(name).join(" и ") +
    "</h1>" +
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
    (host ? control("Вернуться в лобби", "lobby", 0, "primary") : "") +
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
      '</span><h1>Как тебя зовут?</h1><form onsubmit="enter(event)"><input id="nick" required maxlength="16" placeholder="Твой ник"><button class="primary wide">Войти　→</button></form><p id="error"></p></section>';
  else if (s.phase === "locked")
    html = "<h2>Игра уже идёт</h2>Заходи в следующую партию";
  else if (s.phase === "lobby") html = host ? lobby() : waiting();
  else if (s.phase === "end") html = finish();
  else if (["vote", "result"].includes(s.phase)) html = battle();
  else if (host || s.done) html = waiting();
  else if (s.phase === "paint") html = paint();
  else if (s.phase === "make") html = make();
  else html = fields();
  $("stage").innerHTML = html;
  if ($("pad")) setupPad();
  if (!host && !s.done && ["paint", "write", "lines", "make"].includes(s.phase))
    restoreDraft();
  if ($("preview")) preview();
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
    (host && playing
      ? control("Ⅱ Пауза", "pause", 0) +
        button("Далее →", "if(confirm('Завершить этап досрочно?'))act('next')")
      : host
        ? button(
            "⛶ На весь экран",
            "document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()",
          )
        : "");
  $("veil").hidden = !s.paused;
  if (s.paused)
    $("veil").innerHTML =
      "<h1>Пауза</h1><p>" +
      (s.players
        .filter((p) => !p.online)
        .map((p) => name(p.i))
        .join(", ") || "Игра приостановлена") +
      "</p><p>Для возврата откройте игру в том же браузере</p>" +
      (host
        ? (s.players.some((p) => !p.online)
            ? s.players.filter((p) => p.online).length >= 2
              ? control("Играть без выбывших", "skip", 0, "primary")
              : ""
            : control("Продолжить", "pause", 0, "primary")) +
          button("В лобби", "if(confirm('Завершить партию?'))act('lobby')")
        : "");
  const key = [s.room, s.phase, s.seq, s.me, s.done].join("/");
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
});
socket.on("links", (v) => {
  links = v;
  if (s?.phase === "lobby") render();
});
socket.on("tick", (t) => {
  if ($("clock")) $("clock").textContent = t;
});
socket.on("disconnect", () => {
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
    '<h2>Принт <span id="num">1</span> из 3</h2><canvas width="420" height="420" id="pad"></canvas>' +
    palette(inks, "ink") +
    '<div class="actions">' +
    button("↶ Назад", "undo()") +
    button("Ластик", "pen=null") +
    button("Очистить", "clearPad()") +
    '</div><input aria-label="Размер кисти" type="range" min="3" max="40" value="10" id="size"><div class="actions">' +
    button("Ещё принт", "commit(false)") +
    button("Отправить", "commit(true)", "primary") +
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
function commit(done) {
  const pad = $("pad");
  if (
    pad
      .getContext("2d")
      .getImageData(0, 0, 420, 420)
      .data.some((x) => x)
  )
    draft.push(pad.toDataURL());
  else if (!draft.length || !done) {
    $("hint").textContent = "Нарисуй что-нибудь";
    return;
  }
  if (done || draft.length === 3) return send(draft);
  clearPad();
  strokes = [];
  persistDraft();
  $("num").textContent = draft.length + 1;
}
function make() {
  model = { a: 0, l: 0, c: 0, f: 0, y: 0 };
  return (
    title() +
    '<canvas class="shirt" id="preview"></canvas>' +
    palette(colors.slice(0, 6), "fabric") +
    '<div class="actions">' +
    button("Рисунок ↻", "cycle('a',s.hand.art.length)") +
    button("Слоган ↻", "cycle('l',s.hand.lines.length)") +
    button("Шрифт ↻", "cycle('f',3)") +
    button("Сдвиг ↕", "model.y=model.y===1?-1:model.y+1;preview()") +
    "</div>" +
    button("На подиум →", "send(model)", "wide primary")
  );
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
    if (print) ctx.translate(-140, -134 - t.y * 30);
    else {
      ctx.fillStyle = colors[t.c];
      ctx.strokeStyle = "#171421";
      ctx.lineWidth = 6;
      ctx.lineJoin = "round";
      const path = new Path2D(
        "M215 24 Q300 124 385 24 L480 55 590 168 505 267 460 230 460 575 140 575 140 230 95 267 10 168 120 55Z",
      );
      ctx.fill(path);
      ctx.stroke(path);
      ctx.lineWidth = 3;
      ctx.stroke(
        new Path2D(
          "M196 30 Q300 165 404 30 M145 558H455 M29 152L109 245 M571 152L491 245",
        ),
      );
    }
    ctx.translate(0, t.y * 30);
    ctx.drawImage(img, 171, 140, 258, 258);
    ctx.fillStyle = "#171421";
    ctx.textAlign = "center";
    const letters = Array.from(t.text);
    const rows = [];
    while (letters.length) {
      let n = 16;
      rows.push(letters.splice(0, n).join("").trim());
    }
    ctx.font = [
      "900 30px Arial",
      "italic bold 29px Georgia",
      "bold 26px monospace",
    ][t.f];
    rows.forEach((r, i) => ctx.fillText(r, 300, 423 + i * 27, 302));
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
    if (item?.id !== [s.room, s.phase, s.seq, s.me, s.done].join("/")) return;
    document
      .querySelectorAll("input[name=answer]")
      .forEach((e, i) => (e.value = item.fields[i] || ""));
    if ($("pad")) {
      draft = item.draft;
      $("num").textContent = draft.length + 1;
      const img = new Image(),
        pad = $("pad");
      img.onload = () => pad.getContext("2d").drawImage(img, 0, 0);
      img.src = item.src;
    }
    if (s.phase === "make" && item.model) model = item.model;
  } catch {}
}
document.addEventListener("input", (e) => {
  if (e.target.name === "answer") persistDraft();
});
document.addEventListener("click", () => {
  if ($("pad") || $("preview")) persistDraft();
});
