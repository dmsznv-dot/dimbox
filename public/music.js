// Local CC BY 4.0 recordings by Kevin MacLeod. See README for credits.
const sound = (() => {
  const sourceBase = new URL(".", document.currentScript.src);
  let playing,
    request = 0;
  const files = new Map();
  function fade(seconds = 0.5) {
    const prev = playing;
    playing = null;
    if (!prev) return;
    prev.volume.gain.setTargetAtTime(0, ctx.currentTime, seconds / 5);
    setTimeout(() => {
      prev.audio.pause();
      prev.source.disconnect();
      prev.volume.disconnect();
    }, 1000 * seconds);
  }
  async function music(v) {
    const ticket = ++request;
    const title =
      v.phase === "drum" ||
      (!v.game && ["reveal", "vote", "result"].includes(v.phase))
        ? null
        : v.phase === "end" || v.phase === "lobby"
          ? "carnival"
          : v.round === 3
            ? "leblon"
            : ["vote", "result"].includes(v.phase)
              ? "suvaco"
              : v.round === 1
                ? "lagoa"
                : "leblon";
    if (!title) {
      fade(0.25);
      return;
    }
    if (playing?.title === title) return;
    if (!files.has(title))
      files.set(
        title,
        fetch(new URL("audio/" + title + ".mp3", sourceBase))
          .then((r) => {
            if (!r.ok) throw Error(title);
            return r.blob();
          })
          .then((b) => URL.createObjectURL(b)),
      );
    try {
      const url = await files.get(title);
      if (ticket !== request || !enabled) return;
      const audio = new Audio(url),
        source = ctx.createMediaElementSource(audio),
        volume = ctx.createGain();
      source.connect(volume).connect(master);
      volume.gain.value = 0;
      audio.loop = true;
      if (v.phase === "end") audio.currentTime = 63;
      else if (v.phase === "vote")
        audio.currentTime = 12 + (((v.round - 1) % 4) + 1) * 21;
      else if (v.round === 3) audio.currentTime = 70;
      await audio.play();
      if (ticket !== request) {
        audio.pause();
        source.disconnect();
        volume.disconnect();
        return;
      }
      fade();
      playing = { title, audio, source, volume };
      volume.gain.setTargetAtTime(
        v.phase === "lobby" ? 0.65 : 0.5,
        ctx.currentTime,
        0.25,
      );
    } catch (e) {
      files.delete(title);
      console.warn("Ошибка воспроизведения", e);
    }
  }
  let ctx,
    master,
    bus,
    buffer,
    enabled = localStorage.dimMuted !== "1",
    state,
    key;
  function label() {
    const el = document.querySelector(".audioSwitch");
    if (el)
      el.textContent =
        enabled && ctx?.state === "running" ? "♫ Звук вкл." : "♫ Включить звук";
  }
  function stop(keepMusic = false) {
    if (!keepMusic) {
      request++;
      fade(0.06);
    }
    key = null;
    if (bus) {
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
      const old = bus;
      setTimeout(() => old.disconnect(), 160);
      bus = null;
    }
  }
  function tone(note, t, d, g = 0.05, type = "sine", end = null) {
    const o = ctx.createOscillator(),
      v = ctx.createGain(),
      hz = (n) => 440 * 2 ** ((n - 69) / 12);
    o.type = type;
    o.frequency.value = hz(note);
    if (end !== null)
      o.frequency.exponentialRampToValueAtTime(hz(end), t + d * 0.82);
    v.gain.setValueAtTime(0.0001, t);
    v.gain.linearRampToValueAtTime(g, t + 0.012);
    v.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(v).connect(bus);
    o.start(t);
    o.stop(t + d + 0.02);
  }
  function hit(t, g = 0.07, d = 0.09, f = 3200) {
    const o = ctx.createBufferSource(),
      v = ctx.createGain(),
      filter = ctx.createBiquadFilter();
    o.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.value = f;
    v.gain.setValueAtTime(g, t);
    v.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(filter).connect(v).connect(bus);
    o.start(t, Math.random() * 0.25, d);
  }
  function speak(t) {
    const words = delivery(state);
    const contour = [
      [0, 3, -2, 2, 6, 3, -1],
      [0, -3, 4, 0, 1, -1, 5],
      [2, 0, 1, 6, 4, 3, -3],
    ][state.seq % 3];
    for (const { word, start, d, i } of words) {
      const last = i === words.length - 1;
      const base =
        135 + contour[i % contour.length] * 5 + (state.round || 0) * 6;
      const count = Math.max(
        1,
        Math.min(3, (word.match(/[ауоыиэяюёе]/gi) || []).length),
      );
      for (let j = 0; j < count; j++) {
        const at = t + start + (j * d) / count,
          len = (d / count) * 0.97;
        const voice = ctx.createOscillator(),
          v = ctx.createGain();
        voice.type = "sawtooth";
        const pitch = base + (j % 2 ? 14 : 0);
        voice.frequency.setValueAtTime(pitch * 0.92, at);
        voice.frequency.linearRampToValueAtTime(pitch * 1.1, at + len * 0.45);
        voice.frequency.linearRampToValueAtTime(
          pitch * (last ? (word.includes("?") ? 1.38 : 0.79) : 1),
          at + len,
        );
        v.gain.setValueAtTime(0.0001, at);
        v.gain.linearRampToValueAtTime(0.38, at + 0.018);
        v.gain.linearRampToValueAtTime(0.15, at + len * 0.8);
        v.gain.exponentialRampToValueAtTime(0.0001, at + len);
        for (const f of [275 + (i % 3) * 45, 780 + j * 145]) {
          const filter = ctx.createBiquadFilter();
          filter.type = "bandpass";
          filter.frequency.value = f;
          filter.Q.value = 3.4;
          voice.connect(filter).connect(v);
        }
        v.connect(bus);
        voice.start(at);
        voice.stop(at + len + 0.01);
      }
    }
  }
  function play() {
    if (!enabled || !state || state.paused || ctx?.state !== "running") return;
    const id = state.room + "/" + state.seq;
    if (id === key) return;
    stop(true);
    music(state);
    key = id;
    bus = ctx.createGain();
    bus.connect(master);
    const { phase, round, game } = state;

    const t = ctx.currentTime + 0.04;
    if (phase === "drum") {
      const duration = Math.max(0.5, state.left - 0.3);
      for (let i = 0; i < 80; i++) {
        const a = i / 80;
        hit(
          t + duration * (1.55 * a - 0.55 * a * a),
          0.12 + 0.55 * a,
          0.15,
          1250 + (i % 2) * 500,
        );
        if (i % 3 === 0)
          tone(
            45,
            t + duration * (1.55 * a - 0.55 * a * a),
            0.1,
            0.08,
            "sine",
            34,
          );
      }
      speak(t);
      return;
    }
    speak(t);
    if (phase === "end" || phase === "intro" || phase === "qualifier") {
      [60, 64, 67, 72, 76, 79, 84].forEach((n, i) =>
        tone(n, t + i * 0.125, 0.85, 0.115, "triangle"),
      );
      hit(t, 0.34, 0.55);
      hit(t + 0.8, 0.45, 0.6);
    }
    if (!game && phase === "vote") {
      tone(65, t, 0.32, 0.095, "triangle");
      tone(72, t + 0.16, 0.42, 0.09, "triangle");
    }
    if (!game && phase === "result" && state.duel.some((d) => d.count)) {
      const count = state.duel.some((d) => d.bonus) ? 95 : 52;
      for (let i = 0; i < count; i++)
        hit(
          t + 0.35 + i * 0.023 + Math.random() * 0.06,
          0.17 * (1 - i / count) + 0.03,
          0.12,
          900 + Math.random() * 2400,
        );
    }
    if (phase === "result")
      for (let j = 0; j < 8; j++)
        tone(70 + j * 2, t + 0.42 + j * 0.105, 0.12, 0.064);
  }
  async function start() {
    if (!enabled || !host) return;
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.53;
      master.connect(ctx.destination);
      buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const a = buffer.getChannelData(0);
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    }
    await ctx.resume();
    play();
    label();
  }
  document.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".audioSwitch") && ctx?.state !== "running") start();
  });
  return {
    sync(v) {
      const old = state;
      state = v;
      if (bus && v.phase === "reveal" && v.shown > old?.shown && !v.paused) {
        const t = ctx.currentTime;
        hit(t, 0.16, 0.12, 1600);
        tone(53 + v.shown * 3, t, 0.23, 0.12, "triangle", 66 + v.shown);
      }
      if (v.paused) stop();
      else play();
      if (
        bus &&
        old?.seq === v.seq &&
        v.phase === "lobby" &&
        v.players.length > old.players.length
      ) {
        tone(72, ctx.currentTime, 0.19);
        tone(79, ctx.currentTime + 0.09, 0.26);
      }
      label();
    },
    tick(t) {
      if (state) state.left = t;
      if (
        bus &&
        t <= 5 &&
        ["vote", "write", "make", "paint", "lines"].includes(state.phase)
      )
        tone(78, ctx.currentTime, 0.095, 0.075);
    },
    stop,
    toggle() {
      enabled = !(enabled && ctx?.state === "running");
      localStorage.dimMuted = enabled ? "0" : "1";
      if (enabled) start();
      else stop();
      label();
    },
  };
})();
