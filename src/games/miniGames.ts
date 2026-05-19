import type { InputAction, InputBus, InputEventPayload } from "../input";
import type { ArcadeGame, GameMeta, GameState } from "./types";

abstract class CanvasGame implements ArcadeGame {
  protected canvas!: HTMLCanvasElement;
  protected ctx!: CanvasRenderingContext2D;
  protected input!: InputBus;
  protected running = false;
  protected paused = false;
  protected score = 0;
  protected status = "Ready";
  protected frame = 0;
  private cleanup?: () => void;
  private animationId = 0;

  constructor(protected title: string, protected accent: string) {}

  mount(screenElement: HTMLElement, inputBus: InputBus) {
    this.input = inputBus;
    this.canvas = document.createElement("canvas");
    this.canvas.className = "game-canvas";
    this.canvas.width = 480;
    this.canvas.height = 300;
    screenElement.replaceChildren(this.canvas);
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    this.ctx = ctx;
    this.cleanup = this.input.on((event) => {
      if (event.pressed) this.onAction(event.action, event);
    });
    this.reset();
    this.drawFrame(0);
  }

  start() {
    this.running = true;
    this.paused = false;
    this.status = "Playing";
    this.loop(0);
  }

  pause() {
    this.paused = true;
    this.status = "Paused";
  }

  resume() {
    this.paused = false;
    this.status = "Playing";
  }

  destroy() {
    this.running = false;
    cancelAnimationFrame(this.animationId);
    this.cleanup?.();
    this.canvas?.remove();
  }

  getState(): GameState {
    return { title: this.title, score: this.score, status: this.status };
  }

  protected abstract reset(): void;
  protected abstract update(delta: number): void;
  protected abstract draw(): void;
  protected onAction(_action: InputAction, _event: InputEventPayload) {}

  protected clear() {
    const gradient = this.ctx.createLinearGradient(0, 0, 480, 300);
    gradient.addColorStop(0, "#071114");
    gradient.addColorStop(1, "#15071d");
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, 480, 300);
    this.ctx.strokeStyle = "rgba(255,255,255,.06)";
    for (let y = 0; y < 300; y += 6) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(480, y);
      this.ctx.stroke();
    }
  }

  protected label(text: string, x = 14, y = 22) {
    this.ctx.fillStyle = this.accent;
    this.ctx.font = "16px monospace";
    this.ctx.fillText(text, x, y);
  }

  private loop = (time: number) => {
    if (!this.running) return;
    this.frame += 1;
    if (!this.paused) this.update(time);
    this.drawFrame(time);
    this.animationId = requestAnimationFrame(this.loop);
  };

  private drawFrame(time: number) {
    this.clear();
    this.draw();
    if (this.paused) {
      this.ctx.fillStyle = "rgba(0,0,0,.55)";
      this.ctx.fillRect(0, 0, 480, 300);
      this.ctx.fillStyle = "#f8f3d8";
      this.ctx.font = "24px monospace";
      this.ctx.textAlign = "center";
      this.ctx.fillText("PAUSED", 240, 142);
      this.ctx.font = "12px monospace";
      this.ctx.fillText("ENTER resumes / ESC exits", 240, 166);
      this.ctx.textAlign = "left";
    }
    const pulse = 0.5 + Math.sin(time / 140) * 0.5;
    this.ctx.fillStyle = `rgba(255,255,255,${0.08 + pulse * 0.08})`;
    this.ctx.fillRect(0, 0, 480, 1);
  }
}

class NeonSnake extends CanvasGame {
  private snake: Array<{ x: number; y: number }> = [];
  private apple = { x: 10, y: 7 };
  private dir = { x: 1, y: 0 };
  private nextDir = { x: 1, y: 0 };
  private lastStep = 0;

  constructor() {
    super("Neon Snake", "#61ffca");
  }

  protected reset() {
    this.score = 0;
    this.snake = [
      { x: 7, y: 7 },
      { x: 6, y: 7 },
      { x: 5, y: 7 },
    ];
    this.apple = { x: 16, y: 8 };
    this.dir = { x: 1, y: 0 };
    this.nextDir = { x: 1, y: 0 };
    this.lastStep = 0;
  }

  protected onAction(action: InputAction) {
    if (action === "up" && this.dir.y !== 1) this.nextDir = { x: 0, y: -1 };
    if (action === "down" && this.dir.y !== -1) this.nextDir = { x: 0, y: 1 };
    if (action === "left" && this.dir.x !== 1) this.nextDir = { x: -1, y: 0 };
    if (action === "right" && this.dir.x !== -1) this.nextDir = { x: 1, y: 0 };
  }

