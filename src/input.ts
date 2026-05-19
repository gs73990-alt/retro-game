export type InputAction =
  | "up"
  | "down"
  | "left"
  | "right"
  | "confirm"
  | "back"
  | "a"
  | "b"
  | "start"
  | "select"
  | "pause";

export type InputSource = "keyboard" | "wheel" | "device" | "ui";

export type InputEventPayload = {
  action: InputAction;
  pressed: boolean;
  source: InputSource;
};

type InputListener = (event: InputEventPayload) => void;

const keyMap = new Map<string, InputAction>([
  ["ArrowUp", "up"],
  ["w", "up"],
  ["W", "up"],
  ["ArrowDown", "down"],
  ["s", "down"],
  ["S", "down"],
  ["ArrowLeft", "left"],
  ["a", "left"],
  ["A", "left"],
  ["ArrowRight", "right"],
  ["d", "right"],
  ["D", "right"],
  ["Enter", "confirm"],
  [" ", "confirm"],
  ["j", "a"],
  ["J", "a"],
  ["k", "b"],
  ["K", "b"],
  ["Escape", "back"],
  ["p", "pause"],
  ["P", "pause"],
]);

export class InputBus {
  private listeners = new Set<InputListener>();
  private active = new Set<InputAction>();
  private releaseTimers = new Map<InputAction, number>();

  on(listener: InputListener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(action: InputAction, pressed: boolean, source: InputSource) {
    if (pressed) {
      this.active.add(action);
    } else {
      this.active.delete(action);
    }

    const event = { action, pressed, source };
    this.listeners.forEach((listener) => listener(event));
  }

  tap(action: InputAction, source: InputSource, duration = 110) {
    window.clearTimeout(this.releaseTimers.get(action));
    this.emit(action, true, source);
    const timer = window.setTimeout(() => this.emit(action, false, source), duration);
    this.releaseTimers.set(action, timer);
  }

  isDown(action: InputAction) {
    return this.active.has(action);
  }
}

export function bindKeyboard(input: InputBus) {
  const onKeyDown = (event: KeyboardEvent) => {
    const action = keyMap.get(event.key);
    if (!action || event.repeat) return;
    event.preventDefault();
    input.emit(action, true, "keyboard");
  };

  const onKeyUp = (event: KeyboardEvent) => {
    const action = keyMap.get(event.key);
    if (!action) return;
    event.preventDefault();
    input.emit(action, false, "keyboard");
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  return () => {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
  };
}

export function bindWheel(input: InputBus) {
  let lastWheel = 0;

  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
    const now = performance.now();
    if (now - lastWheel < 120) return;
    lastWheel = now;
    input.tap(event.deltaY > 0 ? "down" : "up", "wheel", 90);
  };

  window.addEventListener("wheel", onWheel, { passive: false });
  return () => window.removeEventListener("wheel", onWheel);
}

