// Clock Node Logic & Embed Mode Engine
(function () {
  const urlParams = new URLSearchParams(window.location.search);
  const isEmbed = urlParams.get('embed') === 'true' || window.self !== window.top;
  const paramTheme = urlParams.get('theme');
  const paramMode = urlParams.get('mode');
  const paramFormat = urlParams.get('format');
  const paramTz = urlParams.get('tz');

  // Embed Mode setup
  if (isEmbed) {
    document.body.classList.add('is-embedded');
  }

  // Theme setup
  if (paramTheme) {
    document.documentElement.setAttribute('data-theme', paramTheme);
  } else {
    const savedTheme = localStorage.getItem('node_theme') || 'warm';
    document.documentElement.setAttribute('data-theme', savedTheme);
  }

  let is24h = paramFormat === '12h' ? false : true;
  let isDigital = paramMode === 'analog' ? false : true;
  let selectedTz = paramTz || 'local';
  let soundTick = isEmbed ? false : true; // Silent by default when embedded

  const timeEl = document.getElementById("time");
  const dateEl = document.getElementById("date");
  const dayPercentFill = document.getElementById("dayPercentFill");
  const dayPercentText = document.getElementById("dayPercentText");

  const btnDigital = document.getElementById("btnDigital");
  const btnAnalog = document.getElementById("btnAnalog");
  const btn24h = document.getElementById("btn24h");
  const btn12h = document.getElementById("btn12h");
  const tzSelect = document.getElementById("tzSelect");
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const tickSoundToggle = document.getElementById("tickSoundToggle");
  const tickIcon = document.getElementById("tickIcon");

  const digitalView = document.getElementById("digitalView");
  const analogView = document.getElementById("analogView");
  const hourHand = document.getElementById("hourHand");
  const minHand = document.getElementById("minHand");
  const secHand = document.getElementById("secHand");

  if (tzSelect && selectedTz !== 'local') {
    tzSelect.value = selectedTz;
  }

  if (tickIcon) {
    tickIcon.textContent = soundTick ? "🔊" : "🔇";
  }

  // Initial state setup
  if (!isDigital) {
    if (btnAnalog) btnAnalog.classList.add("active");
    if (btnDigital) btnDigital.classList.remove("active");
    if (digitalView) digitalView.style.display = "none";
    if (analogView) analogView.style.display = "flex";
  }

  if (!is24h) {
    if (btn12h) btn12h.classList.add("active");
    if (btn24h) btn24h.classList.remove("active");
  }

  // Audio Context for soft tick
  let audioCtx = null;
  function playSoftTick() {
    if (!soundTick) return;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(800, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.012, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.02);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.02);
    } catch (e) {}
  }

  function tick() {
    const now = new Date();
    let timeString = "";
    let dateString = "";

    const tzOption = selectedTz === "local" ? undefined : selectedTz;

    try {
      timeString = now.toLocaleTimeString([], {
        timeZone: tzOption,
        hour12: !is24h,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });

      dateString = now.toLocaleDateString([], {
        timeZone: tzOption,
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
      });
    } catch (e) {
      timeString = now.toLocaleTimeString([], { hour12: !is24h });
      dateString = now.toLocaleDateString([], { weekday: "long", year: "numeric", month: "long", day: "numeric" });
    }

    if (timeEl) timeEl.textContent = timeString;
    if (dateEl) dateEl.textContent = dateString;

    // Day Progress calculation
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const seconds = now.getSeconds();
    const totalSecondsToday = hours * 3600 + minutes * 60 + seconds;
    const dayPercent = ((totalSecondsToday / 86400) * 100).toFixed(1);

    if (dayPercentFill) dayPercentFill.style.width = `${dayPercent}%`;
    if (dayPercentText) dayPercentText.textContent = `${dayPercent}%`;

    // Analog Hands
    if (!isDigital) {
      const secDeg = (seconds / 60) * 360;
      const minDeg = ((minutes + seconds / 60) / 60) * 360;
      const hourDeg = (((hours % 12) + minutes / 60) / 12) * 360;

      if (secHand) secHand.style.transform = `rotate(${secDeg}deg)`;
      if (minHand) minHand.style.transform = `rotate(${minDeg}deg)`;
      if (hourHand) hourHand.style.transform = `rotate(${hourDeg}deg)`;
    }

    playSoftTick();
  }

  // View switches
  if (btnDigital && btnAnalog) {
    btnDigital.addEventListener("click", () => {
      isDigital = true;
      btnDigital.classList.add("active");
      btnAnalog.classList.remove("active");
      if (digitalView) digitalView.style.display = "block";
      if (analogView) analogView.style.display = "none";
      tick();
    });

    btnAnalog.addEventListener("click", () => {
      isDigital = false;
      btnAnalog.classList.add("active");
      btnDigital.classList.remove("active");
      if (digitalView) digitalView.style.display = "none";
      if (analogView) analogView.style.display = "flex";
      tick();
    });
  }

  // 12/24H switches
  if (btn24h && btn12h) {
    btn24h.addEventListener("click", () => {
      is24h = true;
      btn24h.classList.add("active");
      btn12h.classList.remove("active");
      tick();
    });

    btn12h.addEventListener("click", () => {
      is24h = false;
      btn12h.classList.add("active");
      btn24h.classList.remove("active");
      tick();
    });
  }

  // Timezone switch
  if (tzSelect) {
    tzSelect.addEventListener("change", (e) => {
      selectedTz = e.target.value;
      tick();
    });
  }

  // Theme toggle switch
  const themes = ["warm", "dark", "light", "cyber"];
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      const currentTheme = document.documentElement.getAttribute("data-theme") || "warm";
      const nextIdx = (themes.indexOf(currentTheme) + 1) % themes.length;
      const nextTheme = themes[nextIdx >= 0 ? nextIdx : 0];
      document.documentElement.setAttribute("data-theme", nextTheme);
      localStorage.setItem("node_theme", nextTheme);
    });
  }

  // Sound toggle
  if (tickSoundToggle && tickIcon) {
    tickSoundToggle.addEventListener("click", () => {
      soundTick = !soundTick;
      tickIcon.textContent = soundTick ? "🔊" : "🔇";
    });
  }

  tick();
  setInterval(tick, 1000);
})();
