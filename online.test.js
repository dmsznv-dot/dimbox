const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { PassThrough } = require("node:stream");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { access, address, tunnel } = require("./online");

test("Онлайн — новый ключ на запуск, инвайт не даёт прав ведущего", () => {
  const room = access();
  function role(auth) {
    const socket = { handshake: { auth }, data: {} };
    let result;
    room.authorize(socket, (err) => {
      result = err
        ? "blocked"
        : socket.data.viewer
          ? "viewer"
          : socket.data.host
            ? "host"
            : "player";
    });
    return result;
  }
  assert.equal(role({ host: true }), "blocked");
  assert.equal(role({ invite: access().invite }), "blocked");
  assert.equal(role({ invite: room.invite, host: true }), "player");
  assert.equal(
    role({ invite: room.invite, watch: true, host: true }),
    "viewer",
  );
  assert.equal(role({ admin: room.admin, host: true }), "host");
});

test("Облачный доступ (Render) — открытый ведущий без ADMIN_KEY и защита при ADMIN_KEY", () => {
  function check(room, auth) {
    const socket = { handshake: { auth }, data: {} };
    let result;
    room.authorize(socket, (err) => {
      result = err
        ? "blocked"
        : socket.data.viewer
          ? "viewer"
          : socket.data.host
            ? "host"
            : "player";
    });
    return result;
  }
  const openRoom = access({ openHost: true });
  assert.equal(check(openRoom, { host: true }), "host");
  assert.equal(check(openRoom, {}), "blocked");
  assert.equal(check(openRoom, { invite: openRoom.invite, host: true }), "player");
  assert.equal(
    check(openRoom, { invite: openRoom.invite, watch: true, host: true }),
    "viewer",
  );

  const lockedRoom = access({ openHost: false, admin: "secret-pin" });
  assert.equal(check(lockedRoom, { host: true }), "blocked");
  assert.equal(check(lockedRoom, { host: true, admin: "secret-pin" }), "host");
});

test("Туннель Cloudflare принимает только корректные адреса trycloudflare.com", () => {
  assert.equal(
    address(
      "2026-12-29T20:00:00Z INF |  https://cool-cat-42.trycloudflare.com  |",
    ),
    "https://cool-cat-42.trycloudflare.com",
  );
  assert.equal(
    address("https://Mixed-Case.trycloudflare.com"),
    "https://mixed-case.trycloudflare.com",
  );
  assert.equal(
    address("https://other.trycloudflare.com.example.com"),
    undefined,
  );
  assert.equal(address("https://a.b.trycloudflare.com"), undefined);
  assert.equal(address("https://cool-cat.trycloudflare.com/path"), undefined);
  assert.equal(address("http://cool-cat.trycloudflare.com"), undefined);
  assert.equal(address("https://fake.lhr.life"), undefined);
});

test("Туннель проверяет старт и не сносит живой домен после публикации", async () => {
  const procs = [];
  const events = [];
  let verifyCalls = 0;

  function mockConnect() {
    const proc = new EventEmitter();
    proc.stdout = new PassThrough();
    proc.stderr = new PassThrough();
    proc.exitCode = null;
    proc.killed = false;
    proc.kill = () => {
      proc.killed = true;
      proc.exitCode = 1;
      proc.emit("close", 1);
    };
    procs.push(proc);
    return proc;
  }

  const stop = tunnel(
    "http://127.0.0.1:3100",
    (origin) => events.push(origin),
    "probe-id",
    {
      connect: mockConnect,
      verify: async () => ++verifyCalls >= 2,
      retryMs: 20,
      startupMs: 500,
      restartMs: 30,
      noSignals: true,
    },
  );

  try {
    assert.equal(procs.length, 1);
    procs[0].stderr.write(
      "2026-12-29T20:00:00Z INF |  https://alpha-one.trycloudflare.com  |\n",
    );
    // Does not probe before cloudflared registers the edge connection (avoids negative DNS cache).
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(verifyCalls, 0);
    assert.deepEqual(events, []);

    procs[0].stderr.write(
      "2026-12-29T20:00:01Z INF Registered tunnel connection connIndex=0\n",
    );
    await new Promise((r) => setTimeout(r, 120));
    assert.deepEqual(events, ["https://alpha-one.trycloudflare.com"]);
    assert.equal(verifyCalls, 2);
    assert.equal(procs[0].killed, false);

    // Wait longer than retryMs: no periodic healthchecks or self-kill happen.
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(verifyCalls, 2);
    assert.equal(procs[0].killed, false);
    assert.deepEqual(events, ["https://alpha-one.trycloudflare.com"]);

    // Only an actual process exit clears the link and restarts cloudflared.
    procs[0].exitCode = 1;
    procs[0].emit("close", 1);
    assert.deepEqual(events, ["https://alpha-one.trycloudflare.com", ""]);
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(procs.length, 2);
  } finally {
    stop();
  }
});

