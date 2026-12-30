import { getLang, onLang } from '@arcade/sdk';
import { LocaleCode } from '../core/types';
import type { PlaceId } from './places';
import { createStore } from './store';

export { SPEED_RATE, type Speed } from './speed';
import type { Speed } from './speed';

export interface Settings { language: LocaleCode; speed: Speed; followCam: boolean; lowGraphics: boolean; reduceMotion: boolean; place: PlaceId; weather: boolean; autoEnd: boolean }
const calm = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
/** Ngôn ngữ theo cả hệ thống, phần còn lại theo tuỳ chọn của ván. */
export const settings = createStore<Settings>({ language: getLang() as LocaleCode, speed: 'normal', followCam: true, lowGraphics: false, reduceMotion: calm, place: 'halong', weather: true, autoEnd: true });
onLang(() => settings.set({ language: getLang() as LocaleCode }));
