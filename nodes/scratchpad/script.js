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

  // Scratchpad state & elements
  const scratchText = document.getElementById("scratchText");
  const wordCount = document.getElementById("wordCount");
  const charCount = document.getElementById("charCount");
  const btnCopyNote = document.getElementById("btnCopyNote");
  const btnClearNote = document.getElementById("btnClearNote");

  // Load saved note
  const savedNote = localStorage.getItem("node_scratchpad") || "";
  scratchText.value = savedNote;

  function updateCounts() {
    const val = scratchText.value;
    const trimmed = val.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const chars = val.length;

    wordCount.textContent = `${words} kata`;
    charCount.textContent = `${chars} karakter`;
  }

  scratchText.addEventListener("input", () => {
    localStorage.setItem("node_scratchpad", scratchText.value);
    updateCounts();
  });

  btnCopyNote.addEventListener("click", async () => {
    if (!scratchText.value) return;
    try {
      await navigator.clipboard.writeText(scratchText.value);
      const prev = btnCopyNote.textContent;
      btnCopyNote.textContent = "✓ Tersalin!";
      setTimeout(() => { btnCopyNote.textContent = prev; }, 1500);
    } catch (e) {
      scratchText.select();
      document.execCommand("copy");
    }
  });

  btnClearNote.addEventListener("click", () => {
    if (!scratchText.value) return;
    if (confirm("Hapus semua isi catatan scratchpad ini?")) {
      scratchText.value = "";
      localStorage.removeItem("node_scratchpad");
      updateCounts();
    }
  });

  updateCounts();
});
