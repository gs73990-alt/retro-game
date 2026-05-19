import "./styles.css";
import { ArcadeAudio } from "./audio";
import { HandheldDevice } from "./device";
import { bindKeyboard, bindWheel, InputBus } from "./input";
import { gameLibrary } from "./games/miniGames";
import type { ArcadeGame } from "./games/types";
import { loadSettings, saveSettings } from "./settings";

type AppMode = "menu" | "playing" | "paused";

const canvas = document.querySelector<HTMLCanvasElement>("#device-canvas");
function requireElement<T extends HTMLElement>(selector: string) {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Retro handheld app markup is missing ${selector}`);
  return element;
}

const screenRoot = requireElement<HTMLElement>("#screen-root");
const hudTitle = requireElement<HTMLElement>("#hud-title");
const soundButton = requireElement<HTMLButtonElement>("#sound-button");
const motionButton = requireElement<HTMLButtonElement>("#motion-button");
const fullscreenButton = requireElement<HTMLButtonElement>("#fullscreen-button");
const fpsReadout = requireElement<HTMLElement>("#fps-readout");
if (!canvas) throw new Error("Retro handheld app markup is missing #device-canvas");

let mode: AppMode = "menu";
let settings = loadSettings();
let selectedIndex = Math.max(0, Math.min(gameLibrary.length - 1, settings.selectedGame));
let activeGame: ArcadeGame | undefined;
let lastFrame = performance.now();
let frameCount = 0;
let fpsLast = performance.now();

const input = new InputBus();
const audio = new ArcadeAudio(() => settings.muted);
const device = new HandheldDevice({
  canvas,
  onAction: (action) => {
    input.tap(action, "device");
    audio.play("button");
  },
  getReducedMotion: () => settings.reducedMotion,
  getMode: () => mode,
});

bindKeyboard(input);
bindWheel(input);
device.start();
window.setTimeout(() => audio.play("boot"), 220);

input.on((event) => {
  device.setAction(event.action, event.pressed);
  if (!event.pressed) return;

  if (mode === "menu") {
    if (event.action === "up") selectGame(-1);
    if (event.action === "down") selectGame(1);
    if (event.action === "confirm" || event.action === "a" || event.action === "start") launchGame();
    return;
  }

  if (mode === "playing") {
    if (event.action === "back" || event.action === "b" || event.action === "pause" || event.action === "start") {
      pauseGame();
    }
    return;
  }

  if (mode === "paused") {
    if (event.action === "confirm" || event.action === "a" || event.action === "start") resumeGame();
    if (event.action === "back" || event.action === "b") exitGame();
  }
});

soundButton.addEventListener("click", () => {
  settings = { ...settings, muted: !settings.muted };
  saveSettings(settings);
  updateHud();
  if (!settings.muted) audio.play("confirm");
});

motionButton.addEventListener("click", () => {
  settings = {
    ...settings,
    reducedMotion: !settings.reducedMotion,
    lowFlash: !settings.reducedMotion,
  };
  document.body.classList.toggle("reduced-motion", settings.reducedMotion);
  saveSettings(settings);
  updateHud();
});

fullscreenButton.addEventListener("click", () => {
  if (document.fullscreenElement) {
    void document.exitFullscreen();
  } else {
    void document.documentElement.requestFullscreen();
  }
});

function selectGame(delta: number) {
  selectedIndex = (selectedIndex + delta + gameLibrary.length) % gameLibrary.length;
  settings = { ...settings, selectedGame: selectedIndex };
  saveSettings(settings);
  audio.play("scroll");
  device.pulseScreen();
  renderMenu();
}

function launchGame() {
  const meta = gameLibrary[selectedIndex];
  mode = "playing";
  activeGame?.destroy();
  activeGame = meta.make();
  screenRoot.classList.add("is-playing");
  screenRoot.classList.remove("is-paused");
  activeGame.mount(screenRoot, input);
  activeGame.start();
  audio.play("confirm");
  device.pulseScreen();
  updateHud();
}

function pauseGame() {
  if (!activeGame) return;
  mode = "paused";
  activeGame.pause();
  screenRoot.classList.add("is-paused");
  audio.play("pause");
  renderPauseOverlay();
  updateHud();
}

function resumeGame() {
  if (!activeGame) return;
  mode = "playing";
  activeGame.resume();
  screenRoot.classList.remove("is-paused");
  const overlay = screenRoot.querySelector(".pause-panel");
  overlay?.remove();
  audio.play("confirm");
  updateHud();
}

function exitGame() {
  activeGame?.destroy();
  activeGame = undefined;
  mode = "menu";
  screenRoot.classList.remove("is-playing", "is-paused");
  audio.play("scroll");
  renderMenu();
}

function renderMenu() {
  const selected = gameLibrary[selectedIndex];
  screenRoot.replaceChildren();
  screenRoot.classList.remove("is-playing", "is-paused");
  const menu = document.createElement("section");
  menu.className = "screen-menu";
  menu.style.setProperty("--accent", selected.accent);
  menu.innerHTML = `
    <div class="boot-row">
      <span>GAME SLOT ${String(selectedIndex + 1).padStart(2, "0")}</span>
      <span>READY</span>
    </div>
    <div class="selected-card">
      <span class="selected-id">${selected.id}</span>
      <h1>${selected.title}</h1>
      <p>${selected.subtitle}</p>
    </div>
    <div class="game-list" role="listbox" aria-label="Game list">
      ${gameLibrary
        .map(
          (game, index) => `
            <button class="game-row ${index === selectedIndex ? "is-selected" : ""}" data-index="${index}" type="button" role="option" aria-selected="${index === selectedIndex}">
              <span>${game.title}</span>
              <small>${game.subtitle}</small>
            </button>
          `,
        )
        .join("")}
    </div>
    <div class="screen-footer">SCROLL / W-S TO SELECT - ENTER TO LAUNCH</div>
  `;
  screenRoot.append(menu);
  menu.querySelectorAll<HTMLButtonElement>(".game-row").forEach((button) => {
    button.addEventListener("click", () => {
      const next = Number(button.dataset.index);
      if (selectedIndex === next) {
        launchGame();
      } else {
        selectedIndex = next;
        settings = { ...settings, selectedGame: selectedIndex };
        saveSettings(settings);
        audio.play("scroll");
        renderMenu();
      }
    });
  });
  updateHud();
}

function renderPauseOverlay() {
  const overlay = document.createElement("div");
  overlay.className = "pause-panel";
  overlay.innerHTML = `
    <strong>PAUSED</strong>
    <span>Enter resumes</span>
    <span>Esc exits to library</span>
    <div>
      <button type="button" data-action="resume">RESUME</button>
      <button type="button" data-action="exit">EXIT</button>
    </div>
  `;
  screenRoot.append(overlay);
  overlay.querySelector<HTMLButtonElement>('[data-action="resume"]')?.addEventListener("click", resumeGame);
  overlay.querySelector<HTMLButtonElement>('[data-action="exit"]')?.addEventListener("click", exitGame);
}

function updateHud() {
  const current = activeGame?.getState();
  const selected = gameLibrary[selectedIndex];
  hudTitle.textContent =
    mode === "menu"
      ? selected.title
      : `${current?.title ?? selected.title} / ${current?.status ?? mode.toUpperCase()}`;
  soundButton.classList.toggle("is-off", settings.muted);
  soundButton.textContent = settings.muted ? "MUTE" : "SND";
  motionButton.classList.toggle("is-off", settings.reducedMotion);
  motionButton.textContent = settings.reducedMotion ? "LOW" : "FX";
  document.body.classList.toggle("reduced-motion", settings.reducedMotion);
  document.body.classList.toggle("low-flash", settings.lowFlash);
}

function tickHud(time: number) {
  frameCount += 1;
  if (time - fpsLast > 500) {
    const fps = Math.round((frameCount * 1000) / (time - fpsLast));
    fpsReadout.textContent = `${fps} fps`;
    frameCount = 0;
    fpsLast = time;
    if (mode !== "menu") updateHud();
  }
  lastFrame = time;
  requestAnimationFrame(tickHud);
}

renderMenu();
requestAnimationFrame(tickHud);
void lastFrame;
