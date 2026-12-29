const { spawn } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const readline = require("node:readline");

function access(opts = {}) {
  const invite = opts.invite || randomUUID(),
    admin = opts.admin ?? randomUUID(),
    openHost = opts.openHost === true;
  return {
    invite,
    admin,
    authorize(socket, next) {
      const auth = socket.handshake.auth;
      if (
        auth?.host === true &&
        !auth.watch &&
        !auth.invite &&
        (openHost || auth.admin === admin)
      )
        socket.data.host = true;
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
  const args = ["tunnel", "--no-autoupdate", "--url", local];
  if (process.env.CLOUDFLARED_PROTOCOL)
    args.push("--protocol", process.env.CLOUDFLARED_PROTOCOL);
  return spawn(process.env.CLOUDFLARED || "cloudflared", args, {
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function address(line) {
  if (typeof line !== "string") return;
  const match = line.match(
    /\bhttps:\/\/([a-z0-9-]+)\.trycloudflare\.com(?=$|[\s|"')\]}])/i,
  );
  if (match) return "https://" + match[1].toLowerCase() + ".trycloudflare.com";
}

function tunnel(local, ready, probe, opts = {}) {
  const spawnTunnel = opts.connect || connect;
  const checkHealth =
    opts.verify ||
    (async (origin) => {
      const res = await fetch(origin + "/room-health", {
        signal: AbortSignal.timeout(8000),
        redirect: "error",
        cache: "no-store",
      });
      return res.ok && (await res.text()) === probe;
    });
  const startupMs = opts.startupMs ?? 60000;
  const retryMs = opts.retryMs ?? 1500;
  const restartMs = opts.restartMs ?? 5000;
  let child,
    restartTimer,
    stopped = false;

  function start() {
    if (stopped) return;
    const proc = (child = spawnTunnel(local));
    let candidate = "",
      registered = false,
      published = false,
      missing = false,
      warnedBlocked = false,
      lastError = "",
      timer,
      generation = 0;
    const registration = setTimeout(() => {
      if (!published) proc.kill();
    }, startupMs);

    function onClose() {
      clearTimeout(registration);
      clearTimeout(timer);
      generation++;
      if (!published && lastError && !warnedBlocked)
        console.error("cloudflared:", lastError.trim());
      if (published) ready("");
      if (!stopped && !missing) restartTimer = setTimeout(start, restartMs);
    }

    proc.once("close", onClose);
    proc.on("error", (err) => {
      clearTimeout(registration);
      clearTimeout(timer);
      if (err?.code === "ENOENT") {
        missing = true;
        console.error(
          "Не найден cloudflared. Установите его:\n" +
            "  macOS:   brew install cloudflared\n" +
            "  Windows: winget install Cloudflare.cloudflared",
        );
        if (!opts.noSignals) process.exit(1);
      } else {
        console.error("Не удалось запустить cloudflared:", err?.message || err);
      }
    });

    async function verify(version) {
      let ok = false;
      try {
        ok = await checkHealth(candidate);
      } catch {}
      if (version !== generation || stopped) return;
      if (ok) {
        clearTimeout(registration);
        published = true;
        ready(candidate);
        // Once published, let cloudflared manage edge reconnects itself
        // without tearing down the live domain or kicking players out.
        return;
      }
      timer = setTimeout(() => verify(version), retryMs);
    }

    function beginVerify() {
      if (!candidate || !registered || published) return;
      clearTimeout(timer);
      verify(++generation);
    }

    function onLine(line) {
      if (/\bERR\b/i.test(line)) lastError = line;
      if (!warnedBlocked && /hard_fail=true/i.test(line)) {
        warnedBlocked = true;
        console.error(
          "cloudflared не может подключиться к Cloudflare Edge (порт 7844 UDP/TCP заблокирован провайдером или не проходит через VPN).",
        );
      }
      const next = address(line);
      if (next && next !== candidate && proc.exitCode === null && !proc.killed) {
        candidate = next;
        published = false;
        beginVerify();
      }
      if (!registered && /Registered tunnel connection/i.test(line)) {
        registered = true;
        beginVerify();
      }
    }

    for (const stream of [proc.stdout, proc.stderr])
      if (stream)
        readline.createInterface({ input: stream }).on("line", onLine);
  }

  start();
  const cleanup = () => {
    stopped = true;
    clearTimeout(restartTimer);
    child?.kill();
  };
  if (!opts.noSignals) {
    process.on("exit", cleanup);
    for (const event of ["SIGINT", "SIGTERM", "SIGHUP"])
      process.once(event, () => process.exit(0));
  }
  return cleanup;
}

module.exports = { access, tunnel, address };
