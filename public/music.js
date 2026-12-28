// Original 16-step arrangements. Scale degrees are MIDI offsets from each bar's root.
const sound = (() => {
  const tracks = [
    {
      bpm: 98,
      bass: [41, 46, 43, 48],
      lead: [
        12,
        null,
        16,
        19,
        null,
        21,
        null,
        19,
        16,
        null,
        14,
        null,
        12,
        null,
        7,
        null,
      ],
    },
    {
      bpm: 112,
      bass: [45, 38, 41, 40],
      lead: [
        12,
        15,
        null,
        19,
        null,
        22,
        19,
        null,
        17,
        null,
        15,
        12,
        null,
        7,
        10,
        null,
      ],
    },
    {
      bpm: 128,
      bass: [38, 41, 36, 43],
      lead: [
        12,
        null,
        19,
        24,
        22,
        null,
        19,
        15,
        12,
        15,
        null,
        19,
        17,
        null,
        15,
        10,
      ],
    },
    {
      bpm: 146,
      bass: [40, 36, 38, 35],
      lead: [12, 19, 24, 19, 15, 22, 27, 22, 12, 19, 24, 19, 15, 19, 22, 24],
    },
    {
      bpm: 104,
      bass: [43, 48, 40, 45],
      lead: [
        12,
        null,
        16,
        19,
        null,
        24,
        21,
        19,
        16,
        null,
        19,
        21,
        24,
        null,
        19,
        null,
      ],
    },
  ];
  let ctx,
    master,
    bus,
    buffer,
    enabled = localStorage.dimMuted !== "1",
    state,
    key,
    step,
    next,
    timer;
  function label() {
    const el = document.querySelector(".audioSwitch");
    if (el)
      el.textContent =
        enabled && ctx?.state === "running" ? "♫ Звук вкл." : "♫ Включить звук";
  }
  function stop() {
    clearInterval(timer);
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
    const contours = [
      [53, 60, 55, 64],
      [58, 56, 62, 69, 65],
      [65, 57, 62, 55],
      [56, 56, 59, 64, 71],
    ];
    const notes = contours[state.seq % 4];
    notes.forEach((n, i) => {
      const start = t + i * 0.175,
        last = i === notes.length - 1,
        d = last ? 0.48 : 0.23;
      const to = n + (last ? (state.phase === "intro" ? 6 : -6) : 3);
      tone(n, start, d, 0.19, "triangle", to);
      tone(n + 12, start, d, 0.075, "sine", to + 12);
      tone(n + 19, start, d, 0.034, "sine", to + 19);
    });
  }
  function play() {
    if (!enabled || !state || state.paused || ctx?.state !== "running") return;
    const id = state.room + "/" + state.seq;
    if (id === key) return;
    stop();
    key = id;
    bus = ctx.createGain();
    bus.connect(master);
    const { phase, round, game } = state;
    const track = tracks[phase === "end" ? 4 : round || 0];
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
      return;
    }
    if (
      [
        "intro",
        "scores",
        "write",
        "paint",
        "make",
        "lines",
        "result",
        "end",
      ].includes(phase)
    )
      speak(t + 0.09);
    if (phase === "end" || phase === "intro") {
      [60, 64, 67, 72, 76, 79, 84].forEach((n, i) =>
        tone(n, t + i * 0.125, 0.85, 0.115, "triangle"),
      );
      hit(t, 0.34, 0.55);
      hit(t + 0.8, 0.45, 0.6);
    }
    if (phase === "result")
      for (let j = 0; j < 8; j++)
        tone(70 + j * 2, t + 0.42 + j * 0.105, 0.12, 0.064);
    step = 0;
    next = t + (phase === "end" ? 1 : 0);
    function schedule() {
      if (ctx.currentTime - next > 0.3) next = ctx.currentTime + 0.02;
      while (next < ctx.currentTime + 0.15) {
        const k = step % 16,
          bar = Math.floor(step / 16),
          root = track.bass[bar % 4] + (game ? 3 : 0);
        const beat = 15 / track.bpm;
        if (k % 4 === 0) tone(49, next, 0.18, 0.22, "sine", 27);
        if (k % 8 === 4) hit(next, 0.17, 0.13, 1800);
        if (k % 4 === 2 || (round === 3 && k % 2)) hit(next, 0.075, 0.05, 7600);
        if ([0, 3, 6, 8, 11, 14].includes(k))
          tone(
            root + (k === 6 ? 7 : k === 14 ? 12 : 0),
            next,
            beat * 2.7,
            0.115,
            "triangle",
          );
        if (k === 2 || k === 10)
          for (const n of [12, round && phase !== "end" ? 15 : 16, 19])
            tone(root + n, next, 0.38, 0.034, "triangle");
        const melody = track.lead[(k + (bar % 2 ? 4 : 0)) % 16];
        if (melody !== null && (bar % 4 !== 3 || k < 6))
          tone(
            root + melody + (game ? 0 : 12),
            next,
            beat * 2.4,
            0.046,
            game ? "triangle" : "sine",
          );
        next += beat;
        step++;
      }
    }
    schedule();
    timer = setInterval(schedule, 55);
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
