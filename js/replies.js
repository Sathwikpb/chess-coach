/* replies.js: turns "what can they play?" into cards the visual lessons can show.
 * A card: { uci, san, kind, name, says, why, steps, leads, verdict, lesson }
 *   kind    'main' (the lesson's move) | 'normal' | 'trap' (be careful) | 'mistake' | 'lesson'
 *   steps   their move, your answer and what follows, shaped like the book's steps
 * Cards come from the hand-written branches.js, or from the coach's analysis.
 */
function createReplies(E, Book, Insight, BRANCHES) {
  'use strict';
  const { PAWN, NAMES, MATE_BOUND } = E;
  const PRIORITY = { warn: 0, capture: 1, attack: 2, safe: 3, develop: 4, open: 5, control: 6 };

  const plain = (label) => label.replace(/[!?]/g, '');
  const join = (list) => (list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]);
  const colourOf = (side) => (side === 'w' ? E.WHITE : E.BLACK);
  const fenAt = (steps, index) => (index ? steps[index - 1].fenAfter : E.START_FEN);

  /** Positions along `moves` (SAN or coordinates) from `fen`, shaped like the book's steps. */
  function follow(fen, moves) {
    const pos = new E.Position(fen);
    return moves.map((text) => {
      const move = pos.parseMove(text);
      if (move === null) throw new Error('Illegal move ' + text + ' at ' + pos.fen());
      const label = pos.san(move);
      const fenBefore = pos.fen(), key = pos.key();
      pos.make(move);
      return { label, note: '', uci: E.uciOf(move), fenBefore, fenAfter: pos.fen(), key };
    });
  }

  /** "3. Nxe5 fxe5 4. Qh5+", with real move numbers. */
  function numbered(steps) {
    return steps.map((step, i) => {
      const fields = step.fenBefore.split(' ');
      const san = plain(step.label);
      return fields[1] === 'w' ? fields[5] + '. ' + san : i === 0 ? fields[5] + '… ' + san : san;
    }).join(' ');
  }

  /** "Take the pawn on e5 with your knight on f3." */
  function instruction(fen, uci) {
    const pos = new E.Position(fen);
    const move = pos.parseMove(uci);
    const from = E.fromOf(move), to = E.toOf(move), flags = E.flagsOf(move);
    const origin = E.squareName(from), target = E.squareName(to);
    if (flags & (E.CASTLE_K | E.CASTLE_Q)) {
      return 'Castle: move your king two squares, from ' + origin + ' to ' + target + '. The rook jumps over by itself.';
    }
    const piece = NAMES[Math.abs(pos.board[from])];
    const captured = flags & E.EN_PASSANT ? PAWN : Math.abs(pos.board[to]);
    const text = captured
      ? 'Take the ' + NAMES[captured] + ' on ' + target + ' with your ' + piece + ' on ' + origin + '.'
      : 'Move your ' + piece + ' from ' + origin + ' to ' + target + '.';
    return E.promoOf(move) ? text + ' Then choose a ' + NAMES[E.promoOf(move)] + '.' : text;
  }

  const sortFacts = (facts) => facts.slice().sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind]);

  /** The two most important things a move does. `yours`: the reader is the one moving. */
  function summary(step, yours) {
    const pos = new E.Position(step.fenBefore);
    const info = Insight.describe(pos, pos.parseMove(step.uci), yours, true);
    return sortFacts(info.facts).slice(0, 2).map((f) => f.text).join(' ') || 'A quiet move.';
  }

  /** The written note on a move, only ever from a lesson told from the same side. */
  function noteOf(step, side) {
    if (step.note) return step.note;
    const entry = Book.lookup(new E.Position(step.fenBefore)).find((b) => b.uci === step.uci);
    for (const id of entry ? entry.lines : []) {
      const line = Book.lineById(id);
      if (line.side !== side) continue;
      const same = Book.steps(line).find((s) => s.key === step.key && s.uci === step.uci && s.note);
      if (same) return same.note;
    }
    return '';
  }

  const card = (steps, parts) => Object.assign(
    { uci: steps[0].uci, san: plain(steps[0].label), name: '', says: '', why: '', leads: '', verdict: '', lesson: '', steps },
    parts);

  /** The lesson's own next move: the road we follow. `index` is their turn. */
  function mainCard(line, steps, index) {
    const road = steps.slice(index, index + 4);
    const theirs = road[0], yours = road[1];
    const finishes = index + road.length >= steps.length;
    return card(road, {
      kind: 'main',
      name: Book.nameOf(new E.Position(theirs.fenAfter)),
      says: noteOf(theirs, line.side) || summary(theirs, false),
      why: yours ? noteOf(yours, line.side) || summary(yours, true) : '',
      leads: !yours ? 'That is the end of this lesson.'
        : finishes && line.plan ? line.plan : 'This is the road the lesson follows.',
    });
  }

  const keyOf = (steps, index) => steps.slice(0, index).map((s) => plain(s.label)).join(' ');

  /** Hand-written replies at their turn `index`, the lesson's own move first; or null. */
  function curated(line, steps, index) {
    const entries = BRANCHES[line.id] && BRANCHES[line.id][keyOf(steps, index)];
    if (!entries) return null;
    const cards = entries.map((entry) => card(follow(fenAt(steps, index), [entry.move].concat(entry.line.split(' '))), {
      kind: entry.lesson ? 'lesson' : entry.kind || 'normal',
      name: entry.name || '',
      says: entry.says,
      why: entry.why,
      leads: entry.leads,
      verdict: entry.verdict,
      lesson: entry.lesson || '',
    }));
    return index < steps.length ? [mainCard(line, steps, index)].concat(cards) : cards;
  }

  /** What is left of the opening jobs for `side` in this position. */
  function nextJobs(fen, side) {
    const pos = new E.Position(fen);
    if (pos.full > 12) return '';
    const done = Insight.scorecard(pos, colourOf(side));
    const todo = [];
    if (!done.centre) todo.push('put a pawn in the centre');
    if (done.knights < 2) todo.push(done.knights ? 'bring out your other knight' : 'bring out your knights');
    if (done.bishops < 2) todo.push(done.bishops ? 'bring out your other bishop' : 'bring out your bishops');
    if (!done.safe) todo.push('castle');
    return todo.length ? 'Still to do: ' + join(todo) + '.' : '';
  }

  /** Where the computer's line leaves you. */
  function outcome(item, endFen, side) {
    if (item.score > MATE_BOUND) return 'You can force checkmate from here.';
    if (item.score < -MATE_BOUND) return 'Danger: this ends in checkmate against you.';
    // material is only claimed when the score agrees: a short line can stop before the recapture
    const first = item.swing >= 250 && item.score >= 150 ? 'You come out a piece or more ahead.'
      : item.swing >= 80 && item.score >= 80 ? 'You come out material ahead.'
        : item.swing <= -250 && item.score <= -150 ? 'You would lose material, so look very carefully.'
          : item.swing <= -80 && item.score <= -50 ? 'They get a pawn, so make your pieces count.'
            : item.score >= 150 ? 'You stand clearly better.'
              : item.score <= -120 ? 'They stand better, so stay alert.' : 'An even position.';
    const jobs = nextJobs(endFen, side);
    return jobs ? first + ' ' + jobs : first;
  }

  /** What their move does, with any concrete threat spelled out. */
  function warning(info, threats, mistake) {
    const texts = threats.map((t) => t.text);
    const mates = texts.some((t) => t.includes('checkmate'));
    // "your pawn can be won" says more than "attacks your pawn"
    const facts = sortFacts(info.facts).filter((f) =>
      !(texts.length && f.kind === 'attack' && f.text !== 'Gives check.') && !(mates && f.text.startsWith('Threatens checkmate')));
    const all = facts.slice(0, texts.length ? 1 : 2).map((f) => f.text).concat(texts);
    return (mistake ? 'A slip you can use. ' : '') + (all.join(' ') || 'A quiet move.');
  }

  /** A card for one move the coach judged (an item from coach.replies). */
  function judged(item, fen, side) {
    const pos = new E.Position(fen);
    const info = Insight.describe(pos, pos.parseMove(item.uci), false, false);
    const path = follow(fen, [item.uci].concat(item.line.slice(0, 3)));
    const mate = info.facts.some((f) => f.text.startsWith('Threatens checkmate'));
    const mistake = item.loss >= 150 && item.score >= 100;
    const careful = !mistake && (item.check || mate || item.threats.length > 0 || item.score <= -120);
    return card(path, {
      kind: mistake ? 'mistake' : careful ? 'trap' : 'normal',
      name: Book.nameOf(new E.Position(path[0].fenAfter)),
      says: warning(info, item.threats, mistake),
      why: item.answer ? item.answer.idea : '',
      leads: outcome(item, path[path.length - 1].fenAfter, side),
      verdict: item.score >= 150 ? 'good' : item.score <= -120 ? 'careful' : 'equal',
    });
  }

  /** Cards for the coach's list of replies at their turn `index`, the lesson's own move first. */
  function analysed(items, line, steps, index) {
    const main = index < steps.length ? steps[index].uci : '';
    const rank = { trap: 0, mistake: 1, normal: 2 };
    const others = items.filter((item) => item.uci !== main)
      .map((item) => judged(item, fenAt(steps, index), line.side))
      .sort((a, b) => rank[a.kind] - rank[b.kind])
      .slice(0, 4);
    return main ? [mainCard(line, steps, index)].concat(others) : others;
  }

  return { follow, numbered, instruction, summary, noteOf, keyOf, mainCard, curated, nextJobs, judged, analysed };
}

if (typeof module !== 'undefined' && module.exports) module.exports = createReplies;
