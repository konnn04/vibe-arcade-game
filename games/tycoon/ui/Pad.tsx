import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ControllerProps } from '@arcade/sdk';
import { useCmd } from '@arcade/cards/hand';
import { MAPS } from '../core/content';
import { calculatePlayerNetWorth, calculateRent, canBuildOnProperty, isOwnableTile } from '../core/economy';
import { RULESET_REGISTRY } from '../core/engine';
import { PlayerId, TileId } from '../core/types';
import { imageUrl } from '../play/assets';
import { playerColor, setColors } from '../play/colors';
import { currentActor, idleNarration } from '../play/turn';
import { ViewModel } from '../play/view';
import type { TyHud } from '../sim';
import { AuctionStage, BuyStage, TileImage, TradeStage, UpgradePrompt, useUpgrade } from './Cards';
import { PlayerPanel, TilePanel, TradePanel } from './Panels';
import { Button, Desk, Icon, MatchContext, PanelName, PlayerFace, PlayerName, Say, TimedButton, useAuto, useCountdown, useMatch, useT } from './shared';

/** Ends the turn by itself after a visible countdown, unless the player is looking at something. */
function EndTurn() {
  const { view, session } = useMatch();
  const t = useT();
  const auto = useAuto();
  const again = view.state.extraTurnGranted, total = again ? 1.6 : 4;
  const left = useCountdown(total, auto, () => undefined, view.state.stateVersion);
  return (
    <div className="end">
      <Button look={again ? 'red' : 'gold'} big disabled={view.busy} onClick={() => session.act({ type: 'END_TURN' })}>
        {auto && <span className="fuse" style={{ transform: `scaleX(${Math.max(0, left / total)})` }} />}
        <span>{t(again ? 'rollAgain' : 'endTurn')}</span>
      </Button>
      {auto && !again && <small>{t('autoEnd', { n: Math.max(1, Math.ceil(left)) })}</small>}
    </div>
  );
}

/** Chọn nơi bay tới hoặc ô mở lễ hội: danh sách có giá và tiền thuê, ô đang chọn sáng lên trên TV. */
function Pick() {
  const { view, session, picked, pick } = useMatch();
  const t = useT();
  const d = view.state.pendingDecision;
  if (d?.type !== 'AIRPORT_DESTINATION' && d?.type !== 'FESTIVAL_SELECT_CITY') return null;
  const fly = d.type === 'AIRPORT_DESTINATION', list = fly ? d.destinationTileIds : d.eligibleTileIds;
  const tiles = view.location.tiles.filter((x) => list.includes(x.id)), tile = tiles.find((x) => x.id === picked);
  return (
    <div className="ask pick">
      <h3>{t(fly ? 'flyTitle' : 'festTitle')}</h3>
      <p>{fly ? t('flyBody', { amount: t.money(d.fee) }) : t('festBody')}</p>
      <ul className="places">
        {tiles.map((x) => {
          const p = view.state.properties[x.id], g = view.location.groups.find((k) => k.id === (x as { groupId?: string }).groupId);
          return (
            <li key={x.id}><button type="button" aria-pressed={x.id === picked} className={x.id === picked ? 'on' : ''} onClick={() => pick(x.id)}>
              <i style={{ background: g?.colorHex ?? '#5a6b7a' }} /><b>{t.text(x.name)}</b>
              <span>{isOwnableTile(x) && (p.ownerId ? <><PlayerFace id={p.ownerId} size={22} /> {p.isMortgaged ? t('mortgaged') : <>{t('rentLabel')} {t.money(calculateRent(view.state, view.location, x, 7))}</>}</> : <>{t('price')} {t.money(x.price)}</>)}</span>
            </button></li>
          );
        })}
      </ul>
      <div className="row">
        {fly && <Button disabled={view.busy} onClick={() => session.act({ type: 'END_TURN' })}>{t('stay')}</Button>}
        <Button look="jade" big disabled={!tile || view.busy} onClick={() => session.act({ type: fly ? 'SELECT_AIRPORT_DESTINATION' : 'SELECT_FESTIVAL_CITY', tileId: tile!.id })}>{tile ? t(fly ? 'flyGo' : 'festGo', { tile: t.text(tile.name) }) : t('confirm')}</Button>
      </div>
    </div>
  );
}

