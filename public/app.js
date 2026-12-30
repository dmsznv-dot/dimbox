for (const font of ["Lobster", "Pangolin"])
  document.fonts.load("24px " + font, "Яa").catch(() => {});
const $ = (id) => document.getElementById(id);
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const searchParams = new URLSearchParams(location.search);
const join = searchParams.get("join");
const passedCloud = searchParams.get("cloud");
if (passedCloud && /^https:\/\/[^\s]+$/i.test(passedCloud)) {
  try {
    localStorage.dimCloudUrl = new URL(passedCloud).origin;
  } catch {}
  searchParams.delete("cloud");
  const cleanUrl =
    location.pathname +
    (searchParams.toString() ? "?" + searchParams.toString() : "") +
    location.hash;
  history.replaceState(null, "", cleanUrl);
}
const fragment = new URLSearchParams(location.hash.slice(1));
const invite = fragment.get("invite"),
  admin = fragment.get("admin");
const watch = !!invite && fragment.has("watch");
const host =
  watch ||
  (!join &&
    !invite &&
    (location.protocol === "https:" ||
      ["localhost", "127.0.0.1"].includes(location.hostname)));
const socket = io({
  ...(location.protocol === "https:"
    ? {
        transports: ["websocket", "polling"],
        tryAllTransports: true,
        reconnectionDelay: 500,
        reconnectionDelayMax: 3000,
      }
    : {}),
  auth: { host, watch, invite, admin, key: watch ? null : localStorage.dimKey },
});
if (host && location.protocol === "https:")
  setInterval(() => {
    if (socket.connected)
      fetch("/room-health", { cache: "no-store" }).catch(() => {});
  }, 240000);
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
  netTab = null,
  last = "",
  draft = [],
  model,
  pen = "#171421",
  tool = "brush",
  lastDrawTool = "brush";
