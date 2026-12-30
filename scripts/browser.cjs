const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const large = process.argv.includes("--large");
const solo = process.argv.includes("--solo");
const fast = process.argv.includes("--fast");
const temp = fs.mkdtempSync(
  require("node:path").join(require("node:os").tmpdir(), "dimbox-"),
);
console.log(temp);
const boot = () =>
  spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      PORT: large ? "3220" : "3219",
      BIND: "127.0.0.1",
      SAVE: temp + "/state.json",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });

let proc = boot();
(async () => {
  await new Promise((ok, fail) => {
    proc.stdout.once("data", ok);
    proc.once("exit", () => fail(Error("Server failed")));
  });
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const url = large ? "http://127.0.0.1:3220/" : "http://127.0.0.1:3219/";
    const pages = await Promise.all(
      (solo ? [0, 1] : [0, 1, 2, 3]).map((i) =>
        b.newPage({
          hasTouch: !!i,
          viewport: i
            ? { width: 390, height: 844 }
            : { width: 1380, height: 840 },
        }),
      ),
    );
    const [h, ...ps] = pages;
    const errors = [];
    pages.forEach((p) => {
      p.setDefaultTimeout(3500);
      p.on("pageerror", (e) => {
        console.log(e.message);
        errors.push(e.message);
      });
    });
    await h.addInitScript(() => {
      const Base = window.AudioContext;
      window.AudioContext = class extends Base {
        constructor(...args) {
          super(...args);
          const meter = this.createAnalyser();
          const dest = this.destination;
          const connect = AudioNode.prototype.connect;
          AudioNode.prototype.connect = function (node, ...rest) {
            if (node === dest) connect.call(this, meter);
            return connect.call(this, node, ...rest);
          };
          window.signal = () => {
            const f = new Float32Array(meter.fftSize);
            meter.getFloatTimeDomainData(f);
            return f.some((x) => Math.abs(x) > 0.0001);
          };
        }
      };
    });
    await h.goto(url);
    await h.waitForFunction(() => typeof s !== "undefined" && s);
    await h.evaluate(() => act("lobby"));
    await h.waitForFunction(() => s.phase === "lobby");
    while (await h.locator(".person button").count()) {
      const n = await h.locator(".person button").count();
      await h.locator(".person button").first().click();
      await h.waitForFunction((n) => s.players.length < n, n);
    }
    await h.waitForFunction(() => window.document.querySelector(".ticket"));
    const room = await h.evaluate(() => s.room);
    for (const [i, p] of ps.entries()) {
      await p.goto(url + "?join=" + room);
      await p.fill("#nick", ["Дима", "Аня", "Лёша"][i]);
      await p.click("form button");
    }
    if (solo) {
      await h.waitForFunction(() => s.players.length === 1);
      for (let i = 1; i <= 3; i++) {
        await h.getByText("+ Бот", { exact: true }).click();
        await h.waitForFunction(
          (n) => s.players.filter((p) => p.bot).length === n,
          i,
        );
      }
      await h.locator(".person button").last().click();
    }
    await h.waitForFunction(() => s.players.length === 3);
    if (!(await h.evaluate(() => !!window.signal)))
      await h.click(".audioSwitch");
    await h.waitForFunction(() =>
      document.querySelector(".audioSwitch").textContent.includes("вкл."),
    );
    await h.waitForFunction(() => window.signal?.());
    await h.waitForFunction(() =>
      performance
        .getEntriesByName(location.origin + "/audio/carnival.mp3")
        .some((e) => e.decodedBodySize > 100000),
    );

    if (large) {
      for (let n = 4; n <= 8; n++) {
        await h.getByText("+ Бот", { exact: true }).click();
        await h.waitForFunction((n) => s.players.length === n, n);
      }
    }
    await ps[0].waitForSelector(".profile");
    ps[0].once("dialog", (d) => d.accept("Маэстро"));
    await ps[0].getByText("Прозвище", { exact: true }).click();
    await h.waitForFunction(() => s.players[0].name === "Маэстро");
    await h.screenshot({ path: temp + "/host.png" });
    await ps[0].click(".profile button");
    await ps[0]
      .locator("#camera input")
      .last()
      .setInputFiles(temp + "/host.png");
    await ps[0].waitForSelector("#acceptPhoto:enabled");
    await ps[0].getByText("Вихрь", { exact: true }).click();
    await ps[0].click("#acceptPhoto");
    await h.waitForFunction(() =>
      s.players[0].avatar?.startsWith("data:image/jpeg"),
    );

    if (!solo)
      assert.equal(await ps[1].evaluate(() => s.players[0].avatar), undefined);
    await ps[0].getByText("Убрать", { exact: true }).click();
    await h.waitForFunction(() => s.players[0].avatar === null);
    if (!solo) {
      await ps[1].waitForFunction(
        (n) => s.players?.length === n,
        large ? 8 : 3,
      );
      assert.equal(await ps[1].evaluate(() => s.owner), false);
      await ps[1].evaluate(() => act("start"));
      await ps[1].waitForFunction(() => s.phase === "lobby");
    }
    await ps[0].locator("#stage .primary").click();
    await ps[0].locator("#tools button").click();
    ps[0].once("dialog", (d) => d.accept());
    await ps[0].getByText("В лобби", { exact: true }).click();
    await h.waitForFunction(() => s.phase === "lobby");

    for (const game of process.argv.includes("--shirts") ? [1] : [0, 1]) {
      await h.locator(".card").nth(game).click();
      if (!game) {
        await ps[0].getByText(/Раунд «Про своих»/).click();
        await h.waitForFunction(() => !s.personal);
        if (!large) {
          await h.getByText(/Раунд «Про своих»/).click();
          await ps[0].waitForFunction(() => s.personal);
        }
      }
      await ps[0].locator("#stage .primary").click();
      await h.waitForFunction(() => s.phase !== "lobby");
      await ps[0].locator("#tools button").click();
      await h.waitForFunction(() => s.paused);
      await h.waitForFunction(() => !window.signal());
      await ps[0].getByText("Продолжить", { exact: true }).click();
      await h.waitForFunction(() => !s.paused);
      await h.waitForFunction(() => window.signal());
      await ps[0].locator("#cheers button").first().click();
      await h.waitForSelector(".cheer");
      const breaks = [];
      let reloaded = false;
      for (let n = 0; n < 250; n++) {
        let { phase, seq } = await h.evaluate(() => s);
        console.log(phase, seq);
        if (game && ["intro", "scores", "qualifier", "drum"].includes(phase))
          breaks.push([phase, await h.evaluate(() => s.round)]);
        if (
          ["intro", "drum", "scores", "write", "paint", "vote"].includes(phase)
        )
          await h.screenshot({
            path: temp + "/" + phase + ".png",
            animations: "disabled",
          });
        if (phase === "end") {
          if (game) {
            const rounds = 2;
            assert.deepEqual(breaks, [
              ["intro", 1], ["qualifier", 1], ["qualifier", 2], ["drum", 3],
            ]);
            assert.ok(
              await h.evaluate(
                () =>
                  s.gallery.length === s.players.length * s.rounds &&
                  new Set(s.gallery.map((d) => d.shirt.artId)).size ===
                    s.gallery.length &&
                  new Set(s.gallery.map((d) => d.shirt.text)).size ===
                    s.gallery.length &&
                  s.finalists.length >= 2 && s.finalists.length <= 4 &&
                  s.finalists.some((f) => f.id === s.gallery[0].id),
              ),
            );
            assert.equal(await h.locator(".exhibit").count(), Math.min(2, rounds));
            assert.equal(await h.locator(".worn").count(), 0);
          }
          await h.waitForTimeout(1100);
          await h.waitForFunction(() =>
            [...document.querySelectorAll(".confetti i")].some(
              (el) =>
                el.getBoundingClientRect().top > 30 &&
                el.getBoundingClientRect().top < innerHeight,
            ),
          );
          await h.screenshot({ path: temp + "/party.png" });
          break;
        }
        if (
          ["intro", "scores", "drum", "reveal", "qualifier"].includes(phase)
        ) {
          if (phase === "qualifier") {
            const block = await h.evaluate(() => s.round);
            await h.waitForFunction(() =>
              [...document.querySelectorAll("[data-ticket]")].every(
                (el) => el.width === 1200,
              ),
            );
            assert.equal(await h.locator("[data-ticket]").count(), await h.evaluate(() => s.finalists.length));
            await h.screenshot({
              path: temp + "/block" + block + ".png",
              animations: "disabled",
            });
            await ps[0].screenshot({
              path: temp + "/mini" + block + ".png",
              animations: "disabled",
            });
            if (block === 1 && process.argv.includes("--restart")) {
              const id = await h.evaluate(() => s.finalists[0].id);
              await h.evaluate(() => act("pause", 0));
              await h.waitForFunction(() => s.paused);
              await new Promise((resolve) => {
                proc.once("exit", resolve);
                proc.kill();
              });
              proc = boot();
              await new Promise((resolve) => proc.stdout.once("data", resolve));
              await Promise.all(pages.map((page) => page.reload()));
              await h.waitForFunction(
                () => s?.paused && s.players.every((p) => p.online),
                null,
                { timeout: 10000 },
              );
              assert.equal(await h.evaluate(() => s.finalists[0].id), id);
              await h.evaluate(() => act("pause", 0));
              await h.waitForFunction(() => !s.paused);
            }
          }
          if (phase === "intro") {
            await ps[0].waitForSelector(".announce");
            assert.ok(
              !(await ps[0].locator(".announce").innerText()).includes(
                "undefined",
              ),
            );
          }
          if (phase === "reveal") {
            assert.ok(
              await h.evaluate(
                () =>
                  s.duel.every((d) => !d.text) &&
                  !s.duel.some((d) => d.author != null),
              ),
            );
            if (
              !game &&
              (await h.evaluate(() => s.index === 0 && s.round === 1))
            ) {
              await h.waitForFunction(() => s.shown === 1, null, {
                timeout: 5000,
              });
              assert.ok(
                await h.evaluate(
                  () => !!s.duel[0].text && s.duel[1].text === null,
                ),
              );
              await h.screenshot({
                path: temp + "/joke.png",
                animations: "disabled",
              });
            }
          }
          if (!solo || fast) await h.evaluate(() => act("next"));
          await h.waitForFunction((i) => s.seq !== i, seq, { timeout: 24000 });
          continue;
        }
        for (const p of ps) await p.waitForFunction((i) => s.seq === i, seq);
        if (phase === "vote")
          assert.ok(await h.evaluate(() => s.duel.every((d) => !d.voters)));
        if (phase === "vote") {
          if (game) {
            assert.equal(await h.locator(".cast").count(), 0);
            if (await h.evaluate(() => s.duel.length === 3)) {
              await h.screenshot({
                path: temp + "/triple.png",
                animations: "disabled",
              });
              await ps[0].screenshot({
                path: temp + "/triplePhone.png",
                animations: "disabled",
              });
            }
            const phone = ps[0];
            await phone.screenshot({
              path: temp + "/choice.png",
              animations: "disabled",
            });
            assert.ok(
              await phone.evaluate(
                () =>
                  document
                    .querySelectorAll(".answer")
                    [s.duel.length - 1].getBoundingClientRect().bottom <=
                  document.querySelector("#cheers").getBoundingClientRect().top,
              ),
            );
            if (await h.evaluate(() => s.round === 1 && s.index === 0)) {
              await phone.setViewportSize({ width: 320, height: 480 });
              const box = await phone.locator("#shirt0").boundingBox();
              const session = await phone.context().newCDPSession(phone);
              for (const offset of [0, 20, 45, 75, 95]) {
                await session.send("Input.dispatchTouchEvent", {
                  type: offset ? "touchMove" : "touchStart",
                  touchPoints: [
                    {
                      x: box.x + box.width / 2,
                      y: box.y + box.height * 0.7 - offset,
                    },
                  ],
                });
              }
              await session.send("Input.dispatchTouchEvent", {
                type: "touchEnd",
                touchPoints: [],
              });
              await phone.waitForFunction(() => window.scrollY > 5 && !s.done);
              await session.detach();
              await phone.setViewportSize({ width: 390, height: 844 });
            }
            for (const p of ps)
              if (await p.evaluate(() => s.mine.some(Boolean)))
                assert.equal(
                  await p.locator("button.answer").count(),
                  await h.evaluate(() => s.duel.length),
                );
          }

          assert.ok(
            await h.evaluate(
              () =>
                s.choice === undefined &&
                s.players.every((p) => !p.ready) &&
                !!document.getElementById("ballots"),
            ),
          );
        }
        if (phase === "result") {
          if (game)
            assert.ok(
              await h.evaluate(() => s.duel[0].author !== s.duel[1].author),
            );
          if (!solo && !large) {
            const picks = await Promise.all(
              ps.map((p) => p.locator(".picked").count()),
            );
            assert.equal(
              picks.reduce((a, b) => a + b),
              await h.evaluate(() => s.duel.reduce((n, d) => n + d.count, 0)),
            );
          }
          if (!game) {
            if (await h.evaluate(() => s.special && s.index === 0)) {
              await Promise.all(
                ps.map((p, i) => p.locator("#cheers button").nth(i).click()),
              );
              await h.waitForSelector(".cheer");
              await h.waitForTimeout(550);
              await h.screenshot({ path: temp + "/reaction.png" });
            }
            if (await h.evaluate(() => s.index === s.total - 1))
              await h.waitForFunction(() =>
                [...document.querySelectorAll(".receipt strong")].every(
                  (e) => Number(e.textContent) === Number(e.dataset.total),
                ),
              );
            await h.screenshot({
              path:
                temp + "/comedy" + (await h.evaluate(() => s.round)) + ".png",
              animations: "disabled",
            });
          } else {
            assert.equal(
              await h.locator(".pins b").count(),
              await h.evaluate(() => s.duel.reduce((n, d) => n + d.count, 0)),
            );
            assert.ok(await h.evaluate(() => s.duel.length === 2 &&
              s.duel[0].author !== s.duel[1].author && s.streak >= 1));
            if (await h.evaluate(() => s.finalShow)) {
              await h.waitForTimeout(875);
              await h.screenshot({ path: temp + "/pins.png" });
              await h.waitForTimeout(265);
              await h.screenshot({ path: temp + "/slice.png" });
            }
            await h.waitForSelector(".quickComment .mc");
            assert.equal(await h.locator(".receipts").count(), 0);
            await h.waitForSelector(".reveal canvas, .tied canvas");
            assert.equal(await h.locator(".cast").count(), 0);
            await h.waitForSelector(".designer .celebrating");
            assert.ok(
              await h.evaluate(() => {
                const total = s.players.length;
                return s.duel.every(
                  (d) =>
                    d.voters.length === d.count &&
                    (d.bonus || 0) ===
                      (d.count === total ? (total === 1 ? 50 : 100) : 0),
                );
              }),
            );
            await h.screenshot({
              path: temp + "/show.png",
              animations: "disabled",
            });
          }
          if (solo)
            assert.ok(
              await h.evaluate(
                () =>
                  s.duel.some((d) => d.count > 0) &&
                  s.duel.every((d) => d.text !== "…"),
              ),
            );
          if (!solo || fast) await h.evaluate(() => act("next"));
        } else
          for (const [i, p] of ps.entries()) {
            if (await p.evaluate((n) => s.done || s.seq !== n, seq)) continue;
            if (phase === "write" || phase === "lines") {
              if (!reloaded) {
                await p.locator("input").first().fill("Черновик");
                await p.evaluate(() => socket.disconnect());
                await h.waitForFunction(() => s.paused);
                await h.waitForFunction(() => !window.signal());
                await p.reload();
                await h.waitForFunction(() => !s.paused);
                await h.waitForFunction(() => window.signal());
                await p.waitForSelector("input");
                assert.equal(
                  await p.locator("input").first().inputValue(),
                  "Черновик",
                );
                reloaded = true;
              }
              if (phase === "lines") {
                const labels = p.locator(".prompt:visible");
                await p.locator("input").first().fill("Тест");
                assert.equal(await labels.count(), 2);
                await p
                  .locator("input")
                  .nth(1)
                  .fill("Очень длинная строка для проверки счётчика");
                assert.equal(await labels.count(), 3);
                assert.ok(await p.locator(".remaining").nth(1).textContent());
              }
              for (const input of await p.locator("input[required]").all())
                await input.fill(
                  game
                    ? "Слишком крутой для обычной футболки " + i + "-" + await p.evaluate(() => s.round)
                    : [
                        "А можно зарплату в пельменях?",
                        "Мам, я в телевизоре!",
                        "Я вообще-то за хлебом вышел",
                      ][i],
                );
              await p.click("form button");
              if (phase === "lines" && !solo && !i) {
                await p.getByText("Дополнить слоганы", { exact: true }).click();
                await p.waitForSelector("#lineCounter");
                assert.equal(await p.evaluate(() => phrases().length), 2);
                await p.locator(".writing input").nth(2).fill("Ещё один слоган");
                assert.match(await p.locator("#lineCounter").innerText(), /3 \/ 128/);
                await p.click("form button");
              }
            } else if (phase === "vote")
              await p
                .locator("button.answer")
                .nth(await p.evaluate(() => (s.game && s.mine[1] ? 1 : 0)))
                .click();
            else if (phase === "paint") {
              assert.equal(
                await p.evaluate(
                  () =>
                    getComputedStyle(document.querySelector("#pad")).userSelect,
                ),
                "none",
              );
              const quota = await p.evaluate(() => s.round === 1 ? 4 : 1);
              assert.ok(await p.evaluate(n => s.maxArt > n, quota));
              for (let art = 0; art < quota; art++) {
                await p.waitForFunction((q) => s.completed === q, art);
                await p.locator(".palette button.swatch").nth((i * 3 + art) % 14).click();
                const r = await p.locator("#pad").boundingBox();
                await p.mouse.move(r.x + 40 + art * 15, r.y + 60 + i * 20);
                await p.mouse.down();
                await p.mouse.move(r.x + 210 - art * 10, r.y + 230, { steps: 10 });
                await p.mouse.up();
                await p
                  .locator(
                    art === quota - 1
                      ? ".paintActions button:last-child"
                      : ".paintActions .primary",
                  )
                  .click();
              }
              if (!solo && !i) {
                await p.getByText("Ещё рисунок", { exact: true }).click();
                await p.waitForSelector("#pad");
                assert.equal(await p.evaluate(() => s.completed), quota);
                await p.click(".paintActions button:last-child");
              }
            } else if (phase === "make") {
              assert.ok(
                await p.evaluate(() =>
                  [...s.hand.art, ...s.hand.lines].every((a) => a.by !== s.me),
                ),
              );
              if (await p.evaluate(() => s.hand.art.length > 1)) await p.click(".flip.a button:last-child");
              const line = await p.evaluate(() =>
                Math.min(1, s.hand.lines.length - 1),
              );
              if (line) await p.click(".flip.l button:last-child");
              await p.click('[data-f="1"]');
              assert.ok(
                await p.evaluate(
                  (l) => model.f === 1 && model.a === Math.min(1, s.hand.art.length - 1) && model.l === l,
                  line,
                ),
              );
              await p.screenshot({
                path: temp + "/studio.png",
                animations: "disabled",
              });
              await p.click(".primary");
            }
          }
        await h.waitForFunction((i) => s.seq !== i, seq, { timeout: 8500 });
      }
      if (solo)
        assert.equal(
          await h.evaluate(() => s.players.filter((p) => p.bot).length),
          2,
        );
      if (game) {
        for (const [i, a] of (await ps[0].locator(".gallery button").all())
          .slice(0, 2)
          .entries()) {
          const down = ps[0].waitForEvent("download");
          await a.click();
          await (await down).saveAs(temp + "/" + i + ".png");
          assert.ok(fs.statSync(temp + "/" + i + ".png").size > 1000);
        }
      }
      await ps[0].locator("#stage .primary").click();
      await h.waitForFunction(() => s.phase === "lobby");
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
})().finally(() => proc.kill());
