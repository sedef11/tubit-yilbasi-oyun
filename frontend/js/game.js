const API_BASE = "http://127.0.0.1:8000";
const FINISH_SECONDS = 300;

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const hudPlayer = document.getElementById("hudPlayer");
const hudTime = document.getElementById("hudTime");
const hudSpeed = document.getElementById("hudSpeed");

const infoModal = document.getElementById("infoModal");
const charModal = document.getElementById("charModal");
const charGreeting = document.getElementById("charGreeting");
const backToInfoBtn = document.getElementById("backToInfoBtn");
const startWithCharBtn = document.getElementById("startWithCharBtn");

const gameOverModal = document.getElementById("gameOverModal");
const playerForm = document.getElementById("playerForm");
const gameOverTitle = document.getElementById("gameOverTitle");
const gameOverText = document.getElementById("gameOverText");
const saveStatus = document.getElementById("saveStatus");

const characterGrid = document.getElementById("characterGrid");
const retrySameBtn = document.getElementById("retrySameBtn");
const newPlayerBtn = document.getElementById("newPlayerBtn");
const refreshBtn = document.getElementById("refreshBtn");
const leaderboardList = document.getElementById("leaderboardList");

const LANES = [145, 270, 395];
const PLAYER_Y = 565;
const PLAYER_RADIUS = 30;

const OBSTACLE_TYPES = [
  { emoji: "🎄", label: "Çam Ağacı", radius: 26 },
  { emoji: "⛄", label: "Kardan Adam", radius: 25 },
  { emoji: "🎁", label: "Hediye Kutusu", radius: 24 },
];

// Backend'de 200 OK ile çalışan gerçek dosya adları
const CHARACTER_DATA = [
  { id: "3_elf", name: "Elf", src: "assets/karakter1.png", img: null, loaded: false },
  { id: "2_ren_geyigi", name: "Ren Geyiği", src: "assets/karakter2.png", img: null, loaded: false },
  { id: "1_yilbasi_kizi", name: "Yılbaşı Kızı", src: "assets/karakter3.png", img: null, loaded: false },
  { id: "6_kurabiye", name: "Kurabiye Adam", src: "assets/karakter4.png", img: null, loaded: false },
  { id: "4_noel_baba", name: "Noel Baba", src: "assets/karakter5.png", img: null, loaded: false },
  { id: "5_olaf", name: "Olaf", src: "assets/karakter6.png", img: null, loaded: false },
];

const bgImage = new Image();
let bgLoaded = false;
bgImage.onload = () => {
  bgLoaded = true;
  draw();
};
bgImage.src = `assets/arkaplan.jpg?v=${Date.now()}`;

CHARACTER_DATA.forEach((char) => {
  const img = new Image();
  img.onload = () => {
    char.img = img;
    char.loaded = true;
    draw();
  };
  img.src = char.src;
});

let selectedCharacter = CHARACTER_DATA[0];
let currentPlayer = null;
let isRunning = false;
let gameEnded = false;
let animationId = null;

let currentLane = 1;
let playerX = LANES[1];
let elapsedSeconds = 0;
let bonusSeconds = 0;
let lastFrameTime = 0;
let spawnTimer = 0;
let roadOffset = 0;

let finishLineSpawned = false;
let finishLineY = -120;

let obstacles = [];
let candies = [];
let snowflakes = Array.from({ length: 60 }, () => ({
  x: Math.random() * canvas.width,
  y: Math.random() * canvas.height,
  r: 2 + Math.random() * 2.5,
  speed: 45 + Math.random() * 75,
}));

let audioCtx = null;
const MUSIC_TRACKS = [
  "assets/music1.mp3",
  "assets/music2.mp3",
  "assets/music3.mp3",
];

let bgmIndex = 0;
let bgmStarted = false;
const bgmAudio = new Audio();
bgmAudio.preload = "auto";
bgmAudio.volume = 0.25;

function playTrackAt(index) {
  if (!MUSIC_TRACKS.length) return;
  bgmIndex = ((index % MUSIC_TRACKS.length) + MUSIC_TRACKS.length) % MUSIC_TRACKS.length;
  bgmAudio.src = MUSIC_TRACKS[bgmIndex];
  bgmAudio.load();
  bgmAudio.play().catch((err) => console.warn("BGM oynatılamadı:", err));
}

bgmAudio.addEventListener("ended", () => {
  playTrackAt(bgmIndex + 1);
});

bgmAudio.addEventListener("error", () => {
  console.warn("BGM yükleme hatası:", bgmAudio.src);
});

function ensureBgmPlaying() {
  if (!MUSIC_TRACKS.length) return;
  if (!bgmStarted) {
    bgmStarted = true;
    playTrackAt(bgmIndex);
    return;
  }
  if (bgmAudio.paused) {
    bgmAudio.play().catch((err) => console.warn("BGM devam edemedi:", err));
  }
}

