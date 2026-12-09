const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");
const togglePill = document.getElementById("toggle-pill");
const greetingText = document.getElementById("greeting-text");
const styleBtn = document.getElementById("style-btn");
const musicBtn = document.getElementById("music-btn");
const shareBtn = document.getElementById("share-btn");
const toast = document.getElementById("toast");
const settingsBtn = document.getElementById("settings-btn");
const settingsModal = document.getElementById("settings-modal");
const qrInput = document.getElementById("qr-input");
const toInput = document.getElementById("to-input");
const cancelBtn = document.getElementById("cancel-btn");
const saveBtn = document.getElementById("save-btn");

const ASCII_CHARS = ["@", "%", "#", "X", "*", "+", "~", ":", ".", "0", "O"];
const TREE_GREENS = ["#15803d", "#16a34a", "#22c55e", "#4ade80", "#166534"];
const ORNAMENT_COLORS = ["#ef4444", "#f59e0b", "#38bdf8", "#ec4899", "#facc15", "#f8fafc"];

let width = 0;
let height = 0;
let dpr = 1;

const TREE_STYLES = [
  { id: "classic", label: "🎄 Classic ASCII" },
  { id: "frosted", label: "❄️ Frosted Pine" },
  { id: "neon", label: "🌈 Neon Cyber" },
  { id: "spiral", label: "✨ Golden Spiral" },
];
let currentStyleIndex = 0;

let isQRMode = false;
let morphProgress = 0; // 0 = tree, 1 = QR
let targetMorph = 0;

const urlParams = new URLSearchParams(window.location.search);
let qrText = urlParams.get("text") || "Merry Christmas! 🎄";
let recipientName = urlParams.get("to") || "";
let particles = [];
let snow = [];
let sparkles = [];
let qrModuleSize = 10;
const pointer = { x: -9999, y: -9999, active: false };

function updateGreeting() {
  if (recipientName.trim()) {
    greetingText.textContent = `Merry Christmas, ${recipientName.trim()}! ✨`;
    greetingText.classList.remove("hidden");
  } else {
    greetingText.classList.add("hidden");
  }
}
updateGreeting();

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  buildTargets();
  initSnow();
}

function initSnow() {
  const count = Math.floor((width * height) / 14000);
  snow = Array.from({ length: count }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: Math.random() * 1.6 + 0.5,
    vy: Math.random() * 0.45 + 0.15,
    vx: (Math.random() - 0.5) * 0.25,
    alpha: Math.random() * 0.55 + 0.2,
  }));
}

function generateQRMatrix(text) {
  if (typeof qrcode === "undefined") {
    return null;
  }
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const matrix = [];
  for (let r = 0; r < count; r++) {
    const row = [];
    for (let c = 0; c < count; c++) {
      row.push(qr.isDark(r, c));
    }
    matrix.push(row);
  }
  return matrix;
}

function isFinderPattern(r, c, count) {
  const inTopLeft = r < 7 && c < 7;
  const inTopRight = r < 7 && c >= count - 7;
  const inBottomLeft = r >= count - 7 && c < 7;
  return inTopLeft || inTopRight || inBottomLeft;
}

function buildTreePoints(count) {
  const styleId = TREE_STYLES[currentStyleIndex].id;
  if (styleId === "frosted") return buildFrostedTree(count);
  if (styleId === "neon") return buildNeonTree(count);
  if (styleId === "spiral") return buildSpiralTree(count);
  return buildClassicTree(count);
}

