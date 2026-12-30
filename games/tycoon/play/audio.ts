import { sfx } from '@arcade/sdk/audio';

/** Tên tiếng trong ván cờ và tiếng tương ứng trong kho chung. */
const SOUNDS = {
  'ui-click': ['click', 0.8], 'ui-open': ['deal', 0.7], 'ui-error': ['no', 0.8], 'turn-start': ['bell', 0.55],
  'dice-roll': ['shake', 1], 'dice-land': ['dice', 1.6], 'dice-double': ['go', 0.6],
  'token-step': ['tick', 0.7], 'token-fly': ['slash', 0.7], 'token-land': ['land', 0.6],
  salary: ['payout', 0.8], 'coin-in': ['chips', 1], 'coin-out': ['pickup', 0.6], buy: ['ok', 0.9], 'card-flip': ['card', 1],
  jail: ['lock', 1], release: ['heal', 0.7], build: ['wood', 1], festival: ['clap', 0.8],
  'auction-start': ['bell', 0.8], 'auction-bid': ['chop', 0.7], 'auction-won': ['clap', 0.8], trade: ['chips', 0.9],
  bankrupt: ['lose', 0.8], win: ['win', 1], thunder: ['thunder', 0.7],
} as const;
export type SoundName = keyof typeof SOUNDS;

const last = new Map<string, number>();
export function play(name: SoundName, _pitch = 1, volume = 1): void {
  const s = SOUNDS[name] ?? SOUNDS['ui-click'], now = performance.now();
  if (now - (last.get(name) ?? -1000) < 45) return;
  last.set(name, now);
  sfx(s[0], s[1] * volume);
}
