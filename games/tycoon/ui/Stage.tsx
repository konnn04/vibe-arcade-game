import React, { useRef } from 'react';
import { playerColor } from '../play/colors';
import { currentActor } from '../play/turn';
import { getTileById } from '../core/economy';
import { CardDefinition, OwnableTileDefinition, PlayerId } from '../core/types';
import { Actor as Cast, SceneSpec } from '../character/scenes';
import { AuctionStage, BuyStage, TradeStage } from './Cards';
import { Headline, Intro } from './Headline';
import { Theater } from './Theater';
import { Icon, PlayerName, Say, useMatch, useT } from './shared';

/** Card with a short 3D scene on top and one line about it below. */
function Show({ spec, id, sky, children, tone = '' }: { spec: SceneSpec; id: string; sky: string; children: React.ReactNode; tone?: string }) {
  return <div className={`card show ${tone}`}><Theater spec={spec} id={id} sky={sky} /><div className="show-text">{children}</div></div>;
}

function CardStage({ card, playerId }: { card: CardDefinition; playerId: PlayerId }) {
  const { view } = useMatch();
  const t = useT();
  const good = !['PAY_BANK', 'GO_TO_JAIL', 'REPAIR_BUILDINGS'].includes(card.effect.type);
  const deck = view.location.tiles.find((x) => x.type === 'CARD' && x.deckId === card.deckId);
  return (
    <div className={`card luck ${card.deckId}`}>
      <Theater id={card.id} sky={good ? 'gold' : 'dusk'} spec={{ kind: 'card', art: `cards/${card.artKey}`, mood: good ? 'good' : 'bad', who: { look: view.state.players.find((p) => p.id === playerId)!.tokenId, color: playerColor(view.state, playerId) } }} />
      <div className="luck-inner">
        <PlayerName id={playerId} />
        <small>{deck ? t.text(deck.name) : ''}</small>
        <h3>{t.text(card.title)}</h3>
        <p>{t.text(card.body)}</p>
      </div>
    </div>
  );
}

