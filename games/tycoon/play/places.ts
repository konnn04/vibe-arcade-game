/** Cảnh xung quanh bàn cờ. */
export const PLACES = ['halong', 'phuquoc', 'kebang', 'bangioc', 'city', 'countryside', 'hills', 'highland'] as const;
export type PlaceId = (typeof PLACES)[number];
