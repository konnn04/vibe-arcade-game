import React, { useEffect, useRef, useState } from 'react';
import { getTileById } from '../core/economy';
import { PlayerId } from '../core/types';
import { playerColor } from '../play/colors';
import type { GameSession } from '../play/session';
import { settings } from '../play/settings';
import { useStore } from '../play/store';
import { currentActor } from '../play/turn';
import { Results } from './Results';
import { StageLayer } from './Stage';
import { Desk, MatchContext, PlayerFace, Say, useMatch, useT } from './shared';

/** Seats run clockwise around the table: left column and right column, top to bottom. */
const SEATING: Record<number, [number[], number[]]> = {
  1: [[0], []], 2: [[0], [1]], 3: [[0], [1, 2]], 4: [[0, 3], [1, 2]], 5: [[1, 0, 4], [2, 3]],
  6: [[1, 0, 5], [2, 3, 4]], 7: [[1, 0, 6], [2, 3, 4, 5]], 8: [[1, 0, 7, 6], [2, 3, 4, 5]],
};

/** Rolls the number towards its new value, so a change is noticed. */
export function CountUp({ value }: { value: number }) {
  const t = useT();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now(), a = from.current;
    if (a === value) return;
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min(1, (now - start) / 700);
      from.current = Math.round(a + (value - a) * (1 - (1 - k) ** 3));
      setShown(from.current);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{t.money(shown)}</>;
}

function Plate({ id }: { id: PlayerId }) {
  const { view, session } = useMatch();
  const t = useT();
  const { state, location } = view;
  const p = state.players.find((x) => x.id === id)!;
  const active = currentActor(state) === id && !view.finished;
  const [floats, setFloats] = useState<{ key: number; amount: number }[]>([]);
  useEffect(() => session.onFx((fx) => {
    if (fx.type !== 'money' || (fx.from !== id && fx.to !== id)) return;
    const key = Math.random();
    setFloats((f) => [...f.slice(-2), { key, amount: fx.to === id ? fx.amount : -fx.amount }]);
    setTimeout(() => setFloats((f) => f.filter((x) => x.key !== key)), 1700);
  }), [session, id]);
  const groups = location.groups.map((g) => ({ g, n: g.tileIds.filter((x) => state.properties[x]?.ownerId === id).length, all: g.tileIds.filter((x) => state.properties[x]).length })).filter((x) => x.n);
  return (
    <div data-plate={id} className={`plate ${active ? 'active' : ''} ${p.isBankrupt ? 'gone' : ''}`} style={{ '--c': playerColor(state, id) } as React.CSSProperties}>
      <span className="plate-face"><PlayerFace id={id} size={46} /></span>
      <span className="plate-text">
        <span className="plate-name">{p.name}{p.isBot && <em className="bot">{t('bot')}</em>}</span>
        <strong>{p.isBankrupt ? t('bankruptTag') : <CountUp value={p.money} />}</strong>
        <span className="plate-groups">{groups.map(({ g, n, all }) => <i key={g.id} className={n === all ? 'full' : ''} style={{ background: g.colorHex }}>{n}</i>)}</span>
      </span>
      {p.inJail && <span className="badge">{p.jailTurnsRemaining}</span>}
      {floats.map((f) => <span key={f.key} className={`float ${f.amount > 0 ? 'plus' : 'minus'}`}>{f.amount > 0 ? '+' : '−'}{t.money(Math.abs(f.amount))}</span>)}
    </div>
  );
}

function TurnBar() {
  const { view } = useMatch();
  const t = useT();
  const { state, narration, step } = view;
  const actor = narration.actorId ?? state.activePlayerId;
  const steps = [t('stepRoll'), t('stepMove'), t('stepAct'), t('stepEnd')];
  return (
    <div className="turnbar" style={{ '--c': playerColor(state, actor) } as React.CSSProperties}>
      <PlayerFace id={actor} size={46} />
      <div className="tb-main">
        <p key={view.log.length + narration.key}><Say text={narration} /></p>
        <ol className="steps">{steps.map((s, i) => <li key={i} className={i === step ? 'on' : i < step ? 'done' : ''}>{s}</li>)}</ol>
      </div>
      <span className="round">{t('round', { n: state.turnNumber, max: state.config.rulesOptions.turnLimit })}</span>
    </div>
  );
}

