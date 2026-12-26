const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const solo = process.argv.includes("--solo");
const temp = fs.mkdtempSync(
  require("node:path").join(require("node:os").tmpdir(), "dimbox-"),
);
const proc = spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    PORT: "3219",
    BIND: "127.0.0.1",
    SAVE: temp + "/state.json",
  },
  stdio: ["ignore", "pipe", "inherit"],
});

(async () => {
  await new Promise((ok, fail) => {
    proc.stdout.once("data", ok);
    proc.once("exit", () => fail(Error("Server failed")));
  });
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const url = "http://127.0.0.1:3219/";
    const pages = await Promise.all(
      (solo ? [0, 1] : [0, 1, 2, 3]).map((i) =>
        b.newPage({
          viewport: i
            ? { width: 390, height: 844 }
            : { width: 1380, height: 840 },
        }),
      ),
    );
    const [h, ...ps] = pages;
    pages.forEach((p) => {
      p.setDefaultTimeout(3500);
      p.on("pageerror", (e) => console.log(e.message));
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
    await h.screenshot({ path: temp + "/host.png" });
    for (const game of [0, 1]) {
      await h.locator(".card").nth(game).click();
      await h.click(".primary");
      await h.waitForFunction(() => s.phase !== "lobby");
      let reloaded = false;
      for (let n = 0; n < 40; n++) {
        let { phase, seq } = await h.evaluate(() => s);
        console.log(phase, seq);
        if (phase === "end") break;
        for (const p of ps) await p.waitForFunction((i) => s.seq === i, seq);
        if (phase === "result") {
          if (solo)
            assert.ok(
              await h.evaluate(
                () =>
                  s.duel.some((d) => d.count > 0) &&
                  s.duel.every((d) => d.text !== "…"),
              ),
            );
          else await h.evaluate(() => act("next"));
        } else
          for (const [i, p] of ps.entries()) {
            if (await p.evaluate((n) => s.done || s.seq !== n, seq)) continue;
            if (phase === "write" || phase === "lines") {
              if (!reloaded) {
                await p.locator("input").first().fill("Черновик");
                await p.evaluate(() => socket.disconnect());
                await h.waitForFunction(() => s.paused);
                await p.reload();
                await h.waitForFunction(() => !s.paused);
                await p.waitForSelector("input");
                assert.equal(
                  await p.locator("input").first().inputValue(),
                  "Черновик",
                );
                reloaded = true;
              }
              for (const input of await p.locator("input[required]").all())
                await input.fill("Шутка " + i);
              await p.click("form button");
            } else if (phase === "vote")
              await p.locator("button.answer").first().click();
            else if (phase === "paint") {
              const r = await p.locator("#pad").boundingBox();
              await p.mouse.move(r.x + 50, r.y + 80);
              await p.mouse.down();
              await p.mouse.move(r.x + 195, r.y + 220, { steps: 10 });
              await p.mouse.up();
              await p.click(".primary");
            } else if (phase === "make") await p.click(".primary");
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
      await h.click(".primary");
      await h.waitForFunction(() => s.phase === "lobby");
    }
  } finally {
    await b.close();
  }
})().finally(() => proc.kill());
