"use strict";

const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const scoreDisplay = document.querySelector("#score");
const timerDisplay = document.querySelector("#timer");
const livesDisplay = document.querySelector("#lives");
const messageDisplay = document.querySelector("#game-message");
const pauseButton = document.querySelector("#pause-button");
const resumeButton = document.querySelector("#resume-button");
const restartButton = document.querySelector("#restart-button");
const nextLevelButton = document.querySelector("#next-level-button");
const playAgainButton = document.querySelector("#play-again-button");
const soundButton = document.querySelector("#sound-button");
const levelNumberDisplay = document.querySelector("#level-number");
const levelNameDisplay = document.querySelector("#level-name");
const levelProgressDisplay = document.querySelector("#level-progress");
const levelProgressTrack = document.querySelector("#level-progress-track");
const levelProgressFill = document.querySelector("#level-progress-fill");
const hazardCountDisplay = document.querySelector("#hazard-count");
const levelBanner = document.querySelector("#level-banner");
const levelBannerNumber = document.querySelector("#level-banner-number");
const levelBannerName = document.querySelector("#level-banner-name");
const levelBannerTarget = document.querySelector("#level-banner-target");
const levelBannerTime = document.querySelector("#level-banner-time");
const levelBannerHazards = document.querySelector("#level-banner-hazards");
const pauseOverlay = document.querySelector("#pause-overlay");
const stateOverlay = document.querySelector("#state-overlay");
const stateTitle = document.querySelector("#state-title");
const stateDetail = document.querySelector("#state-detail");

const STARTING_LIVES = 3;
const PLAYER_SPEED = 230;
const PLAYER_ACCELERATION = 10;
const LEVELS = [
  { name: "Moonlit Meadow", target: 6, time: 50, hazards: 0 },
  { name: "Whispering Woods", target: 7, time: 48, hazards: 1 },
  { name: "Moth Crossing", target: 8, time: 46, hazards: 2 },
  { name: "Twilight Storm", target: 9, time: 44, hazards: 3 },
  { name: "The Firefly Guardian", target: 10, time: 42, hazards: 4 }
];
const FIREFLY_PATTERNS = [
  { name: "drift", color: "255, 229, 130" },
  { name: "zigzag", color: "132, 255, 210" },
  { name: "orbit", color: "190, 166, 255" },
  { name: "dash", color: "255, 158, 133" }
];
const keys = new Set();
const touchDirections = new Set();

let width = 0;
let height = 0;
let pixelRatio = 1;
let player;
let fireflies = [];
let moths = [];
let particles = [];
let catchEffects = [];
let stars = [];
let meadowPlants = [];
let mouseTarget = null;
let score = 0;
let lives = STARTING_LIVES;
let currentLevelIndex = 0;
let timeLeft = LEVELS[0].time;
let spawnClock = 0;
let elapsed = 0;
let levelIntroRemaining = 0;
let gameOutcome = "playing";
let previousFrame = 0;
let gameRunning = true;
let lastWholeSecond = LEVELS[0].time;
let soundEnabled = true;
let audioContext = null;
let masterGain = null;
let ambienceVoices = [];

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  width = bounds.width;
  height = bounds.height;
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  if (!player) {
    player = { x: width / 2, y: height * 0.68, radius: 15, velocityX: 0, velocityY: 0 };
  } else {
    player.x = Math.min(width - player.radius, Math.max(player.radius, player.x));
    player.y = Math.min(height - player.radius, Math.max(player.radius, player.y));
  }

  fireflies.forEach((fly) => {
    const maxOrbitRadius = Math.max(0, Math.min(42, (width - fly.radius * 2) / 2, (height - fly.radius * 2) / 1.44));
    fly.orbitRadius = Math.min(fly.orbitRadius, maxOrbitRadius);
    fly.x = Math.min(width - fly.radius, Math.max(fly.radius, fly.x));
    fly.y = Math.min(height - fly.radius, Math.max(fly.radius, fly.y));
    fly.orbitX = Math.min(width - fly.orbitRadius, Math.max(fly.orbitRadius, fly.orbitX));
    fly.orbitY = Math.min(height - fly.orbitRadius * 0.72, Math.max(fly.orbitRadius * 0.72, fly.orbitY));
  });
  moths.forEach((moth) => {
    moth.x = Math.min(width - moth.radius, Math.max(moth.radius, moth.x));
    moth.y = Math.min(height - moth.radius, Math.max(moth.radius, moth.y));
  });

  createScenery();
}

function createScenery() {
  stars = Array.from({ length: Math.max(35, Math.floor(width / 9)) }, () => ({
    x: Math.random() * width,
    y: Math.random() * height * 0.66,
    size: 0.5 + Math.random() * 1.5,
    phase: Math.random() * Math.PI * 2
  }));
  meadowPlants = Array.from({ length: Math.ceil(width / 9) }, (_, index) => ({
    x: index * 9 + Math.random() * 7,
    height: 10 + Math.random() * 27,
    lean: (Math.random() - 0.5) * 12
  }));
}

