const cues = {
  write: ["Ручки на старт!", "Два ответа. Один шанс рассмешить зал."],
  paint: ["Время рисовать!", "Нарисуй до трёх принтов на телефоне."],
  lines: ["Нужна надпись!", "Напиши от одного до шести слоганов."],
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
<g class="blink" fill="#c6ff74" stroke="none"><rect x="84" y="87" width="15" height="28" rx="8"/><rect x="141" y="87" width="15" height="28" rx="8"/></g>
<path class="mouth" d="M101 125Q120 151 139 125Z" fill="#fc8ba4" stroke="#fc8ba4" stroke-width="4"/></g></svg>`;
}
function winnerIds() {
  const max = Math.max(...s.players.map((p) => p.score));
  return s.game
    ? [s.gallery[0].author]
    : s.players.filter((p) => p.score === max).map((p) => p.i);
}
function contestant(p, champ = false) {
  const gain =
    s.phase === "result"
      ? s.duel.reduce((n, d) => n + (d.author === p.i ? d.points : 0), 0)
      : 0;
  const win =
    champ || (s.phase === "result" && s.duel[s.winner]?.author === p.i);
  return `<div class="contestant ${win ? "cheer" : p.ready && s.phase !== "lobby" ? "lockedIn" : ""}" style="--team:${colors[p.i]};--lag:-${p.i * 0.31}s">
 <div class="puppet"><div class="arm left"></div><div class="arm right"></div>
 ${p.outfit ? `<canvas class="worn" data-player="${p.i}"></canvas>` : '<div class="jersey">✦</div>'}
 <div class="monitor">${p.avatar ? '<img alt="" src="' + p.avatar + '">' : "<span>" + esc(faces[p.i]) + "</span>"}</div></div>
 <div class="desk"><div><span class="readyLamp" ${p.ready ? "" : "hidden"}>✓ </span>${name(p.i)}</div><b data-total="${p.score}" data-add="${gain}">${s.phase === "lobby" ? (p.bot ? "БОТ" : p.owner ? "ХОЗЯИН" : "В ИГРЕ") : p.score - gain}</b></div>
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
  return `<section class="ceremony">${confetti()}<small>★　${champions.length > 1 ? "Делят победу" : "Победитель"}　★</small><h1>${champions.map(name).join(" и ")}</h1>${
    host
      ? cast(
          champions.map((i) => s.players[i]),
          true,
        )
      : ""
  }</section>`;
}
function interlude() {
  const info = s.game
    ? [
        "Собери хит из чужих идей",
        "Новые принты и слоганы",
        "Две лучшие футболки выходят на подиум",
      ]
    : [
        "100 очков за голос",
        "Удваиваем очки за голос",
        "Один вопрос на всех · 300 очков за голос",
      ];
  const [title, subtitle] =
    s.phase === "intro"
      ? [s.round === 3 ? "Финал!" : "Раунд " + s.round, info[s.round - 1]]
      : cues[s.phase];
  const finalists =
    s.phase === "scores"
      ? [...s.players].sort((a, b) => b.score - a.score)
      : [];
  return `<section class="announce"><small>${games[s.game]}　•　DIMBOX</small><h1>${title}</h1><p>${subtitle}</p>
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
  document.body.dataset.scene = phase;
  if (phase === "lobby")
    return (
      '<div class="marquee">' +
      presenter() +
      "<div><small>Ведущий · Бип</small><h2>Кто сегодня в игре?</h2></div></div>" +
      html
    );
  if (phase === "end") return html;
  if (cues[phase] && !["intro", "drum", "scores"].includes(phase)) {
    let [heading, detail] = cues[phase];
    if (phase === "write" && s.round === 3)
      detail = "Один ответ. Рассмеши всех!";
    html = `<section class="announce"><small>${games[s.game]}　/　${s.round === 3 ? "Финал" : "Раунд " + s.round}</small><h1>${heading}</h1><p>${detail}</p><strong id="readyTotal">${readyText()}</strong></section>`;
  }
  const scene = ["vote", "result"].includes(phase);
  return `<div class="meter"><div id="progress"></div></div><div class="set ${scene ? "duels" : ""}">${scene ? "" : presenter()}<div class="display">${html}</div></div>${["scores", "drum"].includes(phase) ? "" : cast()}`;
}
function updateMeter(t) {
  $("clock")?.classList.toggle("urgent", t <= 5 && lengths[s.phase] >= 20);
  if (!$("progress")) return;
  $("progress").style.width =
    Math.min(
      100,
      (t * 100) /
        (s.phase === "write" && s.round === 3 ? 50 : lengths[s.phase]),
    ) + "%";
  $("progress").classList.toggle("urgent", t <= 5 && lengths[s.phase] >= 20);
}
function mountShow() {
  if (!host) return;
  updateMeter(s.left);
  document
    .querySelectorAll(".worn")
    .forEach((el) => drawShirt(el, s.players[el.dataset.player].outfit));
  document.querySelectorAll("[data-total]").forEach((el) => {
    const add = Number(el.dataset.add);
    if (!add) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.textContent = el.dataset.total;
      return;
    }
    let start = performance.now() + 400;
    function count(t) {
      if (!el.isConnected) return;
      const k = Math.max(0, 1 - (t - start) / 1150);
      el.textContent = el.dataset.total - Math.round(add * Math.min(1, k) ** 3);
      if (k > 0) requestAnimationFrame(count);
    }
    requestAnimationFrame(count);
  });
}
function photoControls() {
  const a = s.players[s.me].avatar;
  return `<div class="profile"><div class="monitor">${a ? '<img alt="Аватар" src="' + a + '">' : esc(faces[s.me])}</div><div>${button(a ? "Изменить фото" : "Сделать аватар", "openCamera()")}${a ? button("Убрать", "act('avatar',null)") : ""}</div></div>`;
}
let portrait;
function openCamera() {
  if ($("camera")) return;
  document.body.insertAdjacentHTML(
    "beforeend",
    `<dialog id="camera"><h2>Твоё лицо в эфире</h2>
 <canvas id="portrait" width="192" height="192"></canvas>
 <div class="actions"><label>Камера<input type="file" accept="image/*" capture="user" onchange="loadPortrait(this)"></label><label>Галерея<input type="file" accept="image/*" onchange="loadPortrait(this)"></label></div>
 <div class="filters">${["Оригинал", "Комикс", "Неон", "Ретро", "Пиксели"].map((n, i) => button(n, "applyFilter(" + i + ")")).join("")}</div>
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
  const size = i === 4 ? 24 : 192;
  c.imageSmoothingEnabled = true;
  c.drawImage(img, (w - n) / 2, (h - n) / 2, n, n, 0, 0, size, size);
  if (i === 4) {
    c.imageSmoothingEnabled = false;
    c.drawImage(canvas, 0, 0, size, size, 0, 0, 192, 192);
  }
  const pixels = c.getImageData(0, 0, 192, 192),
    a = pixels.data;
  for (let j = 0; j < a.length; j += 4) {
    const y = 0.3 * a[j] + 0.59 * a[j + 1] + 0.11 * a[j + 2];
    if (i === 1)
      for (let k = 0; k < 3; k++)
        a[j + k] = Math.round((a[j + k] * 1.35 - 45) / 65) * 65;
    if (i === 2) {
      a[j] = y * 1.35;
      a[j + 1] = Math.max(0, y * 2 - 195);
      a[j + 2] = 110 + y * 0.7;
    }
    if (i === 3) {
      a[j] = y * 1.1 + 18;
      a[j + 1] = y;
      a[j + 2] = y * 0.76 + 15;
    }
  }
  c.putImageData(pixels, 0, 0);
  document
    .querySelectorAll(".filters button")
    .forEach((el, k) => el.classList.toggle("on", i === k));
}
