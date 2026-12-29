const { spawn } = require("node:child_process");
const { randomUUID } = require("node:crypto");

function access() {
  const invite = randomUUID(),
    admin = randomUUID();
  return {
    invite,
    admin,
    authorize(socket, next) {
      const auth = socket.handshake.auth;
      if (auth?.admin === admin && auth.host === true) socket.data.host = true;
      else if (auth?.invite === invite) {
        socket.data.viewer = auth.watch === true;
        socket.data.host = socket.data.viewer;
      } else return next(new Error("invite"));
      next();
    },
  };
}

// Bind the game first, so a busy port can never publish an unrelated app.
function tunnel(local, ready) {
  const child = spawn(
    "cloudflared",
    ["tunnel", "--no-autoupdate", "--protocol", "http2", "--url", local],
    { stdio: ["ignore", "ignore", "pipe"] },
  );
  let log = "",
    started = false;
  child.stderr.on("data", (buf) => {
    log = (log + buf.toString()).slice(-8192);
    const url = log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)?.[0];
    if (!started && url) {
      started = true;
      ready(url);
    }
  });
  child.on("error", () => {
    console.error("Установите cloudflared и повторите запуск.");
    process.exit(1);
  });
  child.on("exit", () => {
    console.error("Онлайн-комната закрыта.");
    process.exit(started ? 0 : 1);
  });
  process.on("exit", () => child.kill());
  for (const event of ["SIGINT", "SIGTERM", "SIGHUP"])
    process.once(event, () => process.exit(0));
  setTimeout(() => {
    if (!started) {
      console.error("Не удалось получить адрес комнаты.");
      process.exit(1);
    }
  }, 45000).unref();
}
module.exports = { access, tunnel };
