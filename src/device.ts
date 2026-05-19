import * as THREE from "three";
import type { InputAction } from "./input";

type DeviceOptions = {
  canvas: HTMLCanvasElement;
  onAction: (action: InputAction) => void;
  getReducedMotion: () => boolean;
  getMode: () => "menu" | "playing" | "paused";
};

type ButtonBinding = {
  action: InputAction;
  mesh: THREE.Object3D;
  homeZ: number;
};

export class HandheldDevice {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private root = new THREE.Group();
  private buttons: ButtonBinding[] = [];
  private activeActions = new Set<InputAction>();
  private hover?: THREE.Object3D;
  private raf = 0;
  private boot = performance.now();
  private screenMaterial = new THREE.MeshStandardMaterial({
    color: "#071114",
    emissive: "#0bffd0",
    emissiveIntensity: 0.16,
    roughness: 0.4,
    metalness: 0.05,
  });

  constructor(private options: DeviceOptions) {
    this.renderer = new THREE.WebGLRenderer({
      canvas: options.canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.fog = new THREE.Fog("#05050b", 9, 18);
    this.scene.add(this.root);
    this.camera.position.set(0, 0.25, 10.6);
    this.camera.lookAt(0, 0.1, 0);
    this.createLights();
    this.createDevice();
    this.bindPointer();
    this.resize();
    window.addEventListener("resize", this.resize);
  }

  start() {
    this.loop();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
  }

  setAction(action: InputAction, active: boolean) {
    if (active) {
      this.activeActions.add(action);
    } else {
      this.activeActions.delete(action);
    }
  }

  pulseScreen() {
    this.screenMaterial.emissiveIntensity = 0.55;
  }

  private createLights() {
    const ambient = new THREE.HemisphereLight("#8adfff", "#120412", 1.9);
    this.scene.add(ambient);

    const key = new THREE.DirectionalLight("#e8fff8", 3.2);
    key.position.set(3, 5, 6);
    key.castShadow = true;
    this.scene.add(key);

    const magenta = new THREE.PointLight("#ff4fd8", 12, 11);
    magenta.position.set(-5, -1, 4);
    this.scene.add(magenta);

    const cyan = new THREE.PointLight("#61ffca", 10, 9);
    cyan.position.set(4.4, 1.4, 3.5);
    this.scene.add(cyan);
  }

  private createDevice() {
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: "#252936",
      roughness: 0.62,
      metalness: 0.08,
    });
    const bevelMaterial = new THREE.MeshStandardMaterial({
      color: "#10131c",
      roughness: 0.7,
      metalness: 0.1,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(9.2, 5.25, 0.52), bodyMaterial);
    body.castShadow = true;
    body.receiveShadow = true;
    this.root.add(body);

    const topLip = new THREE.Mesh(new THREE.BoxGeometry(9.45, 0.18, 0.62), bevelMaterial);
    topLip.position.set(0, 2.66, 0.03);
    this.root.add(topLip);
    const bottomLip = topLip.clone();
    bottomLip.position.y = -2.66;
    this.root.add(bottomLip);

    const screenBezel = new THREE.Mesh(
      new THREE.BoxGeometry(4.98, 3.08, 0.16),
      new THREE.MeshStandardMaterial({ color: "#05070c", roughness: 0.34, metalness: 0.4 }),
    );
    screenBezel.position.set(0, 0.23, 0.35);
    this.root.add(screenBezel);

    const screen = new THREE.Mesh(new THREE.PlaneGeometry(4.48, 2.54), this.screenMaterial);
    screen.position.set(0, 0.23, 0.445);
    this.root.add(screen);

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(4.7, 2.76),
      new THREE.MeshPhysicalMaterial({
        color: "#ffffff",
        transparent: true,
        opacity: 0.06,
        roughness: 0.06,
        metalness: 0,
        transmission: 0.2,
      }),
    );
    glass.position.set(0, 0.23, 0.49);
    this.root.add(glass);

    this.createDpad();
    this.createFaceButtons();
    this.createSystemButtons();
    this.createDetails();
  }