function resetGame() {
  lives = STARTING_LIVES;
  currentLevelIndex = 0;
  startLevel(currentLevelIndex);
}

function startLevel(levelIndex) {
  currentLevelIndex = levelIndex;
  const level = LEVELS[currentLevelIndex];
  score = 0;
  timeLeft = level.time;
  spawnClock = 0;
  elapsed = 0;
  lastWholeSecond = level.time;
  levelIntroRemaining = 2.2;
  gameOutcome = "playing";
  gameRunning = true;
  fireflies = [];
  moths = [];
  particles = [];
  catchEffects = [];
  mouseTarget = null;
  player.x = width / 2;
  player.y = height * 0.68;
  player.velocityX = 0;
  player.velocityY = 0;
  player.invulnerableTimer = 0;
  keys.clear();
  touchDirections.clear();
  for (let i = 0; i < 5; i += 1) {
    spawnFirefly();
  }
  for (let i = 0; i < level.hazards; i += 1) {
    moths.push(spawnMoth());
  }
  levelBannerNumber.textContent = `LEVEL ${levelIndex + 1} / ${LEVELS.length}`;
  levelBannerName.textContent = level.name;
  levelBannerTarget.textContent = String(level.target);
  levelBannerTime.textContent = `${level.time} seconds`;
  levelBannerHazards.textContent = `${level.hazards} ${level.hazards === 1 ? "hazard" : "hazards"}`;
  levelBanner.hidden = false;
  stateOverlay.hidden = true;
  messageDisplay.textContent = "Keys, mouse, or touch pad to wander";
  messageDisplay.classList.remove("is-hidden");
  pauseButton.hidden = false;
  resumeButton.hidden = true;
  nextLevelButton.hidden = true;
  playAgainButton.hidden = true;
  pauseOverlay.hidden = true;
  updateHud();
}

function updateHud() {
  const level = LEVELS[currentLevelIndex];
  scoreDisplay.textContent = String(score).padStart(2, "0");
  timerDisplay.textContent = String(Math.ceil(timeLeft)).padStart(2, "0");
  levelNumberDisplay.textContent = `LEVEL ${currentLevelIndex + 1} / ${LEVELS.length}`;
  levelNameDisplay.textContent = level.name;
  levelProgressDisplay.textContent = `${score} / ${level.target}`;
  levelProgressTrack.setAttribute("aria-valuemax", String(level.target));
  levelProgressTrack.setAttribute("aria-valuenow", String(score));
  levelProgressFill.style.width = `${Math.min(100, (score / level.target) * 100)}%`;
  hazardCountDisplay.textContent = String(level.hazards);
  livesDisplay.textContent = Array.from(
    { length: STARTING_LIVES },
    (_, index) => (index < lives ? "♥" : "♡")
  ).join(" ");
  livesDisplay.setAttribute("aria-label", `${lives} ${lives === 1 ? "chance" : "chances"} remaining`);
}

function updateSoundButton() {
  soundButton.textContent = soundEnabled ? "Sound On" : "Sound Off";
  soundButton.setAttribute("aria-pressed", String(soundEnabled));
  soundButton.setAttribute("aria-label", soundEnabled ? "Turn sound off" : "Turn sound on");
  soundButton.classList.toggle("is-muted", !soundEnabled);
}

function audioUnavailable() {
  soundEnabled = false;
  soundButton.disabled = true;
  soundButton.textContent = "Audio Unavailable";
  soundButton.setAttribute("aria-label", "Web Audio is unavailable in this browser");
  soundButton.setAttribute("aria-pressed", "false");
}

function ensureAudioReady() {
  if (!soundEnabled) {
    return null;
  }
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    audioUnavailable();
    return null;
  }
  if (!audioContext) {
    audioContext = new AudioContextClass();
    masterGain = audioContext.createGain();
    masterGain.gain.value = 0.62;
    masterGain.connect(audioContext.destination);
  }

  if (audioContext.state !== "running") {
    audioContext.resume().then(() => {
      if (soundEnabled) {
        startAmbience();
      }
    }).catch(() => {
      audioUnavailable();
    });
  } else {
    startAmbience();
  }
  return audioContext;
}

function startAmbience() {
  if (!soundEnabled || !audioContext || ambienceVoices.length > 0) {
    return;
  }
  const voices = [
    { frequency: 110, volume: 0.045 },
    { frequency: 164.81, volume: 0.018 },
    { frequency: 220.4, volume: 0.008 }
  ];
  voices.forEach((voice) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = voice.frequency;
    gain.gain.value = voice.volume;
    oscillator.connect(gain);
    gain.connect(masterGain);
    oscillator.start();
    ambienceVoices.push({ oscillator, gain });
  });
}

