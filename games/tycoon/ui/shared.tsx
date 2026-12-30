import sheet from '../../../web/src/assets/pets.webp?url';
import { COLORS } from '../../../web/src/colors';
import React, { createContext, Fragment, useContext, useEffect, useRef, useState } from 'react';
import { play } from '../play/audio';
import { inkOf, playerColor } from '../play/colors';
import { PlainAction } from '../play/turn';
import { settings } from '../play/settings';
import { useStore } from '../play/store';
import { Fx, Narration, NarrationValue, ViewModel } from '../play/view';
import { localize, MessageKey, money, Params, translate } from '../i18n/index';
import { getTileById } from '../core/economy';
import type { BoardLabels } from '../three/BoardScene';
import { GameActionType, LocaleCode, LocalizedText, PlayerId, TileId } from '../core/types';

export interface Translator {
  (key: MessageKey, params?: Params): string;
  lang: LocaleCode;
  money(amount: number): string;
  text(value: LocalizedText): string;
}

export function translator(lang: LocaleCode): Translator {
  return Object.assign((key: MessageKey, params?: Params) => translate(lang, key, params), {
    lang,
    money: (n: number) => money(n, lang),
    text: (v: LocalizedText) => localize(v, lang),
  });
}

export function useT(): Translator {
  return translator(useStore(settings).language);
}

export type PanelName =
  | { kind: 'tile'; tileId: TileId }
  | { kind: 'player'; playerId: PlayerId }
  | { kind: 'trade'; playerId?: PlayerId };

/** Chỗ các thẻ gửi nước đi. TV chỉ xem nên không gửi gì, điện thoại gửi về máy chủ. */
export interface Desk {
  rate: number;
  onFx(fn: (fx: Fx) => void): () => void;
  legal(): readonly GameActionType[];
  canBuild(tileId: TileId): { allowed: boolean; reason?: string; cost: number };
  act(action: PlainAction): void;
}

export interface Match {
  session: Desk;
  view: ViewModel;
  avatar(id: PlayerId): string | undefined;
  panel: PanelName | null;
  open(panel: PanelName | null): void;
  picked: TileId | null;
  pick(id: TileId | null): void;
  /** Which half of the screen a tile is in; cards go to the other one. */
  sideOf(tileIndex: number): 'left' | 'right';
}

export const MatchContext = createContext<Match | null>(null);
export const useMatch = (): Match => useContext(MatchContext)!;

