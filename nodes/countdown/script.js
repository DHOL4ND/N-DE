// Countdown Node Logic & Embed Engine
(function () {
  const urlParams = new URLSearchParams(window.location.search);
  const isEmbed = urlParams.get('embed') === 'true' || window.self !== window.top;
  const paramTheme = urlParams.get('theme');
  const paramEvent = urlParams.get('event');
  const paramTarget = urlParams.get('target');

  if (isEmbed) {
    document.body.classList.add('is-embedded');
  }

  if (paramTheme) {
    document.documentElement.setAttribute('data-theme', paramTheme);
  } else {
    const savedTheme = localStorage.getItem('node_theme') || 'warm';
    document.documentElement.setAttribute('data-theme', savedTheme);
  }

  const eventNameInput = document.getElementById("eventNameInput");
  const targetInput = document.getElementById("targetInput");
  const dDays = document.getElementById("dDays");
  const dHours = document.getElementById("dHours");
  const dMinutes = document.getElementById("dMinutes");
  const dSeconds = document.getElementById("dSeconds");
  const countdownStatus = document.getElementById("countdownStatus");

  // Load event name
  const savedName = paramEvent || localStorage.getItem("node_cd_name") || "Special Moment";
  if (eventNameInput) eventNameInput.value = savedName;

  let targetDate = null;
  const savedTargetStr = paramTarget || localStorage.getItem("node_cd_target");

  if (savedTargetStr && !isNaN(new Date(savedTargetStr).getTime())) {
    targetDate = new Date(savedTargetStr);
  } else {
    // Default to upcoming midnight + 1 day
    const now = new Date();
    targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 18, 0, 0);
  }

  function formatDateTimeLocal(d) {
    const pad = (n) => String(n).padStart(2, "0");
    const year = d.getFullYear();
    const month = pad(d.getMonth() + 1);
    const day = pad(d.getDate());
    const hours = pad(d.getHours());
    const minutes = pad(d.getMinutes());
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }

  if (targetInput) {
    targetInput.value = formatDateTimeLocal(targetDate);
  }

  function saveConfig() {
    if (!isEmbed) {
      if (eventNameInput) localStorage.setItem("node_cd_name", eventNameInput.value);
      if (targetDate) localStorage.setItem("node_cd_target", targetDate.toISOString());
    }
  }

  function setTarget(date) {
    targetDate = date;
    if (targetInput) targetInput.value = formatDateTimeLocal(date);
    saveConfig();
    update();
  }

  // Presets
  const presetMidnight = document.getElementById("presetMidnight");
  const presetWeekend = document.getElementById("presetWeekend");
  const preset24h = document.getElementById("preset24h");
  const presetNewYear = document.getElementById("presetNewYear");
  const themeToggleBtn = document.getElementById("themeToggleBtn");

  // Theme toggle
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

  if (presetMidnight) {
    presetMidnight.addEventListener("click", () => {
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
      setTarget(nextMidnight);
    });
  }

  if (presetWeekend) {
    presetWeekend.addEventListener("click", () => {
      const now = new Date();
      const day = now.getDay();
      const daysUntilFriday = (5 - day + 7) % 7 || 7;
      const friday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilFriday, 17, 0, 0);
      setTarget(friday);
    });
  }

  if (preset24h) {
    preset24h.addEventListener("click", () => {
      const target = new Date(Date.now() + 24 * 3600 * 1000);
      setTarget(target);
    });
  }

  if (presetNewYear) {
    presetNewYear.addEventListener("click", () => {
      const now = new Date();
      const newYear = new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0);
      setTarget(newYear);
    });
  }

  if (eventNameInput) {
    eventNameInput.addEventListener("input", saveConfig);
  }

  if (targetInput) {
    targetInput.addEventListener("change", () => {
      const chosen = new Date(targetInput.value);
      if (!isNaN(chosen.getTime())) {
        targetDate = chosen;
        saveConfig();
        update();
      }
    });
  }

  let hasNotifiedArrival = false;

  function broadcastNodeEvent(eventPayload) {
    const payload = {
      ...eventPayload,
      timestamp: Date.now()
    };
    try {
      if (typeof BroadcastChannel !== "undefined") {
        new BroadcastChannel("node_widget_events").postMessage(payload);
      }
    } catch (e) {}
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ nodeEvent: payload }, "*");
      }
    } catch (e) {}
    try {
      localStorage.setItem("node_latest_event", JSON.stringify(payload));
    } catch (e) {}
  }

  function update() {
    if (!targetDate) return;
    const now = new Date();
    let ms = targetDate.getTime() - now.getTime();

    if (ms <= 0) {
      if (dDays) dDays.textContent = "00";
      if (dHours) dHours.textContent = "00";
      if (dMinutes) dMinutes.textContent = "00";
      if (dSeconds) dSeconds.textContent = "00";
      if (countdownStatus) countdownStatus.textContent = "🎉 MOMENT HAS ARRIVED!";

      if (!hasNotifiedArrival) {
        hasNotifiedArrival = true;
        const eventName = (eventNameInput && eventNameInput.value.trim()) || "Countdown";
        broadcastNodeEvent({
          type: "timer_finished",
          source: "Countdown",
          icon: "⏳",
          message: `Countdown "${eventName}" telah tiba!`
        });
      }
      return;
    }

    hasNotifiedArrival = false;

    const days = Math.floor(ms / (1000 * 60 * 60 * 24));
    ms %= (1000 * 60 * 60 * 24);
    const hours = Math.floor(ms / (1000 * 60 * 60));
    ms %= (1000 * 60 * 60);
    const minutes = Math.floor(ms / (1000 * 60));
    ms %= (1000 * 60);
    const seconds = Math.floor(ms / 1000);

    if (dDays) dDays.textContent = String(days).padStart(2, "0");
    if (dHours) dHours.textContent = String(hours).padStart(2, "0");
    if (dMinutes) dMinutes.textContent = String(minutes).padStart(2, "0");
    if (dSeconds) dSeconds.textContent = String(seconds).padStart(2, "0");

    const eventName = (eventNameInput && eventNameInput.value.trim()) || "EVENT";
    if (countdownStatus) countdownStatus.textContent = `COUNTING DOWN TO: ${eventName.toUpperCase()}`;
  }

  update();
  setInterval(update, 1000);
})();
