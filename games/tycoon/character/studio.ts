import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** These canvases are small, so ordinary screens get extra pixels for clean edges. */
const SHARP = Math.min(2, Math.max(1.5, globalThis.devicePixelRatio || 1));

/** Something the studio can film. */
export interface Set3D {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update(dt: number): void;
  resize?(aspect: number): void;
  dispose(): void;
}

/**
 * One small WebGL renderer for everything that is not the board: portraits, the wardrobe and the
 * short scenes on event cards. Browsers allow few WebGL contexts, so the canvas moves between places.
 */
class Studio {
  readonly renderer: THREE.WebGLRenderer;
  readonly env: THREE.Texture;
  readonly props: THREE.MeshStandardMaterial;
  private readonly bookings: { host: HTMLElement; set: Set3D }[] = [];
  private readonly watch = new ResizeObserver(() => this.fit());
  private raf = 0;
  private last = 0;
  /** Scenes follow the match: faster when skipping, still when paused. */
  pace: () => number = () => 1;
  /** Set from the 'simpler graphics' option. */
  set low(on: boolean) {
    this.renderer.shadowMap.enabled = !on;
    this.renderer.setPixelRatio(on ? 1 : SHARP);
    this.fit();
  }

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(SHARP);
    this.renderer.shadowMap.enabled = true;
    this.renderer.domElement.className = 'studio';
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.props = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, envMap: this.env, envMapIntensity: 0.45 });
  }

  lights(scene: THREE.Scene, shadow = 2.4): void {
    scene.add(new THREE.HemisphereLight('#fff7ea', '#b9a98e', 1.15));
    const key = new THREE.DirectionalLight('#fff6ea', 1.65);
    key.position.set(-2.2, 4.5, 3.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 0.5, far: 12 });
    key.shadow.radius = 4;
    key.shadow.normalBias = 0.02;
    const rim = new THREE.DirectionalLight('#bfe2ff', 0.8);
    rim.position.set(2.5, 2.5, -3);
    scene.add(key, rim);
  }

  /** Films `set` inside `host` until the returned function is called. The newest booking is shown. */
  show(host: HTMLElement, set: Set3D): () => void {
    const booking = { host, set };
    set.camera.aspect = 0;
    this.bookings.push(booking);
    this.watch.observe(host);
    this.place();
    if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); }
    return () => {
      const i = this.bookings.indexOf(booking);
      if (i < 0) return set.dispose();
      this.bookings.splice(i, 1);
      this.watch.unobserve(host);
      set.dispose();
      this.place();
    };
  }

  close(): void {
    cancelAnimationFrame(this.raf); this.raf = 0; this.bookings.length = 0; this.watch.disconnect();
    this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer.domElement.remove();
  }

  private get top() { return this.bookings[this.bookings.length - 1]; }

  private place(): void {
    if (this.top) { this.top.host.append(this.renderer.domElement); this.fit(); }
    else { this.renderer.domElement.remove(); cancelAnimationFrame(this.raf); this.raf = 0; }
  }

  private fit(): void {
    if (!this.top) return;
    const { host, set } = this.top;
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    this.renderer.setSize(w, h, false);
    if (set.camera.aspect !== w / h) { set.camera.aspect = w / h; set.resize?.(w / h); set.camera.updateProjectionMatrix(); }
    this.renderer.render(set.scene, set.camera);
  }

  private frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    if (!this.top) return;
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.top.set.update(dt * this.pace());
    this.renderer.render(this.top.set.scene, this.top.set.camera);
  };
}

let studio: Studio | null = null;
/** Hết ván thì trả lại WebGL. */
export const closeStudio = (): void => { studio?.close(); studio = null; };
export const getStudio = (): Studio => (studio ??= new Studio());