function buildClassicTree(count) {
  const points = [];
  const centerX = width / 2;
  const treeHeight = Math.min(height * 0.72, 580);
  const treeTop = (height - treeHeight) / 2 + 10;
  const maxHalfWidth = Math.min(width * 0.36, treeHeight * 0.48);

  const cellW = Math.max(6.5, maxHalfWidth / 28);
  const cellH = Math.max(9.5, treeHeight / 52);

  // 1. Crisp ASCII 5-pointed star at the top
  const starRows = [
    "    ##    ",
    "   XXXX   ",
    "  %XXXX%  ",
    "*##XXX000XX##*",
    " #XXX000000XX# ",
    "  %XX00000XX%  ",
    "   %000000%   ",
    "   XX0000XX   ",
    "  %XXXXXXXX%  ",
  ];
  const starTop = treeTop - starRows.length * (cellH * 0.85) + 12;
  for (let r = 0; r < starRows.length; r++) {
    const rowStr = starRows[r];
    for (let c = 0; c < rowStr.length; c++) {
      const ch = rowStr[c];
      if (ch === " ") continue;
      points.push({
        x: centerX + (c - rowStr.length / 2 + 0.5) * cellW,
        y: starTop + r * (cellH * 0.85),
        color: ch === "0" ? "#fde047" : "#f59e0b",
        char: ch,
        size: 10,
      });
    }
  }

  // 2. Ornament cluster centers for realistic glowing patches
  const clusters = Array.from({ length: 16 }, () => {
    const t = 0.15 + Math.random() * 0.8;
    const halfW = (t * 0.92 + 0.06) * maxHalfWidth;
    return {
      x: centerX + (Math.random() * 2 - 1) * halfW * 0.85,
      y: treeTop + t * treeHeight,
      radius: 18 + Math.random() * 18,
      color: ORNAMENT_COLORS[Math.floor(Math.random() * ORNAMENT_COLORS.length)],
    };
  });

  // 3. Structured horizontal ASCII grid for the tree body
  const totalRows = Math.floor(treeHeight / cellH);
  for (let r = 0; r < totalRows; r++) {
    const t = r / totalRows;
    const y = treeTop + r * cellH;
    const tierWave = Math.sin(t * Math.PI * 6) * 0.065;
    const halfW = (t * 0.94 + 0.06 + tierWave) * maxHalfWidth;
    const cols = Math.max(2, Math.floor((halfW * 2) / cellW));

    for (let c = 0; c < cols; c++) {
      const x = centerX + (c - cols / 2 + 0.5) * cellW;
      // Slight organic edge taper
      const edgeDist = Math.abs(x - centerX) / halfW;
      if (edgeDist > 0.92 && Math.random() < 0.35) continue;

      let color = TREE_GREENS[Math.floor(Math.random() * TREE_GREENS.length)];
      let char = ASCII_CHARS[Math.floor(Math.random() * ASCII_CHARS.length)];

      // Check ornament clusters
      for (const cl of clusters) {
        const dx = x - cl.x;
        const dy = y - cl.y;
        if (dx * dx + dy * dy < cl.radius * cl.radius && Math.random() < 0.72) {
          color = cl.color;
          char = Math.random() < 0.5 ? "0" : "@";
          break;
        }
      }

      // Occasional bright white/silver highlight
      if (Math.random() < 0.06) {
        color = "#f8fafc";
        char = "*";
      }

      points.push({ x, y, color, char, size: 9.5 });
    }
  }

  // Pad or trim to match `count`
  while (points.length < count) {
    const sample = points[Math.floor(Math.random() * points.length)];
    points.push({ ...sample });
  }
  if (points.length > count) {
    points.length = count;
  }

  return points;
}

function buildFrostedTree(count) {
  const points = [];
  const centerX = width / 2;
  const treeHeight = Math.min(height * 0.70, 560);
  const treeTop = (height - treeHeight) / 2 + 12;
  const maxHalfWidth = Math.min(width * 0.35, treeHeight * 0.48);

  const cellW = Math.max(6.5, maxHalfWidth / 28);
  const cellH = Math.max(9.5, treeHeight / 50);

  // Icy silver-blue star
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * Math.PI * 2;
    const spike = i % 2 === 0 ? 1 : 0.4;
    const r = Math.random() * 20 * spike;
    points.push({
      x: centerX + Math.cos(angle - Math.PI / 2) * r,
      y: treeTop - 16 + Math.sin(angle - Math.PI / 2) * r,
      color: i % 2 === 0 ? "#e0f2fe" : "#7dd3fc",
      char: "*",
      size: 11,
    });
  }

  const totalRows = Math.floor(treeHeight / cellH);
  for (let r = 0; r < totalRows; r++) {
    const t = r / totalRows;
    const y = treeTop + r * cellH;
    const tierWave = Math.sin(t * Math.PI * 5) * 0.08;
    const halfW = (t * 0.94 + 0.06 + tierWave) * maxHalfWidth;
    const cols = Math.max(2, Math.floor((halfW * 2) / cellW));

    for (let c = 0; c < cols; c++) {
      const x = centerX + (c - cols / 2 + 0.5) * cellW;
      const edgeDist = Math.abs(x - centerX) / halfW;
      const isSnowTip = edgeDist > 0.78 || Math.sin(t * Math.PI * 5) > 0.65;
      const color = isSnowTip
        ? Math.random() < 0.6 ? "#f8fafc" : "#bae6fd"
        : Math.random() < 0.5 ? "#0f766e" : "#115e59";
      const char = isSnowTip ? "*" : (Math.random() < 0.5 ? "^" : "#");
      points.push({ x, y, color, char, size: 9.5 });
    }
  }

  while (points.length < count) points.push({ ...points[Math.floor(Math.random() * points.length)] });
  if (points.length > count) points.length = count;
  return points;
}