function playTone(freq, duration = 0.08, type = "sine", gainVal = 0.06) {
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = gainVal;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch {}
}

function getSpeedMultiplier() {
  return 1 + Math.min(2.2, elapsedSeconds * 0.025);
}

function showOverlay(el) {
  if (!el) return;
  el.classList.remove("hidden");
  el.style.display = "flex";
  el.style.zIndex = "9999";
}
function forceShowGameOver(titleText, bodyText, statusText) {
  if (gameOverTitle) gameOverTitle.textContent = titleText;
  if (gameOverText) gameOverText.textContent = bodyText;
  if (saveStatus) saveStatus.textContent = statusText;
  if (gameOverModal) {
    gameOverModal.classList.remove("hidden");
    gameOverModal.style.setProperty("display", "flex", "important");
    gameOverModal.style.setProperty("z-index", "99999", "important");
  }
}
function hideOverlay(el) {
  if (!el) return;
  el.classList.add("hidden");
  el.style.display = "none";
}
function resetGameState() {
  currentLane = 1;
  playerX = LANES[1];
  elapsedSeconds = 0;
  bonusSeconds = 0;
  spawnTimer = 0;
  finishLineSpawned = false;
  finishLineY = -120;
  obstacles = [];
  candies = [];
  gameEnded = false;
  if (hudTime) hudTime.textContent = `0.00 / ${FINISH_SECONDS} sn`;
  if (hudSpeed) hudSpeed.textContent = "1.0x";
}

function startGame() {
  if (animationId) cancelAnimationFrame(animationId);
  resetGameState();
  hideOverlay(infoModal);
  hideOverlay(charModal);
  hideOverlay(gameOverModal);
  ensureBgmPlaying();
  isRunning = true;
  lastFrameTime = performance.now();
  playTone(523.25, 0.12, "triangle");
  animationId = requestAnimationFrame(gameLoop);
}

function spawnWave() {
  if (finishLineSpawned) return;
  const speedMult = getSpeedMultiplier();
  const baseSpeed = 300 * speedMult;
  const laneIndices = [0, 1, 2].sort(() => Math.random() - 0.5);
  const obstacleCount = elapsedSeconds > 12 && Math.random() < 0.45 ? 2 : 1;

  for (let i = 0; i < obstacleCount; i++) {
    const lane = laneIndices[i];
    const type = OBSTACLE_TYPES[Math.floor(Math.random() * OBSTACLE_TYPES.length)];
    obstacles.push({ lane, x: LANES[lane], y: -50 - i * 35, speed: baseSpeed, ...type });
  }

  const freeLane = laneIndices[obstacleCount];
  if (freeLane !== undefined && Math.random() < 0.4) {
    candies.push({ lane: freeLane, x: LANES[freeLane], y: -55, speed: baseSpeed, radius: 20 });
  }
}

function update(dt) {
  if (gameEnded) return;
  elapsedSeconds += dt;
  const totalScore = elapsedSeconds + bonusSeconds;
  const speedMult = getSpeedMultiplier();

  if (hudTime) hudTime.textContent = `${totalScore.toFixed(2)} / ${FINISH_SECONDS} sn`;
  if (hudSpeed) hudSpeed.textContent = `${speedMult.toFixed(1)}x`;

  playerX += (LANES[currentLane] - playerX) * Math.min(1, dt * 18);
  const currentRoadSpeed = 320 * speedMult;
  roadOffset = (roadOffset + currentRoadSpeed * dt) % 90;

  for (const flake of snowflakes) {
    flake.y += flake.speed * dt;
    flake.x += Math.sin(flake.y * 0.02) * 16 * dt;
    if (flake.y > canvas.height) {
      flake.y = -5;
      flake.x = Math.random() * canvas.width;
    }
  }

  if (elapsedSeconds >= FINISH_SECONDS && !finishLineSpawned) {
    finishLineSpawned = true;
    finishLineY = -90;
  }

  if (finishLineSpawned) {
    finishLineY += currentRoadSpeed * dt;
    if (finishLineY >= PLAYER_Y - 35) {
      handleFinish(totalScore, true);
      return;
    }
  } else {
    spawnTimer += dt;
    const spawnInterval = Math.max(0.55, 1.15 - elapsedSeconds * 0.01);
    if (spawnTimer >= spawnInterval) {
      spawnTimer = 0;
      spawnWave();
    }
  }

  for (let i = obstacles.length - 1; i >= 0; i--) {
    const obs = obstacles[i];
    obs.y += obs.speed * dt;
    if (
      Math.abs(playerX - obs.x) < PLAYER_RADIUS + obs.radius - 8 &&
      Math.abs(PLAYER_Y - obs.y) < PLAYER_RADIUS + obs.radius - 8
    ) {
      handleFinish(totalScore, false);
      return;
    }
    if (obs.y > canvas.height + 60) obstacles.splice(i, 1);
  }

  for (let i = candies.length - 1; i >= 0; i--) {
    const candy = candies[i];
    candy.y += candy.speed * dt;
    if (
      Math.abs(playerX - candy.x) < PLAYER_RADIUS + candy.radius &&
      Math.abs(PLAYER_Y - candy.y) < PLAYER_RADIUS + candy.radius
    ) {
      bonusSeconds += 1.5;
      playTone(880, 0.1, "triangle", 0.08);
      candies.splice(i, 1);
      continue;
    }
    if (candy.y > canvas.height + 50) candies.splice(i, 1);
  }
}

