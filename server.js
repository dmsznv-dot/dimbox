const fs = require("node:fs"),
  os = require("node:os"),
  http = require("node:http");
const { randomUUID: id } = require("node:crypto");
const { draw } = require("./questions");
const tournament = require("./tournament");
const bots = require("./bots");
const QR = require("qrcode");
const cloudUrl = (
  process.env.PUBLIC_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  ""
).replace(/\/+$/, "");
const cloud = Boolean(cloudUrl || process.argv.includes("--cloud"));
const onlineMod =
  cloud || process.argv.includes("--online") ? require("./online") : null;
const net = !cloud && process.argv.includes("--online") ? onlineMod : null;
const remoteMode = Boolean(cloud || net);
const access = onlineMod?.access(
  cloud
    ? {
        invite: process.env.INVITE_KEY || undefined,
        admin: process.env.ADMIN_KEY || undefined,
        openHost: !process.env.ADMIN_KEY,
      }
    : undefined,
);
let remote = cloudUrl,
  opened = false;
const probe = id();
let liveLinks = [];
const port = Number(process.env.PORT || (remoteMode ? 3100 : 3000)),
  file = remoteMode ? ".room-online.json" : process.env.SAVE || ".room.json";
const ips = Object.values(os.networkInterfaces())
  .flat()
  .filter((i) => i.family === "IPv4" && !i.internal)
  .map((i) => i.address);
ips.sort(
  (a, b) => Number(b.startsWith("192.168.")) - Number(a.startsWith("192.168.")),
);
const baseHosts = [
  "localhost",
  "127.0.0.1",
  ...ips,
  ...(cloudUrl ? [new URL(cloudUrl).hostname] : []),
];
const hosts = [...baseHosts];
const allowedHost = (req) => {
  const h = req.headers.host?.split(":")[0];
  return Boolean(h) && (hosts.includes(h) || (cloud && !cloudUrl));
};
async function buildCloudLinks(origin) {
  const url = origin + "/?join=" + s.room + "#invite=" + access.invite;
  return [
    {
      url,
      qr: await QR.toDataURL(url, { width: 360, margin: 2 }),
      online: true,
    },
  ];
}
async function buildOnlineLinks(origin) {
  const items = [];
  if (origin) {
    const url = origin + "/?join=" + s.room + "#invite=" + access.invite;
    items.push({
      url,
      qr: await QR.toDataURL(url, { width: 360, margin: 2 }),
      online: true,
      label: "Интернет · " + new URL(origin).hostname,
    });
  }
  for (const ip of ips) {
    const url =
      "http://" + ip + ":" + port + "/?join=" + s.room + "#invite=" + access.invite;
    items.push({
      url,
      qr: await QR.toDataURL(url, { width: 360, margin: 2 }),
      online: false,
      label: "Свой Wi-Fi · " + ip,
    });
  }
  return items;
}
async function publish(origin) {
  if (remote === origin && liveLinks.length) return;
  hosts.splice(baseHosts.length);
  remote = origin;
  if (origin) hosts.push(new URL(origin).hostname);
  const links = await buildOnlineLinks(origin);
  if (remote !== origin) return;
  liveLinks = links;
  for (const c of io.sockets.sockets.values())
    if (c.data.host) c.emit("links", liveLinks);
}
const server = http.createServer((req, res) => {
  const path = req.url.split("?")[0];
  if (remoteMode && path === "/room-health") {
    res.setHeader("Cache-Control", "no-store");
    return res.end(probe);
  }
  if (
    /^\/audio\/(carnival|lagoa|leblon|suvaco)\.mp3$/.test(path) &&
    allowedHost(req)
  ) {
    const stream = fs.createReadStream("public" + path);
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "public,max-age=86400");
    stream.on("error", () => res.writeHead(404).end()).pipe(res);
    return;
  }
  const type = {
    "/": "text/html",
    "/show.js": "text/javascript",
    "/music.js": "text/javascript",
    "/show.css": "text/css",
    "/app.js": "text/javascript",
    "/lobster-latin.woff2": "font/woff2",
    "/lobster-cyrillic.woff2": "font/woff2",
    "/pangolin-latin.woff2": "font/woff2",
    "/pangolin-cyrillic.woff2": "font/woff2",
    "/style.css": "text/css",
  }[path];
  if (!type || !allowedHost(req)) return res.writeHead(404).end();
  res.writeHead(200, {
    "Content-Type": type + "; charset=utf-8",
    "Cache-Control": type === "font/woff2" ? "public,max-age=86400" : "no-store",
  });
  if (
    net &&
    path === "/" &&
    remote &&
    req.headers.host === new URL(remote).hostname
  ) {
    const base = "https://dmsznv-dot.github.io/dimbox/";
    return res.end(
      fs
        .readFileSync("public/index.html", "utf8")
        .replaceAll('href="/', 'href="' + base)
        .replaceAll('src="/', 'src="' + base),
    );
  }
  res.end(
    fs.readFileSync("public/" + (path === "/" ? "index.html" : path.slice(1))),
  );
});
const io = new (require("socket.io").Server)(server, {
  maxHttpBufferSize: 5000000,
  pingInterval: remoteMode ? 10000 : 4000,
  perMessageDeflate: false,
  pingTimeout: remoteMode ? 25000 : 6000,
  allowRequest: (req, done) =>
    done(
      null,
      allowedHost(req) &&
        (!req.headers.origin ||
          req.headers.origin === "http://" + req.headers.host ||
          (remoteMode &&
            (req.headers.origin === remote ||
              (cloud &&
                req.headers.origin === "https://" + req.headers.host)))),
    ),
});
const fresh = () => ({
  room: id().slice(0, 6).toUpperCase(),
  game: 0,
  level: 0,
  players: [],
  phase: "lobby",
  used: {},
  gallery: [],
  seq: 0,
});
if (remoteMode) io.use(access.authorize);
let s =
  !remoteMode && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : fresh();