  protected update(time: number) {
    if (time - this.lastStep < 115) return;
    this.lastStep = time;
    this.dir = this.nextDir;
    const head = this.snake[0];
    const next = { x: head.x + this.dir.x, y: head.y + this.dir.y };
    const hit =
      next.x < 0 ||
      next.y < 0 ||
      next.x >= 24 ||
      next.y >= 15 ||
      this.snake.some((part) => part.x === next.x && part.y === next.y);
    if (hit) {
      this.status = "Reset";
      this.reset();
      return;
    }
    this.snake.unshift(next);
    if (next.x === this.apple.x && next.y === this.apple.y) {
      this.score += 10;
      this.apple = {
        x: Math.floor(Math.random() * 24),
        y: Math.floor(Math.random() * 15),
      };
    } else {
      this.snake.pop();
    }
  }

  protected draw() {
    this.label(`SNAKE  SCORE ${this.score}`);
    this.ctx.strokeStyle = "rgba(97,255,202,.13)";
    for (let x = 0; x <= 480; x += 20) {
      this.ctx.beginPath();
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, 300);
      this.ctx.stroke();
    }
    for (let y = 0; y <= 300; y += 20) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(480, y);
      this.ctx.stroke();
    }
    this.ctx.fillStyle = "#ff4fd8";
    this.ctx.fillRect(this.apple.x * 20 + 4, this.apple.y * 20 + 4, 12, 12);
    this.ctx.fillStyle = "#61ffca";
    this.snake.forEach((part, index) => {
      this.ctx.globalAlpha = index === 0 ? 1 : 0.72;
      this.ctx.fillRect(part.x * 20 + 3, part.y * 20 + 3, 14, 14);
    });
    this.ctx.globalAlpha = 1;
  }
}

class BrickPulse extends CanvasGame {
  private paddle = 210;
  private ball = { x: 240, y: 230, vx: 2.5, vy: -2.8 };
  private bricks: boolean[] = [];
  private lives = 3;

  constructor() {
    super("Brick Pulse", "#ffcf4f");
  }

  protected reset() {
    this.score = 0;
    this.lives = 3;
    this.paddle = 210;
    this.ball = { x: 240, y: 230, vx: 2.5, vy: -2.8 };
    this.bricks = Array.from({ length: 30 }, () => true);
  }

  protected update() {
    if (this.input.isDown("left")) this.paddle -= 6;
    if (this.input.isDown("right")) this.paddle += 6;
    this.paddle = Math.max(0, Math.min(360, this.paddle));
    this.ball.x += this.ball.vx;
    this.ball.y += this.ball.vy;
    if (this.ball.x < 8 || this.ball.x > 472) this.ball.vx *= -1;
    if (this.ball.y < 34) this.ball.vy *= -1;
    if (this.ball.y > 260 && this.ball.x > this.paddle && this.ball.x < this.paddle + 120) {
      this.ball.vy = -Math.abs(this.ball.vy);
      this.ball.vx += (this.ball.x - (this.paddle + 60)) / 55;
    }
    if (this.ball.y > 310) {
      this.lives -= 1;
      this.ball = { x: 240, y: 230, vx: 2.5, vy: -2.8 };
      if (this.lives <= 0) this.reset();
    }
    this.bricks.forEach((alive, index) => {
      if (!alive) return;
      const col = index % 10;
      const row = Math.floor(index / 10);
      const x = 24 + col * 43;
      const y = 52 + row * 24;
      if (this.ball.x > x && this.ball.x < x + 34 && this.ball.y > y && this.ball.y < y + 14) {
        this.bricks[index] = false;
        this.ball.vy *= -1;
        this.score += 20;
      }
    });
    if (this.bricks.every((brick) => !brick)) this.reset();
  }

  protected draw() {
    this.label(`BRICK PULSE  ${this.score}  LIVES ${this.lives}`);
    this.bricks.forEach((alive, index) => {
      if (!alive) return;
      const col = index % 10;
      const row = Math.floor(index / 10);
      this.ctx.fillStyle = ["#ff4fd8", "#61ffca", "#ffcf4f"][row];
      this.ctx.fillRect(24 + col * 43, 52 + row * 24, 34, 14);
    });
    this.ctx.fillStyle = "#f8f3d8";
    this.ctx.fillRect(this.paddle, 270, 120, 8);
    this.ctx.fillStyle = "#61ffca";
    this.ctx.beginPath();
    this.ctx.arc(this.ball.x, this.ball.y, 7, 0, Math.PI * 2);
    this.ctx.fill();
  }
}