function stopAmbience() {
  if (!audioContext || ambienceVoices.length === 0) {
    return;
  }
  const now = audioContext.currentTime;
  const voices = ambienceVoices;
  ambienceVoices = [];
  voices.forEach(({ oscillator, gain }) => {
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.06);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.stop(now + 0.3);
  });
}

function playTone(startFrequency, endFrequency, duration, volume, type, delay = 0) {
  const audio = ensureAudioReady();
  if (!audio || !soundEnabled) {
    return;
  }
  const scheduleTone = () => {
    if (!soundEnabled || audio.state !== "running") {
      return;
    }
    const startTime = audio.currentTime + delay;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(startFrequency, startTime);
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, startTime + duration);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    oscillator.connect(gain);
    gain.connect(masterGain);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + 0.02);
  };
  if (audio.state === "running") {
    scheduleTone();
  } else {
    audio.resume().then(scheduleTone).catch(() => {
      audioUnavailable();
    });
  }
}

function playCatchSound() {
  playTone(680, 1040, 0.15, 0.11, "sine");
  playTone(980, 1420, 0.2, 0.075, "sine", 0.07);
}

function playMothCollisionSound() {
  playTone(190, 62, 0.24, 0.12, "triangle");
}

function toggleSound() {
  soundEnabled = !soundEnabled;
  updateSoundButton();
  if (masterGain && audioContext) {
    masterGain.gain.cancelScheduledValues(audioContext.currentTime);
    masterGain.gain.setTargetAtTime(soundEnabled ? 0.62 : 0, audioContext.currentTime, 0.06);
  }
  if (soundEnabled) {
    ensureAudioReady();
  } else {
    stopAmbience();
  }
}

function spawnFirefly() {
  const pattern = FIREFLY_PATTERNS[Math.floor(Math.random() * FIREFLY_PATTERNS.length)];
  const radius = 7 + Math.random() * 3;
  const maxOrbitRadius = Math.max(0, Math.min(42, (width - radius * 2) / 2, (height - radius * 2) / 1.44));
  const orbitRadius = Math.min(18 + Math.random() * 24, maxOrbitRadius);
  const marginX = Math.min(orbitRadius + radius, width / 2);
  const marginY = Math.min(orbitRadius * 0.72 + radius, height / 2);
  const x = marginX + Math.random() * Math.max(1, width - marginX * 2);
  const y = marginY + Math.random() * Math.max(1, height - marginY * 2);
  const direction = Math.random() < 0.5 ? -1 : 1;
  const randomAngle = Math.random() * Math.PI * 2;
  const zigzagAngle = (direction < 0 ? Math.PI : 0) + (Math.random() - 0.5) * 0.4;

  fireflies.push({
    x,
    y,
    pattern: pattern.name,
    color: pattern.color,
    phase: Math.random() * Math.PI * 2,
    orbitPhase: Math.random() * Math.PI * 2,
    zigzagPhase: Math.random() * Math.PI * 2,
    angle: pattern.name === "zigzag" ? zigzagAngle : randomAngle,
    targetAngle: randomAngle,
    turnTimer: 0.3 + Math.random() * 1.2,
    speed: 34 + Math.random() * 24 + currentLevelIndex * 4,
    amplitude: 24 + Math.random() * 24,
    frequency: 2.4 + Math.random() * 1.4 + currentLevelIndex * 0.12,
    orbitX: x,
    orbitY: y,
    orbitRadius,
    orbitSpeed: 1.2 + Math.random() * 1.1,
    dashAngle: Math.random() * Math.PI * 2,
    dashCooldown: 0.8 + Math.random() * 1.7,
    dashTime: 0,
    isDashing: false,
    age: 0,
    lifetime: 13 + Math.random() * 5 - currentLevelIndex * 0.6,
    radius
  });
}

function spawnMoth() {
  const radius = 13;
  let x = radius + Math.random() * Math.max(1, width - radius * 2);
  let y = radius + Math.random() * Math.max(1, height - radius * 2);
  for (let attempt = 0; attempt < 12; attempt += 1) {
    if (Math.hypot(player.x - x, player.y - y) > player.radius + radius + 75) {
      break;
    }
    x = radius + Math.random() * Math.max(1, width - radius * 2);
    y = radius + Math.random() * Math.max(1, height - radius * 2);
  }
  if (Math.hypot(player.x - x, player.y - y) <= player.radius + radius + 35) {
    x = player.x < width / 2 ? width - radius : radius;
    y = player.y < height / 2 ? height - radius : radius;
  }

  const angle = Math.random() * Math.PI * 2;
  return {
    x,
    y,
    radius,
    angle,
    targetAngle: angle,
    turnTimer: 0.4 + Math.random(),
    speed: 46 + currentLevelIndex * 11 + Math.random() * 15,
    phase: Math.random() * Math.PI * 2
  };
}

