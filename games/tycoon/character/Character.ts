import type { Group } from 'three';
import { Hero, type Pose as HeroPose } from '@arcade/kit3d';
import { ANIMS, AnimName, Pose, PoseKey } from './poses';

/** Linh thú cao hơn chỗ dành sẵn trong các cảnh một chút. */
const SIZE = 0.86;
/** Mã hình dáng: số con thú rồi tới màu người chơi, ví dụ `3#2f8cff`. */
export const lookCode = (pet: number, color: string): string => `${pet % 12}${color}`;
export const readLook = (code: string): { pet: number; color: string } => { const i = code.indexOf('#'); return i < 1 ? { pet: 0, color: '#8a94a6' } : { pet: Number(code.slice(0, i)) || 0, color: code.slice(i) }; };

/** Linh thú của người chơi, diễn theo các động tác viết sẵn trong `poses.ts`. */
export class Character {
  readonly hero: Hero;
  readonly root: Group;
  /** Ngửa đầu thêm chút để thấy mặt khi nhìn từ trên cao. */
  gaze = 0;
  anim: AnimName = 'idle';
  private t = Math.random() * 5;
  private queue: { anim: AnimName; at: number } | null = null;

  constructor(code: string, private readonly scale = 1) {
    const { pet, color } = readLook(code);
    this.hero = new Hero(pet, color);
    this.root = this.hero.root;
    this.size(1);
    this.update(0);
  }

  size(k: number): void { this.root.scale.setScalar(SIZE * this.scale * k); }

  play(anim: AnimName, _fade = 0.18, restart = true): this {
    if (anim === this.anim && !restart) return this;
    this.queue = null;
    this.anim = anim;
    this.t = 0;
    return this;
  }

  /** Diễn một lúc rồi đứng lại như thường. */
  emote(anim: AnimName, seconds: number): void {
    this.play(anim);
    this.queue = { anim: 'idle', at: seconds };
  }

  update(dt: number): void {
    this.t += dt;
    if (this.queue && this.t >= this.queue.at) this.play(this.queue.anim);
    const p: Pose = ANIMS[this.anim](this.t), v = (k: PoseKey) => p[k] ?? 0;
    const pose: HeroPose = {
      b: [v('pitch') + v('chestX'), v('yaw') + v('chestY'), v('roll') + v('chestZ'), v('y')],
      h: [v('headX') * (v('headX') > 0 ? 0.6 : 1) + this.gaze, v('headY'), v('headZ')],
      l: [-v('laF'), v('laO'), -v('laE')], r: [-v('raF'), v('raO'), -v('raE')],
      ll: [-v('llF'), v('llO'), v('llK')], rl: [-v('rlF'), v('rlO'), v('rlK')],
    };
    this.hero.set(pose, dt, 20);
    this.hero.body.position.x = v('x');
    if (v('shut') > 0.5) this.hero.eye(true);
  }

  dispose(): void { this.root.removeFromParent(); this.hero.mat.dispose(); }
}