class StarBlaster extends CanvasGame {
  private player = 220;
  private bullets: Array<{ x: number; y: number }> = [];
  private enemies: Array<{ x: number; y: number; alive: boolean }> = [];
  private enemyDir = 1;
  private lastShot = 0;

  constructor() {
    super("Star Blaster", "#7da7ff");
  }

  protected reset() {
    this.score = 0;
    this.player = 220;
    this.bullets = [];
    this.enemyDir = 1;
    this.enemies = Array.from({ length: 18 }, (_, index) => ({
      x: 72 + (index % 9) * 42,
      y: 54 + Math.floor(index / 9) * 34,
      alive: true,
    }));
  }

  protected onAction(action: InputAction) {
    if ((action === "confirm" || action === "a") && performance.now() - this.lastShot > 180) {
      this.lastShot = performance.now();
      this.bullets.push({ x: this.player + 20, y: 238 });
    }
  }

  protected update() {
    if (this.input.isDown("left")) this.player -= 5;
    if (this.input.isDown("right")) this.player += 5;
    this.player = Math.max(12, Math.min(428, this.player));
    this.bullets.forEach((bullet) => (bullet.y -= 7));
    this.bullets = this.bullets.filter((bullet) => bullet.y > 0);
    const edge = this.enemies.some((enemy) => enemy.alive && (enemy.x < 28 || enemy.x > 430));
    if (edge) this.enemyDir *= -1;
    this.enemies.forEach((enemy) => {
      enemy.x += this.enemyDir * 0.55;
      if (edge) enemy.y += 7;
      this.bullets.forEach((bullet) => {
        if (enemy.alive && Math.abs(bullet.x - enemy.x) < 16 && Math.abs(bullet.y - enemy.y) < 13) {
          enemy.alive = false;
          bullet.y = -20;
          this.score += 30;
        }
      });
      if (enemy.alive && enemy.y > 238) this.reset();
    });
    if (this.enemies.every((enemy) => !enemy.alive)) this.reset();
  }

  protected draw() {
    this.label(`STAR BLASTER  ${this.score}`);
    this.ctx.fillStyle = "#7da7ff";
    this.enemies.forEach((enemy) => {
      if (!enemy.alive) return;
      this.ctx.fillRect(enemy.x - 12, enemy.y - 8, 24, 16);
      this.ctx.fillRect(enemy.x - 4, enemy.y - 15, 8, 7);
    });
    this.ctx.fillStyle = "#ffcf4f";
    this.bullets.forEach((bullet) => this.ctx.fillRect(bullet.x - 2, bullet.y, 4, 12));
    this.ctx.fillStyle = "#61ffca";
    this.ctx.beginPath();
    this.ctx.moveTo(this.player + 20, 246);
    this.ctx.lineTo(this.player, 282);
    this.ctx.lineTo(this.player + 40, 282);
    this.ctx.closePath();
    this.ctx.fill();
  }
}

class TurboLane extends CanvasGame {
  private lane = 1;
  private obstacles: Array<{ lane: number; y: number }> = [];
  private speed = 2.4;

  constructor() {
    super("Turbo Lane", "#ff6b43");
  }

  protected reset() {
    this.score = 0;
    this.lane = 1;
    this.obstacles = [{ lane: 0, y: -90 }, { lane: 2, y: -230 }];
    this.speed = 2.4;
  }

  protected onAction(action: InputAction) {
    if (action === "left") this.lane = Math.max(0, this.lane - 1);
    if (action === "right") this.lane = Math.min(2, this.lane + 1);
  }

  protected update() {
    this.score += 1;
    this.speed = 2.4 + this.score / 900;
    this.obstacles.forEach((obstacle) => {
      obstacle.y += this.speed;
      if (obstacle.y > 330) {
        obstacle.y = -80 - Math.random() * 140;
        obstacle.lane = Math.floor(Math.random() * 3);
      }
      if (obstacle.lane === this.lane && obstacle.y > 220 && obstacle.y < 282) this.reset();
    });
  }

