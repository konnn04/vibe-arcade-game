import React, { useState } from 'react';
import { playerColor } from '../play/colors';
import { MessageKey } from '../i18n/index';
import { calculatePlayerNetWorth, calculateRent, canSellBuildingOnProperty, canSellLand, isOwnableTile } from '../core/economy';
import { PlayerId, TileDefinition, TileId } from '../core/types';
import { Deed, TileChip, TileImage, useTile } from './Cards';
import { Button, Icon, PlayerFace, PlayerName, Sheet, useMatch, useT } from './shared';

const WHY: Record<string, MessageKey> = {
  MISSING_COLOR_GROUP: 'whyGroup', NOT_STANDING_HERE: 'whyStand', STOP_UPGRADE_USED: 'whyUsed', EVEN_BUILD_REQUIRED: 'whyEven',
};

/** Build, sell and mortgage buttons for a tile you own. */
function Manage({ tileId }: { tileId: TileId }) {
  const [sure, setSure] = useState(false);
  const { view, session } = useMatch();
  const t = useT();
  const tile = useTile(tileId);
  const { state, location, selfId } = view;
  const prop = state.properties[tileId];
  const legal = session.legal();
  const me = state.players.find((p) => p.id === selfId)!;
  const myTurn = legal.includes('ROLL_DICE') || legal.includes('END_TURN') || legal.includes('DECLARE_BANKRUPTCY');
  if (!myTurn) return <p className="hint">{t('whyTurn')}</p>;
  const built = prop.houses > 0 || prop.hasHotel;
  const build = session.canBuild(tileId);
  const debt = state.phase === 'DEBT';
  const sell = canSellBuildingOnProperty(state, location, selfId, tileId);
  const land = canSellLand(state, location, selfId, tileId);
  const redeem = Math.ceil(tile.mortgageValue * (1 + state.config.rulesOptions.mortgageInterestRate));
  const group = location.groups.find((g) => g.id === tile.groupId);
  const why = tile.type !== 'PROPERTY' || prop.hasHotel || prop.isMortgaged || debt ? null
    : !build.allowed ? (build.reason && WHY[build.reason] ? t(WHY[build.reason], { group: group ? t.text(group.name) : '' }) : null)
      : me.money < build.cost ? t('whyCash') : null;
  return (
    <div className="manage">
      <div className="row wrap">
        {tile.type === 'PROPERTY' && !prop.hasHotel && !prop.isMortgaged && !debt && (
          <Button look="jade" disabled={!build.allowed || me.money < build.cost} onClick={() => session.act({ type: prop.houses === 4 ? 'BUILD_HOTEL' : 'BUILD_HOUSE', tileId })}>
            {t(prop.houses === 4 ? 'upgradeHotel' : 'upgradeHouse', { amount: t.money(build.cost) })}
          </Button>
        )}
        {built && <Button disabled={!sell.allowed} onClick={() => session.act({ type: 'SELL_BUILDING', tileId })}>{t('sellHouse', { amount: t.money(sell.refund) })}</Button>}
        {!built && !prop.isMortgaged && <Button onClick={() => session.act({ type: 'MORTGAGE_PROPERTY', tileId })}>{t('mortgage', { amount: t.money(tile.mortgageValue) })}</Button>}
        {prop.isMortgaged && !debt && <Button look="jade" disabled={me.money < redeem} onClick={() => session.act({ type: 'UNMORTGAGE_PROPERTY', tileId })}>{t('unmortgage', { amount: t.money(redeem) })}</Button>}
        {legal.includes('SELL_PROPERTY') && land.allowed && !sure && <Button onClick={() => setSure(true)}>{t('sellLand', { amount: t.money(land.refund) })}</Button>}
      </div>
      {sure && land.allowed && <>
        <p>{t('sellLandSure')}</p>
        <div className="row"><Button onClick={() => setSure(false)}>{t('cancel')}</Button><Button look="red" onClick={() => { setSure(false); void session.act({ type: 'SELL_PROPERTY', tileId }); }}>{t('sellLand', { amount: t.money(land.refund) })}</Button></div>
      </>}
      {why && <p className="hint">{why}</p>}
    </div>
  );
}