test("Grace period удерживает партию без паузы при кратком обрыве и ставит паузу при долгом", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dimbox-grace-"));
  const port = 3421;
  const proc = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      PORT: String(port),
      BIND: "127.0.0.1",
      SAVE: path.join(dir, "room.json"),
      GRACE_MS: "450",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  function connectClient(auth) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(
        `ws://127.0.0.1:${port}/socket.io/?EIO=4&transport=websocket`,
      );
      let state = null;
      let waiters = [];
      let acks = new Map();
      let ackId = 1;

      const api = {
        ws,
        get state() {
          return state;
        },
        waitState(pred, timeout = 3000) {
          if (state && pred(state)) return Promise.resolve(state);
          return new Promise((res, rej) => {
            const t = setTimeout(() => rej(new Error("state timeout")), timeout);
            waiters.push((s) => {
              if (!pred(s)) return false;
              clearTimeout(t);
              res(s);
              return true;
            });
          });
        },
        emit(event, payload) {
          ws.send("42" + JSON.stringify([event, payload]));
        },
        emitAck(event, payload) {
          const id = ackId++;
          return new Promise((res) => {
            acks.set(id, res);
            ws.send("42" + id + JSON.stringify([event, payload]));
          });
        },
        close() {
          ws.close();
        },
      };

      ws.addEventListener("error", reject);
      ws.addEventListener("message", (ev) => {
        const msg = String(ev.data);
        if (msg.startsWith("0")) {
          ws.send("40" + JSON.stringify(auth));
        } else if (msg === "2") {
          ws.send("3");
        } else if (msg.startsWith("40")) {
          resolve(api);
        } else if (msg.startsWith("42")) {
          const [event, data] = JSON.parse(msg.slice(2));
          if (event === "state") {
            state = data;
            waiters = waiters.filter((fn) => !fn(state));
          }
        } else if (msg.startsWith("43")) {
          const idx = msg.indexOf("[");
          const id = Number(msg.slice(2, idx));
          const [res] = JSON.parse(msg.slice(idx));
          acks.get(id)?.(res);
          acks.delete(id);
        }
      });
    });
  }

  try {
    await new Promise((ok, fail) => {
      proc.stdout.once("data", ok);
      proc.once("exit", (code) => fail(new Error("server exited " + code)));
    });

    const host = await connectClient({ host: true });
    const lobby = await host.waitState((s) => s.phase === "lobby");

    const p1 = await connectClient({});
    const key1 = await p1.emitAck("join", { room: lobby.room, name: "Дима" });
    assert.ok(key1);

    await host.waitState((s) => s.players.length === 1);
    host.emit("action", { seq: host.state.seq, type: "bot", value: 0 });
    await host.waitState((s) => s.players.length === 2);
    host.emit("action", { seq: host.state.seq, type: "bot", value: 0 });
    await host.waitState((s) => s.players.length === 3);
    host.emit("action", { seq: host.state.seq, type: "start", value: 0 });
    await host.waitState((s) => s.phase !== "lobby" && !s.paused);

    // Brief disconnect (< GRACE_MS): game must NOT pause.
    p1.close();
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(host.state.paused, false);

    // Reconnect within grace window: stays unpaused.
    const p1Reconnected = await connectClient({ key: key1 });
    await p1Reconnected.waitState((s) => s.me === 0 && !s.paused);
    await new Promise((r) => setTimeout(r, 400));
    assert.equal(host.state.paused, false);

    // Long disconnect (> GRACE_MS): game pauses after grace expires.
    p1Reconnected.close();
    await host.waitState((s) => s.paused === true, 1500);
    assert.equal(host.state.players[0].online, false);

    host.close();
  } finally {
    proc.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Облачный режим (--cloud / Render) отдаёт healthcheck, инвайт и проверяет доступ", async () => {
  const port = 3422;
  const proc = spawn(process.execPath, ["server.js", "--cloud"], {
    env: {
      ...process.env,
      PORT: String(port),
      BIND: "127.0.0.1",
      RENDER_EXTERNAL_URL: "https://dimbox-test.onrender.com",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  function rawRequest(reqPath, headers = {}) {
    return new Promise((resolve, reject) => {
      const req = require("node:http").request(
        { hostname: "127.0.0.1", port, path: reqPath, headers },
        (res) => {
          let body = "";
          res.on("data", (d) => (body += d));
          res.on("end", () => resolve({ status: res.statusCode, body }));
        },
      );
      req.on("error", reject);
      req.end();
    });
  }

  function connectCloud(auth) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(
        `ws://127.0.0.1:${port}/socket.io/?EIO=4&transport=websocket`,
      );
      let links = null;
      let state = null;
      let linksWaiters = [];
      let stateWaiters = [];
      let acks = new Map();
      let ackId = 1;

      const api = {
        ws,
        waitLinks() {
          if (links) return Promise.resolve(links);
          return new Promise((res) => linksWaiters.push(res));
        },
        waitState(pred) {
          if (state && pred(state)) return Promise.resolve(state);
          return new Promise((res) =>
            stateWaiters.push((s) => {
              if (!pred(s)) return false;
              res(s);
              return true;
            }),
          );
        },
        emitAck(event, payload) {
          const id = ackId++;
          return new Promise((res) => {
            acks.set(id, res);
            ws.send("42" + id + JSON.stringify([event, payload]));
          });
        },
        close() {
          ws.close();
        },
      };

      ws.addEventListener("error", reject);
      ws.addEventListener("message", (ev) => {
        const msg = String(ev.data);
        if (msg.startsWith("0")) ws.send("40" + JSON.stringify(auth));
        else if (msg === "2") ws.send("3");
        else if (msg.startsWith("40")) resolve(api);
        else if (msg.startsWith("44")) reject(new Error(msg.slice(2)));
        else if (msg.startsWith("42")) {
          const [event, data] = JSON.parse(msg.slice(2));
          if (event === "links") {
            links = data;
            linksWaiters.forEach((fn) => fn(data));
            linksWaiters = [];
          }
          if (event === "state") {
            state = data;
            stateWaiters = stateWaiters.filter((fn) => !fn(state));
          }
        } else if (msg.startsWith("43")) {
          const idx = msg.indexOf("[");
          const id = Number(msg.slice(2, idx));
          const [res] = JSON.parse(msg.slice(idx));
          acks.get(id)?.(res);
          acks.delete(id);
        }
      });
    });
  }

  try {
    await new Promise((ok, fail) => {
      proc.stdout.once("data", ok);
      proc.once("exit", (code) => fail(new Error("server exited " + code)));
    });

    const health = await rawRequest("/room-health");
    assert.equal(health.status, 200);
    assert.ok(health.body.length > 10);

    const page = await rawRequest("/", { host: "dimbox-test.onrender.com" });
    assert.equal(page.status, 200);
    assert.ok(page.body.includes('src="/app.js"'));

    const host = await connectCloud({ host: true });
    const links = await host.waitLinks();
    assert.equal(links.length, 1);
    assert.equal(links[0].online, true);
    const inviteUrl = new URL(links[0].url);
    assert.equal(inviteUrl.origin, "https://dimbox-test.onrender.com");
    const room = inviteUrl.searchParams.get("join");
    const invite = new URLSearchParams(inviteUrl.hash.slice(1)).get("invite");
    assert.ok(room && invite);

    await assert.rejects(() => connectCloud({}), /invite/);

    const player = await connectCloud({ invite });
    const key = await player.emitAck("join", { room, name: "Аня" });
    assert.ok(key);
    await host.waitState((s) => s.players.length === 1);

    player.close();
    host.close();
  } finally {
    proc.kill();
  }
});