/** Chân dung linh thú, cắt phần đầu từ tấm ảnh chung của phòng chờ. */
export function Face({ src, color, size = 40, className = '' }: { src?: string; color?: string; size?: number; className?: string }) {
  const m = /^(\d+)(#.+)$/.exec(src ?? ''), s = size - 6, w = s * 1.3, h = w * 1.2667;
  const pet: React.CSSProperties = m ? { backgroundImage: `url(${sheet})`, backgroundSize: `${w * 8}px ${h * 12}px`, backgroundPosition: `${-Math.max(0, COLORS.indexOf(m[2])) * w - (w - s) / 2}px ${-Number(m[1]) * h - s * 0.1}px` } : {};
  return <span className={`face ${className}`} style={{ width: size, height: size, borderColor: color ?? '#fff', ...pet }} />;
}

export function PlayerFace({ id, size, className }: { id: PlayerId; size?: number; className?: string }) {
  const { view, avatar } = useMatch();
  return <Face src={avatar(id)} color={playerColor(view.state, id)} size={size} className={className} />;
}

export function PlayerName({ id }: { id: PlayerId }) {
  const { view } = useMatch();
  const t = useT();
  const p = view.state.players.find((x) => x.id === id);
  return <b className="who" style={{ color: inkOf(playerColor(view.state, id)) }}>{p ? p.name : t('bank')}</b>;
}

function Value({ value }: { value: NarrationValue }) {
  const { view } = useMatch();
  const t = useT();
  if (typeof value !== 'object') return <b>{value}</b>;
  if ('p' in value) return <PlayerName id={value.p} />;
  if ('m' in value) return <b className="cash">{t.money(value.m)}</b>;
  if ('x' in value) return <b>{t.text(value.x)}</b>;
  const tile = getTileById(view.location, value.t);
  return <b>{tile ? t.text(tile.name) : ''}</b>;
}

/** A sentence about the match, with names, places and money picked out. */
export function Say({ text }: { text: Narration }) {
  const t = useT();
  return (
    <>
      {t(text.key).split(/(\{\w+\})/).map((part, i) => {
        const value = part.startsWith('{') ? text.values[part.slice(1, -1)] : undefined;
        return value === undefined ? <Fragment key={i}>{part}</Fragment> : <Value key={i} value={value} />;
      })}
    </>
  );
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { look?: 'red' | 'gold' | 'jade' | 'plain' | 'ghost'; big?: boolean; };

/** Counts down while `on`, then calls `done` once. A new `key` starts over. Returns the seconds left. */
export function useCountdown(total: number, on: boolean, done: () => void, key: unknown): number {
  const [left, setLeft] = useState(total);
  const end = useRef(done);
  end.current = done;
  useEffect(() => {
    setLeft(total);
    if (!on) return;
    const start = Date.now();
    const timer = setInterval(() => {
      const rest = total - (Date.now() - start) / 1000;
      setLeft(rest);
      if (rest <= 0) { clearInterval(timer); end.current(); }
    }, 100);
    return () => clearInterval(timer);
  }, [on, key, total]);
  return left;
}

/** Whether buttons may press themselves now: not while the player is looking at something, or away. */
export function useAuto(): boolean {
  const { view, panel } = useMatch();
  const { autoEnd } = useStore(settings);
  return autoEnd && !panel && view.idle && !view.paused && !view.busy;
}

/** A button that shows how long is left and then presses itself. */
export function TimedButton({ seconds, onPress, children, className = '', ...rest }: Omit<ButtonProps, 'onClick'> & { seconds: number; onPress: () => void }) {
  const { view } = useMatch();
  const auto = useAuto();
  const left = useCountdown(seconds, auto, onPress, view.state.stateVersion);
  return (
    <Button {...rest} className={`timed ${className}`} onClick={onPress}>
      {auto && <span className="fuse" style={{ transform: `scaleX(${Math.max(0, left / seconds)})` }} />}
      <span>{children}{auto && ` (${Math.max(1, Math.ceil(left))})`}</span>
    </Button>
  );
}

export function Button({ look = 'plain', big, className = '', onClick, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={`btn ${look} ${big ? 'big' : ''} ${className}`}
      onClick={(e) => {
        void play('ui-click');
        onClick?.(e);
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

/** Closes on Escape and outside clicks, and keeps keyboard focus inside. */
export function Sheet({ title, onClose, children, wide, className = '' }: { title: React.ReactNode; onClose: () => void; children: React.ReactNode; wide?: boolean; className?: string }) {
  const t = useT();
  useEffect(() => void play('ui-open'), []);
  return (
    <div className="veil" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" className={`sheet ${wide ? 'wide' : ''} ${className}`}>
        <header>
          <h2>{title}</h2>
          <button type="button" className="x" aria-label={t('close')} onClick={onClose}><Icon name="close" /></button>
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

const ICONS = {
  close: 'M6 6l12 12M18 6L6 18',
  bulb: 'M9 18h6M10 21h4M8.500 15c-1.500-1.200-2.500-2.900-2.500-5a6 6 0 1112 0c0 2.100-1 3.800-2.500 5z',
  pause: 'M9 5v14M15 5v14',
  gear: 'M12 8.5a3.500 3.500 0 100 7 3.500 3.500 0 000-7zM12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100',
  help: 'M9 9a3 3 0 115 2.200c-1.200.9-2 1.500-2 2.800M12 17.800v.2',
  list: 'M5 6.500h14M5 12h14M5 17.500h9',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  swap: 'M4 8h14l-4-4M20 16H6l4 4',
  fast: 'M4 5l8 7-8 7zM12 5l8 7-8 7z',
  target: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 9a3 3 0 100 6 3 3 0 000-6z',
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  arrow: 'M4 12h15M13 6l6 6-6 6',
  copy: 'M8 8h11v12H8zM5 16V4h11',
  down: 'M6 9.500l6 6 6-6',
  undo: 'M8 5L4 9l4 4M4 9h10a5.500 5.500 0 010 11h-3',
  dice: 'M5 5h14v14H5zM9 9v.1M15 15v.1M12 12v.1',
  people: 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM2.500 20c.5-4 3-6 6.500-6s6 2 6.500 6M16 4.500a3.500 3.500 0 010 6.500M18 14.500c2 .8 3.200 2.700 3.500 5.500',
  brain: 'M5 9h14v10H5zM12 9V5M12 4v.1M9 13v1M15 13v1M2.500 13v3M21.500 13v3',
  clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7.500V12l3 2',
  book: 'M5 4h12a2 2 0 012 2v14H7a2 2 0 01-2-2zM5 17.500h14M9 8h6',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400',
  land: 'M2.500 19h19L15 8.500l-3.500 5.500L9 10.500zM6 6.500a1.500 1.500 0 100-.1',
  offline: 'M3.500 3.500l17 17M8.600 16.300a5 5 0 016.300-.4M5.200 12.800a10 10 0 014.300-2.500M18.800 12.800a10 10 0 00-4.300-2.500M2 9.200a14.500 14.500 0 014.300-2.900M22 9.200A14.500 14.500 0 0011 5.100M12 19.700v.1',
  chat: 'M4 5h16v11H11l-5 4v-4H4zM8.500 9.500h7M8.500 12.500h4',
  moon: 'M20 14.500A8.500 8.500 0 119.500 4 7 7 0 0020 14.500z',
  shirt: 'M8 4L3 7l2 4 2-1v10h10V10l2 1 2-4-5-3c-1 2-7 2-8 0z',
  check: 'M5 12.500l4.500 4.500L19 7.500',
} as const;

export function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Chữ in trên từng ô của bàn cờ. */
export const labelsFor = (t: Translator): BoardLabels => ({
  name: (tile) => t.text(tile.name),
  price: (n) => t.money(n),
  rent: (n) => t('tagRent', { amount: t.money(n) }),
  dice: (n) => t('rentDice', { n }),
  fee: (n) => `${n > 0 ? '+' : '−'}${t.money(Math.abs(n))}`,
  mortgaged: t('tagMortgaged'),
});
