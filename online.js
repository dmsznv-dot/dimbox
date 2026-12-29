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
function connect(local) {
  return spawn(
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
}

function address(line) {
  try {
    const event = JSON.parse(line);
    if (!event.type?.startsWith("run.localhost.tunnel.")) return;
    const domain = event.data?.address;
    if (
      typeof domain === "string" &&
      /^[a-z0-9-]+(?:\.app)?\.lhr\.life$/i.test(domain)
    )
      return "https://" + domain;
  } catch {}
}

function tunnel(local, ready, probe) {
  let child;
  function start() {
    const ssh = (child = connect(local));
    let candidate = "",
      timer,
      attempts = 0,
      generation = 0;
    const registration = setTimeout(() => ssh.kill(), 45000);
    function stop() {
      clearTimeout(registration);
      clearTimeout(timer);
      generation++;
      ready("");
      setTimeout(start, 5000);
    }
    ssh.once("close", stop);
    ssh.on("error", () => console.error("Не удалось запустить SSH"));
    ssh.stderr.resume();
    async function check(version) {
      let ok = false;
      try {
        const res = await fetch(candidate + "/room-health", {
          signal: AbortSignal.timeout(12000),
          redirect: "error",
          cache: "no-store",
        });
        ok = res.ok && (await res.text()) === probe;
      } catch {}
      if (version !== generation) return;
      if (ok) {
        attempts = 0;
        ready(candidate);
      } else if (++attempts >= 3) {
        ready("");
        ssh.kill();
        return;
      } else if (attempts === 2) ready("");
      timer = setTimeout(() => check(version), ok ? 25000 : 4000);
    }
    require("node:readline")
      .createInterface({ input: ssh.stdout })
      .on("line", (line) => {
        const next = address(line);
        if (!next || next === candidate || ssh.exitCode !== null || ssh.killed)
          return;
        clearTimeout(registration);
        clearTimeout(timer);
        ready("");
        candidate = next;
        attempts = 0;
        check(++generation);
      });
  }
  start();
  process.on("exit", () => child?.kill());
  for (const event of ["SIGINT", "SIGTERM", "SIGHUP"])
    process.once(event, () => process.exit(0));
}
module.exports = { access, tunnel, address };