function Debt() {
  const { view, session, open } = useMatch();
  const t = useT();
  const [sure, setSure] = useState(false);
  const d = view.state.pendingDecision;
  if (d?.type !== 'SETTLE_DEBT') return null;
  const me = view.state.players.find((p) => p.id === view.selfId)!;
  const name = view.state.players.find((p) => p.id === d.creditor)?.name ?? t('bank');
  const can = me.money >= d.amountOwed;
  return (
    <div className="ask debt">
      <h3>{t('debtTitle')}</h3>
      <p>{sure ? t('giveUpSure') : t('debtBody', { amount: t.money(d.amountOwed), name })}</p>
      <div className="meter"><i style={{ width: `${Math.min(100, (me.money / d.amountOwed) * 100)}%` }} /><span>{t('debtHave', { cash: t.money(me.money), amount: t.money(d.amountOwed) })}</span></div>
      <div className="stack">
        {sure
          ? <><Button look="red" onClick={() => session.act({ type: 'DECLARE_BANKRUPTCY' })}>{t('giveUp')}</Button><Button onClick={() => setSure(false)}>{t('cancel')}</Button></>
          : can ? <Button look="jade" big disabled={view.busy} onClick={() => session.act({ type: 'PAY_DEBT' })}>{t('payNow', { amount: t.money(d.amountOwed) })}</Button>
            : <><Button look="gold" big onClick={() => open({ kind: 'player', playerId: view.selfId })}>{t('manage')}</Button><Button look="ghost" onClick={() => setSure(true)}>{t('giveUp')}</Button></>}
      </div>
    </div>
  );
}

function Jail() {
  const { view, session } = useMatch();
  const t = useT();
  const me = view.state.players.find((p) => p.id === view.selfId)!, legal = session.legal();
  return (
    <div className="ask">
      <TileImage visualKey={view.location.tiles[me.positionIndex].visualKey} />
      <h3>{t('jailTitle')}</h3>
      <p>{t('jailBody', { n: me.jailTurnsRemaining })}</p>
      <div className="stack">
        <Button look="red" big disabled={view.busy} onClick={() => session.act({ type: 'ATTEMPT_JAIL_DOUBLES' })}>{t('jailRoll')}</Button>
        {legal.includes('USE_JAIL_CARD') && <Button look="jade" disabled={view.busy} onClick={() => session.act({ type: 'USE_JAIL_CARD' })}>{t('jailCard')}</Button>}
        <Button disabled={!legal.includes('PAY_JAIL_BAIL') || view.busy} onClick={() => session.act({ type: 'PAY_JAIL_BAIL' })}>{t('jailBail', { amount: t.money(view.state.config.rulesOptions.jailBail) })}</Button>
      </div>
    </div>
  );
}

function Lucky() {
  const { view, session } = useMatch();
  const t = useT();
  const d = view.state.pendingDecision;
  if (d?.type !== 'CARD_ACKNOWLEDGE') return null;
  return (
    <div className="ask">
      <div className="luck-inner"><img className="tile-img" src={imageUrl(`cards/${d.card.artKey}`)} alt="" /><h3>{t.text(d.card.title)}</h3><p>{t.text(d.card.body)}</p></div>
      <TimedButton seconds={8} look="gold" big disabled={view.busy} onPress={() => session.act({ type: 'ACKNOWLEDGE_CARD' })}>{t('cardOk')}</TimedButton>
    </div>
  );
}

/** Khi chưa tới việc của mình: xem cả bàn, chạm vào ai để xem đất của người đó. */
function Table() {
  const { view, open } = useMatch();
  const t = useT();
  const { state, location, selfId } = view;
  const order = [...state.players].sort((a, b) => Number(b.id === selfId) - Number(a.id === selfId));
  return (
    <ul className="folk">
      {order.map((p) => {
        const groups = location.groups.map((g) => ({ g, n: g.tileIds.filter((x) => state.properties[x]?.ownerId === p.id).length, all: g.tileIds.filter((x) => state.properties[x]).length })).filter((x) => x.n);
        return (
          <li key={p.id}><button type="button" className={`${currentActor(state) === p.id ? 'on' : ''} ${p.isBankrupt ? 'gone' : ''}`} style={{ '--c': playerColor(state, p.id) } as React.CSSProperties} onClick={() => open({ kind: 'player', playerId: p.id })}>
            <PlayerFace id={p.id} size={38} />
            <span className="folk-name"><PlayerName id={p.id} /><span className="plate-groups">{groups.map(({ g, n, all }) => <i key={g.id} className={n === all ? 'full' : ''} style={{ background: g.colorHex }}>{n}</i>)}</span></span>
            <span className="folk-cash"><b className="cash">{p.isBankrupt ? t('bankruptTag') : t.money(p.money)}</b>{!p.isBankrupt && <small>{t('netWorth')} {t.money(calculatePlayerNetWorth(state, location, p.id).netWorth)}</small>}</span>
          </button></li>
        );
      })}
    </ul>
  );
}