export function TilePanel({ tileId }: { tileId: TileId }) {
  const { view, open } = useMatch();
  const t = useT();
  const tile = view.location.tiles.find((x) => x.id === tileId)!;
  const rules = view.state.config.rulesOptions;
  if (!isOwnableTile(tile)) {
    const text: Partial<Record<TileDefinition['type'], string>> = {
      START: t('tileStart', { amount: t.money(rules.passGoSalary) }),
      ISLAND: t('tileIsland', { n: tile.type === 'ISLAND' ? tile.stayTurns : rules.maxJailTurns }),
      FESTIVAL_EVENT: t('tileFestival'),
      AIRPORT: t('tileAirport', { amount: t.money(tile.type === 'AIRPORT' ? tile.travelFee : 0) }),
      TAX: t('tileTax', { amount: t.money(tile.type === 'TAX' ? tile.fixedAmount : 0) }),
      CARD: t('tileCard'),
    };
    return (
      <Sheet title={t.text(tile.name)} onClose={() => open(null)} className="tile-sheet">
        <TileImage visualKey={tile.visualKey} />
        <p>{text[tile.type]}</p>
      </Sheet>
    );
  }
  const prop = view.state.properties[tileId];
  const group = view.location.groups.find((g) => g.id === tile.groupId);
  const members = group?.tileIds.filter((id) => view.state.properties[id]) ?? [];
  return (
    <Sheet title={t.text(tile.name)} onClose={() => open(null)} className="tile-sheet">
      <Deed tileId={tileId} />
      <dl className="facts">
        <dt>{t('price')}</dt><dd>{t.money(tile.price)}</dd>
        <dt>{t('mortgageValue')}</dt><dd>{t.money(tile.mortgageValue)}</dd>
        <dt>{t('owner')}</dt>
        <dd>{prop.ownerId ? <><PlayerFace id={prop.ownerId} size={24} /> <PlayerName id={prop.ownerId} /></> : t('unowned')}</dd>
        {prop.ownerId && tile.type !== 'UTILITY' && <><dt>{t('rentLabel')}</dt><dd className="cash">{prop.isMortgaged ? t('mortgaged') : t.money(calculateRent(view.state, view.location, tile, 7))}</dd></>}
      </dl>
      {members.length > 1 && <div className="chips">{members.map((id) => <span key={id} className="member" style={{ '--c': playerColor(view.state, view.state.properties[id].ownerId) } as React.CSSProperties}><TileChip tileId={id} /></span>)}</div>}
      {prop.ownerId === view.selfId && <Manage tileId={tileId} />}
    </Sheet>
  );
}

export function PlayerPanel({ playerId }: { playerId: PlayerId }) {
  const { view, open, session } = useMatch();
  const t = useT();
  const { state, location } = view;
  const mine = playerId === view.selfId;
  const p = state.players.find((x) => x.id === playerId)!;
  const worth = calculatePlayerNetWorth(state, location, playerId);
  const owned = location.tiles.filter((x) => state.properties[x.id]?.ownerId === playerId);
  const [selected, setSelected] = useState<TileId | null>(null);
  const groups = location.groups.map((g) => ({ g, all: g.tileIds.filter((id) => state.properties[id]), have: owned.filter((o) => g.tileIds.includes(o.id)) })).filter((x) => x.have.length);
  return (
    <Sheet title={<><PlayerFace id={playerId} size={38} /> <PlayerName id={playerId} /></>} onClose={() => open(null)} wide>
      <dl className="facts two">
        <dt>{t('cash')}</dt><dd className="cash">{t.money(p.money)}</dd>
        <dt>{t('netWorth')}</dt><dd className="cash">{t.money(worth.netWorth)}</dd>
      </dl>
      {groups.length === 0 && <p className="hint">{mine ? t('noProperties') : t('nothing')}</p>}
      <ul className="estate">
        {groups.map(({ g, all, have }) => (
          <li key={g.id}>
            <h4><i style={{ background: g.colorHex }} />{t.text(g.name)}<small>{t('groupProgress', { have: have.length, all: all.length })}</small></h4>
            {have.map((tile) => {
              const prop = state.properties[tile.id];
              const level = prop.hasHotel ? t('rentHotel') : prop.houses ? t('rentHouse', { n: prop.houses }) : '';
              return (
                <div key={tile.id} className="estate-item">
                  <button type="button" className={selected === tile.id ? 'on' : ''} aria-expanded={selected === tile.id} onClick={() => (mine ? setSelected(selected === tile.id ? null : tile.id) : open({ kind: 'tile', tileId: tile.id }))}>
                    <b>{t.text(tile.name)}</b>
                    <span>{[level, prop.festivalMultiplier > 1 ? `×${prop.festivalMultiplier}` : ''].filter(Boolean).join(' ')}</span>
                    <span className="cash">{prop.isMortgaged ? t('mortgaged') : isOwnableTile(tile) && tile.type !== 'UTILITY' ? t.money(calculateRent(state, location, tile, 7)) : ''}</span>
                  </button>
                  {mine && selected === tile.id && <Manage tileId={tile.id} />}
                </div>
              );
            })}
          </li>
        ))}
      </ul>
      {!mine && !p.isBankrupt && session.legal().includes('PROPOSE_TRADE') && <Button look="gold" onClick={() => open({ kind: 'trade', playerId })}><Icon name="swap" /> {t('trade')}</Button>}
    </Sheet>
  );
}

