import type { InputBus } from "../input";

export type GameState = {
  title: string;
  score: number;
  status: string;
};

export interface ArcadeGame {
  mount(screenElement: HTMLElement, inputBus: InputBus): void;
  start(): void;
  pause(): void;
  resume(): void;
  destroy(): void;
  getState(): GameState;
}

export type GameMeta = {
  id: string;
  title: string;
  subtitle: string;
  accent: string;
  make: () => ArcadeGame;
};