document.body.className = host ? "tv" : "phone";
function act(type, value) {
  if (watch) return;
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
  return button(text, "act('" + type + "'," + value + ")", cls, off || watch);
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
          `<div class="person"><span class="face" style="--t:${colors[p.i]}">${p.avatar ? '<img alt="" src="' + p.avatar + '">' : esc(faces[p.i])}</span>${name(p.i)} ${p.owner ? '<small class="good">Хозяин</small>' : ""} ${p.bot ? '<small class="good">БОТ</small>' : ""} ${!p.online ? "○" : p.ready ? '<b class="good">✓</b>' : ""}${remove ? control("×", "remove", p.i) : s.game || s.phase === "lobby" ? "" : " · " + p.score}</div>`,
      )
      .join("") +
    "</div>"
  );
}
function icon(i) {
  return `<svg viewBox="0 0 160 160" aria-hidden="true"><g stroke="#171421" stroke-width="5" stroke-linejoin="round">${i ? '<path fill="#9cdfff" d="M56 24Q80 52 104 24L155 47 137 90 116 81 116 148 44 148 44 81 23 90 5 47Z"/>' : '<path fill="#d3fc51" d="M80 5 94 33 126 13 123 49 157 55 130 81 154 111 117 112 121 150 88 130 65 157 55 125 20 141 32 102 3 92 30 68 10 39 48 42 46 8 68 30Z"/>'}<path fill="#171421" d="M56 82 Q80 94 105 74 Q89 130 56 82Z"/><path d="M62 59v9m27-12v9" stroke-width="10" stroke-linecap="round"/></g></svg>`;
}
async function copyInvite(index = ip) {
  const url = links[index]?.url || links[0]?.url;
  if (!url) return;
  try {
    await navigator.clipboard.writeText(url);
    $("copyInvite").textContent = "Ссылка скопирована ✓";
  } catch {
    prompt("Скопируйте приглашение", url);
  }
}
function setNetTab(tab) {
  netTab = tab;
  if (s?.mode === "online") {
    const idx = links.findIndex((l) => Boolean(l.online) === (tab === "online"));
    if (idx >= 0) ip = idx;
  }
  render();
}
function openCloudRoom(e) {
  if (e) e.preventDefault();
  const input = $("cloudUrlInput");
  let raw = (input ? input.value : localStorage.dimCloudUrl || s?.cloudUrl || "").trim();
  if (!raw) {
    if ($("modeHint"))
      $("modeHint").textContent = "Вставьте адрес вашего сервера (например, https://dimbox.onrender.com)";
    return;
  }
  if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
  try {
    const target = new URL(raw).origin;
    localStorage.dimCloudUrl = target;
    location.href = target + "/";
  } catch {
    if ($("modeHint")) $("modeHint").textContent = "Некорректный адрес сервера";
  }
}
function openLocalRoom() {
  const cloudParam =
    location.protocol === "https:"
      ? "/?cloud=" + encodeURIComponent(location.origin)
      : "/";
  location.href = "http://127.0.0.1:3000" + cloudParam;
}
function supplyText() {
  if (!s?.supply) return "";
  const { count, ready, options, limit } = s.supply;
  const art = s.phase === "paint";
  const label = art ? "Принтов" : "Разных слоганов";
  if (!ready && s.duration === 30)
    return art ? "Ещё 30 секунд! Добавьте рисунки от разных игроков."
      : "Ещё 30 секунд! Добавьте разные слоганы от нескольких игроков.";
  const stock = label + " в запасе: " + count;
  if (!ready) return stock + " · нужно ещё";
  return stock + " · выбор для всех: " + options + "/" + limit;
}
function useReserve() {
  if (s.phase === "lines" && phrases().length) return send(phrases());
  if (s.phase === "paint" && (s.completed || hasInk($("pad")))) return finishPaint();
  act("reserve");
}
function reserveButton() {
  return s.supply?.reserve ? button("Взять из запаса", "useReserve()", "wide") : "";
}
function stageProgress() {
  if (!s?.round || s.phase === "end") return null;
  if (!s.game) {
    const total = s.personal ? 4 : 3;
    const cur = s.round === 1 ? 1 : s.round === 2 ? (s.special ? 3 : 2) : total;
    const rem = total - cur;
    const stageName =
      s.round === 1
        ? "Сет 1"
        : s.round === 2
          ? s.special
            ? "Про своих"
            : "Сет 2"
          : "Финал";
    const sub =
      s.phase === "write"
        ? "ответы"
        : ["reveal", "vote", "result"].includes(s.phase) && s.total > 1
          ? "дуэль " + (s.index + 1) + "/" + s.total
          : s.phase === "scores"
            ? "счёт"
            : s.phase === "drum"
              ? "итоги"
              : "";
    const remText =
      rem > 0
        ? "осталось " + rem
        : s.phase === "drum"
          ? "итоги"
          : "последний этап";
    const subFrac =
      s.total > 1 && s.index != null ? (s.index + 1) / (s.total * 2) : 0.25;
    return {
      label: `Этап ${cur}/${total} · ${stageName}${sub ? " · " + sub : ""} · ${remText}`,
      pct: Math.min(100, Math.max(8, Math.round(((cur - 0.5 + subFrac) / total) * 100))),
    };
  }
  if (s.phase === "intro") return { label: "Правила · две серии и финал", pct: 5 };
  if (s.phase === "drum") return { label: "Итоги", pct: 99 };
  const fight = s.duel ? "Бой " + (s.index + 1) + "/" + s.total : "";
  const part = { paint: "Рисуем", lines: "Слоганы", make: "Сборка", qualifier: "Лучшие работы" };
  const progress = { paint: 4, lines: 12, make: 18, qualifier: 39 };
  const step = (s.index + 1 || 0) / (s.total || 1);
  return {
    label: s.stage.title + " · " + (part[s.phase] || fight),
    pct: Math.round(s.finalShow ? 85 + step * 12 :
      5 + (s.round - 1) * 40 + (progress[s.phase] || 20 + step * 17)),
  };
}
function ticketBody(activeTab) {
  if (s.mode === "local" && activeTab === "online") {
    const saved = localStorage.dimCloudUrl || s.cloudUrl || "";
    return `<p>Игра через интернет (Render / облако)</p>
      <form onsubmit="openCloudRoom(event)">
        <input id="cloudUrlInput" type="url" value="${esc(saved)}" placeholder="https://dimbox.onrender.com" autocomplete="url">
        <button class="primary wide">Открыть онлайн-комнату →</button>
      </form>
      <p id="modeHint" class="modeNote">Укажите ссылку на ваш сервер Render один раз — она сохранится в браузере.</p>`;
  }
  if (s.mode === "cloud" && activeTab === "local") {
    return `<p>Локальная игра по Wi-Fi — все подключаются к одному компьютеру без интернета.</p>
      <button class="primary wide" onclick="openLocalRoom()">Перейти на локальный сервер →</button>
      <p class="modeNote">Сначала запустите <code>Start.command</code> (Mac) или <code>Start.cmd</code> (Windows) на компьютере, затем нажмите кнопку выше.</p>`;
  }
  const filtered =
    s.mode === "online"
      ? links
          .map((l, i) => ({ l, i }))
          .filter(({ l }) => Boolean(l.online) === (activeTab === "online"))
      : links.map((l, i) => ({ l, i }));
  const current = filtered.find((x) => x.i === ip) || filtered[0];
  const link = current?.l;
  return `<p>${
    !link
      ? admin || watch || activeTab === "online"
        ? "Восстанавливаем онлайн-ссылку… Новый QR появится здесь."
        : "Готовим приглашение…"
      : link.online
        ? "Сканируй QR или скопируй приглашение"
        : "Подключись к тому же Wi-Fi<br>и наведи камеру на QR-код"
  }</p>
  ${
    link
      ? '<img alt="Вход в комнату" src="' +
        link.qr +
        '">' +
        (link.online
          ? '<button id="copyInvite" class="primary wide" onclick="copyInvite(' +
            current.i +
            ')">Скопировать приглашение</button>'
          : "<p>" + esc(link.url) + "</p>")
      : ""
  }
  ${
    filtered.length > 1
      ? '<select aria-label="Сеть" onchange="ip=+this.value;render()">' +
        filtered
          .map(
            ({ l, i }) =>
              '<option value="' +
              i +
              '" ' +
              (i === current.i ? "selected" : "") +
              ">" +
              esc(l.label || new URL(l.url).hostname) +
              "</option>",
          )
          .join("") +
        "</select>"
      : ""
  }
  ${link?.url.includes("127.0.0.1") ? "<p>Подключите компьютер к сети и перезапустите сервер</p>" : ""}`;
}
function lobby() {
  const activeTab = netTab || (s.mode === "local" ? "local" : "online"),
    ok = s.players.length >= 3 && s.players.every((p) => p.online);
  return `<div class="grid"><section class="box"><div class="row"><small>01　Выберите игру</small></div>
 <div class="cards">${games.map((g, i) => control(icon(i) + "<small>" + (i ? "15–25 мин" : s.personal ? "15–25 мин" : "10–18 мин") + "</small><strong>" + g.toUpperCase() + "</strong><em>" + (i ? "Рисунки и слоганы" : "Дуэли шуток") + "</em>", "game", i, "card " + (s.game === i ? "chosen" : ""))).join("")}</div>
 ${s.game ? '<p>Две серии, по одной футболке с каждого за серию. Победитель остаётся на ринге. Чемпионы и рекордсмены встречаются в финале.</p><p class="muted">Сохраните любимые футболки и принты после финала.</p>' : '<p>Градус юмора</p><div class="actions">' + stages.map((t, i) => control(t, "level", i, s.level === i ? "on" : "")).join("") + '</div><p class="muted" style="margin-top:12px">' + ["Анекдоты категории Б и лёгкие намёки", "Свидания, вечеринки и шутки на грани", "Чёрный юмор и откровенные темы · 18+"][s.level] + "</p>" + personalSwitch()}
 <div class="sep"></div><div class="row"><h3 style="margin:0 auto 0 0">В игре · ${s.players.length}/8</h3>${control("+ Бот", "bot", 0, "on", s.players.length >= 8 || s.players.filter((p) => p.bot).length >= 7)}</div>${people(true)}
 ${control(ok ? "Начать игру　→" : s.players.length < 3 ? "Ждём ещё " + (3 - s.players.length) : "Ждём подключения", "start", 0, "primary wide", !ok)}</section>
 <section class="box ticket">${!watch ? `<div class="modeSwitch" role="tablist" aria-label="Режим подключения"><button class="${activeTab === "local" ? "on" : ""}" onclick="setNetTab('local')">Локально · Wi-Fi</button><button class="${activeTab === "online" ? "on" : ""}" onclick="setNetTab('online')">Онлайн</button></div>` : ""}<span class="tag">Комната　${s.room}</span><h2>Залетай в игру!</h2>${ticketBody(activeTab)}</section></div>`;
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
    ? s.stage?.title || "Показ"
    : s.round === 3
      ? "Финал"
      : s.special
        ? "Про своих"
        : "Сет " + s.round) +
  "</span>";