/** The card in the middle of the board: what is happening, or what you have to decide. */
export function StageLayer() {
  const { view, sideOf } = useMatch();
  const t = useT();
  const { state, stage, idle } = view;
  const actor = currentActor(state);
  const d = state.pendingDecision;
  const cast = (id: PlayerId): Cast => ({ look: state.players.find((p) => p.id === id)?.tokenId ?? '0#8a94a6', color: playerColor(state, id) });
  let key = '';
  let body: React.ReactNode = null;

  if (stage) {
    switch (stage.kind) {
      case 'splash':
        break;
      case 'deed': {
        const tile = getTileById(view.location, stage.tileId) as OwnableTileDefinition;
        key = `${stage.result}-${stage.tileId}`;
        body = (
          <Show id={key} sky={stage.result === 'bought' ? 'day' : 'dull'} tone={stage.result} spec={{ kind: stage.result, who: cast(stage.playerId), picture: `tiles/${tile.visualKey}` }}>
            <h3>{t.text(tile.name)}</h3>
            <p><Say text={stage.result === 'bought' ? { key: 'nBought', values: { name: { p: stage.playerId }, tile: { t: tile.id }, amount: { m: tile.price } } } : { key: 'nDeclined', values: { name: { p: stage.playerId }, tile: { t: tile.id } } }} /></p>
          </Show>
        );
        break;
      }
      case 'rent': {
        const tile = getTileById(view.location, stage.tileId)!;
        key = `rent-${stage.tileId}-${stage.payerId}`;
        body = (
          <Show id={key} sky="day" spec={{ kind: 'rent', from: cast(stage.payerId), to: cast(stage.ownerId), picture: `tiles/${tile.visualKey}` }}>
            <small>{t('rentPaid')} · {t.text(tile.name)}</small>
            <strong className={`amount ${stage.paid ? 'paid' : ''}`}>{t.money(stage.amount)}</strong>
            <p className="flow"><PlayerName id={stage.payerId} /><Icon name="arrow" /><PlayerName id={stage.ownerId} /></p>
          </Show>
        );
        break;
      }
      case 'tax':
        key = `tax-${stage.playerId}`;
        body = (
          <Show id={key} sky="dull" spec={{ kind: 'tax', from: cast(stage.playerId) }}>
            <small>{t.text(getTileById(view.location, stage.tileId)!.name)}</small>
            <strong className={`amount ${stage.paid ? 'paid' : ''}`}>{t.money(stage.amount)}</strong>
            <p className="flow"><PlayerName id={stage.playerId} /><Icon name="arrow" /><b>{t('bank')}</b></p>
          </Show>
        );
        break;
      case 'card':
        key = `card-${stage.card.id}`;
        body = <CardStage card={stage.card} playerId={stage.playerId} />;
        break;
      case 'jail':
        key = `jail-${stage.mode}`;
        body = <Show id={key} sky="sea" spec={{ kind: 'jail', mode: stage.mode, who: cast(stage.playerId) }}><p><Say text={stage.message} /></p></Show>;
        break;
      case 'debt':
        key = 'debt';
        body = <Show id={key} sky="alarm" tone="bad" spec={{ kind: 'debt', who: cast(stage.playerId) }}><h3><PlayerName id={stage.playerId} /></h3><p>{t('debtNote', { amount: t.money(stage.amount) })}</p></Show>;
        break;
      case 'build': {
        const tile = getTileById(view.location, stage.tileId)!;
        key = `build-${stage.tileId}-${stage.level}`;
        body = (
          <Show id={key} sky={stage.sold ? 'dull' : 'day'} spec={{ kind: 'build', who: cast(stage.playerId), level: stage.level, sold: stage.sold }}>
            <h3>{t.text(tile.name)}</h3>
            <p><Say text={{ key: stage.sold ? 'nSold' : stage.level === 5 ? 'nHotel' : 'nBuilt', values: { name: { p: stage.playerId }, n: stage.level, tile: { t: tile.id } } }} /></p>
            <p>{t('rentLabel')}: {t.money(stage.from)} → <b className="cash">{t.money(stage.to)}</b></p>
          </Show>
        );
        break;
      }
      case 'auctionResult': {
        const tile = getTileById(view.location, stage.tileId)!;
        key = 'auctionResult';
        body = (
          <Show id={key} sky={stage.winnerId ? 'gold' : 'dull'} spec={{ kind: 'auction', who: stage.winnerId ? cast(stage.winnerId) : null, others: state.players.filter((p) => p.id !== stage.winnerId && !p.isBankrupt).map((p) => cast(p.id)), picture: `tiles/${tile.visualKey}` }}>
            <h3>{t.text(tile.name)}</h3>
            <p><Say text={stage.winnerId ? { key: 'nAuctionWon', values: { name: { p: stage.winnerId }, tile: { t: tile.id }, amount: { m: stage.amount } } } : { key: 'nAuctionNone', values: { tile: { t: tile.id } } }} /></p>
          </Show>
        );
        break;
      }
      case 'tradeResult':
        key = 'traded';
        body = (
          <Show id={key} sky={stage.accepted ? 'day' : 'dull'} spec={{ kind: 'trade', a: cast(stage.trade.fromPlayerId), b: cast(stage.trade.toPlayerId), accepted: stage.accepted }}>
            <p><Say text={{ key: stage.accepted ? 'nTradeYes' : 'nTradeNo', values: { name: { p: stage.trade.fromPlayerId }, owner: { p: stage.trade.toPlayerId } } }} /></p>
          </Show>
        );
        break;
    }
  } else if (state.activeAuction) {
    key = 'auction';
    body = <AuctionStage />;
  } else if (state.activeTrade) {
    key = 'trade';
    body = <TradeStage trade={state.activeTrade} />;
  } else if (idle && !view.finished) {
    if (d?.type === 'BUY_OR_DECLINE') {
      key = `deed-${d.tileId}`;
      body = <BuyStage tileId={d.tileId} playerId={d.playerId} price={d.price} />;
    } else if (d?.type === 'CARD_ACKNOWLEDGE') {
      key = `card-${d.card.id}`;
      body = <CardStage card={d.card} playerId={d.playerId} />;
    }
  }
  // Keep the tile in question visible: the card takes the other half of the board.
  const focus = stage?.kind === 'build' || stage?.kind === 'festival' || stage?.kind === 'auctionResult' ? getTileById(view.location, stage.tileId)!.index
    : state.activeAuction ? getTileById(view.location, state.activeAuction.tileId)!.index
      : state.players.find((p) => p.id === (view.narration.actorId ?? actor))?.positionIndex ?? 0;
  // Decided once per card, or it would jump when the camera moves.
  const side = useRef({ key: '', at: '' });
  if (key !== side.current.key) side.current = { key, at: key ? (sideOf(focus) === 'left' ? 'to-right' : 'to-left') : '' };
  if (stage?.kind === 'splash') {
    return (
      <div className="splash" key={state.stateVersion} style={{ '--c': playerColor(state, stage.playerId) } as React.CSSProperties}>
        <div><Theater id={`${state.stateVersion}`} sky="none" spec={{ kind: 'hello', who: cast(stage.playerId) }} /><strong>{stage.again ? t('rollAgain') : t('yourTurn')}</strong></div>
      </div>
    );
  }
  if (stage?.kind === 'intro') return <Intro />;
  if (stage?.kind === 'festival' || stage?.kind === 'set' || stage?.kind === 'bankrupt' || (stage?.kind === 'build' && stage.level === 5 && !stage.sold)) return <Headline key={`${stage.kind}-${stage.playerId}`} stage={stage} cast={cast} />;
  if (!body) return null;
  // Viền thẻ mang màu của người đang được nhắc tới, nhìn từ xa cũng biết là lượt ai.
  const st = stage as { playerId?: PlayerId; payerId?: PlayerId; winnerId?: PlayerId | null; trade?: { fromPlayerId: PlayerId } } | null, owner = st?.playerId ?? st?.payerId ?? st?.winnerId ?? st?.trade?.fromPlayerId ?? actor;
  return <div className={`stage ${side.current.at}`} style={{ '--c': playerColor(state, owner) } as React.CSSProperties}><div className="pop" key={key}>{body}</div></div>;
}
