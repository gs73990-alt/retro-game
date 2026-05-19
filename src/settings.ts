export type UserSettings = {
  muted: boolean;
  reducedMotion: boolean;
  lowFlash: boolean;
  selectedGame: number;
};

const key = "retro-handheld-settings";

export function loadSettings(): UserSettings {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "{}") as Partial<UserSettings>;
    return {
      muted: saved.muted ?? false,
      reducedMotion: saved.reducedMotion ?? prefersReduced,
      lowFlash: saved.lowFlash ?? prefersReduced,
      selectedGame: saved.selectedGame ?? 0,
    };
  } catch {
    return {
      muted: false,
      reducedMotion: prefersReduced,
      lowFlash: prefersReduced,
      selectedGame: 0,
    };
  }
}

export function saveSettings(settings: UserSettings) {
  localStorage.setItem(key, JSON.stringify(settings));
}