test("Вброс показывает промежуточный счёт один раз, а Шмот проводит две серии из запаса", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dimbox-flow-"));
  const port = 3423;
  const proc = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      PORT: String(port),
      BIND: "127.0.0.1",
      SAVE: path.join(dir, "room.json"),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  function connect(auth) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(
        `ws://127.0.0.1:${port}/socket.io/?EIO=4&transport=websocket`,
      );
      let state = null;
      let waiters = [];
      let acks = new Map();
      let ackId = 1;
      const api = {
        get state() {
          return state;
        },
        waitState(pred, timeout = 4000) {
          if (state && pred(state)) return Promise.resolve(state);
          return new Promise((res, rej) => {
            const t = setTimeout(() => rej(new Error("state timeout")), timeout);
            waiters.push((s) => {
              if (!pred(s)) return false;
              clearTimeout(t);
              res(s);
              return true;
            });
          });
        },
        emit(event, payload) {
          ws.send("42" + JSON.stringify([event, payload]));
        },
        emitAck(event, payload) {
          const id = ackId++;
          return new Promise((res) => {
            acks.set(id, res);
            ws.send("42" + id + JSON.stringify([event, payload]));
          });
        },
        close() {
          ws.close();
        },
      };
      ws.addEventListener("error", reject);
      ws.addEventListener("message", (ev) => {
        const msg = String(ev.data);
        if (msg.startsWith("0")) ws.send("40" + JSON.stringify(auth));
        else if (msg === "2") ws.send("3");
        else if (msg.startsWith("40")) resolve(api);
        else if (msg.startsWith("42")) {
          const [event, data] = JSON.parse(msg.slice(2));
          if (event === "state") {
            state = data;
            waiters = waiters.filter((fn) => !fn(state));
          }
        } else if (msg.startsWith("43")) {
          const idx = msg.indexOf("[");
          const id = Number(msg.slice(2, idx));
          const [res] = JSON.parse(msg.slice(idx));
          acks.get(id)?.(res);
          acks.delete(id);
        }
      });
    });
  }

  function makePng(color) {
    const { PNG } = require("pngjs");
    const png = new PNG({ width: 420, height: 420 });
    png.data.fill(0);
    for (let y = 40; y < 140; y++)
      for (let x = 40; x < 140; x++)
        png.data.writeUInt32BE(color, 4 * (y * 420 + x));
    return "data:image/png;base64," + PNG.sync.write(png).toString("base64");
  }

  try {
    await new Promise((ok, fail) => {
      proc.stdout.once("data", ok);
      proc.once("exit", (code) => fail(new Error("server exited " + code)));
    });

    const host = await connect({ host: true });
    const lobby = await host.waitState((s) => s.phase === "lobby");
    const ps = [];
    for (const name of ["Дима", "Аня", "Лёша"]) {
      const c = await connect({});
      assert.ok(await c.emitAck("join", { room: lobby.room, name }));
      ps.push(c);
    }
    await host.waitState((s) => s.players.length === 3);

    // 1. Comedy: verify `scores` happens ONLY ONCE (before final).
    host.emit("action", { seq: host.state.seq, type: "start", value: 0 });
    let scoresCount = 0;
    for (let step = 0; step < 80; step++) {
      const st = await host.waitState((s) => s.phase !== "lobby");
      if (st.phase === "end") break;
      if (st.phase === "scores") scoresCount++;
      const seq = st.seq;
      if (st.phase === "write") {
        for (const p of ps) {
          const pst = await p.waitState((x) => x.seq === seq);
          p.emit("action", {
            seq,
            type: "submit",
            value: pst.tasks.map((_, i) => "Ответ " + pst.me + "-" + i),
          });
        }
      } else if (st.phase === "vote") {
        for (const p of ps) {
          const pst = await p.waitState((x) => x.seq === seq);
          if (pst.done) continue;
          const choice = pst.mine.findIndex((m) => !m);
          p.emit("action", { seq, type: "submit", value: choice });
        }
      } else {
        host.emit("action", { seq, type: "next", value: 0 });
      }
      await host.waitState((s) => s.seq !== seq);
    }
    assert.equal(host.state.phase, "end");
    assert.equal(scoresCount, 1);

    // 2. Shirts: 3 players draw only 2 prints with shared images & 2 slogans each and play two series.
    host.emit("action", { seq: host.state.seq, type: "lobby", value: 0 });
    await host.waitState((s) => s.phase === "lobby");
    host.emit("action", { seq: host.state.seq, type: "game", value: 1 });
    await host.waitState((s) => s.game === 1);
    host.emit("action", { seq: host.state.seq, type: "start", value: 0 });

    const palette = [
      0xff0000ff, 0x00ff00ff, 0x0000ffff, 0xffff00ff, 0xff00ffff, 0x00ffffff,
    ];
    const winners = new Map();
    const seen = new Set();
    for (let step = 0; step < 60; step++) {
      const st = await host.waitState((s) => s.phase !== "lobby");
      if (st.phase === "end") break;
      const seq = st.seq;
      if (st.phase === "result") {
        assert.equal(st.duel.length, 2);
        assert.notEqual(st.duel[0].author, st.duel[1].author);
        if (st.index) assert.equal(st.duel[0].id, winners.get(st.round));
        winners.set(st.round, st.duel[st.winner].id);
        assert.equal(st.streak, st.index + 1);
        if (!st.finalShow) {
          if (!st.index) seen.add(st.duel[0].id);
          assert.ok(!seen.has(st.duel[1].id));
          seen.add(st.duel[1].id);
        }
      }
      if (st.round === 2 && ["paint", "lines"].includes(st.phase)) {
        assert.ok(st.supply.reserve);
        for (const p of ps) {
          await p.waitState(x => x.seq === seq);
          p.emit("action", {seq, type:"reserve"});
        }
      } else if (st.phase === "paint") {
        for (let i = 0; i < ps.length; i++) {
          await ps[i].waitState((x) => x.seq === seq);
          ps[i].emit("action", {
            seq,
            type: "sketch",
            value: makePng(palette[0]),
          });
          await ps[i].waitState((x) => x.completed === 1);
          ps[i].emit("action", {
            seq,
            type: "finishPaint",
            value: makePng(palette[i * 2 + 1]),
          });
          if (i === 0) {
            await ps[i].waitState(x => x.done && x.canAdd && x.completed === 2);
            ps[i].emit("action", {seq, type:"more"});
            await ps[i].waitState(x => !x.done && x.completed === 2);
            ps[i].emit("action", {seq, type:"finishPaint", value:makePng(palette[2])});
            await ps[i].waitState(x => x.done && x.completed === 3);
          }
        }
      } else if (st.phase === "lines") {
        for (let i = 0; i < ps.length; i++) {
          await ps[i].waitState((x) => x.seq === seq);
          ps[i].emit("action", {
            seq,
            type: "submit",
            value: [`Фраза ${i}-1`, `Фраза ${i}-2`],
          });
          if (i === 0) {
            await ps[i].waitState(x => x.seq === seq && x.done && x.canAdd);
            ps[i].emit("action", {seq, type:"more"});
            const opened = await ps[i].waitState(x => !x.done && x.savedLines?.length === 2);
            assert.deepEqual(opened.savedLines, ["Фраза 0-1", "Фраза 0-2"]);
            ps[i].emit("action", {seq, type:"submit", value:[...opened.savedLines, "Ещё одна"]});
          }
        }
      } else if (st.phase === "make") {
        assert.equal(st.rounds, 2);
        for (const p of ps) {
          const pst = await p.waitState((x) => x.seq === seq);
          assert.ok(pst.hand.art.every((a) => a.by >= 0 && a.by !== pst.me));
          assert.ok(pst.hand.lines.every((l) => l.by >= 0 && l.by !== pst.me));
          p.emit("action", {
            seq,
            type: "submit",
            value: { a: 0, l: 0, c: 0, f: 0, y: 0 },
          });
        }
      } else if (st.phase === "vote") {
        for (const p of ps) {
          await p.waitState((x) => x.seq === seq);
          p.emit("action", { seq, type: "submit", value: 0 });
        }
      } else {
        host.emit("action", { seq, type: "next", value: 0 });
      }
      await host.waitState((s) => s.seq !== seq);
    }
    assert.equal(host.state.phase, "end");
    assert.equal(seen.size, 6);
    assert.equal(host.state.rounds, 2);
    assert.equal(host.state.gallery.length, 6);
    assert.equal(new Set(host.state.gallery.map(d => d.shirt.artId)).size, 6);
    assert.ok(
      host.state.gallery.every(
        (d) => d.shirt.artist >= 0 && d.shirt.writer >= 0,
      ),
    );

    ps.forEach((p) => p.close());
    host.close();
  } finally {
    proc.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