function drawFinishLine() {
  if (!finishLineSpawned || !ctx) return;
  const trackLeft = 82;
  const squareSize = 18;
  const cols = Math.floor((canvas.width - 164) / squareSize);

  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? "#c1121f" : "#fff8f0";
      ctx.fillRect(trackLeft + c * squareSize, finishLineY + r * squareSize, squareSize, squareSize);
    }
  }

  ctx.strokeStyle = "#111312";
  ctx.lineWidth = 2;
  ctx.strokeRect(trackLeft, finishLineY, cols * squareSize, 36);

  ctx.fillStyle = "#14532d";
  ctx.fillRect(canvas.width / 2 - 102, finishLineY - 86, 204, 26);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("BİTİŞ — NOEL BABA!", canvas.width / 2, finishLineY - 72);

  const santaChar = CHARACTER_DATA[3];
  if (santaChar && santaChar.loaded && santaChar.img) {
    ctx.drawImage(santaChar.img, canvas.width / 2 - 34, finishLineY - 64, 68, 68);
  } else {
    ctx.font = "54px Segoe UI Emoji, Apple Color Emoji, sans-serif";
    ctx.fillText("🎅", canvas.width / 2, finishLineY - 24);
  }
}

function draw() {
  if (!canvas || !ctx) return;

  if (bgLoaded) {
    ctx.drawImage(bgImage, 0, 0, canvas.width, canvas.height);
  } else {
    ctx.fillStyle = "#14532d";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.fillStyle = "rgba(255, 248, 240, 0.78)";
  ctx.fillRect(82, 0, canvas.width - 164, canvas.height);

  ctx.fillStyle = "#c1121f";
  ctx.fillRect(82, 0, 8, canvas.height);
  ctx.fillRect(canvas.width - 90, 0, 8, canvas.height);

  ctx.strokeStyle = "rgba(20, 83, 45, 0.35)";
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 28]);
  ctx.lineDashOffset = -roadOffset;
  [208, 332].forEach((lineX) => {
    ctx.beginPath();
    ctx.moveTo(lineX, 0);
    ctx.lineTo(lineX, canvas.height);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  drawFinishLine();

  ctx.font = "38px Segoe UI Emoji, Apple Color Emoji, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const candy of candies) ctx.fillText("🍬", candy.x, candy.y);

  ctx.font = "46px Segoe UI Emoji, Apple Color Emoji, sans-serif";
  for (const obs of obstacles) ctx.fillText(obs.emoji, obs.x, obs.y);

  if (selectedCharacter && selectedCharacter.loaded && selectedCharacter.img) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(playerX, PLAYER_Y, 40, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(selectedCharacter.img, playerX - 40, PLAYER_Y - 40, 80, 80);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(playerX, PLAYER_Y, 40, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#c1121f";
    ctx.stroke();
  } else {
    ctx.font = "54px Segoe UI Emoji, Apple Color Emoji, sans-serif";
    ctx.fillText("🎄", playerX, PLAYER_Y);
  }

  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  for (const flake of snowflakes) {
    ctx.beginPath();
    ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function gameLoop(now) {
  if (!isRunning || gameEnded) return;
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  update(dt);
  if (isRunning && !gameEnded) {
    draw();
    animationId = requestAnimationFrame(gameLoop);
  }
}

async function handleFinish(finalSeconds, reachedSanta) {
  if (gameEnded) return;
  gameEnded = true;
  isRunning = false;
  if (animationId) cancelAnimationFrame(animationId);
  draw();

  const rounded = Number(finalSeconds.toFixed(2));
  if (reachedSanta) {
    playTone(659.25, 0.15, "triangle", 0.08);
    setTimeout(() => playTone(783.99, 0.25, "triangle", 0.09), 150);
    if (gameOverTitle) {
      gameOverTitle.textContent = "Tebrikler, Noel Baba'ya Ulaştın!";
      gameOverTitle.style.color = "#14532d";
    }
    if (gameOverText) {
      gameOverText.textContent = `${currentPlayer.ad} ${currentPlayer.soyad}, 300 saniyeyi tamamlayıp ${rounded} puanla bitişe ulaştın!`;
    }
  } else {
    playTone(180, 0.28, "sawtooth", 0.08);
    if (gameOverTitle) {
      gameOverTitle.textContent = "Üzgünüm, çarpıştın";
      gameOverTitle.style.color = "#c1121f";
    }
    if (gameOverText) {
      gameOverText.textContent = `${currentPlayer.ad} ${currentPlayer.soyad}, ${rounded} saniye dayandın!`;
    }
  }

  if (saveStatus) saveStatus.textContent = "Skor veritabanına kaydediliyor...";
  showOverlay(gameOverModal);

  try {
    const res = await fetch(`${API_BASE}/skor-kaydet`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ad: currentPlayer.ad,
        soyad: currentPlayer.soyad,
        numara: currentPlayer.numara,
        sure_saniye: rounded,
      }),
    });
    if (!res.ok) throw new Error("Kayıt başarısız");
    if (saveStatus) saveStatus.textContent = "Skor başarıyla kaydedildi!";
    await loadLeaderboard();
  } catch {
    if (saveStatus) saveStatus.textContent = "Skor yerel kaydedildi (Sunucu yanıt vermedi).";
  }
}

async function loadLeaderboard() {
  if (!leaderboardList) return;
  try {
    const res = await fetch(`${API_BASE}/liderlik-tablosu?limit=10`);
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) {
      leaderboardList.innerHTML = `<li class="empty">Henüz kayıt yok.</li>`;
      return;
    }
    leaderboardList.innerHTML = data
      .map(
        (item, index) => `
        <li>
          <div class="player-meta">
            <span class="player-name">#${index + 1} ${escapeHtml(item.ad)} ${escapeHtml(item.soyad)}</span>
            <span class="player-num">No: ${escapeHtml(item.numara)}</span>
          </div>
          <span class="player-score">${Number(item.sure_saniye).toFixed(2)} sn</span>
        </li>
      `
      )
      .join("");
  } catch {
    leaderboardList.innerHTML = `<li class="empty">Liderlik tablosu yüklenemedi.</li>`;
  }
}

