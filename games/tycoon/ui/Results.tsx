import React from 'react';
import { playerColor } from '../play/colors';
import { RULESET_REGISTRY } from '../core/engine';
import { Theater } from './Theater';
import { PlayerFace, PlayerName, useMatch, useT } from './shared';

/** Bục trao giải trên TV khi ván kết thúc. */
export function Results() {
  const { view } = useMatch();
  const t = useT();
  const { state, location } = view;
  const ranks = (RULESET_REGISTRY[state.config.rulesetId] ?? RULESET_REGISTRY.classic).getRankings(state, location);
  const top = Math.max(1, ...ranks.map((r) => r.netWorth));
  const reason = state.endReason === 'TURN_LIMIT' ? t('reasonLimit', { n: state.config.rulesOptions.turnLimit }) : state.endReason === 'FESTIVAL_MONOPOLY_LINE' ? t('reasonLine') : t('reasonLast');
  return (
    <div className="veil results-veil">
      <div className="results">
        <Theater free sky="gold" className="podium" id="podium" spec={{ kind: 'podium', ranks: ranks.map((r) => ({ look: state.players.find((p) => p.id === r.playerId)!.tokenId, color: playerColor(state, r.playerId) })) }} />
        <div className="results-side">
          <h1>{t('winner', { name: ranks[0].name })}</h1>
          <p>{reason}</p>
          <ol>
            {ranks.map((r) => (
              <li key={r.playerId}>
                <b>{r.rank}</b><PlayerFace id={r.playerId} size={40} />
                <div>
                  <span><PlayerName id={r.playerId} /><small>{r.isBankrupt ? t('bankruptTag') : t('propertyCount', { n: r.propertyCount })}</small></span>
                  <i style={{ width: `${Math.max(2, (r.netWorth / top) * 100)}%`, background: playerColor(state, r.playerId) }} />
                </div>
                <strong className="cash">{t.money(r.netWorth)}</strong>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
