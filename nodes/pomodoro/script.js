document.addEventListener("DOMContentLoaded", () => {
  // Embed & Theme detection
  const params = new URLSearchParams(window.location.search);
  if (params.get("embed") === "true") {
    document.body.classList.add("is-embedded");
  }

  const savedTheme = localStorage.getItem("node_theme");
  const themeParam = params.get("theme");
  if (themeParam) {
    document.documentElement.setAttribute("data-theme", themeParam);
  } else if (savedTheme) {
    document.documentElement.setAttribute("data-theme", savedTheme);
  }

  // Theme Toggle
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const themes = ["warm", "dark", "light", "cyber"];
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") || "warm";
      const nextIdx = (themes.indexOf(cur) + 1) % themes.length;
      const nextTheme = themes[nextIdx >= 0 ? nextIdx : 0];
      document.documentElement.setAttribute("data-theme", nextTheme);
      localStorage.setItem("node_theme", nextTheme);
    });
  }

  // Pomodoro state
  const MODES = {
    focus: { name: "FOCUS", duration: 25 * 60 },
    short: { name: "SHORT BREAK", duration: 5 * 60 },
    long: { name: "LONG BREAK", duration: 15 * 60 }
  };

  let currentMode = "focus";
  let timeLeft = MODES.focus.duration;
  let totalTime = MODES.focus.duration;
  let timerId = null;
  let isRunning = false;
  let currentRound = 1;
  let soundEnabled = true;

  // DOM Elements
  const timerDigits = document.getElementById("timerDigits");
  const timerStatus = document.getElementById("timerStatus");
  const pomoProgressFill = document.getElementById("pomoProgressFill");
  const btnPlayPause = document.getElementById("btnPlayPause");
  const btnReset = document.getElementById("btnReset");
  const btnSoundToggle = document.getElementById("btnSoundToggle");
  const roundCounter = document.getElementById("roundCounter");
  const sessionStat = document.getElementById("sessionStat");
  const modeButtons = document.querySelectorAll(".mode-btn");

  // Web Audio chime
  let audioCtx = null;
  function playChime() {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.3); // A5

      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.9);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.9);
    } catch (e) {
      console.warn("Audio chime error:", e);
    }
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function updateDisplay() {
    timerDigits.textContent = formatTime(timeLeft);
    const pct = ((totalTime - timeLeft) / totalTime) * 100;
    pomoProgressFill.style.width = `${pct}%`;

    if (isRunning) {
      timerStatus.textContent = `${MODES[currentMode].name} SEDANG BERJALAN`;
    } else {
      timerStatus.textContent = timeLeft === totalTime ? `SIAP UNTUK ${MODES[currentMode].name}` : `PAUSED`;
    }

    // Update round dots
    const dots = roundCounter.querySelectorAll(".round-dot");
    dots.forEach((dot, idx) => {
      dot.className = `round-dot ${idx < currentRound ? "active" : ""}`;
    });
    sessionStat.textContent = `Sesi ${currentRound} dari 4 (Total Fokus Hari Ini)`;
  }

  function broadcastNodeEvent(eventPayload) {
    const payload = {
      ...eventPayload,
      timestamp: Date.now()
    };
    // 1) BroadcastChannel
    try {
      if (typeof BroadcastChannel !== "undefined") {
        new BroadcastChannel("node_widget_events").postMessage(payload);
      }
    } catch (e) {}

    // 2) postMessage to parent window
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ nodeEvent: payload }, "*");
      }
    } catch (e) {}

    // 3) localStorage event fallback
    try {
      localStorage.setItem("node_latest_event", JSON.stringify(payload));
    } catch (e) {}
  }

  function tick() {
    if (timeLeft > 0) {
      timeLeft--;
      updateDisplay();
    } else {
      clearInterval(timerId);
      timerId = null;
      isRunning = false;
      btnPlayPause.textContent = "Mulai Lagi";
      playChime();

      const finishedModeName = MODES[currentMode].name;
      broadcastNodeEvent({
        type: "timer_finished",
        source: "Pomodoro",
        icon: "🍅",
        message: `Sesi ${finishedModeName} telah selesai!`
      });

      if (currentMode === "focus") {
        if (currentRound >= 4) {
          currentRound = 1;
          switchMode("long");
        } else {
          currentRound++;
          switchMode("short");
        }
      } else {
        switchMode("focus");
      }
      updateDisplay();
    }
  }

  function togglePlayPause() {
    if (isRunning) {
      clearInterval(timerId);
      timerId = null;
      isRunning = false;
      btnPlayPause.textContent = "Lanjutkan";
    } else {
      isRunning = true;
      btnPlayPause.textContent = "Jeda (Pause)";
      timerId = setInterval(tick, 1000);
    }
    updateDisplay();
  }

  function resetTimer() {
    clearInterval(timerId);
    timerId = null;
    isRunning = false;
    timeLeft = MODES[currentMode].duration;
    totalTime = MODES[currentMode].duration;
    btnPlayPause.textContent = `Mulai ${MODES[currentMode].name}`;
    updateDisplay();
  }

  function switchMode(mode) {
    currentMode = mode;
    totalTime = MODES[mode].duration;
    timeLeft = totalTime;
    modeButtons.forEach(b => {
      b.classList.toggle("active", b.getAttribute("data-mode") === mode);
    });
    resetTimer();
  }

  modeButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      const m = btn.getAttribute("data-mode");
      if (m) switchMode(m);
    });
  });

  btnPlayPause.addEventListener("click", togglePlayPause);
  btnReset.addEventListener("click", resetTimer);

  if (btnSoundToggle) {
    btnSoundToggle.addEventListener("click", () => {
      soundEnabled = !soundEnabled;
      btnSoundToggle.textContent = soundEnabled ? "🔔" : "🔕";
      btnSoundToggle.style.opacity = soundEnabled ? "1" : "0.5";
    });
  }

  updateDisplay();
});