const prompts = {
  write: "Придумайте ответы",
  paint: "Нарисуйте принты",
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
    (s.supply && s.done
      ? '<p class="muted" id="supplyHint">' + esc(supplyText()) + '</p>' +
        (!s.canAdd ? "" :
          button(s.phase === "paint" ? "Ещё рисунок" : "Дополнить слоганы", "act('more')", "primary"))
      : "") +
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
      : '<p class="muted" id="supplyHint">' +
        (supplyText() || "Пиши сколько успеешь — в игру пойдут только ваши слоганы.") +
        '</p><p class="muted" id="lineCounter"></p>') +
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
    '<button class="primary wide">Отправить</button></form>' + reserveButton()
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
  const d = s.duel[s.winner];
  return `<div class="verdict">${faceOff(true)}<section class="reveal from${s.winner}">
 <div class="laurels"><small>${(d.route || "Победа") + (s.resolution ? " · " + s.resolution : "")}</small></div>
 <div class="victoryPair"><canvas class="shirt" id="heroShirt"></canvas>
 <div class="designer"><small>Автор сборки</small><h2>${name(d.author)}</h2>${contestant(s.players[d.author])}</div></div>
 <div class="quickComment">${presenter()}<p>${subtitleWords()}</p></div></section></div>`;
}
function ringTag(d, i) {
  let label = "";
  if (d.ticket) {
    const t = d.ticket;
    label = (t.champion ? "Чемпион" : "Рекорд ×" + t.wins) + " · серия " + t.block;
  }
  if (i === 0 && s.index > 0)
    label = (label ? label + " · " : "") + "Побед подряд: " + s.streak;
  return label ? `<b class="ringTag">${label}</b>` : "";
}
function slot(d, i, result) {
  const lost = result && i !== s.winner;
  const badges = result
    ? d.voters
        .map(
          (v, j) =>
            `<b style="--ink:${colors[v]};--delay:${j * 55}ms">${name(v)}</b>`,
        )
        .join("")
    : "";
  return `<article class="look ${result ? (lost ? "cut" : "survivor") : ""}">${result ? "" : ringTag(d, i)}<canvas class="shirt" id="shirt${i}"></canvas>${lost ? `<canvas class="shirt scrap" data-copy="${i}"></canvas><em></em>` : ""}${result ? `<div class="pins">${badges}</div><strong class="stamp">${lost ? "В галерею" : "★ Победа"} · ${d.count}</strong>` : ""}</article>`;
}
function faceOff(result = false) {
  return `<section class="matchup"><div class="duelBar">${title()}<h3>Бой ${s.index + 1} / ${s.total}</h3><span id="ballots">${result ? "Голоса раскрыты" : ballotText()}</span></div><div class="match ${s.duel.length === 3 ? "triple" : ""}">${s.duel.map((d, i) => slot(d, i, result)).join("")}<i>VS</i></div></section>`;
}
function battle() {
  const result = s.phase === "result";
  if (s.game && host) return result ? runway() : faceOff();
  if (!s.game) return comedyStage();

  const block = !host && (result || s.done);
  return (
    `<div class="choiceLine"><strong>${esc(s.stage.title)}</strong><span>${result ? s.resolution || s.duel[s.winner].route || "Результаты" : s.done ? "Голос принят" : s.mine.some(Boolean) ? "Можно за свою" : "Выбери фаворита"}</span></div><div class="answers">` +
    s.duel
      .map((d, i) => {
        const body =
          (result ? "" : ringTag(d, i)) +
          (d.shirt
            ? '<canvas class="shirt" id="shirt' + i + '"></canvas>'
            : esc(d.text)) +
          (result
            ? "<small>" +
              (i === s.winner ? "★ " : "") +
              name(d.author) +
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
    (s.game ? (host ? "<h2>Награды</h2>" : "<h2>Итоговый счёт</h2>") : "") +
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
  if (s.phase === "join") {
    html =
      '<section class="box"><span class="tag">' +
      games[s.game] +
      " · " +
      (s.game ? "3–8 игроков" : stages[s.level]) +
      '</span><h1>Твоё прозвище?</h1><form onsubmit="enter(event)"><input id="nick" required maxlength="16" placeholder="Например, Граф Хруст"><button class="primary wide">Войти　→</button></form><p id="error"></p></section>';
    if (s.phase === "join" && invite)
      html += button(
        "Открыть общий экран",
        "location.hash+='&watch=1';location.reload()",
        "wide",
      );
  } else if (s.phase === "locked")
    html =
      "<h2>Игра уже идёт</h2>Заходи в следующую партию" +
      (invite
        ? button(
            "Открыть общий экран",
            "location.hash+='&watch=1';location.reload()",
            "wide",
          )
        : "");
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
  else if (s.phase === "qualifier") html = qualifier();
  else if (s.phase === "reveal") html = comedyStage();
  else if (s.phase === "end")
    html =
      s.game && host
        ? `<div class="finalStage">${awardsShow()}<section class="halfScore"><h2>Итоговый счёт</h2>${shirtStandings()}</section></div>` +
          finish()
        : awardsShow() + finish();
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
  document.body.classList.toggle(
    "shirtVote",
    !host && !!s.game && ["vote", "result"].includes(s.phase),
  );
  if (!host && !s.game && s.phase === "result") {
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
  if ($("heroShirt")) {
    drawShirt($("heroShirt"), s.duel[s.winner].shirt);
    document
      .querySelectorAll("[data-copy]")
      .forEach((el) => drawShirt(el, s.duel[el.dataset.copy].shirt));
  }
  if ($("pad")) setupPad();
  if (!host && !s.done && s.phase === "lines" && s.savedLines?.length) {
    moreFields(s.savedLines.length + 1);
    document.querySelectorAll(".writing input").forEach((el, i) => {
      el.value = s.savedLines[i] || "";
    });
  }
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
  lightStage(s);
  const playing = !!s.round && s.phase !== "end";
  $("status").innerHTML = host
    ? "●　" + (playing ? "В эфире" : "DIMBOX LIVE")
    : s.me != null
      ? name(s.me)
      : "● Онлайн";
  const stepEl = $("step");
  if (stepEl) {
    const progress = playing ? stageProgress() : null;
    stepEl.hidden = !progress;
    if (progress)
      stepEl.innerHTML = `<span>${esc(progress.label)}</span><i style="width:${progress.pct}%"></i>`;
  }
  $("tools").innerHTML =
    (playing ? '<span id="clock">' + s.left + "</span> " : "") +
    (s.owner && playing ? control("Ⅱ Пауза", "pause", 0) : "") +
    (host && !watch && playing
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
      ((host && !watch) || s.owner
        ? (s.players.some((p) => !p.online)
            ? s.players.filter((p) => p.online).length >= 2
              ? control("Играть без выбывших", "skip", 0, "primary")
              : ""
            : control("Продолжить", "pause", 0, "primary")) +
          button("В лобби", "if(confirm('Завершить партию?'))act('lobby')")
        : "");
  const key = [s.room, s.phase, s.seq, s.me, s.done, s.completed].join("/");
  if (playing) updateMeter(s.left);
  if ($("supplyHint")) $("supplyHint").textContent = supplyText();
  if ($("supplyTotal")) $("supplyTotal").textContent = supplyText();
  if ($("pad") && !s.paused) {
    document
      .querySelectorAll("#stage .paintActions button")
      .forEach((b) => (b.disabled = false));
  }
  if (key === last && s.phase === "reveal") {
    revealLines();
    return;
  }
  if (key === last && host && s.phase !== "lobby") {
    if (s.ballots && $("ballots")) $("ballots").textContent = ballotText();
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
      const stage = $("stage");
      stage.getAnimations().forEach(a => a.cancel());
      if (last && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const continuous = host && ["result", "vote"].includes(s.phase);
        if (!continuous) stage.animate([
          { opacity: 0, transform: host ? "translateY(16px) scale(.986)" : "translateY(6px)" },
          { opacity: 1, transform: "none" },
        ], { duration: host ? 460 : 180, easing: "cubic-bezier(.16,.78,.26,1)" });
      }
    }
    render();
    last = key;
  }
}
let disconnectTimer;
socket.on("connect", () => {
  clearTimeout(disconnectTimer);
  disconnectTimer = null;
});
socket.on("state", (v) => {
  clearTimeout(disconnectTimer);
  disconnectTimer = null;
  s = v;
  update();
  syncReactions();
});
socket.on("links", (v) => {
  const wasOnline = links[ip]?.online;
  links = v;
  if (ip >= links.length || (!wasOnline && links[0]?.online)) ip = 0;
  if (s?.phase === "lobby") render();
});
socket.on("tick", (t) => {
  if ($("clock")) $("clock").textContent = t;
  if (t === 1 && !host && s.phase === "lines" && !s.done && !s.paused) {
    const values = phrases();
    if (values.length) send(values);
  }
  if (t === 1 && $("pad") && !s.paused) finishPaint(true);
  if (host) sound.tick(t);
  updateMeter(t);
});
socket.on("connect_error", (err) => {
  if (err.message === "invite") {
    clearTimeout(disconnectTimer);
    $("veil").hidden = false;
    $("veil").innerHTML =
      "<h2>Нужно приглашение</h2><p>Открой полную ссылку от ведущего или отсканируй QR-код.</p>";
  }
});
socket.on("disconnect", () => {
  $("status").textContent = "○ Переподключение…";
  clearTimeout(disconnectTimer);
  disconnectTimer = setTimeout(() => {
    if (socket.connected) return;
    if (host) sound.stop();
    $("veil").hidden = false;
    $("veil").innerHTML = "<h2>Восстанавливаем связь…</h2>";
  }, 2500);
});
let strokes = [],
  drag = false;
function palette(list, fn, withRainbow = false) {
  const custom = withRainbow && pen && !list.includes(pen);
  return (
    '<div class="palette">' +
    list
      .map(
        (c, i) =>
          '<button aria-label="Цвет ' +
          (i + 1) +
          '" style="background:' +
          c +
          '" class="swatch' +
          (withRainbow && pen === c ? " selected" : "") +
          '" onclick="' +
          fn +
          "(" +
          i +
          ',this)"></button>',
      )
      .join("") +
    (withRainbow
      ? `<label class="swatch rainbow${custom ? " selected" : ""}" id="customSwatch" style="--picked:${esc(pen || "#ef355a")}" title="Свой цвет" aria-label="Свой цвет"><input type="color" id="customColor" value="${esc(pen || "#ef355a")}" oninput="pickCustom(this.value)"></label>`
      : "") +
    "</div>"
  );
}
const inks = [
  "#171421",
  "#7c7891",
  "#ffffff",
  "#ef355a",
  "#ff75b5",
  "#ff8c2e",
  "#ffd423",
  "#7be038",
  "#03ac70",
  "#18c4d8",
  "#168ef9",
  "#6a45f7",
  "#8b512c",
  "#f5c29b",
];
function setTool(next) {
  tool = next;
  if (next !== "eraser") lastDrawTool = next;
  document
    .querySelectorAll(".drawTools button")
    .forEach((b) => b.classList.toggle("on", b.dataset.tool === tool));
}
function ink(i, b) {
  pen = inks[i];
  if (tool === "eraser") setTool(lastDrawTool);
  document
    .querySelectorAll(".palette .swatch")
    .forEach((t) => t.classList.remove("selected"));
  b.classList.add("selected");
}
function pickCustom(value) {
  pen = value;
  if (tool === "eraser") setTool(lastDrawTool);
  document
    .querySelectorAll(".palette .swatch")
    .forEach((t) => t.classList.remove("selected"));
  const sw = $("customSwatch");
  if (sw) {
    sw.classList.add("selected");
    sw.style.setProperty("--picked", value);
  }
}
function paint() {
  strokes = [];
  if (!pen) pen = inks[0];
  if (tool === "eraser") tool = lastDrawTool || "brush";
  const toolBtns = [
    ["brush", "✎", "Кисть"],
    ["fill", "💧", "Заливка"],
    ["rect", "□", "Квадрат"],
    ["circle", "○", "Круг"],
    ["triangle", "△", "Треугольник"],
    ["eraser", "⌫", "Ластик"],
  ]
    .map(
      ([id, sym, label]) =>
        `<button data-tool="${id}" aria-label="${label}" title="${label}" class="${tool === id ? "on" : ""}" onclick="setTool('${id}')">${sym}</button>`,
    )
    .join("");
  return (
    title() +
    `<h2>Принт <span id="num">${s.completed + 1}</span> / ${s.maxArt}</h2>` +
    `<p class="muted" id="supplyHint">${esc(supplyText())}</p>` +
    '<canvas width="420" height="420" id="pad"></canvas>' +
    palette(inks, "ink", true) +
    `<div class="drawTools">${toolBtns}</div>` +
    '<div class="actions">' +
    button("↶ Назад", "undo()") +
    button("Очистить", "clearPad()") +
    '</div><input aria-label="Размер кисти" type="range" min="3" max="40" value="10" id="size"><div class="actions paintActions">' +
    (s.completed + 1 < (s.maxArt || 18)
      ? button("Сохранить и рисовать ещё →", "commit()", "primary")
      : "") +
    button("Закончить ✓", "finishPaint()", s.completed + 1 >= (s.maxArt || 18) ? "primary" : "") +
    '</div><p id="hint"></p>' + reserveButton()
  );
}
function hasInk(pad) {
  return (
    !!pad &&
    pad
      .getContext("2d")
      .getImageData(0, 0, 420, 420)
      .data.some((x, i) => i % 4 === 3 && x > 0)
  );
}
function clearPad() {
  const pad = $("pad");
  if (!pad || !hasInk(pad)) return;
  const ctx = pad.getContext("2d");
  strokes.push(ctx.getImageData(0, 0, 420, 420));
  if (strokes.length > 20) strokes.shift();
  ctx.clearRect(0, 0, 420, 420);
  persistDraft();
}
function undo() {
  if (strokes.length) {
    $("pad").getContext("2d").putImageData(strokes.pop(), 0, 0);
    persistDraft();
  }
}
function parseHex(hex) {
  const v = parseInt((hex || "#171421").slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
function floodFill(ctx, sx, sy, hex) {
  const W = 420,
    H = 420;
  const x0 = Math.max(0, Math.min(W - 1, Math.floor(sx)));
  const y0 = Math.max(0, Math.min(H - 1, Math.floor(sy)));
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  const [fr, fg, fb] = parseHex(hex);
  const base = (y0 * W + x0) * 4;
  const tr = d[base],
    tg = d[base + 1],
    tb = d[base + 2],
    ta = d[base + 3];
  const emptyTarget = ta < 16;
  if (
    !emptyTarget &&
    ta >= 240 &&
    Math.abs(tr - fr) + Math.abs(tg - fg) + Math.abs(tb - fb) <= 6
  )
    return false;
  const visited = new Uint8Array(W * H);
  const queue = new Int32Array(W * H);
  let head = 0,
    tail = 0;
  const start = y0 * W + x0;
  visited[start] = 1;
  queue[tail++] = start;
  while (head < tail) {
    const idx = queue[head++];
    const off = idx * 4;
    const da = d[off + 3];
    if (emptyTarget) {
      if (da >= 200) continue;
      if (da > 0) {
        const a = da / 255;
        d[off] = Math.round(d[off] * a + fr * (1 - a));
        d[off + 1] = Math.round(d[off + 1] * a + fg * (1 - a));
        d[off + 2] = Math.round(d[off + 2] * a + fb * (1 - a));
      } else {
        d[off] = fr;
        d[off + 1] = fg;
        d[off + 2] = fb;
      }
      d[off + 3] = 255;
      if (da >= 80) continue;
    } else {
      if (
        Math.abs(d[off] - tr) +
          Math.abs(d[off + 1] - tg) +
          Math.abs(d[off + 2] - tb) +
          Math.abs(da - ta) >
        72
      )
        continue;
      d[off] = fr;
      d[off + 1] = fg;
      d[off + 2] = fb;
      d[off + 3] = 255;
    }
    const x = idx % W;
    if (x > 0 && !visited[idx - 1]) {
      visited[idx - 1] = 1;
      queue[tail++] = idx - 1;
    }
    if (x < W - 1 && !visited[idx + 1]) {
      visited[idx + 1] = 1;
      queue[tail++] = idx + 1;
    }
    if (idx >= W && !visited[idx - W]) {
      visited[idx - W] = 1;
      queue[tail++] = idx - W;
    }
    if (idx + W < W * H && !visited[idx + W]) {
      visited[idx + W] = 1;
      queue[tail++] = idx + W;
    }
  }
  ctx.putImageData(img, 0, 0);
  return true;
}
function drawShape(ctx, kind, x0, y0, x1, y1) {
  ctx.globalCompositeOperation = "source-over";
  ctx.strokeStyle = pen;
  ctx.lineWidth = +$("size").value;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (kind === "rect") {
    ctx.rect(x0, y0, x1 - x0, y1 - y0);
  } else if (kind === "circle") {
    ctx.ellipse(
      (x0 + x1) / 2,
      (y0 + y1) / 2,
      Math.abs(x1 - x0) / 2,
      Math.abs(y1 - y0) / 2,
      0,
      0,
      Math.PI * 2,
    );
  } else if (kind === "triangle") {
    ctx.moveTo((x0 + x1) / 2, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x0, y1);
    ctx.closePath();
  }
  ctx.stroke();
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
  let prev, origin, snap, moved;
  pad.onpointerdown = (e) => {
    if (!e.isPrimary) return;
    e.preventDefault();
    const p = point(e);
    if (tool === "fill") {
      const before = ctx.getImageData(0, 0, 420, 420);
      if (floodFill(ctx, p[0], p[1], pen)) {
        strokes.push(before);
        if (strokes.length > 20) strokes.shift();
        persistDraft();
      }
      return;
    }
    pad.setPointerCapture(e.pointerId);
    drag = true;
    moved = false;
    snap = ctx.getImageData(0, 0, 420, 420);
    strokes.push(snap);
    if (strokes.length > 20) strokes.shift();
    origin = prev = p;
    if (tool === "brush" || tool === "eraser") {
      ctx.globalCompositeOperation =
        tool === "eraser" ? "destination-out" : "source-over";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = +$("size").value;
      ctx.strokeStyle = tool === "eraser" ? "#000" : pen;
      pad.onpointermove(e);
    }
  };
  pad.onpointermove = (e) => {
    if (!drag || !e.isPrimary) return;
    const p = point(e);
    if (tool === "brush" || tool === "eraser") {
      ctx.beginPath();
      ctx.moveTo(...prev);
      prev = p;
      ctx.lineTo(...prev);
      ctx.stroke();
      moved = true;
    } else if (["rect", "circle", "triangle"].includes(tool)) {
      if (Math.hypot(p[0] - origin[0], p[1] - origin[1]) >= 2) moved = true;
      ctx.putImageData(snap, 0, 0);
      drawShape(ctx, tool, origin[0], origin[1], p[0], p[1]);
    }
  };
  pad.onlostpointercapture = () => {
    if (!drag) return;
    drag = false;
    if (!moved && ["rect", "circle", "triangle"].includes(tool)) {
      strokes.pop();
      return;
    }
    persistDraft();
  };
}
function lockPaintButtons() {
  document
    .querySelectorAll("#stage .paintActions button")
    .forEach((b) => (b.disabled = true));
}
function commit() {
  const pad = $("pad");
  if (!hasInk(pad)) {
    if ($("hint")) $("hint").textContent = "Нарисуй что-нибудь";
    return;
  }
  const btn = document.querySelector("#stage .paintActions .primary");
  if (btn?.disabled || s.paused || !socket.connected) return;
  lockPaintButtons();
  act("sketch", pad.toDataURL());
}
function finishPaint(auto = false) {
  const pad = $("pad");
  const drawn = hasInk(pad);
  if (!drawn && !s.completed) {
    if (!auto && $("hint")) $("hint").textContent = "Нарисуй хотя бы один принт";
    return;
  }
  if (s.paused || !socket.connected) return;
  lockPaintButtons();
  act("finishPaint", drawn ? pad.toDataURL() : null);
}
function make() {
  model = { a: 0, l: 0, c: 0, f: 0, y: 0 };
  const arrows = (key, label, n) =>
    `<div class="flip ${key}"><button aria-label="Назад · ${label}" onclick="cycle('${key}',${n},-1)" ${n < 2 ? "disabled" : ""}>‹</button><button aria-label="Вперёд · ${label}" onclick="cycle('${key}',${n},1)" ${n < 2 ? "disabled" : ""}>›</button></div>`;
  return (
    title() +
    `<section class="fitting"><small id="artCount"></small><div class="carousel"><canvas class="shirt" id="preview"></canvas>${arrows("a", "принт", s.hand.art.length)}${arrows("l", "слоган", s.hand.lines.length)}</div><small id="lineCount"></small>
  <div class="typefaces">${["КАПС", "Lobster", "Комикс"].map((label, i) => `<button data-f="${i}" onclick="model.f=${i};preview()">${label}</button>`).join("")}</div></section>` +
    palette(colors.slice(0, 6), "fabric") +
    button("На подиум →", "send(model)", "wide primary")
  );
}
function cycle(key, n, step) {
  model[key] = (model[key] + n + step) % n;
  preview();
}
function fabric(i) {
  model.c = i;
  preview();
}
function preview() {
  $("artCount").textContent = `Принт · ${model.a + 1} из ${s.hand.art.length}`;
  $("lineCount").textContent =
    `Слоган · ${model.l + 1} из ${s.hand.lines.length}`;
  document
    .querySelectorAll("[data-f]")
    .forEach((el) =>
      el.setAttribute("aria-pressed", +el.dataset.f === model.f),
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
// Measure visible ink once per decoded drawing, including off-centre sketches.
const inkBounds = new WeakMap();
function placeDrawing(ctx, img) {
  if (!inkBounds.has(img)) {
    const probe = document.createElement("canvas");
    const n = (probe.width = probe.height = 210);
    const g = probe.getContext("2d");
    g.drawImage(img, 0, 0, n, n);
    const pixels = g.getImageData(0, 0, n, n).data;
    let left = n,
      top = n,
      right = 0,
      bottom = 0;
    for (let i = 0; i < n * n; i++) {
      if (pixels[i * 4 + 3] < 8) continue;
      const x = i % n,
        y = Math.floor(i / n);
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
    }
    const size = Math.min(
      1.45 * 258,
      (258 * n) / Math.max(1, right - left + 2, bottom - top + 2),
    );
    inkBounds.set(img, [
      300 - (size * (left + right)) / (2 * n),
      269 - (size * (top + bottom)) / (2 * n),
      size,
      size,
    ]);
  }
  ctx.drawImage(img, ...inkBounds.get(img));
}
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
    // A full party has 48 canvases. Keep the high resolution for downloads.
    const scale = canvas.closest(".gallery") ? 1 : 2;
    canvas.width = print ? 640 : 600 * scale;
    canvas.height = print ? 760 : 600 * scale;
    const artwork = print ? canvas : document.createElement("canvas");
    artwork.width = 640;
    artwork.height = 760;
    const ink = artwork.getContext("2d");
    ink.scale(2, 2);
    ink.translate(-140, -134);
    placeDrawing(ink, img);
    ink.fillStyle = "#171421";
    ink.textAlign = "center";
    lettering(ink, t);
    if (!print) {
      const ctx = canvas.getContext("2d");
      ctx.scale(scale, scale);
      fabricShape(ctx, colors[t.c], artwork, t.y);
    }
  }
  if (t.f && document.fonts.status === "loading")
    document.fonts.ready.then(() => {
      if (img.naturalWidth) renderImage();
    });
  if (img.complete && img.naturalWidth) renderImage();
  else img.addEventListener("load", renderImage, { once: true });
}
async function save(i, print) {
  await document.fonts.ready;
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
  const words = (t.f === 0 ? t.text.toUpperCase() : t.text).trim().split(/\s+/);
  const family = [
    "900 SIZEpx Arial",
    "SIZEpx Lobster",
    'bold SIZEpx "Comic Sans MS", Pangolin, cursive',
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
// The same 600-unit pattern is used in the studio, on stage and for PNGs.
function fabricShape(c, color, artwork, shift) {
  const edge = "#191426";
  const shirt = new Path2D(
    "M232 31 Q298 39 369 34 L392 45 Q459 60 495 75 Q548 136 592 174 Q589 229 525 281 Q500 277 452 249 C449 344 457 446 467 539 C392 567 160 587 103 543 C133 454 136 341 133 254 Q87 278 63 282 Q20 236 8 177 Q74 129 118 80 Q146 65 210 45Z",
  );
  const fill = (d, col) => {
    c.fillStyle = col;
    c.fill(new Path2D(d));
  };
  const seam = (d, col, w = 3) => {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke(new Path2D(d));
  };
  const wash = (x, y, x1, y1, stops) => {
    const g = c.createLinearGradient(x, y, x1, y1);
    for (const [at, col] of stops) g.addColorStop(at, col);
    return g;
  };
  c.save();
  c.lineCap = c.lineJoin = "round";
  c.fillStyle = color;
  c.fill(shirt);
  c.save();
  c.clip(shirt);
  // Dropped shoulders and cuffs. Keep the high-contrast folds off the chest.
  for (let side = 0; side < 2; side++) {
    c.save();
    if (side) {
      c.translate(600, 0);
      c.scale(-1, 1);
    }
    const pit = side ? 148 : 133;
    c.translate(pit - 133, 0);
    fill(
      "M-30 158 L112 63 Q135 146 133 254 L60 310 L-30 279Z",
      wash(19, 145, 129, 213, [
        [0, "#ffffff24"],
        [0.56, "#3211330a"],
        [1, "#240e3647"],
      ]),
    );
    fill("M23 219 Q70 200 118 113 Q104 173 23 219", "#ffffff35");
    fill("M32 250 Q75 223 103 198 Q95 238 59 282Z", "#230e352a");
    fill("M72 279 Q121 247 126 165 Q135 218 133 254Z", "#210c3445");
    seam("M133 265 Q134 210 126 169 Q126 232 95 259", "#24132cc9", 3.1);
    seam("M112 79 Q126 129 126 169", "#3514393d", 2);
    c.restore();
  }
  seam("M15 172 Q26 224 69 279", "#ffffff54", 3);
  fill("M592 175 Q577 224 525 281 Q593 239 592 175", "#1f103695");
  seam("M592 175 Q577 224 525 281", edge, 3);
  // Neck opening, inner back and ribbed binding.
  fill("M224 27 C227 128 366 127 376 28Z", "#200e355a");
  fill("M231 32 Q300 43 369 34 L366 50 Q300 60 234 48Z", color);
  seam("M233 49 Q295 59 367 50", edge, 3);
  seam("M232 32 C232 119 365 123 369 34", edge, 4);
  seam("M211 44 C213 141 379 151 390 44", edge, 4);
  seam("M218 44 C221 133 375 139 383 44", "#ffffff6b", 3);
  seam("M228 40 C229 124 369 129 374 39", "#32123154", 4);
  fill("M141 169 Q188 172 253 115 Q219 167 141 169", "#ffffff45");
  fill("M202 179 Q228 167 250 129 Q247 162 202 179", "#32133619");
  fill("M390 57 Q470 67 483 92 L453 79Z", "#ffffff47");
  fill("M121 528 Q147 458 137 355 Q166 466 121 528", "#210e341b");
  fill("M445 300 Q443 429 389 505 Q447 460 445 300", "#2b143720");
  fill("M451 425 Q421 507 385 519 Q447 513 451 425", "#30143131");
  fill("M433 467 Q401 530 222 542 Q373 549 433 467", "#24113229");
  fill("M108 538 Q119 526 123 487 Q125 527 143 547Z", "#ffffff40");
  fill("M194 566 C307 568 411 523 467 539 L464 582Z", "#26102e69");
  seam("M194 566 C307 568 411 523 467 539", edge, 3);
  seam("M109 532 C168 577 371 516 465 529", "#32173150", 2);
  // Bend the whole ink layer together. Integer column edges prevent gaps.
  for (let x = 0; x < artwork.width; x += 2) {
    const u = x / artwork.width;
    const rise = 4 * Math.sin(Math.PI * u) - 3 * u;
    c.drawImage(
      artwork,
      x,
      0,
      2,
      artwork.height,
      134 + x / 2,
      135 + shift * 16 + rise,
      1,
      artwork.height / 2,
    );
  }
  c.fillStyle = wash(0, 0, 600, 0, [
    [0, "#ffffff00"],
    [0.19, "#1e103622"],
    [0.27, "#19083500"],
    [0.46, "#ffffff0c"],
    [0.66, "#ffffff00"],
    [0.74, "#2b103512"],
    [0.78, "#1e103626"],
    [1, "#ffffff00"],
  ]);
  c.fillRect(0, 0, 600, 600);
  c.restore();
  c.strokeStyle = edge;
  c.lineWidth = 5;
  c.stroke(shirt);
  c.restore();
}

function moreFields(count) {
  const form = document.querySelector("form.writing");
  if (!form) return;
  let n = form.querySelectorAll("input").length;
  while (n < Math.min(s.maxLines, count)) {
    const label = form.querySelector("label:last-of-type").cloneNode(true);
    label.firstChild.textContent = "Слоган " + ++n;
    label.querySelector("input").value = "";
    form.querySelector("button").before(label);
  }
}
function syncWriting() {
  if (s.phase === "lines") {
    if ($("lineCounter")) $("lineCounter").textContent =
      "Твои слоганы: " + phrases().length + " / " + s.maxLines;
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
let phrasesTimer;
document.addEventListener("input", (e) => {
  if (s?.phase === "lines" && e.target.name === "answer") {
    clearTimeout(phrasesTimer);
    phrasesTimer = setTimeout(() => {
      if (s?.phase === "lines" && !s.done) act("phrases", phrases());
    }, 500);
  }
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
