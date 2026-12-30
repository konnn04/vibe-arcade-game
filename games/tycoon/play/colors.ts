import { GameState, PlayerId } from '../core/types';

/** Màu của từng người, theo đúng màu đã nhận ở phòng chờ. */
export const SEAT_COLORS: string[] = ['#e23e3e', '#2673dd', '#1f9d5b', '#8a4fd8', '#ef7a1a', '#0fa3b8', '#e0479e', '#7a5a34'];
export const setColors = (list: readonly string[]): void => { SEAT_COLORS.splice(0, SEAT_COLORS.length, ...list); };

export function playerColor(state: GameState, id: PlayerId | null | undefined): string {
  const i = state.players.findIndex((p) => p.id === id);
  return i < 0 ? '#8b9aa8' : SEAT_COLORS[i % SEAT_COLORS.length];
}
/** Bản đậm hơn để làm chữ trên nền sáng. */
export const inkOf = (color: string): string => `color-mix(in srgb, ${color} 62%, #2a1608)`;