export function TradePanel({ playerId }: { playerId?: PlayerId }) {
  const { view, open, session } = useMatch();
  const t = useT();
  const { state, location, selfId } = view;
  const others = state.players.filter((p) => p.id !== selfId && !p.isBankrupt);
  const [to, setTo] = useState<PlayerId>(playerId ?? others[0]?.id ?? '');
  const [give, setGive] = useState<TileId[]>([]);
  const [take, setTake] = useState<TileId[]>([]);
  const [giveCash, setGiveCash] = useState(0);
  const [takeCash, setTakeCash] = useState(0);
  const me = state.players.find((p) => p.id === selfId)!;
  const them = others.find((p) => p.id === to);
  const tradable = (owner: PlayerId) => location.tiles.filter((x) => { const p = state.properties[x.id]; return p?.ownerId === owner && !p.houses && !p.hasHotel; });
  const toggle = (list: TileId[], set: (v: TileId[]) => void, id: TileId) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const side = (title: string, owner: PlayerId, max: number, list: TileId[], set: (v: TileId[]) => void, cash: number, setCash: (n: number) => void) => (
    <section className="trade-pick">
      <h4>{title}</h4>
      <div className="chips">{tradable(owner).map((x) => <TileChip key={x.id} tileId={x.id} on={list.includes(x.id)} onClick={() => toggle(list, set, x.id)} />)}{!tradable(owner).length && <i className="hint">{t('nothing')}</i>}</div>
      <label>{t('cash')} <b className="cash">{t.money(cash)}</b><input type="range" min={0} max={Math.max(0, max)} step={10} value={cash} onChange={(e) => setCash(Number(e.target.value))} /></label>
    </section>
  );
  const ready = give.length + take.length > 0 && them && session.legal().includes('PROPOSE_TRADE');
  return (
    <Sheet title={t('trade')} onClose={() => open(null)} wide>
      <div className="partners" role="radiogroup" aria-label={t('tradeWith')}>
        {others.map((p) => (
          <button key={p.id} type="button" role="radio" aria-checked={p.id === to} className={p.id === to ? 'on' : ''} onClick={() => { setTo(p.id); setTake([]); setTakeCash(0); }}>
            <PlayerFace id={p.id} size={44} /><PlayerName id={p.id} />
          </button>
        ))}
      </div>
      <div className="trade-two">
        {side(t('youGive'), selfId, me.money, give, setGive, giveCash, setGiveCash)}
        {them && side(t('youGet'), to, them.money, take, setTake, takeCash, setTakeCash)}
      </div>
      {!ready && <p className="hint">{t('tradeEmpty')}</p>}
      <Button look="jade" big disabled={!ready} onClick={() => {
        void session.act({ type: 'PROPOSE_TRADE', toPlayerId: to, offeredMoney: giveCash, offeredTileIds: give, requestedMoney: takeCash, requestedTileIds: take });
        open(null);
      }}>{t('sendOffer')}</Button>
    </Sheet>
  );
}