const GRACE_MS = Number(process.env.GRACE_MS ?? (remoteMode ? 10000 : 0));
const grace = new Map();
function clearGrace(key) {
  if (key != null) {
    clearTimeout(grace.get(key));
    grace.delete(key);
    return;
  }
  for (const timer of grace.values()) clearTimeout(timer);
  grace.clear();
}
const connected = (p, except = null) =>
  p.bot ||
  [...io.sockets.sockets.values()].some(
    (c) => c !== except && c.data.key === p.key,
  );
const online = (p) => connected(p) || grace.has(p.key);
const active = () => !["lobby", "end"].includes(s.phase);
const paused = () =>
  active() && (s.pause || s.players.some((p) => !online(p) && !p.skip));
const self = (c) => s.players.find((p) => p.key === c.data.key);
const owner = () => s.players.find((p) => !p.bot);
const clean = (x, n) => (typeof x === "string" ? x.trim().slice(0, n) : "");
const shuffle = (a) => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const player = (i) => s.players[i];
const ready = (p) => p.input != null || (s.phase === "vote" && !eligible(p));
const eligible = (p) =>
  s.game || s.round === 3 || !s.duel?.some((d) => d.author === p.i);
const MAX_ROUNDS = 2;
const MAX_ART = 18;
const MAX_LINES = 128;
const isFinalShow = () => Boolean(s.game && s.round > MAX_ROUNDS);
const lastFight = () => s.index === s.total - 1;
function showStage() {
  if (isFinalShow())
    return { title: lastFight() ? "Гранд-финал" : "Финальная серия" };
  return { title: "Серия " + s.round + " из 2" };
}
function poolFor(kind) {
  const reserve = kind === "art" ? s.art : s.pool;
  return [...(reserve || []), ...tournament.materials(s.players, kind, s.round)];
}
function startRing(ids) {
  s.queue = ids;
  s.total = ids.length - 1;
  s.index = 0;
  s.defender = ids[0];
  s.streak = 0;
  return vote();
}
function crown(id) {
  const champ = s.gallery.find(d => d.id === id);
  s.gallery = [champ, ...s.gallery.filter(d => d !== champ)];
  award(player(champ.author), "Дом моды");
}
function view(c) {
  const p = self(c),
    host = c.data.host;
  const {
    room,
    game,
    level,
    phase,
    seq,
    left,
    round,
    question,
    index,
    gallery,
  } = s;
  if (!host && !p)
    return { room, phase: phase === "lobby" ? "join" : "locked", level, game };
  const players = s.players.map((a) => ({
    i: a.i,
    name: a.name,
    bot: !!a.bot,
    owner: a === owner(),
    score: a.score,
    avatar: host || a === p ? a.avatar : undefined,
    outfit: host ? a.outfit : undefined,
    awards: a.awards,
    online: online(a),
    ready: phase !== "vote" && ready(a),
  }));
  const v = {
    host,
    mode: cloud ? "cloud" : net ? "online" : "local",
    cloudUrl: process.env.ONLINE_URL || cloudUrl || "",
    room,
    game,
    level,
    phase,
    seq,
    left,
    round,
    rounds: MAX_ROUNDS,
    streak: game ? s.streak || 0 : 0,
    finalShow: isFinalShow(),
    players,
    me: p?.i,
    owner: !!p && p === owner(),
    paused: !!paused(),
    manual: s.pause,
    personal: s.personal !== false,
    special: !!s.special,
    maxLines: MAX_LINES,
    maxArt: MAX_ART,
    stage: game && round ? showStage() : undefined,
    duration: s.duration,
    resolution: phase === "result" ? s.resolution : null,
    done: p && ready(p),
  };
  if (
    game &&
    s.finalists?.length &&
    ["qualifier", "scores", "end"].includes(phase)
  ) {
    if (phase === "qualifier" && round === MAX_ROUNDS)
      v.finalCount = tournament.finalQueue(s.finalists).length;
    v.finalists = s.finalists.filter(f => phase !== "qualifier" || f.block === round).map((f) => ({
      ...f,
      shirt:
        phase === "qualifier"
          ? gallery.find((d) => d.id === f.id).shirt
          : undefined,
    }));
  }
  if (phase === "write" && p) v.tasks = p.tasks.map((i) => s.questions[i]);
  if (phase === "paint" || phase === "lines") {
    if (p && phase === "paint") v.completed = p.savedArt?.length || 0;
    const kind = phase === "paint" ? "art" : "lines";
    const pool = poolFor(kind);
    const limit = tournament.choices[kind];
    const options = tournament.capacity(s.players, pool, kind, gallery, limit);
    if (p && kind === "lines" && !v.done) v.savedLines = p.savedLines;
    if (p && v.done) v.canAdd = p.input.length < (kind === "art" ? MAX_ART : MAX_LINES);
    v.supply = {
      options, limit,
      count: tournament.availableCount(pool, gallery, kind),
      ready: options > 0,
      reserve: s.round === 2 && tournament.capacity(s.players,
        kind === "art" ? s.art : s.pool, kind, gallery) > 0,
    };
  }
  if (phase === "make" && p) v.hand = p.hand;
  if (phase === "reveal") {
    v.question = question;
    v.index = index;
    v.total = s.total;
    v.shown = s.shown;
    v.duel = s.duel.map((d, i) => ({ text: i < s.shown ? d.text : null }));
  }
  if (["vote", "result"].includes(phase)) {
    Object.assign(v, {
      question,
      index,
      total: s.total,
      duel: s.duel.map(d => {
        if (phase === "result") return d;
        const entry = { text: d.text, shirt: d.shirt };
        if (isFinalShow()) {
          const f = s.finalists.find(t => t.id === d.id);
          entry.ticket = { block: f.block, champion: f.champion, wins: f.wins };
        }
        return entry;
      }),
      winner: phase === "result" ? s.winner : null,
    });
    if (p) {
      v.mine = s.duel.map((d) => d.author === p.i);
      v.choice = phase === "vote" ? p.input : p.lastVote;
    }
    if (host && phase === "vote") {
      const voters = s.players.filter(
        (a) => eligible(a) && (!a.skip || a.input != null),
      );
      v.ballots = {
        cast: voters.filter((a) => a.input != null).length,
        total: voters.length,
      };
    }
  }
  if (phase === "end") Object.assign(v, { gallery, best: s.best });
  return v;
}
function broadcast() {
  if (!remoteMode) {
    fs.writeFileSync(file + ".tmp", JSON.stringify(s), { mode: 0o600 });
    fs.renameSync(file + ".tmp", file);
  }
  for (const c of io.sockets.sockets.values()) c.emit("state", view(c));
}
function phase(name, seconds) {
  if (name === "end") clearGrace();
  s.phase = name;
  s.duration = s.left = seconds;
  s.seq++;
  for (const p of s.players) p.input = null;
}
function round() {
  if (!s.game && s.round === 2 && !s.special && s.personal !== false)
    s.special = true;
  else {
    s.special = false;
    s.round++;
  }
  s.index = 0;
  if (s.game && s.round > 1) return beginRound();
  phase("intro", s.game ? 13 : 4);
}
function beginRound() {
  if (isFinalShow()) {
    const ids = tournament.finalQueue(s.finalists);
    if (ids.length > 1) return startRing(ids);
    crown(ids[0]);
    s.duel = [];
    return phase("drum", 4);
  }
  const n = s.players.length;
  if (s.game) {
    for (const p of s.players) p.savedArt = [];
    s.streak = 0;
    return phase("paint", s.round === 1 ? 150 : 60);
  }
  s.total = s.round === 3 ? 1 : n;
  const order = shuffle(s.players);
  s.questions = Array.from({ length: s.total }, (_, i) =>
    draw(s, s.round === 3, s.special ? order[(i + 1) % n].name : null),
  );
  order.forEach((p, i) => (p.tasks = s.round === 3 ? [0] : [i, (i + 1) % n]));
  phase("write", s.round === 3 ? 65 : 105);
}
function vote() {
  if (s.game) {
    s.duel = [s.defender, s.queue[s.index + 1]].map((id) => ({
      ...s.gallery.find((d) => d.id === id),
    }));
    s.question = showStage().title;
    return phase("vote", isFinalShow() ? 22 : 16);
  }
  s.question = s.questions[s.index];
  s.duel = shuffle(s.entries[s.index]);
  s.shown = 0;
  phase("reveal", 3 + s.duel.length * (s.round === 3 ? 2 : 3));
}
function award(p, x) {
  if (!p.awards.includes(x)) p.awards.push(x);
}
function tally() {
  for (const p of s.players) p.lastVote = p.input;
  const votes = s.players.filter((p) => p.input != null);
  const grandFinal = isFinalShow();
  for (const [i, d] of s.duel.entries()) {
    const supporters = votes.filter((p) => p.input === i);
    if (s.game) d.voters = supporters.map((p) => p.i);
    d.count = supporters.length;
    d.rate = s.game ? (grandFinal ? 250 : 100) : 100 * s.round;
    d.points = d.count * d.rate;
    const p = player(d.author);
    if (
      d.count >= (s.game ? 1 : 3) &&
      d.count === s.players.filter((p) => eligible(p) && !p.skip).length
    ) {
      award(p, s.game || !s.level ? "Единогласно" : "Разъебал");
      d.bonus = s.game ? (d.count === 1 ? 50 : 100) : 200;
      d.points += d.bonus;
    }
    if (
      !s.game &&
      s.round === 3 &&
      !d.bonus &&
      d.count > s.players.length / 2
    ) {
      d.majority = true;
      d.bonus = 200;
      d.points += d.bonus;
      award(p, "Любимчик зала");
    }
    if (!s.game && d.count && d.text.split(/\s+/).length === 1)
      award(p, "Лаконичный гений");
    p.score += d.points;
  }
  const max = Math.max(...s.duel.map((d) => d.count));
  const top = s.duel.filter((d) => d.count === max);
  s.resolution = null;
  let win = top[0];
  if (s.game && top.length > 1) {
    const gap = grandFinal ? top[0].support - top[1].support : 0;
    s.resolution = gap ? "По голосам за серию" : "Ничья · жребий";
    win = gap ? (gap > 0 ? top[0] : top[1]) : shuffle(top)[0];
  }
  s.winner = win && (s.game || top.length === 1) ? s.duel.indexOf(win) : -1;
  if (s.game) {
    for (const d of s.duel) {
      const entry = s.gallery.find((g) => g.id === d.id);
      if (!grandFinal) {
        entry.support += d.count;
        entry.wins += Number(d === win);
      }
      entry.points = (entry.points || 0) + d.points;
    }
    player(win.author).outfit = win.shirt;
    s.streak = win.id === s.defender ? s.streak + 1 : 1;
    s.defender = win.id;
    if (lastFight()) {
      win.route = grandFinal ? "Чемпион" : "Победитель серии " + s.round;
      if (grandFinal) crown(win.id);
    } else {
      win.route = s.streak > 1 ? "Подряд ×" + s.streak : "Остаётся на ринге";
    }
  } else if (max) for (const d of top) s.best.push({ ...d, q: s.question });
  if (grandFinal && lastFight()) return phase("drum", 4);
  phase("result", s.game ? 4 : 6);
}
function supplyReady(kind) {
  return tournament.capacity(s.players, poolFor(kind), kind, s.gallery) > 0;
}
function extend(field) {
  for (const p of s.players) {
    if (p.input?.length) p[field] = p.input;
    p.input = null;
  }
  s.duration = s.left = 30;
}
function deal() {
  for (const p of s.players) p.hand = {};
  tournament.deal(shuffle(s.players), shuffle(s.art), s.gallery, "art");
  tournament.deal(shuffle(s.players), shuffle(s.pool), s.gallery, "lines");
  phase("make", s.round === 2 ? 45 : 60);
}
function advance() {
  const ps = s.players;
  switch (s.phase) {
    case "intro":
      return beginRound();
    case "reveal":
      return phase("vote", s.round === 3 ? 30 : 20);

    case "qualifier":
    case "scores":
      return round();
    case "drum":
      if (s.game && s.duel?.length) return phase("result", 5);
      return phase("end", 0);

    case "write":
      s.entries = s.questions.map((_, i) =>
        ps
          .filter((p) => p.tasks.includes(i))
          .map((p) => ({
            author: p.i,
            text: p.input?.[p.tasks.indexOf(i)] || "…",
          })),
      );
      return vote();
    case "paint":
      if (!supplyReady("art")) return extend("savedArt");
      s.art = poolFor("art");
      for (const p of ps) p.savedLines = [];
      return phase("lines", s.round === 1 ? 90 : 45);
    case "lines":
      if (!supplyReady("lines")) return extend("savedLines");
      s.pool = poolFor("lines");
      return deal();
    case "make": {
      const designs = shuffle(ps.map(p => ({
        author: p.i, id: s.round + "-" + p.i, block: s.round,
        support: 0, wins: 0, seed: s.seeds.pop(),
        shirt: p.input || shirt(p, { a: 0, l: 0, c: 0, f: 0, y: 0 }),
      })));
      s.gallery.push(...designs);
      return startRing(designs.map(d => d.id));
    }
    case "vote":
      return tally();
    case "result":
      if (s.game) {
        if (!lastFight()) {
          s.index++;
          return vote();
        }
        if (isFinalShow()) return phase("end", 0);
        const selected = tournament.tickets(s.gallery, s.round, s.defender);
        for (const f of selected) {
          if (f.champion) award(player(f.author), "Чемпион серии " + s.round);
          if (f.record) award(player(f.author), "Рекорд серии " + s.round);
        }
        s.finalists.push(...selected);
        return phase("qualifier", 8);
      }
      if (++s.index < s.total) return vote();
      if (!s.game && s.round < 3) {
        const beforeFinal =
          s.round === 2 && (s.special || s.personal === false);
        return beforeFinal ? phase("scores", 6) : round();
      }
      s.best.sort((a, b) => b.count - a.count);
      return phase("drum", 4);
  }
}
function shirt(p, x) {
  if (
    !x ||
    ![x.a, x.l, x.c, x.f, x.y].every(Number.isInteger) ||
    x.c < 0 ||
    x.c > 5 ||
    x.f < 0 ||
    x.f > 2 ||
    Math.abs(x.y) > 1
  )
    return;
  const art = p.hand.art[x.a],
    line = p.hand.lines[x.l];
  if (art && line)
    return {
      src: art.src,
      artId: art.artId,
      artist: art.by,
      text: line.text,
      writer: line.by,
      c: x.c,
      f: x.f,
      y: 0,
    };
}
function submit(p, x) {
  if (ready(p) || paused()) return;
  if (
    s.phase === "vote" &&
    Number.isInteger(x) &&
    s.duel[x] &&
    (!s.game && s.round === 3 ? s.duel[x].author !== p.i : eligible(p))
  )
    p.input = x;
  if (s.phase === "make") p.input = shirt(p, x);
  if (Array.isArray(x) && x.length <= (s.phase === "lines" ? MAX_LINES : MAX_ART)) {
    if (
      s.phase === "paint" &&
      x.length &&
      x.length <= MAX_ART &&
      x.every(
        (a) =>
          typeof a === "string" &&
          /^data:image\/png;base64,iVBORw0KGgo[a-zA-Z0-9+/=]+$/.test(a),
      )
    )
      p.input = x;
    if (s.phase === "write" || s.phase === "lines") {
      const t = x.map((a) => clean(a, s.phase === "write" ? 120 : 48));
      if (
        t.length &&
        t.every(Boolean) &&
        (s.phase === "lines" || t.length === p.tasks.length)
      )
        p.input = t;
    }
  }
  if (!ready(p)) return;
  if (s.players.every((p) => ready(p) || p.skip)) advance();
  broadcast();
}
io.on("connection", async (c) => {
  if (!remoteMode)
    c.data.host =
      c.handshake.auth.host === true &&
      ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(c.handshake.address);
  if (c.data.host) {
    if (cloud) {
      const origin =
        cloudUrl ||
        ((c.handshake.headers["x-forwarded-proto"] === "https" ||
        c.handshake.secure
          ? "https://"
          : "http://") + c.handshake.headers.host);
      c.emit("links", await buildCloudLinks(origin));
    } else if (net) {
      c.emit("links", liveLinks);
    } else {
      const links = await Promise.all(
        (ips.length ? ips : ["127.0.0.1"]).map(async (ip) => {
          const url = "http://" + ip + ":" + port + "/?join=" + s.room;
          return {
            url,
            qr: await QR.toDataURL(url, { width: 360, margin: 2 }),
          };
        }),
      );
      c.emit("links", links);
    }
  } else if (s.players.some((p) => !p.bot && p.key === c.handshake.auth.key))
    c.data.key = c.handshake.auth.key;
  if (self(c)) {
    clearGrace(c.data.key);
    self(c).skip = false;
  }
  c.on("disconnect", () => {
    if (!c.data.key) return;
    const p = self(c);
    if (!p || connected(p, c)) return;
    if (active() && GRACE_MS > 0 && !p.skip) {
      if (!grace.has(p.key)) {
        grace.set(
          p.key,
          setTimeout(() => {
            grace.delete(p.key);
            broadcast();
          }, GRACE_MS),
        );
      }
      return;
    }
    clearGrace(p.key);
    broadcast();
  });
  c.on("join", (x, ack) => {
    if (
      !x ||
      typeof ack !== "function" ||
      self(c) ||
      s.phase !== "lobby" ||
      c.data.host
    )
      return;
    const name = clean(x.name, 16);
    if (
      !name ||
      x.room !== s.room ||
      s.players.length >= 8 ||
      s.players.some((p) => p.name.toLowerCase() === name.toLowerCase())
    )
      return ack(null);
    c.data.key = id();
    s.players.push({
      key: c.data.key,
      name,
      i: s.players.length,
      score: 0,
      awards: [],
    });
    ack(c.data.key);
    broadcast();
  });
  c.on("action", (x) => {
    if (c.data.viewer || !x || x.seq !== s.seq) return;
    if (!c.data.host) {
      const p = self(c);
      if (!p) return;
      if (x.type === "more" && !paused() && Array.isArray(p.input) &&
          (s.phase === "paint" || s.phase === "lines")) {
        const art = s.phase === "paint";
        if (p.input.length >= (art ? MAX_ART : MAX_LINES)) return;
        p[art ? "savedArt" : "savedLines"] = p.input;
        p.input = null;
        broadcast();
        return;
      }
      if (x.type === "react") {
        if (
          !s.round ||
          paused() ||
          !Number.isInteger(x.value) ||
          x.value < 0 ||
          x.value >= 6 ||
          Date.now() - (c.data.lastReaction || 0) < 700
        )
          return;
        c.data.lastReaction = Date.now();
        for (const target of io.sockets.sockets.values())
          if (target.data.host)
            target.volatile.emit("reaction", { i: p.i, icon: x.value });
        return;
      }
      if (
        x.type === "phrases" &&
        s.phase === "lines" &&
        !p.input &&
        !paused() &&
        Array.isArray(x.value)
      ) {
        const next = x.value
          .slice(0, MAX_LINES)
          .map((t) => clean(t, 48))
          .filter(Boolean);
        const changed = next.length !== p.savedLines?.length || next.some((t,i) => t !== p.savedLines[i]);
        p.savedLines = next;
        if (changed) broadcast();
        return;
      }
      if (x.type === "reserve" && s.game && s.round === 2 &&
          !p.input && !paused() && ["paint", "lines"].includes(s.phase)) {
        const art = s.phase === "paint";
        const saved = art ? p.savedArt : p.savedLines;
        if (supplyReady(art ? "art" : "lines")) {
          p.input = saved;
          if (s.players.every(a => ready(a) || a.skip)) advance();
          broadcast();
        }
        return;
      }
      if (x.type === "alias" && s.phase === "lobby") {
        const nick = clean(x.value, 16);
        if (
          nick &&
          !s.players.some(
            (a) => a !== p && a.name.toLowerCase() === nick.toLowerCase(),
          )
        ) {
          p.name = nick;
          broadcast();
          c.emit("aliasResult", true);
        } else c.emit("aliasResult", false);
        return;
      }
      if (
        x.type === "sketch" &&
        s.phase === "paint" &&
        !p.input &&
        !paused() &&
        typeof x.value === "string" &&
        x.value.length < 600000 &&
        /^data:image\/png;base64,iVBORw0KGgo[a-zA-Z0-9+/=]+$/.test(x.value) &&
        p.savedArt.length < MAX_ART
      ) {
        p.savedArt.push(x.value);
        if (p.savedArt.length === MAX_ART) submit(p, p.savedArt);
        else broadcast();
        return;
      }
      if (
        x.type === "finishPaint" &&
        s.phase === "paint" &&
        !p.input &&
        !paused()
      ) {
        if (
          typeof x.value === "string" &&
          x.value.length < 600000 &&
          /^data:image\/png;base64,iVBORw0KGgo[a-zA-Z0-9+/=]+$/.test(x.value) &&
          p.savedArt.length < MAX_ART
        )
          p.savedArt.push(x.value);
        if (p.savedArt.length) submit(p, p.savedArt);
        return;
      }
      if (x.type === "avatar" && s.phase === "lobby") {
        if (
          x.value === null ||
          (typeof x.value === "string" &&
            x.value.length < 60000 &&
            /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/=]+$/.test(x.value))
        ) {
          p.avatar = x.value;
          broadcast();
        }
        return;
      }
      if (x.type === "submit") return submit(p, x.value);
      if (
        p !== owner() ||
        !["start", "lobby", "pause", "skip", "personal"].includes(x.type)
      )
        return;
    }
    if (x.type === "lobby") {
      clearGrace();
      const { players, game, level, used, room, seq } = s;
      s = {
        ...fresh(),
        personal: s.personal,
        game,
        level,
        used,
        room,
        seq: seq + 1,
        players: players.map(({ i, key, name, bot, avatar }) => ({
          avatar,
          bot,
          i,
          key,
          name,
          score: 0,
          awards: [],
        })),
      };
    } else if (s.phase === "lobby") {
      if (
        x.type === "bot" &&
        s.players.length < 8 &&
        s.players.filter((p) => p.bot).length < 7
      ) {
        s.players.push({
          name: bots.botName(s.players),
          key: id(),
          i: s.players.length,
          bot: true,
          score: 0,
          awards: [],
        });
      }
      if (x.type === "personal") s.personal = !!x.value;
      if (x.type === "game" && [0, 1].includes(x.value)) s.game = x.value;
      if (x.type === "level" && [0, 1, 2].includes(x.value)) s.level = x.value;
      if (x.type === "remove" && Number.isInteger(x.value) && player(x.value)) {
        clearGrace(player(x.value).key);
        s.players.splice(x.value, 1);
        s.players.forEach((p, i) => (p.i = i));
      }
      if (
        x.type === "start" &&
        s.players.length >= 3 &&
        s.players.every(online)
      ) {
        s.round = 0;
        s.rounds = MAX_ROUNDS;
        s.finalists = [];

        s.art = [];
        s.pool = [];
        s.seeds = shuffle(
          Array.from({ length: MAX_ROUNDS * s.players.length }, (_, i) => i),
        );
        s.best = [];
        round();
      }
    } else if (
      x.type === "skip" &&
      active() &&
      s.players.filter(online).length >= 2
    ) {
      for (const p of s.players) p.skip = !online(p);
      s.pause = false;
    } else if (x.type === "pause" && active()) s.pause = !s.pause;
    else if (x.type === "next" && !paused() && active()) advance();
    broadcast();
  });
  broadcast();
});
setInterval(() => {
  if (active() && !paused()) {
    const seq = s.seq;
    if (
      ["vote", "paint", "write", "lines", "make"].includes(s.phase) &&
      (s.phase !== "vote" || s.left <= s.duration - 3)
    ) {
      for (const p of s.players) {
        if (p.bot && !ready(p))
          submit(
            p,
            s.phase === "paint"
              ? bots.move(s, p).slice(0, MAX_ART)
              : bots.move(s, p),
          );
        if (s.seq !== seq) return;
      }
    }

    if (--s.left <= 0) {
      advance();
      broadcast();
    } else if (
      s.phase === "reveal" &&
      s.duration - s.left >= 3 &&
      (s.duration - s.left - 3) % (s.round === 3 ? 2 : 3) === 0
    ) {
      s.shown++;
      broadcast();
    } else io.emit("tick", s.left);
  }
}, 1000);
server.listen(port, process.env.BIND || "0.0.0.0", () => {
  const url = "http://127.0.0.1:" + port;
  if (cloud) {
    console.log("DIMBOX Cloud", cloudUrl || url);
    return;
  }
  if (net) {
    publish("");
    return net.tunnel(
      url,
      (origin) => {
        publish(origin);
        if (!origin || opened) return;
        opened = true;
        const local = url + "/#admin=" + access.admin;
        console.log("Экран ведущего (не пересылайте)", local);
        console.log(
          "Приглашение онлайн:",
          origin + "/?join=" + s.room + "#invite=" + access.invite,
        );
        if (ips[0])
          console.log(
            "Свой Wi-Fi (телефон ведущего):",
            "http://" + ips[0] + ":" + port + "/?join=" + s.room + "#invite=" + access.invite,
          );
        console.log("Для остановки нажмите Ctrl+C");
        if (process.argv.includes("--open")) {
          const cmd =
            process.platform === "win32"
              ? "explorer.exe"
              : process.platform === "darwin"
                ? "open"
                : "xdg-open";
          require("node:child_process")
            .spawn(cmd, [local], { stdio: "ignore" })
            .on("error", () => console.log("Откройте ссылку выше"))
            .unref();
        }
      },
      probe,
    );
  }
  console.log("DIMBOX", url, ips);
  if (process.argv.includes("--open")) {
    const win = process.platform === "win32";
    require("node:child_process")
      .spawn(win ? "explorer.exe" : "open", [url], { stdio: "ignore" })
      .on("error", () => console.log(url))
      .unref();
  }
});