/** Coins that travel from the payer's plate to the receiver's. */
function Coins() {
  const { session } = useMatch();
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => session.onFx((fx) => {
    const box = layer.current;
    if (!box || document.hidden || settings.get().reduceMotion) return;
    if (fx.type === 'confetti') {
      for (let i = 0; i < 70; i++) {
        const el = document.createElement('i');
        el.className = 'paper';
        el.style.cssText = `left:${Math.random() * 100}%;background:${['#e23e3e', '#f6b52e', '#1f9d5b', '#2673dd', '#e0479e'][i % 5]};animation-delay:${Math.random() * 1.6}s;animation-duration:${2.6 + Math.random() * 2}s`;
        box.append(el);
        setTimeout(() => el.remove(), 7000);
      }
      return;
    }
    const area = box.getBoundingClientRect(), z = area.width / box.offsetWidth || 1;
    const at = (id: string) => {
      const r = id === 'BANK' ? null : box.parentElement?.querySelector(`[data-plate="${id}"] .face`)?.getBoundingClientRect();
      return r ? { x: (r.left + r.width / 2 - area.left) / z, y: (r.top + r.height / 2 - area.top) / z } : { x: box.offsetWidth / 2, y: box.offsetHeight * 0.46 };
    };
    const a = at(fx.from), b = at(fx.to);
    const n = Math.min(9, 3 + Math.floor(fx.amount / 60));
    for (let i = 0; i < n; i++) {
      const el = document.createElement('i');
      el.className = 'coin';
      box.append(el);
      const mx = (a.x + b.x) / 2 + (Math.random() - 0.5) * 120, my = Math.min(a.y, b.y) - 40 - Math.random() * 70;
      el.animate(
        [
          { transform: `translate(${a.x}px,${a.y}px) scale(.4)`, opacity: 0 },
          { transform: `translate(${a.x + (Math.random() - 0.5) * 30}px,${a.y}px) scale(1)`, opacity: 1, offset: 0.12 },
          { transform: `translate(${mx}px,${my}px) scale(1.1)`, opacity: 1, offset: 0.55 },
          { transform: `translate(${b.x}px,${b.y}px) scale(.5)`, opacity: 0.9 },
        ],
        { duration: 760, delay: i * 55, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'backwards' }
      ).onfinish = () => el.remove();
    }
  }), [session]);
  return <div className="fx" ref={layer} aria-hidden="true" />;
}

/** Mọi thứ nằm trên bàn cờ ở màn hình TV. */
export function Screen({ session, sideOf }: { session: GameSession; sideOf: (index: number) => 'left' | 'right' }) {
  const view = useStore(session.view);
  const { state } = view;
  const desk = useRef<Desk>({ get rate() { return session.rate; }, onFx: (fn) => session.onFx(fn), legal: () => [], canBuild: () => ({ allowed: false, cost: 0 }), act: () => undefined }).current;
  const seats = SEATING[state.players.length] ?? SEATING[8];
  const ids = state.players.map((p) => p.id);
  const plates = (list: number[]) => list.map((i) => <Plate key={ids[i]} id={ids[i]} />);
  const face = (id: PlayerId) => state.players.find((p) => p.id === id)?.tokenId;
  return (
    <MatchContext.Provider value={{ session: desk, view, avatar: face, panel: null, open: () => undefined, picked: null, pick: () => undefined, sideOf }}>
      <div className={`game many-${Math.max(...seats.map((s) => s.length))}`}>
        <TurnBar />
        <div className="plates left">{plates(seats[0])}</div><div className="plates right">{plates(seats[1])}</div>
        <Watch />
        <StageLayer />
        <Coins />
        {view.finished && <Results />}
      </div>
    </MatchContext.Provider>
  );
}

/** Cho cả bàn biết người tới lượt đang chọn gì trên điện thoại. */
function Watch() {
  const { view } = useMatch();
  const t = useT();
  const d = view.idle ? view.state.pendingDecision : null;
  if (d?.type !== 'AIRPORT_DESTINATION' && d?.type !== 'FESTIVAL_SELECT_CITY' && d?.type !== 'SETTLE_DEBT') return null;
  return (
    <div className="pickbar" style={{ '--c': playerColor(view.state, d.playerId) } as React.CSSProperties}>
      <h3>{t(d.type === 'AIRPORT_DESTINATION' ? 'flyTitle' : d.type === 'SETTLE_DEBT' ? 'debtTitle' : 'festTitle')}</h3>
      <p>{d.type === 'AIRPORT_DESTINATION' ? t('flyBody', { amount: t.money(d.fee) }) : d.type === 'SETTLE_DEBT' ? t('debtHave', { cash: t.money(view.state.players.find((p) => p.id === d.playerId)!.money), amount: t.money(d.amountOwed) }) : t('festBody')}</p>
    </div>
  );
}
export const tileIndex = (session: GameSession, id: string | null): number | null => (id ? getTileById(session.view.get().location, id)?.index ?? null : null);