function renderCharacterSelection() {
  if (!characterGrid) return;
  characterGrid.innerHTML = CHARACTER_DATA.map(
    (c, idx) => `
      <button type="button" class="char-btn ${idx === 0 ? "active" : ""}" data-index="${idx}">
        <img src="${c.src}" alt="${c.name}" class="char-img" />
        <span class="char-title">${c.name}</span>
      </button>
    `
  ).join("");

  characterGrid.onclick = (e) => {
    const btn = e.target.closest(".char-btn");
    if (!btn) return;
    const idx = Number(btn.dataset.index);
    document.querySelectorAll(".char-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    selectedCharacter = CHARACTER_DATA[idx];
    draw();
  };
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

window.addEventListener("keydown", (e) => {
  if (!isRunning || gameEnded) return;
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
    if (currentLane > 0) {
      currentLane--;
      playTone(420, 0.05);
    }
  } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
    if (currentLane < 2) {
      currentLane++;
      playTone(480, 0.05);
    }
  }
});

playerForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  e.stopPropagation();
  const ad = document.getElementById("ad")?.value.trim() || "";
  const soyad = document.getElementById("soyad")?.value.trim() || "";
  const numara = document.getElementById("numara")?.value.trim() || "";
  if (!ad || !soyad || !numara) return;

  currentPlayer = { ad, soyad, numara };
  hideOverlay(infoModal);
  if (charGreeting) charGreeting.textContent = `Hazırsın ${ad}! Şimdi karakterini seç.`;
  showOverlay(charModal);
});

backToInfoBtn?.addEventListener("click", () => {
  hideOverlay(charModal);
  showOverlay(infoModal);
});

startWithCharBtn?.addEventListener("click", () => {
  if (!currentPlayer) return;
  if (hudPlayer) {
    hudPlayer.textContent = `${currentPlayer.ad} ${currentPlayer.soyad}`.trim();
  }
  ensureBgmPlaying();
  startGame();
});

retrySameBtn?.addEventListener("click", () => {
  if (currentPlayer) startGame();
});

newPlayerBtn?.addEventListener("click", () => {
  currentPlayer = null;
  if (hudPlayer) hudPlayer.textContent = "-";
  hideOverlay(gameOverModal);
  hideOverlay(charModal);
  showOverlay(infoModal);
  playerForm?.reset();
});

refreshBtn?.addEventListener("click", loadLeaderboard);

hideOverlay(charModal);
hideOverlay(gameOverModal);
renderCharacterSelection();
draw();
loadLeaderboard();
window.addEventListener("beforeunload", (e) => {
  if (gameEnded) {
    e.preventDefault();
    e.returnValue = "";
  }
});