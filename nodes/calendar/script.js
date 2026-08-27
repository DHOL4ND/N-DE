// Calendar Node Logic & Embed Mode Engine
(function () {
  const urlParams = new URLSearchParams(window.location.search);
  const isEmbed = urlParams.get('embed') === 'true' || window.self !== window.top;
  const paramTheme = urlParams.get('theme');

  if (isEmbed) {
    document.body.classList.add('is-embedded');
  }

  if (paramTheme) {
    document.documentElement.setAttribute('data-theme', paramTheme);
  } else {
    const savedTheme = localStorage.getItem('node_theme') || 'warm';
    document.documentElement.setAttribute('data-theme', savedTheme);
  }

  let current = new Date();
  let selectedDateKey = null;
  const notes = JSON.parse(localStorage.getItem("node_calendar_notes") || "{}");

  const names = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const monthHeading = document.getElementById("monthHeading");
  const calendarWrap = document.getElementById("calendar");
  const btnPrev = document.getElementById("prev");
  const btnNext = document.getElementById("next");
  const btnToday = document.getElementById("btnToday");
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const selectedDateLabel = document.getElementById("selectedDateLabel");
  const dayNoteInput = document.getElementById("dayNoteInput");

  function getDateKey(y, m, d) {
    return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  function render() {
    const y = current.getFullYear();
    const m = current.getMonth();
    const today = new Date();

    if (monthHeading) {
      monthHeading.textContent = new Intl.DateTimeFormat("en", {
        month: "long",
        year: "numeric"
      }).format(current);
    }

    const firstDay = new Date(y, m, 1).getDay();
    const totalDays = new Date(y, m + 1, 0).getDate();

    let html = `<div class="week">${names.map((x) => `<span>${x}</span>`).join("")}</div>`;
    html += `<div class="days">`;

    for (let i = 0; i < firstDay; i++) {
      html += `<div class="empty"></div>`;
    }

    for (let d = 1; d <= totalDays; d++) {
      const isToday = d === today.getDate() && m === today.getMonth() && y === today.getFullYear();
      const dateKey = getDateKey(y, m, d);
      const isSelected = selectedDateKey === dateKey;
      const hasNote = Boolean(notes[dateKey]);

      const classList = [
        isToday ? "today" : "",
        isSelected ? "selected" : "",
        hasNote ? "has-note" : ""
      ].filter(Boolean).join(" ");

      html += `<div class="${classList}" data-day="${d}">${d}</div>`;
    }

    html += `</div>`;
    if (calendarWrap) calendarWrap.innerHTML = html;

    // Attach click listener to day cells
    const dayCells = calendarWrap.querySelectorAll(".days div:not(.empty)");
    dayCells.forEach((cell) => {
      cell.addEventListener("click", () => {
        const dayNum = parseInt(cell.getAttribute("data-day"), 10);
        selectDate(y, m, dayNum);
      });
    });
  }

  function selectDate(y, m, d) {
    selectedDateKey = getDateKey(y, m, d);
    const dateObj = new Date(y, m, d);
    const labelStr = dateObj.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: "numeric" });
    if (selectedDateLabel) selectedDateLabel.textContent = labelStr;
    if (dayNoteInput) {
      dayNoteInput.value = notes[selectedDateKey] || "";
      if (!isEmbed) {
        dayNoteInput.focus();
      }
    }
    render();
  }

  if (dayNoteInput) {
    dayNoteInput.addEventListener("input", (e) => {
      if (!selectedDateKey) return;
      const val = e.target.value.trim();
      if (val) {
        notes[selectedDateKey] = val;
      } else {
        delete notes[selectedDateKey];
      }
      localStorage.setItem("node_calendar_notes", JSON.stringify(notes));
      render();
    });
  }

  if (btnPrev) {
    btnPrev.addEventListener("click", () => {
      current.setMonth(current.getMonth() - 1);
      render();
    });
  }

  if (btnNext) {
    btnNext.addEventListener("click", () => {
      current.setMonth(current.getMonth() + 1);
      render();
    });
  }

  if (btnToday) {
    btnToday.addEventListener("click", () => {
      current = new Date();
      const today = new Date();
      selectDate(today.getFullYear(), today.getMonth(), today.getDate());
    });
  }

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

  // Initial select today
  const initToday = new Date();
  selectDate(initToday.getFullYear(), initToday.getMonth(), initToday.getDate());
})();
