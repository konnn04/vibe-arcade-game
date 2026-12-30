import { GameAction, GameState, PlayerId } from '../core/types';
import { Narration, NarrationValue } from './view';

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type PlainAction = DistributiveOmit<GameAction, 'commandId'>;

/** The player who has to act now. */
export function currentActor(state: GameState): PlayerId {
  if (state.phase === 'AUCTION' && state.activeAuction) return state.activeAuction.activeBidderId;
  if (state.phase === 'TRADE' && state.activeTrade) return state.activeTrade.toPlayerId;
  return state.activePlayerId;
}

export const say = (key: Narration['key'], actorId: PlayerId | undefined, values: Record<string, NarrationValue> = {}): Narration => ({
  key,
  actorId,
  values: actorId ? { name: { p: actorId }, ...values } : values,
});

export function idleNarration(state: GameState, actor: PlayerId, mine: boolean): Narration {
  const d = state.pendingDecision;
  const player = state.players.find((p) => p.id === actor);
  if (state.phase === 'AUCTION') return say('nAuctionTurn', actor);
  if (state.phase === 'TRADE') return say('nThinking', actor);
  if (state.phase === 'PRE_ROLL') {
    if (player?.inJail) return say('nJailChoice', actor);
    return say(mine ? 'nYourRoll' : 'nWaitRoll', actor);
  }
  switch (d?.type) {
    case 'BUY_OR_DECLINE':
      return say(mine ? 'nYouBuy' : 'nThinkBuy', actor, { tile: { t: d.tileId } });
    case 'CARD_ACKNOWLEDGE':
      return say('nCard', actor, { card: { x: d.card.title } });
    case 'FESTIVAL_SELECT_CITY':
      return say('nFestPick', actor);
    case 'AIRPORT_DESTINATION':
      return say('nFlyPick', actor);
    case 'SETTLE_DEBT':
      return say('nDebt', actor, { amount: { m: d.amountOwed } });
  }
  return say(mine ? 'nEndYou' : 'nThinking', actor);
}
