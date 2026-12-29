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
    "ssh",
    [
      "-F",
      process.platform === "win32" ? "NUL" : "/dev/null",
      "-o",
      "IdentityAgent=none",
      "-o",
      "IdentityFile=none",
      "-o",
      "IdentitiesOnly=yes",
      "-o",
      "UserKnownHostsFile=.room-known-hosts",
      "-o",
      "StrictHostKeyChecking=accept-new",
      "-o",
      "BatchMode=yes",
      "-o",
      "ExitOnForwardFailure=yes",
      "-o",
      "ServerAliveInterval=20",
      "-o",
      "ServerAliveCountMax=3",
      "-R",
      "80:127.0.0.1:" + new URL(local).port,
      "nokey@localhost.run",
      "--",
      "--output",
      "json",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
  let started = false;
  const lines = require("node:readline").createInterface({
    input: child.stdout,
  });
  lines.on("line", (line) => {
    if (started) return;
    const domain = line.match(/\b[a-z0-9-]+(?:\.app)?\.lhr\.life\b/i)?.[0];
    if (domain) {
      started = true;
      ready("https://" + domain);
    }
  });
  child.stderr.on("data", (data) => {
    if (/failed|error|denied|timed out|closed/i.test(data.toString()))
      console.error("SSH:", data.toString().slice(0, 200));
  });
  child.on("error", () => {
    console.error("Установите OpenSSH и повторите запуск.");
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