function Body() {
  const { view, session, open, panel } = useMatch();
  const t = useT();
  const upgrade = useUpgrade();
  const { state, idle, selfId } = view, d = state.pendingDecision, actor = currentActor(state);
  const me = state.players.find((p) => p.id === selfId)!, mine = idle && actor === selfId && state.phase !== 'GAME_OVER', legal = session.legal();
  let ask: React.ReactNode = null;
  if (mine) {
    if (state.phase === 'DEBT') ask = <Debt />;
    else if (d?.type === 'BUY_OR_DECLINE') ask = <BuyStage tileId={d.tileId} playerId={d.playerId} price={d.price} />;
    else if (d?.type === 'CARD_ACKNOWLEDGE') ask = <Lucky />;
    else if (d?.type === 'AIRPORT_DESTINATION' || d?.type === 'FESTIVAL_SELECT_CITY') ask = <Pick />;
    else if (state.phase === 'PRE_ROLL' && me.inJail) ask = <Jail />;
    else if (upgrade) ask = <UpgradePrompt onSkip={() => session.act({ type: 'END_TURN' })} />;
  }
  if (state.activeAuction && idle && state.activeAuction.eligiblePlayerIds.includes(selfId)) ask = <AuctionStage />;
  if (state.activeTrade && mine) ask = <TradeStage trade={state.activeTrade} />;
  const said = idleNarration(state, actor, mine);
  return (
    <>
      <header style={{ '--c': playerColor(state, selfId) } as React.CSSProperties}>
        <PlayerFace id={selfId} size={46} />
        <span><b>{me.name}<small>{t('round', { n: state.turnNumber, max: state.config.rulesOptions.turnLimit })}</small></b><strong className="cash">{me.isBankrupt ? t('bankruptTag') : t.money(me.money)}</strong></span>
      </header>
      <p className={`saying ${mine ? 'mine' : ''}`}><span>{idle ? <Say text={said} /> : t('watchTv')}</span></p>
      <main key={ask ? `${state.stateVersion}` : 'table'}>{ask ?? <Table />}</main>
      {!(ask && mine) && <footer>
        <Button look="ghost" className="side" onClick={() => open({ kind: 'player', playerId: selfId })} disabled={me.isBankrupt}><Icon name="home" /><span>{t('manage')}</span></Button>
        {legal.includes('ROLL_DICE') ? <Button look="red" big className="roll" disabled={view.busy} onClick={() => session.act({ type: 'ROLL_DICE' })}><span className="pip" aria-hidden="true" />{t('roll')}</Button>
          : mine && state.phase === 'END_TURN' ? <EndTurn /> : <span className="gap" />}
        <Button look="ghost" className="side" onClick={() => open({ kind: 'trade' })} disabled={!legal.includes('PROPOSE_TRADE')}><Icon name="swap" /><span>{t('trade')}</span></Button>
      </footer>}
      {panel?.kind === 'tile' && <TilePanel key={panel.tileId} tileId={panel.tileId} />}
      {panel?.kind === 'player' && <PlayerPanel key={panel.playerId} playerId={panel.playerId} />}
      {panel?.kind === 'trade' && <TradePanel playerId={panel.playerId} />}
    </>
  );
}

export function Pad({ hud, send, me, players, options, paused }: ControllerProps<TyHud>) {
  const cmd = useCmd(send);
  const [panel, setPanel] = useState<PanelName | null>(null);
  const [picked, setPicked] = useState<TileId | null>(null);
  const [sent, setSent] = useState(-1);
  const location = MAPS[options.map] ?? MAPS['32'];
  useMemo(() => setColors(players.map((p) => p.color)), [players]);
  const s = hud?.s, v = s?.stateVersion ?? 0;
  useEffect(() => { setPicked(null); }, [v]);
  // Gói tin rơi thì cho bấm lại.
  useEffect(() => { if (sent < 0) return; const t = setTimeout(() => setSent(-1), 1500); return () => clearTimeout(t); }, [sent]);
  const live = useRef({ hud, panel }); live.current = { hud, panel };
  if (!hud || !s) return <div className="pad" />;
  const view: ViewModel = { mode: 'online', selfId: me.id, location, state: s, idle: hud.idle, busy: sent === v, narration: idleNarration(s, currentActor(s), false), step: 0, stage: null, log: [], paused: !!paused, skipping: false, finished: s.phase === 'GAME_OVER' };
  const desk: Desk = {
    rate: 1, onFx: () => () => undefined,
    legal: () => (view.idle && !view.busy && !paused ? (RULESET_REGISTRY[s.config.rulesetId] ?? RULESET_REGISTRY.classic).getLegalActions(s, location, me.id) : []),
    canBuild: (id) => canBuildOnProperty(s, location, me.id, id, s.properties[id]?.houses === 4 ? 'HOTEL' : 'HOUSE'),
    act: (a) => { if (view.busy) return; setSent(v); cmd({ a: 'act', v: a }); },
  };
  const open = (next: PanelName | null) => {
    setPanel(next);
    // Đang xem đất thì đừng tự hết lượt.
    if (view.idle && currentActor(s) === me.id && !next !== !panel) cmd({ a: next ? 'hold' : 'free' });
  };
  const face = (id: PlayerId) => s.players.find((p) => p.id === id)?.tokenId;
  return (
    <MatchContext.Provider value={{ session: desk, view, avatar: face, panel, open, picked, pick: (id) => { setPicked(id); cmd({ a: 'look', v: id }); }, sideOf: () => 'left' }}>
      <div className={`pad ${view.idle && currentActor(s) === me.id && !view.finished ? 'turn' : ''}`} style={{ '--c': playerColor(s, me.id) } as React.CSSProperties}><Body /></div>
    </MatchContext.Provider>
  );
}