  private createDpad() {
    const mat = new THREE.MeshStandardMaterial({ color: "#0b0f17", roughness: 0.34, metalness: 0.25 });
    const center = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.27), mat);
    center.position.set(-3.42, -0.28, 0.55);
    this.root.add(center);

    const parts: Array<[InputAction, number, number, number, number]> = [
      ["up", -3.42, 0.16, 0.4, 0.58],
      ["down", -3.42, -0.72, 0.4, 0.58],
      ["left", -3.86, -0.28, 0.58, 0.4],
      ["right", -2.98, -0.28, 0.58, 0.4],
    ];

    parts.forEach(([action, x, y, width, height]) => {
      const part = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.29), mat);
      part.position.set(x, y, 0.57);
      this.root.add(part);
      this.addButton(action, part, 0.57);
    });
  }

  private createFaceButtons() {
    const matA = new THREE.MeshStandardMaterial({
      color: "#ff4fd8",
      emissive: "#5a0f45",
      emissiveIntensity: 0.25,
      roughness: 0.28,
    });
    const matB = new THREE.MeshStandardMaterial({
      color: "#61ffca",
      emissive: "#0a4538",
      emissiveIntensity: 0.25,
      roughness: 0.28,
    });
    const geo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 40);
    const b = new THREE.Mesh(geo, matB);
    b.rotation.x = Math.PI / 2;
    b.position.set(3.18, -0.58, 0.66);
    const a = new THREE.Mesh(geo, matA);
    a.rotation.x = Math.PI / 2;
    a.position.set(3.9, -0.12, 0.66);
    this.root.add(a, b);
    this.addButton("a", a, 0.66);
    this.addButton("confirm", a, 0.66);
    this.addButton("b", b, 0.66);
    this.addButton("back", b, 0.66);
  }

  private createSystemButtons() {
    const mat = new THREE.MeshStandardMaterial({ color: "#111721", roughness: 0.45, metalness: 0.16 });
    const geo = new THREE.BoxGeometry(0.72, 0.18, 0.14);
    const select = new THREE.Mesh(geo, mat);
    select.position.set(-0.62, -1.98, 0.56);
    const start = new THREE.Mesh(geo, mat);
    start.position.set(0.62, -1.98, 0.56);
    this.root.add(select, start);
    this.addButton("select", select, 0.56);
    this.addButton("start", start, 0.56);
    this.addButton("pause", start, 0.56);
  }

  private createDetails() {
    const slot = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.16, 0.12),
      new THREE.MeshStandardMaterial({ color: "#05070c", roughness: 0.5 }),
    );
    slot.position.set(0, 2.27, 0.5);
    this.root.add(slot);

    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 18, 18),
      new THREE.MeshStandardMaterial({ color: "#ff3b64", emissive: "#ff315e", emissiveIntensity: 1.5 }),
    );
    led.position.set(-4.1, 2.14, 0.55);
    this.root.add(led);

    const speakerMaterial = new THREE.MeshStandardMaterial({ color: "#07090e", roughness: 0.4 });
    for (let i = 0; i < 6; i += 1) {
      const slotMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.06), speakerMaterial);
      slotMesh.position.set(3.35 + i * 0.18, -1.78, 0.55);
      slotMesh.rotation.z = -0.16;
      this.root.add(slotMesh);
    }

    for (let i = 0; i < 32; i += 1) {
      const speck = new THREE.Mesh(
        new THREE.PlaneGeometry(0.025 + Math.random() * 0.05, 0.004),
        new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.12 }),
      );
      speck.position.set(-4 + Math.random() * 8, -2.2 + Math.random() * 4.4, 0.535);
      speck.rotation.z = Math.random() * Math.PI;
      this.root.add(speck);
    }
  }

  private addButton(action: InputAction, mesh: THREE.Object3D, homeZ: number) {
    mesh.userData.action = action;
    this.buttons.push({ action, mesh, homeZ });
  }

  private bindPointer() {
    this.options.canvas.addEventListener("pointermove", (event) => {
      this.setPointer(event);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hit = this.raycaster.intersectObjects(this.buttons.map((button) => button.mesh), true)[0];
      this.hover = hit?.object;
      this.options.canvas.style.cursor = this.hover ? "pointer" : "default";
    });

    this.options.canvas.addEventListener("pointerdown", (event) => {
      this.setPointer(event);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hit = this.raycaster.intersectObjects(this.buttons.map((button) => button.mesh), true)[0];
      const action = hit?.object.userData.action as InputAction | undefined;
      if (action) this.options.onAction(action);
    });
  }

  private setPointer(event: PointerEvent) {
    const rect = this.options.canvas.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
  }

  private resize = () => {
    const { innerWidth, innerHeight } = window;
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  };

  private loop = () => {
    const elapsed = (performance.now() - this.boot) / 1000;
    const reduced = this.options.getReducedMotion();
    const mode = this.options.getMode();
    const idle = reduced ? 0 : Math.sin(elapsed * 0.9) * 0.035;
    this.root.rotation.x = -0.08 + idle;
    this.root.rotation.y = Math.sin(elapsed * 0.5) * (reduced ? 0.008 : 0.035);
    this.root.position.y = reduced ? 0 : Math.sin(elapsed * 0.7) * 0.035;
    this.root.scale.setScalar(mode === "playing" ? 1.035 : 1);

    this.screenMaterial.emissiveIntensity +=
      ((mode === "menu" ? 0.22 : 0.38) - this.screenMaterial.emissiveIntensity) * 0.045;

    this.buttons.forEach((button) => {
      const active =
        this.activeActions.has(button.action) ||
        (button.mesh === this.hover && !this.activeActions.size && mode !== "playing");
      const targetZ = button.homeZ - (active ? 0.11 : 0);
      button.mesh.position.z += (targetZ - button.mesh.position.z) * 0.28;
    });

    this.renderer.render(this.scene, this.camera);
    this.raf = requestAnimationFrame(this.loop);
  };
}
