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

  // Quotes Database
  const quotes = [
    { text: "The secret of change is to focus all of your energy not on fighting the old, but on building the new.", author: "Socrates", topic: "Focus" },
    { text: "Simplicity is the prerequisite for reliability.", author: "Edsger W. Dijkstra", topic: "Clarity" },
    { text: "We suffer more often in imagination than in reality.", author: "Seneca", topic: "Stoicism" },
    { text: "It is not that we have a short time to live, but that we waste a lot of it.", author: "Seneca", topic: "Time" },
    { text: "Do not seek for things to happen the way you want them to; rather, wish that what happens happens the way it happens.", author: "Epictetus", topic: "Peace" },
    { text: "He who has a why to live can bear almost any how.", author: "Friedrich Nietzsche", topic: "Purpose" },
    { text: "The impediment to action advances action. What stands in the way becomes the way.", author: "Marcus Aurelius", topic: "Action" },
    { text: "Muddy water is best cleared by leaving it alone.", author: "Alan Watts", topic: "Mindfulness" },
    { text: "Perfection is achieved, not when there is nothing more to add, but when there is nothing left to take away.", author: "Antoine de Saint-Exupéry", topic: "Design" },
    { text: "Waktu yang terbuang sia-sia bukanlah kegagalan hari ini, melainkan peringatan berharga untuk fokus kembali.", author: "NØDE Thoughts", topic: "Mindset" }
  ];

  let currentIndex = 0;
  const quoteText = document.getElementById("quoteText");
  const quoteAuthor = document.getElementById("quoteAuthor");
  const quoteTopic = document.getElementById("quoteTopic");
  const btnNextQuote = document.getElementById("btnNextQuote");
  const btnCopyQuote = document.getElementById("btnCopyQuote");
  const btnFavQuote = document.getElementById("btnFavQuote");

  let favorites = [];
  try {
    favorites = JSON.parse(localStorage.getItem("node_fav_quotes") || "[]");
  } catch (e) {}

  function showQuote(idx) {
    currentIndex = idx % quotes.length;
    const q = quotes[currentIndex];
    quoteText.textContent = q.text;
    quoteAuthor.textContent = q.author;
    quoteTopic.textContent = q.topic;

    const isFav = favorites.some(item => item.text === q.text);
    btnFavQuote.textContent = isFav ? "❤️ Tersimpan" : "🤍 Simpan";
  }

  // Random initial quote
  showQuote(Math.floor(Math.random() * quotes.length));

  btnNextQuote.addEventListener("click", () => {
    showQuote(currentIndex + 1);
  });

  btnCopyQuote.addEventListener("click", async () => {
    const q = quotes[currentIndex];
    const textToCopy = `"${q.text}" — ${q.author}`;
    try {
      await navigator.clipboard.writeText(textToCopy);
      const prev = btnCopyQuote.textContent;
      btnCopyQuote.textContent = "✓ Tersalin!";
      setTimeout(() => { btnCopyQuote.textContent = prev; }, 1500);
    } catch (e) {}
  });

  btnFavQuote.addEventListener("click", () => {
    const q = quotes[currentIndex];
    const favIdx = favorites.findIndex(item => item.text === q.text);
    if (favIdx >= 0) {
      favorites.splice(favIdx, 1);
      btnFavQuote.textContent = "🤍 Simpan";
    } else {
      favorites.push(q);
      btnFavQuote.textContent = "❤️ Tersimpan";
    }
    localStorage.setItem("node_fav_quotes", JSON.stringify(favorites));
  });
});
