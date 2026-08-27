document.addEventListener("DOMContentLoaded", () => {
  // Embed & Theme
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

  // Theme toggle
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

  // Habits State
  const defaultHabits = [
    { id: "h1", name: "Minum Air 2L", checks: [true, true, true, false, false, false, false] },
    { id: "h2", name: "Baca Buku / Artikel", checks: [true, false, true, true, false, false, false] },
    { id: "h3", name: "Olahraga / Jalan 15m", checks: [false, true, false, true, false, false, false] }
  ];

  let habits = [];
  try {
    const raw = localStorage.getItem("node_habits");
    habits = raw ? JSON.parse(raw) : defaultHabits;
  } catch (e) {
    habits = defaultHabits;
  }

  // Day calculations (Monday = 0 ... Sunday = 6)
  const now = new Date();
  const dayOfWeek = (now.getDay() + 6) % 7; // 0 for Mon, 6 for Sun

  // Set week range text
  const currentWeekRange = document.getElementById("currentWeekRange");
  if (currentWeekRange) {
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agt", "Sep", "Okt", "Nov", "Des"];
    currentWeekRange.textContent = `Minggu Aktif • ${monthNames[now.getMonth()]} ${now.getFullYear()}`;
  }

  const habitListBody = document.getElementById("habitListBody");
  const addHabitForm = document.getElementById("addHabitForm");
  const newHabitInput = document.getElementById("newHabitInput");
  const todayScore = document.getElementById("todayScore");
  const activeHabitsCount = document.getElementById("activeHabitsCount");
  const totalChecksCount = document.getElementById("totalChecksCount");

  function saveHabits() {
    try {
      localStorage.setItem("node_habits", JSON.stringify(habits));
    } catch (e) {}
  }

  function render() {
    habitListBody.innerHTML = "";

    let totalPossibleToday = habits.length;
    let checkedToday = 0;
    let totalChecks = 0;

    habits.forEach((habit, hIdx) => {
      const tr = document.createElement("tr");
      tr.className = "habit-row";

      // Habit Name
      const nameTd = document.createElement("td");
      nameTd.className = "habit-name-cell";
      nameTd.textContent = habit.name;
      tr.appendChild(nameTd);

      // 7 Days
      for (let d = 0; d < 7; d++) {
        const td = document.createElement("td");
        td.className = "habit-check-cell";

        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = `check-dot ${habit.checks[d] ? "checked" : ""} ${d === dayOfWeek ? "today-dot" : ""}`;
        dot.textContent = habit.checks[d] ? "✓" : "";
        dot.title = habit.checks[d] ? "Selesai" : "Tandai";

        if (habit.checks[d]) {
          totalChecks++;
          if (d === dayOfWeek) checkedToday++;
        }

        dot.addEventListener("click", () => {
          habit.checks[d] = !habit.checks[d];
          saveHabits();
          render();
        });

        td.appendChild(dot);
        tr.appendChild(td);
      }

      // Delete Button
      const delTd = document.createElement("td");
      delTd.className = "habit-check-cell";
      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "delete-habit-btn";
      delBtn.textContent = "✕";
      delBtn.title = "Hapus target";
      delBtn.addEventListener("click", () => {
        habits.splice(hIdx, 1);
        saveHabits();
        render();
      });
      delTd.appendChild(delBtn);
      tr.appendChild(delTd);

      habitListBody.appendChild(tr);
    });

    // Summary calculations
    const scorePct = totalPossibleToday > 0 ? Math.round((checkedToday / totalPossibleToday) * 100) : 0;
    todayScore.textContent = `${scorePct}%`;
    activeHabitsCount.textContent = `${habits.length}`;
    totalChecksCount.textContent = `${totalChecks}`;
  }

  addHabitForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = newHabitInput.value.trim();
    if (!val) return;

    habits.push({
      id: "h_" + Date.now(),
      name: val,
      checks: [false, false, false, false, false, false, false]
    });

    newHabitInput.value = "";
    saveHabits();
    render();
  });

  render();
});
