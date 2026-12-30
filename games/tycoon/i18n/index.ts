import { LocaleCode, LocalizedText } from '../core/types';
import { en } from './en';
import { MessageKey, Messages, vi } from './vi';

export type { MessageKey };
export type Params = Readonly<Record<string, string | number>>;
const BOOKS: Readonly<Record<LocaleCode, Messages>> = { vi, en };

export function translate(lang: LocaleCode, key: MessageKey, params?: Params): string {
  const text = BOOKS[lang][key];
  return params ? text.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m)) : text;
}
/** Tên ô, tên thẻ. Bỏ phần chú thích trong ngoặc. */
export const localize = (text: LocalizedText, lang: LocaleCode): string => (text[lang] ?? text.en).replace(/\s*\([^)]*\)\s*$/, '');
const formatters = { vi: new Intl.NumberFormat('vi-VN'), en: new Intl.NumberFormat('en-US') };
export const money = (amount: number, lang: LocaleCode): string => `${formatters[lang].format(Math.round(amount))}K`;
