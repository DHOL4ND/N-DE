// NØDE — Interactive Dashboard Engine, Live Card Previews, Simulator & Workspace Studio
(function () {
  let currentTheme = localStorage.getItem("node_theme") || "warm";
  let soundEnabled = localStorage.getItem("node_sound") === "true";
  let activeFilter = "all";
  let searchQuery = "";
  let cardDisplayMode = localStorage.getItem("node_card_mode") || "badge"; // 'badge' | 'live'
  let currentViewTab = "gallery"; // 'gallery' | 'workspace'
  
  let favorites = [];
  try {
    favorites = JSON.parse(localStorage.getItem("node_favorites") || "[]");
  } catch (e) {
    favorites = [];
  }

  // 1. THEME ENGINE
  function applyTheme(theme) {
    currentTheme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("node_theme", theme);

    const buttons = document.querySelectorAll(".theme-btn");
    buttons.forEach((btn) => {
      if (btn.getAttribute("data-theme-val") === theme) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    });

    // Sync theme to Workspace iframes & live card iframes
    syncIframesTheme(theme);
  }

  function syncIframesTheme(theme) {
    // Sync Workspace studio iframes
    const wsIframes = document.querySelectorAll(".bento-iframe-wrap iframe");
    wsIframes.forEach((ifr) => {
      try {
        const url = new URL(ifr.src);
        url.searchParams.set("theme", theme);
        ifr.src = url.toString();
      } catch (e) {}
    });

    // Sync mini preview iframes in cards if active
    if (cardDisplayMode === "live") {
      const cardIframes = document.querySelectorAll(".card-mini-iframe");
      cardIframes.forEach((ifr) => {
        try {
          const url = new URL(ifr.src);
          url.searchParams.set("theme", theme);
          ifr.src = url.toString();
        } catch (e) {}
      });
    }
  }

  applyTheme(currentTheme);

  const themePicker = document.getElementById("themePicker");
  if (themePicker) {
    themePicker.addEventListener("click", (e) => {
      const btn = e.target.closest(".theme-btn");
      if (btn) {
        const theme = btn.getAttribute("data-theme-val");
        applyTheme(theme);
        playHapticBeep(440, 0.05);
      }
    });
  }

  // 2. AUDIO SYNTH ENGINE (Micro feedback)
  let audioCtx = null;
  function playHapticBeep(freq = 520, duration = 0.04) {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.015, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (err) {}
  }

  const soundToggle = document.getElementById("soundToggle");
  const soundIcon = document.getElementById("soundIcon");
  if (soundToggle && soundIcon) {
    soundIcon.textContent = soundEnabled ? "🔊" : "🔇";
    soundToggle.addEventListener("click", () => {
      soundEnabled = !soundEnabled;
      localStorage.setItem("node_sound", soundEnabled);
      soundIcon.textContent = soundEnabled ? "🔊" : "🔇";
      if (soundEnabled) {
        playHapticBeep(600, 0.08);
        showToast("Audio interaktif diaktifkan");
      } else {
        showToast("Audio interaktif dimatikan");
      }
    });
  }

  // 3. TOAST NOTIFICATION & GLOBAL WIDGET EVENT BUS
  let toastTimer = null;
  function showToast(message, options = {}) {
    const toast = document.getElementById("toastNotification");
    const toastMsg = document.getElementById("toastMessage");
    const toastIcon = toast ? toast.querySelector(".toast-icon") : null;
    if (!toast || !toastMsg) return;

    toastMsg.textContent = message;
    
    if (options.icon && toastIcon) {
      toastIcon.textContent = options.icon;
    } else if (toastIcon) {
      toastIcon.textContent = "✓";
    }

    if (options.type === "event") {
      toast.classList.add("widget-event-toast");
    } else {
      toast.classList.remove("widget-event-toast");
    }

    toast.classList.add("show");

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
      toast.classList.remove("widget-event-toast");
    }, options.duration || 3200);
  }

  // Global Widget Event Bus (BroadcastChannel + postMessage + localStorage event fallback)
  function handleWidgetGlobalEvent(eventData) {
    if (!eventData || typeof eventData !== "object") return;
    const { type, source, message, icon, details } = eventData;

    if (type === "timer_finished" || type === "widget_event") {
      const displayMsg = message || `Timer ${source || "Widget"} telah selesai!`;
      showToast(displayMsg, {
        icon: icon || "⏱️",
        type: "event",
        duration: 4500
      });
      playHapticBeep(784, 0.12); // G5 gentle notification sound
    }
  }

  // 1) BroadcastChannel listener
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const nodeChannel = new BroadcastChannel("node_widget_events");
      nodeChannel.onmessage = (e) => {
        handleWidgetGlobalEvent(e.data);
      };
    }
  } catch (err) {
    console.warn("BroadcastChannel not available:", err);
  }

  // 2) window postMessage listener (for iframes talking to parent or between frames)
  window.addEventListener("message", (e) => {
    if (e.data && e.data.nodeEvent) {
      handleWidgetGlobalEvent(e.data.nodeEvent);
    }
  });

  // 3) storage event listener (cross-tab / cross-frame fallback)
  window.addEventListener("storage", (e) => {
    if (e.key === "node_latest_event" && e.newValue) {
      try {
        const data = JSON.parse(e.newValue);
        // Only handle if triggered within the last 3 seconds
        if (data && (Date.now() - data.timestamp < 3000)) {
          handleWidgetGlobalEvent(data);
        }
      } catch (err) {}
    }
  });

  // Expose helper globally for any internal scripts
  window.triggerNodeWidgetEvent = function(eventPayload) {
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
      localStorage.setItem("node_latest_event", JSON.stringify(payload));
    } catch (e) {}
    handleWidgetGlobalEvent(payload);
  };

  // 4. LIVE HERO & DOCK TIME
  const heroLiveTime = document.getElementById("heroLiveTime");
  const dockTime = document.getElementById("dockTime");

  function updateLiveClock() {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour12: false });
    if (heroLiveTime) heroLiveTime.textContent = timeStr;
    if (dockTime) dockTime.textContent = timeStr;

    // Update live shapes on the grid
    updateGridLiveShapes(now);
  }

  setInterval(updateLiveClock, 1000);
  updateLiveClock();

  function updateGridLiveShapes(now) {
    // Clock preview shape
    const clockPreview = document.getElementById("shapeClockTime");
    if (clockPreview) {
      const h = String(now.getHours()).padStart(2, "0");
      const m = String(now.getMinutes()).padStart(2, "0");
      const s = String(now.getSeconds()).padStart(2, "0");
      clockPreview.innerHTML = `${h}<span class="sec-dot">:</span>${m}<span class="sec-dot">:</span>${s}`;
    }

    // Countdown preview shape
    const cdPreview = document.getElementById("shapeCountdownVal");
    if (cdPreview) {
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
      let ms = midnight.getTime() - now.getTime();
      const hrs = Math.floor(ms / (1000 * 60 * 60));
      ms %= 1000 * 60 * 60;
      const mins = Math.floor(ms / (1000 * 60));
      ms %= 1000 * 60;
      const secs = Math.floor(ms / 1000);
      cdPreview.textContent = `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
  }

  // 5. VIEW MODE TABS (GALLERY vs WORKSPACE STUDIO)
  const tabGallery = document.getElementById("tabGallery");
  const tabWorkspace = document.getElementById("tabWorkspace");
  const galleryViewWrapper = document.getElementById("galleryViewWrapper");
  const workspaceViewWrapper = document.getElementById("workspaceViewWrapper");
  const wsThemeSyncBtn = document.getElementById("wsThemeSyncBtn");

  function switchViewTab(tabName) {
    currentViewTab = tabName;
    if (tabName === "gallery") {
      if (tabGallery) tabGallery.classList.add("active");
      if (tabWorkspace) tabWorkspace.classList.remove("active");
      if (galleryViewWrapper) galleryViewWrapper.style.display = "block";
      if (workspaceViewWrapper) workspaceViewWrapper.style.display = "none";
    } else {
      if (tabWorkspace) tabWorkspace.classList.add("active");
      if (tabGallery) tabGallery.classList.remove("active");
      if (galleryViewWrapper) galleryViewWrapper.style.display = "none";
      if (workspaceViewWrapper) workspaceViewWrapper.style.display = "block";
      syncIframesTheme(currentTheme);
    }
    playHapticBeep(620, 0.03);
  }

  if (tabGallery) tabGallery.addEventListener("click", () => switchViewTab("gallery"));
  if (tabWorkspace) tabWorkspace.addEventListener("click", () => switchViewTab("workspace"));

  if (wsThemeSyncBtn) {
    wsThemeSyncBtn.addEventListener("click", () => {
      syncIframesTheme(currentTheme);
      showToast(`Tema semua widget disinkronkan ke: ${currentTheme.toUpperCase()}`);
      playHapticBeep(680, 0.04);
    });
  }

  // 6. CARD DISPLAY MODE TOGGLE (MINIMAL BADGE vs LIVE MINI PREVIEW)
  const btnBadgeMode = document.getElementById("btnBadgeMode");
  const btnLiveMode = document.getElementById("btnLiveMode");

  function setCardDisplayMode(mode) {
    cardDisplayMode = mode;
    localStorage.setItem("node_card_mode", mode);
    if (btnBadgeMode && btnLiveMode) {
      if (mode === "badge") {
        btnBadgeMode.classList.add("active");
        btnLiveMode.classList.remove("active");
      } else {
        btnLiveMode.classList.add("active");
        btnBadgeMode.classList.remove("active");
      }
    }
    renderGrid();
  }

  if (btnBadgeMode) btnBadgeMode.addEventListener("click", () => setCardDisplayMode("badge"));
  if (btnLiveMode) btnLiveMode.addEventListener("click", () => setCardDisplayMode("live"));

  // 7. FAVORITES TOGGLE & STORAGE
  function toggleFavorite(nodeId, e) {
    if (e) e.stopPropagation();
    const idx = favorites.indexOf(nodeId);
    if (idx > -1) {
      favorites.splice(idx, 1);
      showToast(`Dihapus dari favorit`);
    } else {
      favorites.push(nodeId);
      showToast(`Ditambahkan ke favorit ⭐`);
    }
    localStorage.setItem("node_favorites", JSON.stringify(favorites));
    playHapticBeep(720, 0.03);
    renderGrid();
  }

  // 8. SEARCH & FILTER ENGINE
  const widgetSearchInput = document.getElementById("widgetSearchInput");
  const searchClearBtn = document.getElementById("searchClearBtn");
  const filterPills = document.getElementById("filterPills");
  const resultsCount = document.getElementById("resultsCount");
  const noResultsState = document.getElementById("noResultsState");
  const resetSearchBtn = document.getElementById("resetSearchBtn");
  const nodeGrid = document.getElementById("nodeGrid");

  function getFilteredNodes() {
    if (typeof nodes === "undefined") return [];

    return nodes.filter((node) => {
      // Favorites filter
      if (activeFilter === "fav") {
        if (!favorites.includes(node.id)) return false;
      } else if (activeFilter !== "all") {
        // Category filter
        const matchesCategory = node.type === activeFilter || node.id === activeFilter;
        if (!matchesCategory) return false;
      }

      // Text query search
      if (!searchQuery.trim()) return true;

      const q = searchQuery.toLowerCase().trim();
      const inName = node.name.toLowerCase().includes(q);
      const inCategory = node.category.toLowerCase().includes(q);
      const inDesc = node.description.toLowerCase().includes(q);
      const inKeywords = node.keywords && node.keywords.some((k) => k.toLowerCase().includes(q));

      return inName || inCategory || inDesc || inKeywords;
    });
  }

  function renderGrid() {
    if (!nodeGrid) return;
    const filtered = getFilteredNodes();

    if (filtered.length === 0) {
      nodeGrid.innerHTML = "";
      if (noResultsState) noResultsState.style.display = "block";
      if (resultsCount) resultsCount.textContent = "0 objek ditemukan";
      return;
    }

    if (noResultsState) noResultsState.style.display = "none";
    if (resultsCount) {
      resultsCount.textContent = `Menampilkan ${filtered.length} objek widget`;
    }

    const now = new Date();
    const curMonth = now.toLocaleDateString([], { month: "short" }).toUpperCase();
    const curDay = now.getDate();
    const curWeekday = now.toLocaleDateString([], { weekday: "short" }).toUpperCase();

    nodeGrid.innerHTML = filtered
      .map((node) => {
        const isFav = favorites.includes(node.id);
        let previewHtml = "";

        if (cardDisplayMode === "live") {
          // LIVE MINI IFRAME PREVIEW
          previewHtml = `
            <div class="node-live-preview-wrap">
              <iframe 
                src="${node.embedPath}?theme=${currentTheme}&embed=true" 
                class="card-mini-iframe" 
                title="${node.name} live preview" 
                loading="lazy"
              ></iframe>
            </div>
          `;
        } else {
          // MINIMAL GRAPHIC BADGE PREVIEW
          let shapeHtml = "";
          if (node.id === "clock") {
            shapeHtml = `
              <div class="node-shape shape-clock" id="shapeClock">
                <div id="shapeClockTime">12<span class="sec-dot">:</span>00<span class="sec-dot">:</span>00</div>
                <div class="clock-sub">LIVE GMT</div>
              </div>
            `;
          } else if (node.id === "calendar") {
            shapeHtml = `
              <div class="node-shape shape-calendar" id="shapeCalendar">
                <div class="cal-month">${curMonth}</div>
                <div class="cal-day">${curDay}</div>
                <div class="cal-weekday">${curWeekday}</div>
              </div>
            `;
          } else if (node.id === "countdown") {
            shapeHtml = `
              <div class="node-shape shape-countdown" id="shapeCountdown">
                <div class="cd-digits" id="shapeCountdownVal">00:00:00</div>
                <div class="cd-label">TO MIDNIGHT</div>
              </div>
            `;
          } else if (node.id === "pomodoro") {
            shapeHtml = `
              <div class="node-shape shape-pomodoro">
                <div class="pomo-preview-time">25:00</div>
                <div class="pomo-preview-sub">FOCUS CYCLE • 25M</div>
              </div>
            `;
          } else if (node.id === "habit") {
            shapeHtml = `
              <div class="node-shape shape-habit">
                <div class="habit-preview-grid">
                  <span class="p-dot active">✓</span><span class="p-dot active">✓</span><span class="p-dot active">✓</span><span class="p-dot"></span><span class="p-dot active">✓</span>
                </div>
                <div class="habit-preview-sub">WEEKLY STREAK MATRIX</div>
              </div>
            `;
          } else if (node.id === "ambient") {
            shapeHtml = `
              <div class="node-shape shape-ambient">
                <div class="ambient-wave-icons">🌧️ 🌊 🍃 ☕</div>
                <div class="ambient-preview-sub">SYNTH AUDIO GENERATOR</div>
              </div>
            `;
          } else if (node.id === "scratchpad") {
            shapeHtml = `
              <div class="node-shape shape-scratchpad">
                <div class="scratch-preview-lines">
                  <span class="line-1"></span>
                  <span class="line-2"></span>
                  <span class="line-3"></span>
                </div>
                <div class="scratch-preview-sub">INSTANT AUTOSAVE MEMO</div>
              </div>
            `;
          } else if (node.id === "quote") {
            shapeHtml = `
              <div class="node-shape shape-quote">
                <div class="quote-preview-mark">“ ”</div>
                <div class="quote-preview-sub">DAILY STOIC & ZEN</div>
              </div>
            `;
          } else {
            shapeHtml = `
              <div class="node-shape">
                <span>${node.symbol || "❖"}</span>
              </div>
            `;
          }
          previewHtml = shapeHtml;
        }

        return `
          <div class="node-card-wrapper">
            <div class="node-card" data-id="${node.id}" data-path="${node.path}" data-embed="${node.embedPath}">
              <div class="node-card-top">
                <div style="display: flex; align-items: center; gap: 6px;">
                  <button class="node-fav-btn ${isFav ? "is-fav" : ""}" data-fav-id="${node.id}" title="${isFav ? "Hapus dari favorit" : "Tambah ke favorit"}">
                    ${isFav ? "★" : "☆"}
                  </button>
                  <span class="node-number">NODE / ${node.number}</span>
                </div>
                <span class="node-tag">${node.category.toUpperCase()}</span>
              </div>

              ${previewHtml}

              <div>
                <div class="node-title">${node.name}</div>
                <div class="node-desc">${node.description}</div>
              </div>

              <div class="node-card-bottom">
                <button class="node-preview-modal-btn" data-modal-id="${node.id}" title="Test interaktif & simulator ukuran">
                  <span>👁️ Preview</span>
                </button>
                <a href="${node.path}" class="node-open-btn">
                  <span>Buka</span> ↗
                </a>
                <button class="node-copy-embed-btn" data-widget-id="${node.id}" title="Salin link embed untuk Notion/Web">
                  <span>📋 Embed</span>
                </button>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    attachCardInteractions();
    updateLiveClock();
  }

  // Search input events
  if (widgetSearchInput) {
    widgetSearchInput.addEventListener("input", (e) => {
      searchQuery = e.target.value;
      if (searchClearBtn) {
        searchClearBtn.style.display = searchQuery ? "grid" : "none";
      }
      renderGrid();
    });
  }

  if (searchClearBtn) {
    searchClearBtn.addEventListener("click", () => {
      if (widgetSearchInput) {
        widgetSearchInput.value = "";
        searchQuery = "";
        searchClearBtn.style.display = "none";
        widgetSearchInput.focus();
        renderGrid();
      }
    });
  }

  if (resetSearchBtn) {
    resetSearchBtn.addEventListener("click", () => {
      searchQuery = "";
      activeFilter = "all";
      if (widgetSearchInput) widgetSearchInput.value = "";
      if (searchClearBtn) searchClearBtn.style.display = "none";
      
      const pills = document.querySelectorAll(".filter-pill");
      pills.forEach((p) => {
        if (p.getAttribute("data-filter") === "all") p.classList.add("active");
        else p.classList.remove("active");
      });

      renderGrid();
    });
  }

  // Category filter events
  if (filterPills) {
    filterPills.addEventListener("click", (e) => {
      const pill = e.target.closest(".filter-pill");
      if (pill) {
        activeFilter = pill.getAttribute("data-filter") || "all";
        const allPills = filterPills.querySelectorAll(".filter-pill");
        allPills.forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");
        playHapticBeep(580, 0.03);
        renderGrid();
      }
    });
  }

  // 9. CARD 3D TILT & INTERACTION
  function attachCardInteractions() {
    const cards = document.querySelectorAll(".node-card");

    cards.forEach((card) => {
      // Favorite button
      const favBtn = card.querySelector(".node-fav-btn");
      if (favBtn) {
        favBtn.addEventListener("click", (e) => {
          const id = favBtn.getAttribute("data-fav-id");
          toggleFavorite(id, e);
        });
      }

      // Preview modal button
      const prevBtn = card.querySelector(".node-preview-modal-btn");
      if (prevBtn) {
        prevBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const widgetId = prevBtn.getAttribute("data-modal-id");
          openPreviewModal(widgetId);
        });
      }

      // Direct click on card (except buttons & links & iframes) opens the node
      card.addEventListener("click", (e) => {
        if (e.target.closest("button") || e.target.closest("a") || e.target.closest("iframe")) return;
        const path = card.getAttribute("data-path");
        if (path) window.location.href = path;
      });

      // 3D Tilt calculation (only in badge mode for smooth performance)
      if (cardDisplayMode === "badge") {
        card.addEventListener("mousemove", (e) => {
          const rect = card.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          const centerX = rect.width / 2;
          const centerY = rect.height / 2;

          const rotateX = ((y - centerY) / centerY) * -8;
          const rotateY = ((x - centerX) / centerX) * 8;

          card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
          card.style.setProperty("--mouse-x", `${x}px`);
          card.style.setProperty("--mouse-y", `${y}px`);
        });

        card.addEventListener("mouseenter", () => {
          playHapticBeep(700, 0.02);
        });

        card.addEventListener("mouseleave", () => {
          card.style.transform = `perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0)`;
        });
      }

      // Copy Embed Link button on card
      const copyBtn = card.querySelector(".node-copy-embed-btn");
      if (copyBtn) {
        copyBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const widgetId = copyBtn.getAttribute("data-widget-id");
          copyWidgetEmbedUrl(widgetId);
        });
      }
    });
  }

  // 10. INTERACTIVE PREVIEW & SIMULATOR MODAL LOGIC
  const previewModal = document.getElementById("previewModal");
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalCloseBtn = document.getElementById("modalCloseBtn");
  const modalBadge = document.getElementById("modalBadge");
  const modalTitle = document.getElementById("modalTitle");
  const modalPreviewIframe = document.getElementById("modalPreviewIframe");
  const stageFrameContainer = document.getElementById("stageFrameContainer");
  const modalSizeBtns = document.getElementById("modalSizeBtns");
  const modalThemeBtns = document.getElementById("modalThemeBtns");
  const modalEmbedUrl = document.getElementById("modalEmbedUrl");
  const modalCopyUrlBtn = document.getElementById("modalCopyUrlBtn");
  const modalCopyIframeBtn = document.getElementById("modalCopyIframeBtn");

  let activeModalWidgetId = "clock";
  let activeModalTheme = "warm";
  let activeModalSize = "480";

  function getBaseUrl() {
    const origin = window.location.origin;
    let path = window.location.pathname;
    if (path.endsWith("index.html")) {
      path = path.substring(0, path.lastIndexOf("index.html"));
    }
    if (!path.endsWith("/")) path += "/";
    return origin + path;
  }

  function getEmbedUrlFor(widgetId, theme) {
    const base = getBaseUrl();
    return `${base}nodes/${widgetId}/?embed=true&theme=${theme || currentTheme}`;
  }

  function openPreviewModal(widgetId) {
    if (!previewModal || typeof nodes === "undefined") return;
    const node = nodes.find((n) => n.id === widgetId);
    if (!node) return;

    activeModalWidgetId = widgetId;
    activeModalTheme = currentTheme;

    if (modalBadge) modalBadge.textContent = `NODE / ${node.number} • ${node.category.toUpperCase()}`;
    if (modalTitle) modalTitle.textContent = `${node.name} — Live Simulator & Embed`;

    // Sync modal theme buttons
    if (modalThemeBtns) {
      const btns = modalThemeBtns.querySelectorAll(".m-theme-btn");
      btns.forEach((btn) => {
        if (btn.getAttribute("data-theme") === activeModalTheme) btn.classList.add("active");
        else btn.classList.remove("active");
      });
    }

    updateModalPreview();

    previewModal.classList.add("active");
    previewModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    playHapticBeep(650, 0.04);
  }

  function closePreviewModal() {
    if (!previewModal) return;
    previewModal.classList.remove("active");
    previewModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (modalPreviewIframe) modalPreviewIframe.src = "about:blank";
  }

  function updateModalPreview() {
    const fullUrl = getEmbedUrlFor(activeModalWidgetId, activeModalTheme);
    if (modalPreviewIframe) modalPreviewIframe.src = fullUrl;
    if (modalEmbedUrl) modalEmbedUrl.value = fullUrl;
  }

  if (modalCloseBtn) modalCloseBtn.addEventListener("click", closePreviewModal);
  if (modalBackdrop) modalBackdrop.addEventListener("click", closePreviewModal);

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && previewModal && previewModal.classList.contains("active")) {
      closePreviewModal();
    }
  });

  if (modalSizeBtns) {
    modalSizeBtns.addEventListener("click", (e) => {
      const btn = e.target.closest(".size-btn");
      if (btn) {
        const size = btn.getAttribute("data-size");
        activeModalSize = size;
        modalSizeBtns.querySelectorAll(".size-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");

        if (stageFrameContainer) {
          if (size === "100%") {
            stageFrameContainer.style.width = "100%";
          } else {
            stageFrameContainer.style.width = `${size}px`;
          }
        }
        playHapticBeep(560, 0.03);
      }
    });
  }

  if (modalThemeBtns) {
    modalThemeBtns.addEventListener("click", (e) => {
      const btn = e.target.closest(".m-theme-btn");
      if (btn) {
        const theme = btn.getAttribute("data-theme");
        activeModalTheme = theme;
        modalThemeBtns.querySelectorAll(".m-theme-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        updateModalPreview();
        playHapticBeep(520, 0.03);
      }
    });
  }

  if (modalCopyUrlBtn) {
    modalCopyUrlBtn.addEventListener("click", () => {
      if (!modalEmbedUrl) return;
      navigator.clipboard.writeText(modalEmbedUrl.value).then(() => {
        showToast("Link embed Notion berhasil disalin!");
        playHapticBeep(650, 0.05);
      });
    });
  }

  if (modalCopyIframeBtn) {
    modalCopyIframeBtn.addEventListener("click", () => {
      if (!modalEmbedUrl) return;
      const iframeHtml = `<iframe src="${modalEmbedUrl.value}" width="100%" height="380" frameborder="0" style="border:none; border-radius:24px; width:100%; max-width:680px;" allowtransparency="true"></iframe>`;
      navigator.clipboard.writeText(iframeHtml).then(() => {
        showToast("Kode HTML iFrame berhasil disalin!");
        playHapticBeep(650, 0.05);
      });
    });
  }

  function copyWidgetEmbedUrl(widgetId) {
    const url = getEmbedUrlFor(widgetId, currentTheme);
    navigator.clipboard.writeText(url).then(() => {
      showToast(`Link embed ${widgetId.toUpperCase()} disalin ke clipboard!`);
      playHapticBeep(650, 0.05);
    }).catch(() => {
      prompt("Salin link embed:", url);
    });
  }

  // 11. INTERACTIVE PARTICLES & BACKGROUND PHYSICS CANVAS
  const canvas = document.getElementById("motionCanvas");
  let ctx = null;
  let particles = [];
  let mouse = { x: -1000, y: -1000, radius: 140 };

  if (canvas) {
    ctx = canvas.getContext("2d");

    function resizeCanvas() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      initParticles();
    }

    function initParticles() {
      particles = [];
      const count = Math.min(Math.floor((canvas.width * canvas.height) / 22000), 55);
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          vx: (Math.random() - 0.5) * 0.4,
          vy: (Math.random() - 0.5) * 0.4,
          baseRadius: Math.random() * 2 + 1,
          radius: Math.random() * 2 + 1,
          alpha: Math.random() * 0.35 + 0.15
        });
      }
    }

    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    window.addEventListener("mousemove", (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;

      // Gentle parallax on ambient background orbs
      const ambA = document.getElementById("ambientA");
      const ambB = document.getElementById("ambientB");
      const ambC = document.getElementById("ambientC");

      const deltaX = (e.clientX - window.innerWidth / 2) * 0.04;
      const deltaY = (e.clientY - window.innerHeight / 2) * 0.04;

      if (ambA) ambA.style.transform = `translate(${deltaX * 0.8}px, ${deltaY * 0.8}px)`;
      if (ambB) ambB.style.transform = `translate(${-deltaX * 0.6}px, ${-deltaY * 0.6}px)`;
      if (ambC) ambC.style.transform = `translate(${deltaX * 0.4}px, ${-deltaY * 0.4}px)`;
    });

    // FPS Meter
    let lastFrameTime = performance.now();
    let frameCount = 0;
    const fpsCounter = document.getElementById("fpsCounter");
    const dockStatus = document.getElementById("dockStatus");

    function renderParticles(nowTime) {
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Calc FPS
      frameCount++;
      if (nowTime - lastFrameTime >= 1000) {
        const fps = Math.round((frameCount * 1000) / (nowTime - lastFrameTime));
        if (fpsCounter) fpsCounter.textContent = `${fps} FPS`;
        if (dockStatus) dockStatus.textContent = `Active • ${fps} FPS`;
        frameCount = 0;
        lastFrameTime = nowTime;
      }

      const particleColor = currentTheme === "cyber" ? "#00ffcc" : currentTheme === "dark" ? "#60a5fa" : "#141414";

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;

        // Mouse repelling/reacting
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < mouse.radius) {
          const force = (mouse.radius - dist) / mouse.radius;
          const angle = Math.atan2(dy, dx);
          p.x += Math.cos(angle) * force * 3;
          p.y += Math.sin(angle) * force * 3;
          p.radius = p.baseRadius * 1.6;
        } else {
          p.radius = p.baseRadius;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = particleColor;
        ctx.globalAlpha = p.alpha;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Connecting lines between close particles
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const pi = particles[i];
          const pj = particles[j];
          const dist = Math.hypot(pi.x - pj.x, pi.y - pj.y);
          if (dist < 110) {
            ctx.beginPath();
            ctx.moveTo(pi.x, pi.y);
            ctx.lineTo(pj.x, pj.y);
            ctx.strokeStyle = particleColor;
            ctx.globalAlpha = (1 - dist / 110) * 0.12;
            ctx.lineWidth = 0.8;
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }
      }

      requestAnimationFrame(renderParticles);
    }

    requestAnimationFrame(renderParticles);
  }

  // Initial Grid Render & Mode setup
  if (btnBadgeMode && btnLiveMode) {
    if (cardDisplayMode === "live") {
      btnLiveMode.classList.add("active");
      btnBadgeMode.classList.remove("active");
    } else {
      btnBadgeMode.classList.add("active");
      btnLiveMode.classList.remove("active");
    }
  }

  renderGrid();
})();
