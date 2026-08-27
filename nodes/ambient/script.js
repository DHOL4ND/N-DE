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

  // Web Audio Synth Engine
  let audioCtx = null;
  let masterGain = null;
  let isMasterPlaying = false;

  function initAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(parseFloat(document.getElementById("masterVolume").value), audioCtx.currentTime);
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  // Create White Noise Buffer (5 seconds looped)
  function createNoiseBuffer() {
    const bufferSize = audioCtx.sampleRate * 5;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  // Channels definitions
  const channels = {
    rain: { active: false, gainNode: null, sourceNode: null, filterNode: null, vol: 0.5 },
    waves: { active: false, gainNode: null, sourceNode: null, filterNode: null, lfoNode: null, vol: 0.5 },
    wind: { active: false, gainNode: null, sourceNode: null, filterNode: null, lfoNode: null, vol: 0.4 },
    brown: { active: false, gainNode: null, sourceNode: null, filterNode: null, vol: 0.6 }
  };

  function startChannel(name) {
    initAudio();
    const ch = channels[name];
    if (ch.sourceNode) stopChannel(name);

    const noise = audioCtx.createBufferSource();
    noise.buffer = createNoiseBuffer();
    noise.loop = true;

    ch.gainNode = audioCtx.createGain();
    ch.gainNode.gain.setValueAtTime(ch.vol, audioCtx.currentTime);

    if (name === "rain") {
      // Rain: Lowpass + gentle highpass
      ch.filterNode = audioCtx.createBiquadFilter();
      ch.filterNode.type = "lowpass";
      ch.filterNode.frequency.setValueAtTime(1100, audioCtx.currentTime);
      noise.connect(ch.filterNode);
      ch.filterNode.connect(ch.gainNode);
    } else if (name === "waves") {
      // Ocean Waves: Modulated lowpass filter
      ch.filterNode = audioCtx.createBiquadFilter();
      ch.filterNode.type = "lowpass";
      ch.filterNode.frequency.setValueAtTime(400, audioCtx.currentTime);

      const lfo = audioCtx.createOscillator();
      lfo.frequency.setValueAtTime(0.12, audioCtx.currentTime); // 8-second wave period
      const lfoGain = audioCtx.createGain();
      lfoGain.gain.setValueAtTime(280, audioCtx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(ch.filterNode.frequency);
      lfo.start();
      ch.lfoNode = lfo;

      noise.connect(ch.filterNode);
      ch.filterNode.connect(ch.gainNode);
    } else if (name === "wind") {
      // Forest wind: Bandpass sweep
      ch.filterNode = audioCtx.createBiquadFilter();
      ch.filterNode.type = "bandpass";
      ch.filterNode.frequency.setValueAtTime(650, audioCtx.currentTime);
      ch.filterNode.Q.setValueAtTime(3.0, audioCtx.currentTime);

      const lfo = audioCtx.createOscillator();
      lfo.frequency.setValueAtTime(0.2, audioCtx.currentTime);
      const lfoGain = audioCtx.createGain();
      lfoGain.gain.setValueAtTime(300, audioCtx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(ch.filterNode.frequency);
      lfo.start();
      ch.lfoNode = lfo;

      noise.connect(ch.filterNode);
      ch.filterNode.connect(ch.gainNode);
    } else if (name === "brown") {
      // Brown Noise: Deep low-pass
      ch.filterNode = audioCtx.createBiquadFilter();
      ch.filterNode.type = "lowpass";
      ch.filterNode.frequency.setValueAtTime(260, audioCtx.currentTime);
      noise.connect(ch.filterNode);
      ch.filterNode.connect(ch.gainNode);
    }

    ch.gainNode.connect(masterGain);
    noise.start();
    ch.sourceNode = noise;
    ch.active = true;
  }

  function stopChannel(name) {
    const ch = channels[name];
    if (ch.sourceNode) {
      try {
        ch.sourceNode.stop();
        ch.sourceNode.disconnect();
      } catch (e) {}
      ch.sourceNode = null;
    }
    if (ch.lfoNode) {
      try {
        ch.lfoNode.stop();
        ch.lfoNode.disconnect();
      } catch (e) {}
      ch.lfoNode = null;
    }
    ch.active = false;
  }

  // Master Play/Stop
  const masterPlayBtn = document.getElementById("masterPlayBtn");
  const masterVolume = document.getElementById("masterVolume");

  masterVolume.addEventListener("input", (e) => {
    if (masterGain && audioCtx) {
      masterGain.gain.setValueAtTime(parseFloat(e.target.value), audioCtx.currentTime);
    }
  });

  masterPlayBtn.addEventListener("click", () => {
    initAudio();
    if (isMasterPlaying) {
      Object.keys(channels).forEach(name => {
        stopChannel(name);
        updateChannelUI(name);
      });
      isMasterPlaying = false;
      masterPlayBtn.textContent = "▶ Play Semua";
    } else {
      // Start at least Rain if none active
      let anyActive = Object.values(channels).some(c => c.active);
      if (!anyActive) {
        startChannel("rain");
        updateChannelUI("rain");
      } else {
        Object.keys(channels).forEach(name => {
          if (channels[name].active) startChannel(name);
        });
      }
      isMasterPlaying = true;
      masterPlayBtn.textContent = "⏹ Stop Audio";
    }
  });

  function updateChannelUI(name) {
    const btn = document.getElementById(`toggle${name.charAt(0).toUpperCase() + name.slice(1)}`);
    const card = document.querySelector(`.channel-card[data-sound="${name}"]`);
    if (btn) {
      btn.textContent = channels[name].active ? "ON" : "Off";
      btn.classList.toggle("active", channels[name].active);
    }
    if (card) {
      card.classList.toggle("is-active", channels[name].active);
    }
  }

  // Setup individual channel buttons & sliders
  ["rain", "waves", "wind", "brown"].forEach(name => {
    const capitalized = name.charAt(0).toUpperCase() + name.slice(1);
    const toggleBtn = document.getElementById(`toggle${capitalized}`);
    const slider = document.getElementById(`vol${capitalized}`);

    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        initAudio();
        if (channels[name].active) {
          stopChannel(name);
        } else {
          startChannel(name);
          isMasterPlaying = true;
          masterPlayBtn.textContent = "⏹ Stop Audio";
        }
        updateChannelUI(name);
      });
    }

    if (slider) {
      slider.addEventListener("input", (e) => {
        channels[name].vol = parseFloat(e.target.value);
        if (channels[name].gainNode && audioCtx) {
          channels[name].gainNode.gain.setValueAtTime(channels[name].vol, audioCtx.currentTime);
        }
      });
    }
  });
});
