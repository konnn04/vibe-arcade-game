import React from 'react';
import { imageUrl } from '../play/assets';
import { playerColor } from '../play/colors';
import { calculateRent, getTileById } from '../core/economy';
import { OwnableTileDefinition, PlayerId, TileId, TradeProposal } from '../core/types';
import { Button, Icon, PlayerFace, PlayerName, TimedButton, useMatch, useT } from './shared';

export function useTile(id: TileId): OwnableTileDefinition {
  return getTileById(useMatch().view.location, id) as OwnableTileDefinition;
}

export const TileImage = ({ visualKey }: { visualKey: string }) => <img className="tile-img" src={imageUrl(`tiles/${visualKey}`)} alt="" draggable={false} />;

/** Title deed with the full rent table. The current rent row is marked. */
export function Deed({ tileId, compact }: { tileId: TileId; compact?: boolean }) {
  const { view } = useMatch();
  const t = useT();
  const tile = useTile(tileId);
  const prop = view.state.properties[tileId];
  const group = view.location.groups.find((g) => g.id === tile.groupId);
  const rows: [string, string][] =
    tile.type === 'PROPERTY'
      ? tile.rent.map((r, i) => [i === 0 ? t('rentBase') : i === 5 ? t('rentHotel') : t('rentHouse', { n: i }), t.money(r)])
      : tile.type === 'TRANSPORT'
        ? tile.rentByCount.map((r, i) => [t('rentOwned', { n: i + 1 }), t.money(r)])
        : tile.diceMultipliers.map((m, i) => [t('rentOwned', { n: i + 1 }), t('rentDice', { n: m })]);
  const now = tile.type === 'PROPERTY' ? (prop.hasHotel ? 5 : prop.houses) : -1;
  return (
    <div className={`deed ${compact ? 'compact' : ''}`}>
      <div className="deed-head" style={{ background: group?.colorHex ?? '#5a6b7a' }}>
        <small>{group ? t.text(group.name) : ''}</small>
        <h3>{t.text(tile.name)}</h3>
      </div>
      <TileImage visualKey={tile.visualKey} />
      {!compact && (
        <table>
          <tbody>
            {rows.map(([a, b], i) => (
              <tr key={i} className={prop.ownerId && i === now ? 'now' : ''}><td>{a}</td><td>{b}</td></tr>
            ))}
            {tile.type === 'PROPERTY' && <tr className="line"><td>{t('buildCost')}</td><td>{t.money(tile.buildingCost)}</td></tr>}
          </tbody>
        </table>
      )}
    </div>
  );
}

export function Actor({ id, thinking }: { id: PlayerId; thinking?: boolean }) {
  return (
    <div className="actor">
      <PlayerFace id={id} size={34} />
      <PlayerName id={id} />
      {thinking && <span className="dots" aria-hidden="true"><i /><i /><i /></span>}
    </div>
  );
}

export function BuyStage({ tileId, playerId, price }: { tileId: TileId; playerId: PlayerId; price: number }) {
  const { view, session } = useMatch();
  const t = useT();
  const tile = useTile(tileId);
  const me = playerId === view.selfId;
  const money = view.state.players.find((p) => p.id === playerId)!.money;
  const group = view.location.groups.find((g) => g.id === tile.groupId);
  const completes = tile.type === 'PROPERTY' && group?.tileIds.every((id) => id === tileId || view.state.properties[id]?.ownerId === playerId);
  const auction = view.state.config.rulesOptions.auctionOnDecline;
  return (
    <div className="card buy">
      <Actor id={playerId} thinking={!me} />
      <Deed tileId={tileId} />
      {completes && <p className="tip good">{t('completesGroup', { group: t.text(group!.name) })}</p>}
      {me ? (
        <>
          <p className={`tip ${money < price ? 'bad' : ''}`}>{money < price ? t('cannotAfford', { amount: t.money(price - money) }) : t('cashAfter', { amount: t.money(money - price) })}</p>
          <div className="row">
            <Button onClick={() => session.act({ type: 'DECLINE_PROPERTY', tileId })} disabled={view.busy}>{t(auction ? 'skipToAuction' : 'skipBuy')}</Button>
            <Button look="jade" big disabled={money < price || view.busy} onClick={() => session.act({ type: 'BUY_PROPERTY', tileId })}>{t('buy', { amount: t.money(price) })}</Button>
          </div>
        </>
      ) : (
        <p className="tip">{t('price')}: <b className="cash">{t.money(price)}</b></p>
      )}
    </div>
  );
}

export function AuctionStage() {
  const { view, session } = useMatch();
  const t = useT();
  const a = view.state.activeAuction!;
  const tile = useTile(a.tileId);
  const me = view.state.players.find((p) => p.id === view.selfId);
  const mine = view.idle && a.activeBidderId === view.selfId;
  const min = a.highestBidderId ? a.currentBid + a.minIncrement : a.currentBid;
  const bids = [min, min + 50, min + 100].filter((n) => n <= (me?.money ?? 0));
  return (
    <div className="card auction">
      <small>{t('auctionTitle')}</small>
      <div className="pay-tile"><TileImage visualKey={tile.visualKey} /><div><b>{t.text(tile.name)}</b><br />{t('price')}: {t.money(tile.price)}</div></div>
      <div className="bid" key={a.currentBid}>
        <small>{a.highestBidderId ? t('currentBid') : t('noBid')}</small>
        <strong className="amount">{t.money(a.currentBid)}</strong>
      </div>
      <ul className="bidders">
        {a.eligiblePlayerIds.map((id) => {
          const out = a.passedPlayerIds.includes(id);
          return (
            <li key={id} className={`${out ? 'out' : ''} ${id === a.highestBidderId ? 'lead' : ''} ${view.idle && id === a.activeBidderId ? 'turn' : ''}`}>
              <PlayerFace id={id} size={38} />
              <span>{out ? t('outBid') : id === a.highestBidderId ? t('leading') : view.state.players.find((p) => p.id === id)?.name}</span>
            </li>
          );
        })}
      </ul>
      {mine && (
        <div className="stack">
          <div className="bids">{bids.map((n, i) => (
            <Button key={n} look="gold" disabled={view.busy} onClick={() => session.act({ type: 'PLACE_BID', amount: n })}>{i === 0 ? t('bidAmount', { amount: t.money(n) }) : t.money(n)}</Button>
          ))}</div>
          <Button disabled={view.busy} onClick={() => session.act({ type: 'PASS_AUCTION' })}>{t('passBid')}</Button>
        </div>
      )}
    </div>
  );
}

