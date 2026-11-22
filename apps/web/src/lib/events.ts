// Turns log entries into short, jokey lines. Presentation only.
import { findCard, getCase, selectionText, type CardId, type LogEntry, type PlayerId, type PlayerView } from '@wasnt-me/engine';

export interface EventLine {
  seq: number;
  icon: string;
  text: string;
  tone: 'normal' | 'muted' | 'good' | 'bad' | 'private';
}

export function nameOf(game: PlayerView, id: PlayerId | null | undefined, meId?: string | null): string {
  if (!id) return 'Someone';
  if (meId && id === meId) return 'You';
  return game.players.find((p) => p.id === id)?.name ?? 'Someone';
}

export function cardLabel(caseId: string, id: CardId): string {
  const card = findCard(getCase(caseId), id);
  return card ? `${card.emoji} ${card.name}` : id;
}

export function describe(game: PlayerView, entry: LogEntry): EventLine | null {
  const meId = game.me?.id ?? null;
  const n = (id: PlayerId | null | undefined) => nameOf(game, id, meId);
  const c = getCase(game.caseId);
  const sel = (s: Record<string, string>) => selectionText(c, game.categories, s);
  const e = entry.event;
  const line = (icon: string, text: string, tone: EventLine['tone'] = 'normal'): EventLine => ({ seq: entry.seq, icon, text, tone });

  switch (e.type) {
    case 'gameStarted': {
      const up = e.faceUp.length;
      return line('🚨', `Incident opened. ${n(e.firstPlayer)} ${e.firstPlayer === meId ? 'go' : 'goes'} first.${up ? ` ${up} card${up > 1 ? 's are' : ' is'} face-up.` : ''}`);
    }
    case 'turnStarted':
      return line('▸', `Turn ${e.turn} · ${n(e.player)}`, 'muted');
    case 'turnSkipped':
      if (e.reason === 'timeout') return line('⏰', `${n(e.player)} ran out of time. Turn skipped.`, 'muted');
      if (e.reason === 'away') return line('📵', `${n(e.player)} ${e.player === meId ? 'were' : 'is'} away. Turn skipped.`, 'muted');
      return line('📎', `${n(e.player)} ${e.player === meId ? 'are' : 'is'} on a PIP. Turn skipped${e.pipLeft ? ` (${e.pipLeft} more)` : ' (PIP over)'}.`, 'muted');
    case 'turnEnded':
      if (e.reason === 'timeout') return line('⏰', `${n(e.player)} ran out of time.`, 'muted');
      if (e.reason === 'away') return line('📵', `${n(e.player)} ${e.player === meId ? 'were' : 'is'} away.`, 'muted');
      return null;
    case 'theory':
      return line('🔎', `${n(e.player)}${e.player === meId ? 'r' : "'s"} theory: ${sel(e.theory)}`);
    case 'couldNotDisprove':
      return line('🙅', `${n(e.player)} couldn't disprove.`);
    case 'disproved': {
      const late = e.timedOut ? ' (picked at random: they ran out of time)' : '';
      if (e.card && e.to === meId) return line('🃏', `${n(e.by)} showed you ${cardLabel(game.caseId, e.card)}.${late}`, 'private');
      if (e.card && e.by === meId) return line('🃏', `You showed ${n(e.to)} ${cardLabel(game.caseId, e.card)}.${late}`, 'private');
      return line('🃏', `${n(e.by)} showed ${e.to === meId ? 'you' : n(e.to)} a card.${late}`);
    }
    case 'nobodyDisproved':
      return line('🤐', 'Nobody could disprove it.');
    case 'accused':
      return e.correct
        ? line('🏆', `${n(e.player)} accused ${sel(e.accusation)} and cracked the case!`, 'good')
        : line('❌', `${n(e.player)} accused ${sel(e.accusation)}. Wrong! That combination is ruled out.`, 'bad');
    case 'pip':
      return e.player === meId
        ? line('📎', `You've been put on a PIP. Skip ${e.turns} turns.`, 'bad')
        : line('📎', `${n(e.player)} has been put on a PIP. Skip ${e.turns} turns.`, 'bad');
    case 'lockedOut':
      return e.player === meId
        ? line('🔒', "You're out of accusations, but you still have to disprove.", 'bad')
        : line('🔒', `${n(e.player)} is out of accusations, but still has to disprove.`, 'bad');
    case 'playerLeft':
      return line('🚪', `${n(e.player)} left. Their cards are face-up: ${e.cards.map((k) => cardLabel(game.caseId, k)).join(', ') || 'none'}.`);
    case 'gameOver':
      if (e.reason === 'solved') return line('🏁', `Case closed. ${n(e.winner)} solved it.`, 'good');
      if (e.reason === 'cold') return line('🧊', 'Everyone is out of accusations. The case went cold.', 'bad');
      return line('🏚️', 'Not enough players left. Case closed.', 'bad');
  }
}