function buildNeonTree(count) {
  const points = [];
  const centerX = width / 2;
  const treeHeight = Math.min(height * 0.70, 560);
  const treeTop = (height - treeHeight) / 2 + 12;
  const maxHalfWidth = Math.min(width * 0.34, treeHeight * 0.46);
  const neonPalette = ["#22d3ee", "#e879f9", "#4ade80", "#facc15", "#fb7185"];

  for (let i = 0; i < count; i++) {
    const t = Math.pow(Math.random(), 0.8);
    const y = treeTop + t * treeHeight;
    const tierWave = Math.sin(t * Math.PI * 7) * 0.07;
    const halfW = (t * 0.92 + 0.06 + tierWave) * maxHalfWidth;
    const x = centerX + (Math.random() * 2 - 1) * halfW;
    const band = Math.floor((t * 5 + Math.abs(x - centerX) / 40) % neonPalette.length);
    points.push({
      x,
      y,
      color: neonPalette[band],
      char: Math.random() < 0.5 ? "+" : "X",
      size: 10,
    });
  }
  return points;
}

function buildSpiralTree(count) {
  const points = [];
  const centerX = width / 2;
  const treeHeight = Math.min(height * 0.72, 580);
  const treeTop = (height - treeHeight) / 2 + 10;
  const maxHalfWidth = Math.min(width * 0.34, treeHeight * 0.46);

  // Golden star
  for (let i = 0; i < 55; i++) {
    const a = (i / 55) * Math.PI * 2;
    const r = Math.random() * (i % 2 === 0 ? 20 : 9);
    points.push({
      x: centerX + Math.cos(a - Math.PI / 2) * r,
      y: treeTop - 14 + Math.sin(a - Math.PI / 2) * r,
      color: "#fde047",
      char: "*",
      size: 11,
    });
  }

  // Dual golden & emerald spiral ribbons
  const rem = count - points.length;
  for (let i = 0; i < rem; i++) {
    const t = i / rem;
    const y = treeTop + t * treeHeight;
    const radius = t * maxHalfWidth;
    const angle = t * Math.PI * 14 + (i % 2 === 0 ? 0 : Math.PI);
    const x = centerX + Math.cos(angle) * radius;
    const isGold = i % 3 !== 0;
    points.push({
      x,
      y,
      color: isGold ? (Math.random() < 0.5 ? "#facc15" : "#fef08a") : "#22c55e",
      char: isGold ? "*" : "o",
      size: isGold ? 10.5 : 9,
    });
  }
  return points;
}

function buildQRPoints(matrix) {
  const count = matrix.length;
  const qrSize = Math.min(width * 0.72, height * 0.62, 420);
  qrModuleSize = qrSize / count;
  const startX = (width - qrSize) / 2;
  const startY = (height - qrSize) / 2 + 8;

  const styleId = TREE_STYLES[currentStyleIndex].id;
  const palettes = {
    classic: { finder: "#ef4444", main: "#22c55e", alt: "#4ade80", accent: "#facc15" },
    frosted: { finder: "#7dd3fc", main: "#e0f2fe", alt: "#bae6fd", accent: "#0f766e" },
    neon: { finder: "#e879f9", main: "#22d3ee", alt: "#4ade80", accent: "#facc15" },
    spiral: { finder: "#facc15", main: "#fde047", alt: "#22c55e", accent: "#fef08a" },
  };
  const pal = palettes[styleId] || palettes.classic;

  const points = [];
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (!matrix[r][c]) continue;
      const finder = isFinderPattern(r, c, count);
      let color = pal.main;
      if (finder) {
        color = pal.finder;
      } else {
        const rand = Math.random();
        if (rand < 0.75) color = pal.main;
        else if (rand < 0.92) color = pal.alt;
        else color = pal.accent;
      }

      points.push({
        x: startX + (c + 0.5) * qrModuleSize,
        y: startY + (r + 0.5) * qrModuleSize,
        color,
      });
    }
  }
  return points;
}