function moveFirefly(fly, deltaTime) {
  fly.phase += deltaTime * 2.4;

  if (fly.pattern === "orbit") {
    fly.orbitPhase += deltaTime * fly.orbitSpeed;
    fly.x = fly.orbitX + Math.cos(fly.orbitPhase) * fly.orbitRadius;
    fly.y = fly.orbitY + Math.sin(fly.orbitPhase) * fly.orbitRadius * 0.72;
    return;
  }

  if (fly.pattern === "dash") {
    if (fly.isDashing) {
      fly.dashTime -= deltaTime;
      if (fly.dashTime <= 0) {
        fly.isDashing = false;
        fly.dashCooldown = 1.4 + Math.random() * 1.6;
      }
    } else {
      fly.dashCooldown -= deltaTime;
      if (fly.dashCooldown <= 0) {
        fly.isDashing = true;
        fly.dashTime = 0.22 + Math.random() * 0.2;
        fly.dashAngle = Math.random() * Math.PI * 2;
      }
    }

    if (fly.isDashing) {
      const hit = moveAndBounce(
        fly,
        Math.cos(fly.dashAngle) * (190 + currentLevelIndex * 14) * deltaTime,
        Math.sin(fly.dashAngle) * (190 + currentLevelIndex * 14) * deltaTime
      );
      if (hit.x) {
        fly.dashAngle = Math.PI - fly.dashAngle;
      }
      if (hit.y) {
        fly.dashAngle = -fly.dashAngle;
      }
      return;
    }
  }

  if (fly.pattern === "zigzag") {
    fly.zigzagPhase += deltaTime * fly.frequency;
    const sideSpeed = Math.cos(fly.zigzagPhase) * fly.amplitude * fly.frequency;
    const forwardSpeed = fly.speed + 14 + currentLevelIndex * 4;
    const velocityX = Math.cos(fly.angle) * forwardSpeed - Math.sin(fly.angle) * sideSpeed;
    const velocityY = Math.sin(fly.angle) * forwardSpeed + Math.cos(fly.angle) * sideSpeed;
    const hit = moveAndBounce(fly, velocityX * deltaTime, velocityY * deltaTime);
    if (hit.x) {
      fly.angle = Math.PI - fly.angle;
    }
    if (hit.y) {
      fly.angle = -fly.angle;
    }
    return;
  }

  fly.turnTimer -= deltaTime;
  if (fly.turnTimer <= 0) {
    fly.targetAngle += (Math.random() - 0.5) * 2.2;
    fly.turnTimer = 0.55 + Math.random() * 1.3;
  }
  const angleDifference = Math.atan2(
    Math.sin(fly.targetAngle - fly.angle),
    Math.cos(fly.targetAngle - fly.angle)
  );
  fly.angle += angleDifference * Math.min(1, deltaTime * 2.2);
  const driftSpeed = fly.pattern === "dash" ? fly.speed * 0.72 : fly.speed;
  const hit = moveAndBounce(
    fly,
    Math.cos(fly.angle) * driftSpeed * deltaTime,
    Math.sin(fly.angle) * driftSpeed * deltaTime
  );
  if (hit.x) {
    fly.angle = Math.PI - fly.angle;
    fly.targetAngle = Math.PI - fly.targetAngle;
  }
  if (hit.y) {
    fly.angle = -fly.angle;
    fly.targetAngle = -fly.targetAngle;
  }
}

function moveAndBounce(fly, deltaX, deltaY) {
  let nextX = fly.x + deltaX;
  let nextY = fly.y + deltaY;
  let hitX = false;
  let hitY = false;
  const minX = fly.radius;
  const maxX = width - fly.radius;
  const minY = fly.radius;
  const maxY = height - fly.radius;

  if (nextX < minX || nextX > maxX) {
    nextX = Math.max(minX, Math.min(maxX, nextX));
    hitX = true;
  }
  if (nextY < minY || nextY > maxY) {
    nextY = Math.max(minY, Math.min(maxY, nextY));
    hitY = true;
  }

  fly.x = nextX;
  fly.y = nextY;
  return { x: hitX, y: hitY };
}

function moveMoth(moth, deltaTime) {
  moth.phase += deltaTime * 2.8;
  moth.turnTimer -= deltaTime;
  if (moth.turnTimer <= 0) {
    moth.targetAngle += (Math.random() - 0.5) * 1.8;
    moth.turnTimer = 0.7 + Math.random() * 1.1;
  }
  const angleDifference = Math.atan2(
    Math.sin(moth.targetAngle - moth.angle),
    Math.cos(moth.targetAngle - moth.angle)
  );
  moth.angle += angleDifference * Math.min(1, deltaTime * 2);
  const hit = moveAndBounce(
    moth,
    Math.cos(moth.angle) * moth.speed * deltaTime,
    Math.sin(moth.angle) * moth.speed * deltaTime
  );
  if (hit.x) {
    moth.angle = Math.PI - moth.angle;
    moth.targetAngle = Math.PI - moth.targetAngle;
  }
  if (hit.y) {
    moth.angle = -moth.angle;
    moth.targetAngle = -moth.targetAngle;
  }
}

