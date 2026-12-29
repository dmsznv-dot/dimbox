const fs = require("node:fs"),
  os = require("node:os"),
  http = require("node:http");
const { randomUUID: id } = require("node:crypto");
const { draw } = require("./questions");
const bots = require("./bots");
const QR = require("qrcode");
const port = Number(process.env.PORT || 3000),
  file = process.env.SAVE || ".room.json";
const ips = Object.values(os.networkInterfaces())
  .flat()
  .filter((i) => i.family === "IPv4" && !i.internal)
  .map((i) => i.address);
ips.sort(
  (a, b) => Number(b.startsWith("192.168.")) - Number(a.startsWith("192.168.")),
);
const hosts = ["localhost", "127.0.0.1", ...ips];
const server = http.createServer((req, res) => {
  const path = req.url.split("?")[0];
  if (
    /^\/audio\/(carnival|lagoa|leblon|suvaco)\.mp3$/.test(path) &&
    hosts.includes(req.headers.host?.split(":")[0])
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
    "/style.css": "text/css",
  }[path];
  if (!type || !hosts.includes(req.headers.host?.split(":")[0]))
    return res.writeHead(404).end();
  res.writeHead(200, {
    "Content-Type": type + "; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(
    fs.readFileSync("public/" + (path === "/" ? "index.html" : path.slice(1))),
  );
});
const io = new (require("socket.io").Server)(server, {
  maxHttpBufferSize: 1500000,
  pingInterval: 4000,
  pingTimeout: 6000,
  allowRequest: (req, done) =>
    done(
      null,
      hosts.includes(req.headers.host?.split(":")[0]) &&
        (!req.headers.origin ||
          req.headers.origin === "http://" + req.headers.host),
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
let s = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : fresh();
const online = (p) =>
  p.bot || [...io.sockets.sockets.values()].some((c) => c.data.key === p.key);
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
  (!s.game && s.round === 3) || !s.duel?.some((d) => d.author === p.i);
const quota = () => (s.players.length <= 3 ? 3 : s.players.length <= 6 ? 2 : 1);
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
    room,
    game,
    level,
    phase,
    seq,
    left,
    round,
    players,
    me: p?.i,
    owner: !!p && p === owner(),
    paused: !!paused(),
    manual: s.pause,
    quota: quota(),
    duration: s.duration,
    resolution: phase === "result" ? s.resolution : null,
    done: p && ready(p),
  };
  if (phase === "write" && p) v.tasks = p.tasks.map((i) => s.questions[i]);
  if (phase === "paint" && p) v.completed = p.savedArt?.length || 0;
  if (phase === "make" && p) v.hand = p.hand;
  if (["vote", "result"].includes(phase)) {
    Object.assign(v, {
      question,
      index,
      total: s.total,
      duel: s.duel.map((d) =>
        phase === "result" ? d : { text: d.text, shirt: d.shirt },
      ),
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
  fs.writeFileSync(file + ".tmp", JSON.stringify(s), { mode: 0o600 });
  fs.renameSync(file + ".tmp", file);
  for (const c of io.sockets.sockets.values()) c.emit("state", view(c));
}
function phase(name, seconds) {
  s.phase = name;
  s.duration = s.left = seconds;
  s.seq++;
  for (const p of s.players) p.input = null;
}
function round() {
  s.round++;
  s.index = 0;
  phase("intro", 4);
}
function beginRound() {
  if (s.game && s.round === 3) return vote();
  const n = s.players.length;
  if (s.game) {
    for (const p of s.players) p.savedArt = [];
    return phase("paint", quota() * 30 + 10);
  }
  s.total = s.round === 3 ? 1 : n;
  s.questions = Array.from({ length: s.total }, () => draw(s, s.round === 3));
  const order = shuffle(s.players);
  order.forEach((p, i) => (p.tasks = s.round === 3 ? [0] : [i, (i + 1) % n]));
  phase("write", s.round === 3 ? 50 : 90);
}
function vote() {
  if (s.game) {
    s.duel = [s.champ, s.queue.shift()];
    s.question = s.round === 3 ? "Битва чемпионов" : "Какая футболка круче?";
  } else {
    s.question = s.questions[s.index];
    s.duel = shuffle(s.entries[s.index]);
  }
  phase("vote", s.game ? (s.round === 3 ? 15 : 12) : 20);
}
function award(p, x) {
  if (!p.awards.includes(x)) p.awards.push(x);
}
function tally() {
  for (const p of s.players) p.lastVote = p.input;
  const votes = s.players.filter((p) => p.input != null);
  for (const [i, d] of s.duel.entries()) {
    const supporters = votes.filter((p) => p.input === i);
    if (s.game) d.voters = supporters.map((p) => p.i);
    d.count = supporters.length;
    d.rate = s.game ? [0, 100, 150, 250][s.round] : 100 * s.round;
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
    if (!s.game && d.count && d.text.split(/\s+/).length === 1)
      award(p, "Лаконичный гений");
    p.score += d.points;
  }
  const max = Math.max(...s.duel.map((d) => d.count));
  const top = s.duel.filter((d) => d.count === max);
  s.resolution = null;
  let win = top[0];
  if (s.game && top.length > 1) {
    const gap = top[0].support - top[1].support;
    s.resolution = gap ? "По сумме голосов за дизайн" : "Ничья · жребий";
    win = gap ? (gap > 0 ? top[0] : top[1]) : shuffle(top)[0];
  }
  s.winner = top.length === 1 || s.game ? s.duel.indexOf(win) : -1;
  if (s.game) {
    for (const d of s.duel) {
      const entry = s.gallery.find((g) => g.id === d.id);
      d.support = (d.support || 0) + d.count;
      d.wins = (d.wins || 0) + Number(d === win);
      if (entry) Object.assign(entry, { support: d.support, wins: d.wins });
    }
    player(win.author).outfit = win.shirt;
    s.champ = {
      author: win.author,
      shirt: win.shirt,
      id: win.id,
      support: win.support,
      wins: win.wins,
    };
    if (s.round === 3) award(player(win.author), "Дом моды");
  } else if (max) s.best.push({ ...win, q: s.question });
  phase("result", 6);
}
function deal() {
  const pool = s.players.flatMap((p) =>
    p.input.map((text) => ({ text, by: p.i })),
  );
  for (const p of s.players)
    p.hand = {
      art: shuffle(s.art.filter((a) => a.by !== p.i)).slice(0, 5),
      lines: shuffle(pool.filter((a) => a.by !== p.i)).slice(0, 6),
    };
  phase("make", 40);
}
function advance() {
  const ps = s.players;
  switch (s.phase) {
    case "intro":
      return beginRound();
    case "scores":
      return round();
    case "drum":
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
      s.art = ps.flatMap((p) =>
        (p.input || p.savedArt || []).map((src) => ({ src, by: p.i })),
      );
      if (new Set(s.art.map((a) => a.by)).size < 2) {
        s.duration = s.left = 20;
        return;
      }
      return phase("lines", 40);
    case "lines":
      if (ps.filter((p) => p.input).length < 2) {
        s.duration = s.left = 20;
        return;
      }
      for (const p of ps) p.input ??= [];
      return deal();
    case "make":
      s.queue = shuffle(
        ps.map((p) => ({
          author: p.i,
          id: s.round + "-" + p.i,
          support: 0,
          wins: 0,
          shirt: p.input || shirt(p, { a: 0, l: 0, c: 0, f: 0, y: 0 }),
        })),
      );
      s.gallery.push(...s.queue);
      s.champ = s.queue.shift();
      s.total = s.queue.length;
      return vote();
    case "vote":
      return tally();
    case "result":
      if (++s.index < s.total) {
        if (s.game) {
          s.queue.push(s.champ);
          s.champ = s.queue.shift();
        }
        return vote();
      }
      if (s.game && s.round < 3) s.champs.push(s.champ);
      if (s.game && s.round === 2) {
        s.round = 3;
        s.index = 0;
        s.total = 1;
        const [a, b] = s.champs;
        s.champ = a;
        s.queue = [b];
        return phase("intro", 4);
      }
      if (s.round < 3) return phase("scores", 5);
      if (s.game)
        s.gallery = [s.champ, ...s.gallery.filter((d) => d.id !== s.champ.id)];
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
      artist: art.by,
      text: line.text,
      writer: line.by,
      c: x.c,
      f: x.f,
      y: x.y,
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
  if (Array.isArray(x) && x.length <= 6) {
    if (
      s.phase === "paint" &&
      x.length &&
      x.length <= quota() &&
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
  c.data.host =
    c.handshake.auth.host === true &&
    ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(c.handshake.address);
  if (c.data.host) {
    const links = await Promise.all(
      (ips.length ? ips : ["127.0.0.1"]).map(async (ip) => {
        const url = "http://" + ip + ":" + port + "/?join=" + s.room;
        return { url, qr: await QR.toDataURL(url, { width: 360, margin: 2 }) };
      }),
    );
    c.emit("links", links);
  } else if (s.players.some((p) => !p.bot && p.key === c.handshake.auth.key))
    c.data.key = c.handshake.auth.key;
  if (self(c)) self(c).skip = false;
  c.on("disconnect", () => {
    if (c.data.key) broadcast();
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
    if (!x || x.seq !== s.seq) return;
    if (!c.data.host) {
      const p = self(c);
      if (!p) return;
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
        p.savedArt.length < quota()
      ) {
        p.savedArt.push(x.value);
        if (p.savedArt.length === quota()) submit(p, p.savedArt);
        else broadcast();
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
        !["start", "lobby", "pause", "skip"].includes(x.type)
      )
        return;
    }
    if (x.type === "lobby") {
      const { players, game, level, used, room, seq } = s;
      s = {
        ...fresh(),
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
      if (x.type === "game" && [0, 1].includes(x.value)) s.game = x.value;
      if (x.type === "level" && [0, 1, 2].includes(x.value)) s.level = x.value;
      if (x.type === "remove" && Number.isInteger(x.value) && player(x.value)) {
        s.players.splice(x.value, 1);
        s.players.forEach((p, i) => (p.i = i));
      }
      if (
        x.type === "start" &&
        s.players.length >= 3 &&
        s.players.every(online)
      ) {
        s.round = 0;
        s.champs = [];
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
              ? bots.move(s, p).slice(0, quota())
              : bots.move(s, p),
          );
        if (s.seq !== seq) return;
      }
    }

    if (--s.left <= 0) {
      advance();
      broadcast();
    } else io.emit("tick", s.left);
  }
}, 1000);
server.listen(port, process.env.BIND || "0.0.0.0", () => {
  const url = "http://127.0.0.1:" + port;
  console.log("DIMBOX", url, ips);
  if (process.argv.includes("--open")) {
    const win = process.platform === "win32";
    require("node:child_process")
      .spawn(win ? "explorer.exe" : "open", [url], { stdio: "ignore" })
      .on("error", () => console.log(url))
      .unref();
  }
});