function buildTargets() {
  const matrix = generateQRMatrix(qrText);
  const qrPoints = matrix ? buildQRPoints(matrix) : [];
  const totalParticles = Math.max(qrPoints.length, 1500);
  const treePoints = buildTreePoints(totalParticles);

  const prevParticles = particles;
  particles = [];

  for (let i = 0; i < totalParticles; i++) {
    const tp = treePoints[i];
    const qp = qrPoints.length > 0 ? qrPoints[i % qrPoints.length] : tp;
    const prev = prevParticles[i];

    particles.push({
      x: prev ? prev.x : tp.x,
      y: prev ? prev.y : tp.y,
      tx: tp.x,
      ty: tp.y,
      qx: qp.x,
      qy: qp.y,
      tColor: tp.color,
      qColor: qp.color,
      char: tp.char,
      tSize: tp.size,
      twinkleOffset: Math.random() * Math.PI * 2,
      isExtraQR: i >= qrPoints.length,
    });
  }
}

function hexToRgb(hex) {
  const clean = hex.replace("#", "");
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function lerpColor(hexA, hexB, t) {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function toggleMode() {
  isQRMode = !isQRMode;
  targetMorph = isQRMode ? 1 : 0;
  togglePill.textContent = isQRMode ? "Tap to see the tree" : "Tap the tree to see QR code";
}

function animate(time) {
  ctx.clearRect(0, 0, width, height);

  // Background snow
  for (const s of snow) {
    s.y += s.vy;
    s.x += s.vx;
    if (s.y > height) {
      s.y = -4;
      s.x = Math.random() * width;
    }
    if (s.x < 0) s.x = width;
    if (s.x > width) s.x = 0;

    ctx.fillStyle = `rgba(255, 255, 255, ${s.alpha})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Smooth morph progress
  morphProgress += (targetMorph - morphProgress) * 0.085;
  if (Math.abs(targetMorph - morphProgress) < 0.001) {
    morphProgress = targetMorph;
  }
  const eased = easeInOutCubic(morphProgress);

  // Subtle ambient glow behind tree / QR
  const glowRadius = Math.min(width, height) * 0.42;
  const glow = ctx.createRadialGradient(
    width / 2,
    height / 2,
    10,
    width / 2,
    height / 2,
    glowRadius
  );
  const styleId = TREE_STYLES[currentStyleIndex].id;
  const glowColor =
    styleId === "frosted"
      ? "rgba(56, 189, 248, 0.10)"
      : styleId === "neon"
        ? "rgba(232, 121, 249, 0.10)"
        : styleId === "spiral"
          ? "rgba(250, 204, 21, 0.10)"
          : "rgba(34, 197, 94, 0.10)";
  glow.addColorStop(0, glowColor);
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (const p of particles) {
    let targetX = p.tx + (p.qx - p.tx) * eased;
    let targetY = p.ty + (p.qy - p.ty) * eased;

    // Gentle interactive pointer repulsion in tree mode
    if (pointer.active && eased < 0.35) {
      const dx = targetX - pointer.x;
      const dy = targetY - pointer.y;
      const distSq = dx * dx + dy * dy;
      const maxDist = 75;
      if (distSq < maxDist * maxDist && distSq > 1) {
        const dist = Math.sqrt(distSq);
        const force = ((maxDist - dist) / maxDist) * 18 * (1 - eased);
        targetX += (dx / dist) * force;
        targetY += (dy / dist) * force;
      }
    }

    p.x += (targetX - p.x) * 0.16;
    p.y += (targetY - p.y) * 0.16;

    const color = lerpColor(p.tColor, p.qColor, eased);
    const twinkle = 0.72 + 0.28 * Math.sin(time * 0.003 + p.twinkleOffset);

    if (eased < 0.55) {
      // ASCII Tree rendering with soft glow
      ctx.globalAlpha = (1 - eased * 0.3) * twinkle;
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = p.char === "*" || p.char === "0" ? 8 : 3;
      ctx.font = `bold ${p.tSize}px monospace`;
      ctx.fillText(p.char, p.x, p.y);
    } else {
      // Crisp QR module rendering
      if (p.isExtraQR && eased > 0.85) continue;
      ctx.globalAlpha = p.isExtraQR ? Math.max(0, 1 - (eased - 0.55) * 3) : 1;
      ctx.fillStyle = color;
      ctx.shadowBlur = 0;
      const size = qrModuleSize * 0.94;
      ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
    }
  }

  ctx.shadowBlur = 0;

  // Sparkle bursts on click/tap
  for (let i = sparkles.length - 1; i >= 0; i--) {
    const sp = sparkles[i];
    sp.x += sp.vx;
    sp.y += sp.vy;
    sp.vy += 0.04;
    sp.life -= 0.022;
    if (sp.life <= 0) {
      sparkles.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = sp.life;
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  requestAnimationFrame(animate);
}

function spawnSparkles(x, y) {
  const colors = ["#fde047", "#4ade80", "#f472b6", "#38bdf8", "#ffffff"];
  for (let i = 0; i < 28; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 3.5 + 1;
    sparkles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1,
      r: Math.random() * 2.2 + 0.8,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 1,
    });
  }
}

// YouTube background music player (with Web Audio fallback for file://)
let ytPlayer = null;
let ytReady = false;
let isPlayingMusic = false;

window.onYouTubeIframeAPIReady = function () {
  ytPlayer = new YT.Player("yt-player", {
    height: "1",
    width: "1",
    videoId: "LUjn3RpkcKY",
    playerVars: {
      autoplay: 0,
      loop: 1,
      playlist: "LUjn3RpkcKY",
    },
    events: {
      onReady: () => {
        ytReady = true;
        if (isPlayingMusic) ytPlayer.playVideo();
      },
    },
  });
};

let audioCtx = null;
let musicTimer = null;
const MELODY = [
  [659.25, 0.25], [659.25, 0.25], [659.25, 0.5],
  [659.25, 0.25], [659.25, 0.25], [659.25, 0.5],
  [659.25, 0.25], [783.99, 0.25], [523.25, 0.35], [587.33, 0.15], [659.25, 0.8],
];
let noteIdx = 0;

function playNextNote() {
  if (!isPlayingMusic || ytReady || !audioCtx) return;
  const [freq, dur] = MELODY[noteIdx % MELODY.length];
  noteIdx++;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur * 0.9);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + dur);
  musicTimer = setTimeout(playNextNote, dur * 1000);
}

musicBtn.addEventListener("click", () => {
  isPlayingMusic = !isPlayingMusic;
  musicBtn.textContent = isPlayingMusic ? "🎵" : "🔇";

  if (ytReady && ytPlayer) {
    if (isPlayingMusic) ytPlayer.playVideo();
    else ytPlayer.pauseVideo();
  } else {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    if (isPlayingMusic) {
      noteIdx = 0;
      playNextNote();
    } else {
      clearTimeout(musicTimer);
    }
  }
});

shareBtn.addEventListener("click", async () => {
  const url = new URL(window.location.href);
  url.searchParams.set("text", qrText);
  if (recipientName.trim()) url.searchParams.set("to", recipientName.trim());
  else url.searchParams.delete("to");

  try {
    await navigator.clipboard.writeText(url.toString());
    toast.classList.remove("hidden");
    setTimeout(() => toast.classList.add("hidden"), 2000);
  } catch {
    prompt("Copy your shareable link:", url.toString());
  }
});

canvas.addEventListener("click", (e) => {
  spawnSparkles(e.clientX, e.clientY);
  toggleMode();
});
togglePill.addEventListener("click", toggleMode);

canvas.addEventListener("mousemove", (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.active = true;
});

canvas.addEventListener("mouseleave", () => {
  pointer.active = false;
});

window.addEventListener("keydown", (e) => {
  if (!settingsModal.classList.contains("hidden")) return;
  if (e.code === "Space") {
    e.preventDefault();
    toggleMode();
  } else if (e.code === "ArrowRight") {
    styleBtn.click();
  }
});

styleBtn.addEventListener("click", () => {
  currentStyleIndex = (currentStyleIndex + 1) % TREE_STYLES.length;
  styleBtn.textContent = TREE_STYLES[currentStyleIndex].label;
  buildTargets();
});

settingsBtn.addEventListener("click", () => {
  qrInput.value = qrText;
  toInput.value = recipientName;
  settingsModal.classList.remove("hidden");
  qrInput.focus();
});

cancelBtn.addEventListener("click", () => {
  settingsModal.classList.add("hidden");
});

saveBtn.addEventListener("click", () => {
  const val = qrInput.value.trim();
  if (val) {
    qrText = val;
    buildTargets();
  }
  recipientName = toInput.value.trim();
  updateGreeting();
  settingsModal.classList.add("hidden");
});

qrInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") saveBtn.click();
  if (e.key === "Escape") cancelBtn.click();
});

window.addEventListener("resize", resize);

resize();
requestAnimationFrame(animate);