function finishGame(message) {
  gameRunning = false;
  gameOutcome = "game-over";
  levelBanner.hidden = true;
  pauseOverlay.hidden = true;
  stateTitle.textContent = "Game Over";
  stateDetail.textContent = message;
  stateOverlay.hidden = false;
  messageDisplay.classList.add("is-hidden");
  pauseButton.hidden = true;
  resumeButton.hidden = true;
  nextLevelButton.hidden = true;
  playAgainButton.hidden = false;
}

function completeCurrentLevel() {
  gameRunning = false;
  levelBanner.hidden = true;
  pauseOverlay.hidden = true;
  stateOverlay.hidden = false;
  messageDisplay.classList.add("is-hidden");
  pauseButton.hidden = true;
  resumeButton.hidden = true;
  playAgainButton.hidden = false;

  if (currentLevelIndex === LEVELS.length - 1) {
    gameOutcome = "victory";
    stateTitle.textContent = "Victory!";
    stateDetail.textContent = `You completed all five levels and caught ${score} fireflies in the final level.`;
    nextLevelButton.hidden = true;
  } else {
    gameOutcome = "level-complete";
    const nextLevel = LEVELS[currentLevelIndex + 1];
    stateTitle.textContent = "Level Complete!";
    stateDetail.textContent = `${LEVELS[currentLevelIndex].name} completed. ${nextLevel.name} is unlocked.`;
    nextLevelButton.hidden = false;
  }
}

function pauseGame() {
  if (gameOutcome !== "playing") {
    return;
  }
  gameRunning = false;
  gameOutcome = "paused";
  messageDisplay.classList.add("is-hidden");
  pauseOverlay.hidden = false;
  pauseButton.hidden = true;
  resumeButton.hidden = false;
}

function resumeGame() {
  if (gameOutcome !== "paused") {
    return;
  }
  gameRunning = true;
  gameOutcome = "playing";
  keys.clear();
  touchDirections.clear();
  pauseOverlay.hidden = true;
  levelBanner.hidden = levelIntroRemaining <= 0;
  messageDisplay.classList.remove("is-hidden");
  pauseButton.hidden = false;
  resumeButton.hidden = true;
}

function startNextLevel() {
  if (gameOutcome === "level-complete" && currentLevelIndex < LEVELS.length - 1) {
    startLevel(currentLevelIndex + 1);
  }
}

function update(deltaTime) {
  if (levelIntroRemaining > 0) {
    levelIntroRemaining = Math.max(0, levelIntroRemaining - deltaTime);
    if (levelIntroRemaining === 0) {
      levelBanner.hidden = true;
    }
    return;
  }

  elapsed += deltaTime;
  const level = LEVELS[currentLevelIndex];
  timeLeft = Math.max(0, level.time - elapsed);
  player.invulnerableTimer = Math.max(0, player.invulnerableTimer - deltaTime);

  if (lastWholeSecond !== Math.ceil(timeLeft)) {
    lastWholeSecond = Math.ceil(timeLeft);
    updateHud();
  }
  if (timeLeft <= 0) {
    finishGame(`Time's up! You caught ${score} of ${level.target} fireflies.`);
    return;
  }

  let horizontal =
    Number(keys.has("arrowright") || keys.has("d") || touchDirections.has("right")) -
    Number(keys.has("arrowleft") || keys.has("a") || touchDirections.has("left"));
  let vertical =
    Number(keys.has("arrowdown") || keys.has("s") || touchDirections.has("down")) -
    Number(keys.has("arrowup") || keys.has("w") || touchDirections.has("up"));
  let targetSpeed = PLAYER_SPEED;
  if (horizontal === 0 && vertical === 0 && mouseTarget) {
    const distanceX = mouseTarget.x - player.x;
    const distanceY = mouseTarget.y - player.y;
    const distance = Math.hypot(distanceX, distanceY);
    if (distance > 4) {
      horizontal = distanceX / distance;
      vertical = distanceY / distance;
      targetSpeed = Math.min(PLAYER_SPEED, distance * 6);
    } else {
      mouseTarget = null;
    }
  } else if (horizontal !== 0 || vertical !== 0) {
    mouseTarget = null;
  }

  const magnitude = Math.hypot(horizontal, vertical) || 1;
  const targetVelocityX = (horizontal / magnitude) * targetSpeed;
  const targetVelocityY = (vertical / magnitude) * targetSpeed;
  const easing = Math.min(1, PLAYER_ACCELERATION * deltaTime);
  const previousX = player.x;
  const previousY = player.y;
  player.velocityX += (targetVelocityX - player.velocityX) * easing;
  player.velocityY += (targetVelocityY - player.velocityY) * easing;
  player.x += player.velocityX * deltaTime;
  player.y += player.velocityY * deltaTime;

  if (player.x < player.radius || player.x > width - player.radius) {
    player.x = Math.max(player.radius, Math.min(width - player.radius, player.x));
    player.velocityX = 0;
    if (mouseTarget && player.x !== previousX) {
      mouseTarget.x = player.x;
    }
  }
  if (player.y < player.radius || player.y > height - player.radius) {
    player.y = Math.max(player.radius, Math.min(height - player.radius, player.y));
    player.velocityY = 0;
    if (mouseTarget && player.y !== previousY) {
      mouseTarget.y = player.y;
    }
  }

  spawnClock += deltaTime;
  if (spawnClock >= 1.15 - currentLevelIndex * 0.07 && fireflies.length < 10) {
    spawnClock = 0;
    spawnFirefly();
  }

  for (let index = fireflies.length - 1; index >= 0; index -= 1) {
    const fly = fireflies[index];
    fly.age += deltaTime;
    moveFirefly(fly, deltaTime);

    if (Math.hypot(player.x - fly.x, player.y - fly.y) < player.radius + fly.radius + 3) {
      score += 1;
      createCatchParticles(fly.x, fly.y);
      catchEffects.push({ x: fly.x, y: fly.y, age: 0 });
      playCatchSound();
      fireflies.splice(index, 1);
      spawnFirefly();
      updateHud();
      if (score >= level.target) {
        completeCurrentLevel();
        return;
      }
    } else if (fly.age >= fly.lifetime) {
      fireflies.splice(index, 1);
      lives -= 1;
      updateHud();
      if (lives <= 0) {
        finishGame("The fireflies drifted away. Try again?");
        return;
      }
    }
  }

  for (const moth of moths) {
    moveMoth(moth, deltaTime);
    if (
      player.invulnerableTimer <= 0 &&
      Math.hypot(player.x - moth.x, player.y - moth.y) < player.radius + moth.radius
    ) {
      lives -= 1;
      player.invulnerableTimer = 1.25;
      createHazardParticles(moth.x, moth.y);
      playMothCollisionSound();
      updateHud();
      if (lives <= 0) {
        finishGame("A shadow moth caught you. Try again?");
        return;
      }
      break;
    }
  }

  particles = particles.filter((particle) => particle.life > 0);
  particles.forEach((particle) => {
    particle.x += particle.vx * deltaTime;
    particle.y += particle.vy * deltaTime;
    particle.life -= deltaTime;
  });
  catchEffects.forEach((effect) => {
    effect.age += deltaTime;
  });
  catchEffects = catchEffects.filter((effect) => effect.age < 0.55);

}