  protected draw() {
    this.label(`TURBO LANE  ${this.score}`);
    const lanes = [130, 240, 350];
    this.ctx.strokeStyle = "rgba(255,255,255,.2)";
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.moveTo(90, 300);
    this.ctx.lineTo(185, 35);
    this.ctx.moveTo(390, 300);
    this.ctx.lineTo(295, 35);
    this.ctx.stroke();
    lanes.forEach((x, index) => {
      this.ctx.fillStyle = index === this.lane ? "rgba(255,107,67,.22)" : "rgba(255,255,255,.04)";
      this.ctx.beginPath();
      this.ctx.moveTo(x - 50, 300);
      this.ctx.lineTo(x - 20, 45);
      this.ctx.lineTo(x + 20, 45);
      this.ctx.lineTo(x + 50, 300);
      this.ctx.closePath();
      this.ctx.fill();
    });
    this.ctx.fillStyle = "#ff4fd8";
    this.obstacles.forEach((obstacle) => {
      const x = lanes[obstacle.lane];
      const scale = 0.55 + obstacle.y / 360;
      this.ctx.fillRect(x - 22 * scale, obstacle.y, 44 * scale, 24 * scale);
    });
    this.ctx.fillStyle = "#61ffca";
    this.ctx.fillRect(lanes[this.lane] - 24, 252, 48, 28);
    this.ctx.fillStyle = "#f8f3d8";
    this.ctx.fillRect(lanes[this.lane] - 14, 242, 28, 12);
  }
}

class MemoryChips extends CanvasGame {
  private cards: Array<{ value: string; open: boolean; matched: boolean }> = [];
  private selected = 0;
  private openIndexes: number[] = [];
  private checkAt = 0;

  constructor() {
    super("Memory Chips", "#b5ff5a");
  }

  protected reset() {
    this.score = 0;
    const values = ["A", "B", "C", "D", "E", "F"];
    this.cards = [...values, ...values]
      .sort(() => Math.random() - 0.5)
      .map((value) => ({ value, open: false, matched: false }));
    this.selected = 0;
    this.openIndexes = [];
    this.checkAt = 0;
  }

  protected onAction(action: InputAction) {
    if (action === "left") this.selected = Math.max(0, this.selected - 1);
    if (action === "right") this.selected = Math.min(11, this.selected + 1);
    if (action === "up") this.selected = Math.max(0, this.selected - 4);
    if (action === "down") this.selected = Math.min(11, this.selected + 4);
    if (action === "confirm" || action === "a") this.flip();
  }

  protected update() {
    if (this.checkAt && performance.now() > this.checkAt) {
      const [a, b] = this.openIndexes;
      if (this.cards[a].value === this.cards[b].value) {
        this.cards[a].matched = true;
        this.cards[b].matched = true;
        this.score += 50;
      } else {
        this.cards[a].open = false;
        this.cards[b].open = false;
      }
      this.openIndexes = [];
      this.checkAt = 0;
      if (this.cards.every((card) => card.matched)) this.reset();
    }
  }

  protected draw() {
    this.label(`MEMORY CHIPS  ${this.score}`);
    this.cards.forEach((card, index) => {
      const col = index % 4;
      const row = Math.floor(index / 4);
      const x = 72 + col * 88;
      const y = 58 + row * 66;
      this.ctx.fillStyle = card.matched ? "rgba(181,255,90,.45)" : card.open ? "#b5ff5a" : "#141d25";
      this.ctx.strokeStyle = index === this.selected ? "#ffcf4f" : "rgba(181,255,90,.35)";
      this.ctx.lineWidth = index === this.selected ? 4 : 2;
      this.ctx.fillRect(x, y, 64, 44);
      this.ctx.strokeRect(x, y, 64, 44);
      if (card.open || card.matched) {
        this.ctx.fillStyle = "#071114";
        this.ctx.font = "24px monospace";
        this.ctx.fillText(card.value, x + 24, y + 30);
      }
    });
  }

  private flip() {
    const card = this.cards[this.selected];
    if (card.open || card.matched || this.openIndexes.length >= 2) return;
    card.open = true;
    this.openIndexes.push(this.selected);
    if (this.openIndexes.length === 2) this.checkAt = performance.now() + 620;
  }
}

export const gameLibrary: GameMeta[] = [
  {
    id: "neon-snake",
    title: "Neon Snake",
    subtitle: "Classic grid survival with phosphor trails.",
    accent: "#61ffca",
    make: () => new NeonSnake(),
  },
  {
    id: "brick-pulse",
    title: "Brick Pulse",
    subtitle: "Break glowing blocks with a tuned paddle.",
    accent: "#ffcf4f",
    make: () => new BrickPulse(),
  },
  {
    id: "star-blaster",
    title: "Star Blaster",
    subtitle: "Sweep invaders from a tiny arcade sky.",
    accent: "#7da7ff",
    make: () => new StarBlaster(),
  },
  {
    id: "turbo-lane",
    title: "Turbo Lane",
    subtitle: "Dodge neon traffic on a pseudo-3D track.",
    accent: "#ff6b43",
    make: () => new TurboLane(),
  },
  {
    id: "memory-chips",
    title: "Memory Chips",
    subtitle: "Match circuit tiles under pressure.",
    accent: "#b5ff5a",
    make: () => new MemoryChips(),
  },
];