export function TradeSide({ ids, cash, title }: { ids: readonly TileId[]; cash: number; title: string }) {
  const t = useT();
  return (
    <div className="trade-side">
      <small>{title}</small>
      {cash > 0 && <b className="cash">{t.money(cash)}</b>}
      {ids.map((id) => <TileChip key={id} tileId={id} />)}
      {!cash && !ids.length && <i>{t('nothing')}</i>}
    </div>
  );
}

export function TileChip({ tileId, on, onClick }: { tileId: TileId; on?: boolean; onClick?: () => void }) {
  const { view } = useMatch();
  const t = useT();
  const tile = useTile(tileId);
  const color = view.location.groups.find((g) => g.id === tile.groupId)?.colorHex ?? '#5a6b7a';
  const inner = <><i style={{ background: color }} />{t.text(tile.name)}</>;
  return onClick
    ? <button type="button" aria-pressed={on} className={`chip ${on ? 'on' : ''}`} onClick={onClick}>{inner}</button>
    : <span className="chip">{inner}</span>;
}

export function TradeStage({ trade }: { trade: TradeProposal }) {
  const { view, session } = useMatch();
  const t = useT();
  const mine = view.idle && trade.toPlayerId === view.selfId;
  const nameOf = (id: PlayerId) => view.state.players.find((p) => p.id === id)?.name ?? '';
  return (
    <div className="card trade-card">
      <small>{t('trade')}</small>
      <h3>{t('offerFrom', { name: nameOf(trade.fromPlayerId) })}</h3>
      <div className="trade-two">
        <TradeSide title={trade.toPlayerId === view.selfId ? t('theyGive') : nameOf(trade.fromPlayerId)} ids={trade.offerTileIds} cash={trade.offerCash} />
        <Icon name="swap" />
        <TradeSide title={trade.toPlayerId === view.selfId ? t('theyGet') : nameOf(trade.toPlayerId)} ids={trade.requestTileIds} cash={trade.requestCash} />
      </div>
      {mine && (
        <div className="row">
          <Button disabled={view.busy} onClick={() => session.act({ type: 'RESPOND_TRADE', tradeId: trade.id, accept: false })}>{t('decline')}</Button>
          <Button look="jade" big disabled={view.busy} onClick={() => session.act({ type: 'RESPOND_TRADE', tradeId: trade.id, accept: true })}>{t('accept')}</Button>
        </div>
      )}
      {!mine && <Actor id={trade.toPlayerId} thinking />}
    </div>
  );
}

export const Houses = ({ level, color }: { level: number; color: string }) => (
  <div className="houses" style={{ '--c': color } as React.CSSProperties}>
    {level === 5 ? <i className="hotel" /> : Array.from({ length: 4 }, (_, i) => <i key={i} className={i < level ? 'on' : ''} />)}
  </div>
);

export function UpgradePrompt({ onSkip }: { onSkip: () => void }) {
  const { view, session } = useMatch();
  const t = useT();
  const up = useUpgrade()!;
  return (
    <div className="card build">
      <h3>{t('upgradeTitle', { tile: t.text(up.tile.name) })}</h3>
      <TileImage visualKey={up.tile.visualKey} />
      <Houses level={up.level + 1} color={playerColor(view.state, view.selfId)} />
      <p>{t('upgradeBody', { from: t.money(up.from), to: t.money(up.to) })}</p>
      <div className="row">
        <TimedButton seconds={15} disabled={view.busy} onPress={onSkip}>{t(view.state.extraTurnGranted ? 'rollAgain' : 'endTurn')}</TimedButton>
        <Button look="jade" big disabled={view.busy} onClick={() => session.act({ type: up.level === 4 ? 'BUILD_HOTEL' : 'BUILD_HOUSE', tileId: up.tile.id })}>
          {t(up.level === 4 ? 'upgradeHotel' : 'upgradeHouse', { amount: t.money(up.tile.buildingCost) })}
        </Button>
      </div>
    </div>
  );
}

/** The upgrade on offer for the city the player just stopped on, if any. */
export function useUpgrade() {
  const { view, session } = useMatch();
  const { state, location, selfId } = view;
  if (!view.idle || state.phase !== 'END_TURN' || state.activePlayerId !== selfId) return null;
  const me = state.players.find((p) => p.id === selfId)!;
  const tile = location.tiles[me.positionIndex];
  if (tile.type !== 'PROPERTY' || state.properties[tile.id].ownerId !== selfId) return null;
  const prop = state.properties[tile.id];
  const level = prop.hasHotel ? 5 : prop.houses;
  const check = session.canBuild(tile.id);
  if (!check.allowed || me.money < check.cost) return null;
  const after = { ...state, properties: { ...state.properties, [tile.id]: { ...prop, houses: level === 4 ? 0 : level + 1, hasHotel: level === 4 } } };
  return { tile, level, from: calculateRent(state, location, tile, 7), to: calculateRent(after, location, tile, 7) };
}