function createCatchParticles(x, y) {
  for (let i = 0; i < 10; i += 1) {
    const angle = (Math.PI * 2 * i) / 10;
    const speed = 25 + Math.random() * 50;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.35 + Math.random() * 0.25
    });
  }
}

function createHazardParticles(x, y) {
  for (let i = 0; i < 12; i += 1) {
    const angle = (Math.PI * 2 * i) / 12;
    const speed = 35 + Math.random() * 65;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.3 + Math.random() * 0.25,
      color: "#ff8b79"
    });
  }
}

function drawBackground() {
  const sky = context.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#111a31");
  sky.addColorStop(0.54, "#24304a");
  sky.addColorStop(1, "#33453f");
  context.fillStyle = sky;
  context.fillRect(0, 0, width, height);

  stars.forEach((star) => {
    const glow = 0.45 + Math.sin(elapsed * 1.5 + star.phase) * 0.3;
    context.globalAlpha = glow;
    context.fillStyle = "#e9efd0";
    context.beginPath();
    context.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    context.fill();
  });
  context.globalAlpha = 1;

  const moonGlow = context.createRadialGradient(width * 0.78, height * 0.2, 6, width * 0.78, height * 0.2, 76);
  moonGlow.addColorStop(0, "rgba(240, 235, 190, 0.24)");
  moonGlow.addColorStop(1, "rgba(240, 235, 190, 0)");
  context.fillStyle = moonGlow;
  context.beginPath();
  context.arc(width * 0.78, height * 0.2, 76, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#f4efce";
  context.beginPath();
  context.arc(width * 0.78, height * 0.2, 23, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#e4e6d1";
  context.beginPath();
  context.arc(width * 0.78 + 8, height * 0.2 - 5, 20, 0, Math.PI * 2);
  context.fill();

  drawHills();
  drawMeadow();
}

function drawHills() {
  context.fillStyle = "#25394a";
  context.beginPath();
  context.moveTo(0, height * 0.58);
  context.quadraticCurveTo(width * 0.22, height * 0.43, width * 0.46, height * 0.59);
  context.quadraticCurveTo(width * 0.72, height * 0.4, width, height * 0.57);
  context.lineTo(width, height);
  context.lineTo(0, height);
  context.closePath();
  context.fill();

  context.fillStyle = "#1c3439";
  context.beginPath();
  context.moveTo(0, height * 0.69);
  context.quadraticCurveTo(width * 0.28, height * 0.53, width * 0.55, height * 0.7);
  context.quadraticCurveTo(width * 0.78, height * 0.55, width, height * 0.67);
  context.lineTo(width, height);
  context.lineTo(0, height);
  context.closePath();
  context.fill();
}

function drawMeadow() {
  const ground = context.createLinearGradient(0, height * 0.66, 0, height);
  ground.addColorStop(0, "#203a35");
  ground.addColorStop(1, "#172c2c");
  context.fillStyle = ground;
  context.fillRect(0, height * 0.66, width, height * 0.34);

  meadowPlants.forEach((plant, index) => {
    const baseY = height * (0.86 + (index % 4) * 0.045);
    context.strokeStyle = index % 3 === 0 ? "#57724c" : "#405e47";
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(plant.x, baseY);
    context.quadraticCurveTo(plant.x + plant.lean, baseY - plant.height * 0.55, plant.x + plant.lean * 0.7, baseY - plant.height);
    context.stroke();
  });

  for (let i = 0; i < 12; i += 1) {
    const x = ((i * 97 + 31) % Math.max(width, 1));
    const y = height * (0.74 + ((i * 17) % 20) / 100);
    context.fillStyle = i % 2 ? "#c3a9d2" : "#e4d59b";
    context.globalAlpha = 0.55;
    context.beginPath();
    context.arc(x, y, 2, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
}

function drawFirefly(fly) {
  const pulse = 0.65 + Math.sin(fly.phase * 2) * 0.3;
  const glow = context.createRadialGradient(fly.x, fly.y, 1, fly.x, fly.y, 25);
  glow.addColorStop(0, `rgba(${fly.color}, ${0.78 * pulse})`);
  glow.addColorStop(1, `rgba(${fly.color}, 0)`);
  context.fillStyle = glow;
  context.beginPath();
  context.arc(fly.x, fly.y, 25, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = `rgb(${fly.color})`;
  context.beginPath();
  context.arc(fly.x, fly.y, fly.radius * 0.56, 0, Math.PI * 2);
  context.fill();
}

function drawMoth(moth) {
  const pulse = 0.72 + Math.sin(moth.phase) * 0.2;
  const wingFlap = Math.sin(moth.phase * 5) * 0.32;
  const glow = context.createRadialGradient(moth.x, moth.y, 2, moth.x, moth.y, 31);
  glow.addColorStop(0, `rgba(255, 104, 100, ${0.48 * pulse})`);
  glow.addColorStop(1, "rgba(255, 77, 95, 0)");
  context.fillStyle = glow;
  context.beginPath();
  context.arc(moth.x, moth.y, 31, 0, Math.PI * 2);
  context.fill();

  context.save();
  context.translate(moth.x, moth.y);
  context.rotate(moth.angle * 0.28);
  context.fillStyle = "rgba(16, 13, 30, 0.94)";
  context.strokeStyle = "rgba(153, 125, 174, 0.75)";
  context.lineWidth = 1.3;
  context.beginPath();
  context.ellipse(-8, -3, 10, 6, -0.5 - wingFlap, 0, Math.PI * 2);
  context.ellipse(8, -3, 10, 6, 0.5 + wingFlap, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  context.strokeStyle = "rgba(173, 151, 190, 0.48)";
  context.lineWidth = 0.8;
  context.beginPath();
  context.moveTo(-7, -3);
  context.lineTo(-15, -7);
  context.moveTo(7, -3);
  context.lineTo(15, -7);
  context.stroke();

  context.fillStyle = "#21192d";
  context.beginPath();
  context.ellipse(0, 1, 3.2, 9, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#21192d";
  context.beginPath();
  context.moveTo(-1.5, -6);
  context.quadraticCurveTo(-7, -13, -9, -11);
  context.moveTo(1.5, -6);
  context.quadraticCurveTo(7, -13, 9, -11);
  context.stroke();
  context.fillStyle = "#ff8580";
  context.beginPath();
  context.arc(-1.5, -2, 1, 0, Math.PI * 2);
  context.arc(1.5, -2, 1, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawPlayer() {
  if (player.invulnerableTimer > 0 && Math.floor(player.invulnerableTimer * 12) % 2 === 0) {
    return;
  }
  const bob = Math.sin(elapsed * 7) * 2;
  const x = player.x;
  const y = player.y + bob;
  const flutter = Math.sin(elapsed * 17) * 0.18;

  const aura = context.createRadialGradient(x, y, 2, x, y, 39);
  aura.addColorStop(0, "rgba(221, 241, 161, 0.24)");
  aura.addColorStop(1, "rgba(221, 241, 161, 0)");
  context.fillStyle = aura;
  context.beginPath();
  context.arc(x, y, 39, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "rgba(201, 220, 167, 0.72)";
  context.beginPath();
  context.ellipse(x - 9, y - 1, 8, 4, -0.5 - flutter, 0, Math.PI * 2);
  context.ellipse(x + 9, y - 1, 8, 4, 0.5 + flutter, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#e5d7a8";
  context.beginPath();
  context.ellipse(x, y + 6, 12, 14, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#8caa76";
  context.beginPath();
  context.ellipse(x, y - 5, 13, 11, 0, Math.PI, Math.PI * 2);
  context.fill();
  context.fillStyle = "#20302b";
  context.beginPath();
  context.arc(x - 4, y + 1, 1.4, 0, Math.PI * 2);
  context.arc(x + 4, y + 1, 1.4, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#fff0a2";
  context.beginPath();
  context.ellipse(x, y + 10, 4, 3, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "#b5c990";
  context.lineWidth = 1.5;
  context.beginPath();
  context.moveTo(x - 5, y - 12);
  context.quadraticCurveTo(x - 12, y - 21, x - 13, y - 18);
  context.moveTo(x + 5, y - 12);
  context.quadraticCurveTo(x + 12, y - 21, x + 13, y - 18);
  context.stroke();
  context.fillStyle = "#f5d992";
  context.beginPath();
  context.arc(x - 13, y - 18, 2.2, 0, Math.PI * 2);
  context.arc(x + 13, y - 18, 2.2, 0, Math.PI * 2);
  context.fill();
}

function drawParticles() {
  particles.forEach((particle) => {
    context.globalAlpha = Math.max(0, particle.life / 0.6);
    context.fillStyle = particle.color || "#fff0a2";
    context.beginPath();
    context.arc(particle.x, particle.y, 2, 0, Math.PI * 2);
    context.fill();
  });
  context.globalAlpha = 1;
}

function drawCatchEffects() {
  catchEffects.forEach((effect) => {
    const progress = effect.age / 0.55;
    context.globalAlpha = 1 - progress;
    context.strokeStyle = "#fff2a1";
    context.lineWidth = 3 - progress * 2;
    context.beginPath();
    context.arc(effect.x, effect.y, 7 + progress * 34, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 1;
  });
}

function draw() {
  drawBackground();
  fireflies.forEach(drawFirefly);
  moths.forEach(drawMoth);
  drawParticles();
  drawCatchEffects();
  drawPlayer();
}

function gameLoop(timestamp) {
  const deltaTime = Math.min((timestamp - (previousFrame || timestamp)) / 1000, 0.04);
  previousFrame = timestamp;

  if (gameRunning) {
    update(deltaTime);
  }
  draw();
  requestAnimationFrame(gameLoop);
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  ensureAudioReady();
  if (key === "p" || key === "escape") {
    event.preventDefault();
    if (gameOutcome === "paused") {
      resumeGame();
    } else {
      pauseGame();
    }
    return;
  }
  if (key === "enter" && gameOutcome === "level-complete") {
    startNextLevel();
    return;
  }
  if (key === "enter" && (gameOutcome === "game-over" || gameOutcome === "victory")) {
    resetGame();
    return;
  }
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }
  if (!gameRunning) {
    return;
  }
  keys.add(key);
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(key)) {
    mouseTarget = null;
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

window.addEventListener("blur", () => {
  keys.clear();
  touchDirections.clear();
  mouseTarget = null;
});

document.querySelectorAll(".move-button").forEach((button) => {
  const direction = button.dataset.direction;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    if (!gameRunning) {
      return;
    }
    ensureAudioReady();
    mouseTarget = null;
    touchDirections.add(direction);
    button.setPointerCapture(event.pointerId);
  });
  const stopMoving = () => touchDirections.delete(direction);
  button.addEventListener("pointerup", stopMoving);
  button.addEventListener("pointercancel", stopMoving);
  button.addEventListener("lostpointercapture", stopMoving);
});

document.querySelectorAll(".game-actions .action-button").forEach((button) => {
  button.addEventListener("pointerdown", ensureAudioReady);
});

canvas.addEventListener("pointerdown", ensureAudioReady);

canvas.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || !gameRunning) {
    return;
  }
  const bounds = canvas.getBoundingClientRect();
  mouseTarget = {
    x: Math.max(player.radius, Math.min(width - player.radius, event.clientX - bounds.left)),
    y: Math.max(player.radius, Math.min(height - player.radius, event.clientY - bounds.top))
  };
});

canvas.addEventListener("pointerleave", (event) => {
  if (event.pointerType === "mouse") {
    mouseTarget = null;
  }
});

pauseButton.addEventListener("click", pauseGame);
resumeButton.addEventListener("click", resumeGame);
restartButton.addEventListener("click", resetGame);
nextLevelButton.addEventListener("click", startNextLevel);
playAgainButton.addEventListener("click", resetGame);
soundButton.addEventListener("click", toggleSound);
window.addEventListener("resize", resizeCanvas);

if (window.AudioContext || window.webkitAudioContext) {
  updateSoundButton();
} else {
  audioUnavailable();
}
resizeCanvas();
resetGame();
requestAnimationFrame(gameLoop);
