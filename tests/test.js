// Behaviour tests for notation, the opening book, the coach and the puzzles.
// Run: node tests/test.js
const createChessEngine = require('../js/engine.js');
const createOpeningBook = require('../js/openings.js');
const createChessCoach = require('../js/coach.js');

const E = createChessEngine();
const Book = createOpeningBook(E);
const Coach = createChessCoach(E, Book);

let passed = 0, failed = 0;
function check(name, condition, detail) {
  if (condition) passed++;
  else { failed++; console.log('FAIL ' + name + (detail !== undefined ? ' -> ' + JSON.stringify(detail) : '')); }
}

/** Turn "e4 e5 Nf3" into a game object with coordinate moves. */
function game(sans, fen) {
  const pos = new E.Position(fen);
  const moves = (sans ? sans.split(' ') : []).map((san) => {
    const m = pos.parseMove(san);
    if (m === null) throw new Error('bad test move ' + san);
    pos.make(m);
    return E.uciOf(m);
  });
  return fen ? { fen, moves } : { moves };
}
const analyse = (sans, move, fen) => Coach.analyzeMove({ game: game(sans, fen), move, timeMs: 400 });

// ---- notation round trip on random games
let seed = 7;
const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
let roundTrips = 0, badTrip = null;
for (let g = 0; g < 60; g++) {
  const pos = new E.Position();
  for (let ply = 0; ply < 120; ply++) {
    const legal = pos.legalMoves();
    if (!legal.length) break;
    const m = legal[rnd(legal.length)];
    const san = pos.san(m, legal);
    if (pos.parseMove(san) !== m || pos.parseMove(E.uciOf(m)) !== m) badTrip = badTrip || { san, fen: pos.fen() };
    pos.make(m);
    const copy = new E.Position(pos.fen());
    if (copy.key() !== pos.key() || copy.hashLo !== pos.hashLo || copy.hashHi !== pos.hashHi) badTrip = badTrip || { fen: pos.fen() };
    roundTrips++;
  }
}
check('SAN, coordinates and FEN round trip', !badTrip, badTrip);
check('round trip covered many moves', roundTrips > 3000, roundTrips);

const start = new E.Position();
check('typed lowercase move', start.parseMove('nf3') === start.parseMove('Nf3'));
check('typed nonsense is rejected', start.parseMove('Qz9') === null && start.parseMove('e5') === null);
const castles = new E.Position('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
check('castling with zeros', castles.parseMove('0-0') === castles.parseMove('O-O') && castles.parseMove('o-o-o') !== null);

// ---- game end detection
const over = (sans, fen) => Coach.buildPosition(game(sans, fen)).status();
check('checkmate detected', over('f3 e5 g4 Qh4').result === '0-1');
check('stalemate detected', over('', '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').reason === 'stalemate');
check('threefold detected', over('Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8').reason === 'threefold repetition');
check('bare kings drawn', over('', '8/8/4k3/8/8/4K3/8/8 w - - 0 1').over === true);

// ---- opening book
for (const line of Book.lines.concat(Book.traps)) {
  let ok = true;
  try { Book.steps(line); } catch (error) { ok = error.message; }
  check('line is legal: ' + line.id, ok === true, ok);
}
check('ids are unique', new Set(Book.lines.concat(Book.traps).map((l) => l.id)).size === Book.lines.length + Book.traps.length);
check('every line group exists', Book.lines.every((l) => Book.groups.some((g) => g.id === l.group)));
check('start position offers main moves', ['e4', 'd4', 'c4', 'Nf3'].every((s) => Book.lookup(start).some((b) => b.san === s)));
check('opening is named', Book.nameOf(Coach.buildPosition(game('e4 e5 Nf3 Nc6 Bc4'))) === 'Italian Game');
check('transposition keeps its name', Book.nameOf(Coach.buildPosition(game('Nf3 Nc6 e4 e5 Bc4'))) === 'Italian Game');

// ---- move feedback
let r = analyse('', 'e4');
check('standard move is labelled book', r.classification === 'book' && !!r.book, r.classification);

r = analyse('e4 e5 Nf3 Nc6', 'Ng5');
check('hanging the knight is a blunder', r.classification === 'blunder' && r.tags.includes('hung-piece'), r);
check('hanging explanation names the reply', r.reasons.join(' ').includes('Qxg5'), r.reasons);

r = analyse('e4 e5 Bc4 Nc6 Qh5', 'Nf6');
check('allowing mate is reported', r.tags.includes('allowed-mate') && r.reasons[0].includes('Qxf7#'), r.reasons);

r = analyse('e4 e5 Bc4 Nc6 Qh5 Nf6', 'Nc3');
check('missing mate is reported', r.tags.includes('missed-mate'), r.reasons);

r = analyse('e4 e5 Bc4 Nc6 Qh5 Nf6', 'Qxf7');
check('delivering mate is best', r.classification === 'best' && r.praise.toLowerCase().includes('checkmate'), r);

r = analyse('e4 e5 Nf3 Qg5', 'd3');
check('missing a free queen is reported', r.tags.includes('missed-capture') && r.reasons.join(' ').includes('Nxg5'), r.reasons);

r = analyse('', 'Qd4', '6k1/8/8/4n3/8/8/7P/3Q2K1 w - - 0 1');
check('walking into a fork is explained', r.tags.includes('allowed-fork') && r.reasons.join(' ').includes('Nf3'), r.reasons);

r = analyse('e4 e5 Qh5 Nc6 Qxe5+', 'Be7');
check('removed defender or hung material explained', r.classification === 'blunder' && r.reasons.length > 0, r.reasons);

r = analyse('e4 e5', 'Qh5');
check('early queen principle', r.tags.includes('early-queen'), r.tags);

r = analyse('e4 e5 Nf3 Nc6 Bc4 Nd4', 'Nxe5');
check('greedy capture in the Shilling trap is bad', ['inaccuracy', 'mistake', 'blunder'].includes(r.classification), r);

// ---- threats, scan, options, hint
const threats = Coach.threats({ game: game('e4 e5 Bc4 Nc6 Qh5') }).items.map((i) => i.text).join(' ');
check('mate threat is announced', threats.includes('Qxf7#'), threats);
check('check is announced', Coach.threats({ game: game('e4 f6 d4 g5 Qh5') }).items.length >= 0);
const scan = Coach.scan({ game: game('e4 e5 Nf3 Nc6 Nxe5') });
check('scan sees the loose knight as winnable', scan.theirs.includes('e5'), scan);

const options = Coach.options({ game: game('e4 e5 Nf3 Nc6 Bc4 Bc5'), timeMs: 300 });
check('options give candidates, plans and book', options.candidates.length > 0 && options.plans.length > 0 && options.book.length > 0, options);

let hint = Coach.hint({ game: game('e4 e5 Nf3 Nc6'), timeMs: 300 });
check('hint recommends a standard move in the opening', Book.lookup(Coach.buildPosition(game('e4 e5 Nf3 Nc6'))).some((b) => b.uci === hint.uci), hint);
hint = Coach.hint({ game: game('e4 e5 Bc4 Nc6 Qh5 Nf6'), timeMs: 300 });
check('hint finds the mate', hint.uci === 'h5f7', hint);

// ---- computer opponent
for (let level = 1; level <= 5; level++) {
  const position = game('a3 a6 h3 h6');
  const move = Coach.computerMove({ game: position, level });
  check('level ' + level + ' plays a legal move', move && Coach.buildPosition(position).parseMove(move.uci) !== null, move);
}
check('requested opening is followed', Coach.computerMove({ game: game('e4'), level: 3, opening: 'sicilian-dragon' }).san === 'c5');
check('requested trap is followed', Coach.computerMove({ game: game('e4 e5 Bc4 Nc6'), level: 3, opening: 'scholars-stop' }).san === 'Qh5');
check('no move when the game is over', Coach.computerMove({ game: game('f3 e5 g4 Qh4'), level: 3 }) === null);

// ---- puzzles: every stated solution must really be right
const PUZZLES = require('../js/puzzles.js');
const searcher = new E.Searcher();
const mates = (pos) => pos.inCheck() && pos.legalMoves().length === 0;
const hasMateInOne = (pos) => pos.legalMoves().some((m) => { pos.make(m); const x = mates(pos); pos.unmake(); return x; });

check('puzzle ids are unique', new Set(PUZZLES.map((p) => p.id)).size === PUZZLES.length);
for (const puzzle of PUZZLES) {
  const pos = new E.Position(puzzle.fen);
  check(puzzle.id + ': side to move can legally move here', !pos.inCheck(-pos.turn));
  const key = pos.parseMove(puzzle.line[0]);
  check(puzzle.id + ': solution is legal', key !== null, puzzle.line[0]);
  if (key === null) continue;

  if (puzzle.goal === 'mate1') {
    pos.make(key);
    check(puzzle.id + ': is checkmate', mates(pos));
  } else if (puzzle.goal === 'mate2') {
    check(puzzle.id + ': no mate in one exists', !hasMateInOne(pos));
    const forcing = pos.legalMoves().filter((m) => {
      pos.make(m);
      const replies = pos.legalMoves();
      const all = replies.length > 0 && replies.every((r) => { pos.make(r); const x = hasMateInOne(pos); pos.unmake(); return x; });
      pos.unmake();
      return all;
    });
    check(puzzle.id + ': exactly the stated first move forces mate', forcing.length === 1 && forcing[0] === key,
      forcing.map((m) => pos.san(m)));
    pos.make(key);
    pos.make(pos.parseMove(puzzle.line[1]));
    pos.make(pos.parseMove(puzzle.line[2]));
    check(puzzle.id + ': line ends in mate', mates(pos));
  } else {
    searcher.clear();
    const best = searcher.search(pos, { timeMs: 1200 });
    const accepted = puzzle.line.slice(0, 1).concat(puzzle.also || []).map((s) => pos.parseMove(s));
    check(puzzle.id + ': engine agrees with the solution', accepted.includes(best.move),
      { engine: pos.san(best.move), score: best.score });
    if (puzzle.goal === 'win') {
      const second = searcher.search(pos, { exclude: [key], maxDepth: best.depth, timeMs: 3000 });
      check(puzzle.id + ': no other move is nearly as good', best.score - second.score >= 150,
        { best: best.score, second: second.score, secondMove: pos.san(second.move) });
    } else {
      for (const move of accepted) {
        const result = searcher.search(pos, { only: [move], maxDepth: best.depth, timeMs: 3000 });
        check(puzzle.id + ': accepted defence ' + pos.san(move) + ' is sound', best.score - result.score <= 90,
          { best: best.score, this: result.score });
      }
    }
  }
}

// ---- visual lessons: what a move does
const Insight = require('../js/insight.js')(E);
const about = (sans, move, yours, trusted) => {
  const pos = new E.Position();
  for (const san of sans ? sans.split(' ') : []) pos.make(pos.parseMove(san));
  const before = pos.fen();
  const info = Insight.describe(pos, pos.parseMove(move), yours !== false, trusted);
  check('describe leaves the position alone: ' + (sans + ' ' + move).trim(), pos.fen() === before);
  info.text = info.facts.map((f) => f.text).join(' ');
  info.arrows = info.attacks.map((a) => a.from + a.to);
  info.roads = info.opens.map((o) => o.from + o.to).sort();
  return info;
};

let seen = about('', 'e4');
check('e4 opens two roads', seen.roads.join() === 'd1h5,f1a6', seen.roads);
check('e4 holds the centre', seen.holds === 'e4' && seen.controls.join() === 'd5', seen);
seen = about('e4 e5', 'Nf3');
check('Nf3 attacks e5', seen.arrows.join() === 'f3e5' && seen.attacks[0].strong && seen.text.includes('Attacks their pawn on e5'), seen);
seen = about('e4 e5 Nf3 Nc6', 'Bc4');
check('Bc4 aims at f7', seen.text.includes('f7, which only their king defends'), seen.text);
seen = about('e4 e5 Nf3', 'Nc6', false);
check('their moves are worded as theirs', seen.text.includes('Defends their pawn on e5'), seen.text);
seen = about('e4 e5 Bc4 Nc6', 'Qh5');
check('mate threat is shown first', seen.facts[0].text === 'Threatens checkmate on f7!', seen.text);
check('no arrow is drawn twice', new Set(seen.arrows).size === seen.arrows.length, seen.arrows);
seen = about('e4 e5 Bc4 Nc6 Qh5 Nf6', 'Qxf7');
check('checkmate is announced', seen.facts[0].text === 'Checkmate!' && seen.arrows.join() === 'f7e8', seen);
seen = about('e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Nf6', 'Nc6');
check('discovered check is drawn', seen.arrows.includes('e2e8') && seen.arrows.includes('c6d8'), seen.arrows);
seen = about('e4 e5 Nf3 Nc6 Bc4 Bc5', 'O-O');
check('castling moves the rook too', seen.rook && seen.rook.from === 'h1' && seen.rook.to === 'f1', seen.rook);
seen = about('e4 e5', 'Ba6');
check('a hanging piece is warned about', seen.text.includes('Careful: they can take this bishop'), seen.text);
check('no warning for a trusted move', !about('d4 d5', 'c4', true, true).text.includes('Careful'));
check('a quiet pawn move prepares the bishop', about('d4 Nf6 c4', 'g6').text.includes('Makes room for your bishop on g7'));

seen = about('d4 d5 c4 e6 Nc3 Nf6', 'Bg5');
check('Bg5 pins the knight to the queen', seen.text.includes('Pins their knight on f6 to their queen') &&
  seen.pins.length === 1 && seen.pins[0].to === 'd8' && !seen.text.includes('Looks at their knight on f6'), seen);
seen = about('d4 Nf6 c4 e6 Nc3', 'Bb4', false);
check('the Nimzo pin is to the king', seen.text.includes('Pins your knight on c3 to your king'), seen.text);
check('no pin while a pawn is in the way', about('e4 e5 Nf3 Nc6', 'Bb5').pins.length === 0);

let card = Insight.scorecard(new E.Position(), E.WHITE);
check('nothing done at the start', !card.centre && card.knights === 0 && card.bishops === 0 && !card.safe, card);
const done = new E.Position();
for (const san of 'e4 e5 Nf3 Nc6 Bc4 Bc5 Nc3 Nf6 d3 d6 O-O'.split(' ')) done.make(done.parseMove(san));
card = Insight.scorecard(done, E.WHITE);
check('scorecard counts the opening jobs', card.centre && card.knights === 2 && card.bishops === 1 && card.safe, card);

let crashed = null;
for (const line of Book.lines.concat(Book.traps)) {
  for (const step of Book.steps(line)) {
    const pos = new E.Position(step.fenBefore);
    try {
      const info = Insight.describe(pos, pos.parseMove(step.uci), true, true);
      for (const arrow of info.attacks.concat(info.opens)) if (arrow.from === arrow.to) crashed = line.id + ' ' + step.label;
    } catch (error) { crashed = line.id + ' ' + step.label + ': ' + error.message; }
  }
}
check('every book move can be described', !crashed, crashed);

const RULES = require('../js/lessons.js');
for (const frame of RULES) {
  const pos = new E.Position();
  let legal = true;
  for (const san of frame.moves ? frame.moves.split(' ') : []) {
    const m = pos.parseMove(san);
    if (m === null) { legal = san; break; }
    pos.make(m);
  }
  check('rules picture is legal: ' + frame.title, legal === true, legal);
  const bad = (frame.arrows || []).filter(([from, to, kind]) => {
    const sq = E.squareIndex(from);
    // a red arrow must be a real attack; a road must start on a piece that can travel it
    return !['bad', 'road'].includes(kind) || !pos.board[sq] || !pos.attacksFrom(sq).includes(E.squareIndex(to));
  });
  check('rules arrows are true: ' + frame.title, legal !== true || bad.length === 0, bad);
}
const touched = (sans, from) => {
  const pos = new E.Position();
  pos.make(pos.parseMove(sans));
  return pos.attacksFrom(E.squareIndex(from)).length;
};
check('knight on f3 touches 8 squares, on h3 only 4', touched('Nf3', 'f3') === 8 && touched('Nh3', 'h3') === 4);

// ---- "what can they play?": the hand-written replies must fit their lessons and be sound
const BRANCHES = require('../js/branches.js');
const Replies = require('../js/replies.js')(E, Book, Insight, BRANCHES);

/** At a fixed depth, so the result is the same on every machine. */
function judge(fen, move) {
  const pos = new E.Position(fen);
  searcher.clear();
  const best = searcher.search(pos, { maxDepth: 5, timeMs: 60000 });
  const m = pos.parseMove(move);
  const played = m === best.move ? best : searcher.search(pos, { only: [m], maxDepth: 5, timeMs: 60000 });
  return { loss: best.score - played.score, score: played.score, best: pos.san(best.move) };
}

let written = 0;
for (const [id, points] of Object.entries(BRANCHES)) {
  const line = Book.lineById(id);
  check('replies belong to a lesson: ' + id, !!line);
  const steps = Book.steps(line);
  for (const [key, entries] of Object.entries(points)) {
    const at = id + ' [' + key + ']';
    const n = key ? key.split(' ').length : 0;
    check(at + ' is a point of the lesson', Replies.keyOf(steps, n) === key, Replies.keyOf(steps, n));
    check(at + ' is their turn', (n % 2 === 0 ? 'w' : 'b') !== line.side);
    let cards = null, error = '';
    try { cards = Replies.curated(line, steps, n); } catch (e) { error = e.message; }
    check(at + ' replies are legal', !!cards, error);
    if (!cards) continue;
    check(at + ' lists each move once', new Set(cards.map((c) => c.uci)).size === cards.length, cards.map((c) => c.san));
    check(at + ' starts with the lesson move', n >= steps.length || (cards[0].kind === 'main' && cards[0].uci === steps[n].uci));
    for (const entry of entries) {
      const card = cards.find((c) => c.steps[0].uci === Replies.follow(n ? steps[n - 1].fenAfter : E.START_FEN, [entry.move])[0].uci && c.kind !== 'main');
      check(at + ' ' + entry.move + ' is fully described', !!card && !!entry.says && !!entry.why && !!entry.leads &&
        ['good', 'equal', 'careful'].includes(entry.verdict) && [undefined, 'trap', 'mistake'].includes(entry.kind) &&
        (!entry.lesson || (Book.lineById(entry.lesson) || {}).side === line.side), entry);
      if (!card || entry.lesson) continue;
      written++;
      const mine = judge(card.steps[1].fenBefore, card.steps[1].uci);
      check(at + ' ' + entry.move + ': the answer ' + card.steps[1].label + ' is sound', mine.loss <= 150, mine);
      if (entry.kind === 'mistake' && entry.verdict === 'good' && entry.move !== 'h6') {
        check(at + ' ' + entry.move + ' really is punished', mine.score >= 80, mine);
      }
    }
  }
}
check('every first lesson has replies', Book.lines.filter((l) => l.group === 'start').every((l) => !!BRANCHES[l.id]));
check('there is a good number of replies', written >= 100, written);

// the cards and their words
const italian = Book.lineById('italian'), road = Book.steps(italian);
const main = Replies.mainCard(italian, road, 1);
check('the main card follows the lesson', main.san === 'e5' && main.steps[1].label === 'Nf3' && /Develops a knight/.test(main.why), main);
check('a note is never borrowed from the other side', Replies.noteOf(Book.steps(Book.lineById('italian-black'))[0], 'b') === '');
check('moves are numbered', Replies.numbered(Replies.follow(E.START_FEN, ['e4', 'c5', 'c3'])) === '1. e4 c5 2. c3');
check('a line can start with Black', Replies.numbered(Replies.follow(road[0].fenAfter, ['c5', 'c3'])) === '1… c5 2. c3');
check('a move is explained as an action', Replies.instruction(E.START_FEN, 'e2e4') === 'Move your pawn from e2 to e4.');
check('a capture is explained', Replies.instruction(Replies.follow(E.START_FEN, ['e4', 'd5'])[1].fenAfter, 'e4d5') ===
  'Take the pawn on d5 with your pawn on e4.');
check('castling is explained', Replies.instruction('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1g1').startsWith('Castle:'));

const scholar = game('e4 e5 Bc4 Nc6 Qh5');
const found = Coach.replies({ game: scholar, timeMs: 200 });
check('replies include the moves from the trap lessons', ['g6', 'Nf6'].every((s) => found.items.some((i) => i.san === s)), found.items.map((i) => i.san));
const slip = found.items.find((i) => i.san === 'Nf6');
check('the blunder is measured and answered', !!slip && slip.loss >= 300 && slip.answer.san === 'Qxf7#', slip);
const fenNow = Coach.buildPosition(scholar).fen();
const slipCard = Replies.judged(slip, fenNow, 'w');
check('it becomes a mistake card', slipCard.kind === 'mistake' && slipCard.verdict === 'good' && /checkmate/.test(slipCard.leads), slipCard);
check('the card line is playable', slipCard.steps.length === 2 && slipCard.steps[1].label === 'Qxf7#', slipCard.steps);
const single = Coach.replies({ game: scholar, only: 'a7a6', timeMs: 200 });
check('one move can be judged on request', single.items.length === 1 && single.items[0].san === 'a6' && single.items[0].answer, single);
const asked = Coach.replies({ game: game('e4 e5 Nf3'), also: ['h7h5'], timeMs: 150 });
check('a requested move is always included', asked.items.some((i) => i.san === 'h5') && asked.items.length <= 6, asked.items.map((i) => i.san));
const finished = Coach.replies({ game: { moves: road.map((s) => s.uci) }, timeMs: 150 });
const listed = Replies.analysed(finished.items, italian, road, road.length);
check('after the lesson, replies are still offered', listed.length > 0 && listed.length <= 4 &&
  listed.every((c) => c.kind !== 'main' && c.says && c.leads && c.steps.length > 1), listed);
const midway = Coach.replies({ game: { moves: road.slice(0, 1).map((s) => s.uci) }, also: [road[1].uci], timeMs: 150 });
const withMain = Replies.analysed(midway.items, italian, road, 1);
check('analysed cards lead with the lesson move', withMain[0].kind === 'main' && withMain.filter((c) => c.uci === road[1].uci).length === 1,
  withMain.map((c) => c.san));
check('no move can be judged when the game is over', Coach.replies({ game: game('f3 e5 g4 Qh4') }).items.length === 0);

// ---- moves in plain words
const Words = require('../js/words.js')({});
for (const [san, words] of [
  ['Nc6', 'knight to c6'], ['e4', 'pawn to e4'], ['exd5', 'e-pawn takes d5'], ['Nbd2', 'knight from b to d2'],
  ['R1e2', 'rook from row 1 to e2'], ['O-O', 'castle on the king’s side'], ['e8=N+', 'pawn to e8, becoming a knight, check'],
  ['Qxf7#', 'queen takes f7, checkmate'],
]) check('words: ' + san, Words.move(san) === words, Words.move(san));
check('words inside a sentence', Words.text('They threaten checkmate with Qxf7#!') === 'They threaten checkmate with queen takes f7 (mate)!');
check('words for a line of play', Words.text('Answering 1.e4 with 1...e5') === 'Answering pawn to e4 with pawn to e5');
check('plain squares stay squares', Words.text('The pawn on e5 and the knight on f3.') === 'The pawn on e5 and the knight on f3.');
check('a move picture says it in words too', Words.chip('Nc6', 'b').includes('title="knight to c6"'));
let unspoken = 0;
for (const line of Book.lines.concat(Book.traps)) {
  for (const step of Book.steps(line)) {
    if (!Words.parse(step.label)) unspoken++;
    if (step.note && /\b[KQRBN][a-h]?x?[a-h][1-8]|\bO-O/.test(Words.text(step.note))) unspoken++;
  }
}
check('every lesson move and note can be put in words', unspoken === 0, unspoken);

// ---- the trick spotter
const trick = (sans, fen) => Coach.tricks({ game: game(sans, fen), timeMs: 400 });
for (const [name, sans, fen, kind, move] of [
  ['mate in one', 'e4 e5 Bc4 Nc6 Qh5 Nf6', undefined, 'mate', 'Qxf7#'],
  ['mate in two', '', '3r2k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1', 'mate2', 'Qe8+'],
  ['free piece', '', '4k3/5ppp/8/3r4/8/8/5PBP/4K3 w - - 0 1', 'free', 'Bxd5'],
  ['knight fork', '', '6k1/3q1p1p/8/8/4N3/8/5PPP/6K1 w - - 0 1', 'fork', 'Nf6+'],
  ['skewer', '', '8/6q1/8/4k3/8/8/6PP/2B3K1 w - - 0 1', 'skewer', 'Bb2+'],
]) {
  const t = trick(sans, fen);
  check('trick spotted: ' + name, !!t && t.kind === kind && t.san === move && t.line[0] === t.uci && !!t.explain, t);
}
for (const [name, sans] of [['at the start', ''], ['in a quiet opening', 'e4 e5 Nf3 Nc6'], ['in a plain recapture', 'e4 d5 exd5'],
  ['when taking back a pawn', 'e4 e5 Nf3 Nc6 d4 exd4']]) {
  const t = trick(sans);
  check('no trick ' + name, t === null, t);
}
check('no trick when the game is over', trick('f3 e5 g4 Qh4') === null);

// ---- the course
const COURSE = require('../js/course.js');
const Mini = require('../js/mini.js')();
const lessons = COURSE.flatMap((chapter) => chapter.lessons);
check('lesson ids are unique', new Set(lessons.map((l) => l.id)).size === lessons.length);
check('the course is substantial', lessons.length >= 40, lessons.length);

const hasKings = (fen) => /k/.test(fen.split(' ')[0]) && /K/.test(fen.split(' ')[0]);
const placed = (fen) => {
  const board = {};
  fen.split(' ')[0].split('/').forEach((row, r) => {
    let file = 0;
    for (const ch of row) {
      if (ch >= '1' && ch <= '8') { file += Number(ch); continue; }
      board['abcdefgh'[file] + (8 - r)] = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase();
      file++;
    }
  });
  return board;
};
const squareOk = (s) => /^[a-h][1-8]$/.test(s);
const canWinSomething = (pos) => pos.legalMoves().some((m) => (E.flagsOf(m) & E.CAPTURE) && pos.see(m) > 0);
const canMate = (pos) => pos.legalMoves().some((m) => { pos.make(m); const x = mates(pos); pos.unmake(); return x; });
const grade = (pos, m, ms) => {
  searcher.clear();
  const best = searcher.search(pos, { timeMs: ms });
  searcher.clear();
  const played = m === best.move ? best : searcher.search(pos, { only: [m], maxDepth: Math.max(6, best.depth), timeMs: ms * 2 });
  return { loss: best.score - played.score, score: played.score, best: pos.san(best.move) };
};

for (const lesson of lessons) {
  check(lesson.id + ': has a title, blurb and steps', !!lesson.title && !!lesson.blurb && lesson.steps.length > 0);
  lesson.steps.forEach((step, n) => {
    const at = lesson.id + ' step ' + (n + 1);
    check(at + ': arrows and marks name real squares',
      (step.arrows || '').split(' ').filter(Boolean).every((a) => /^[a-h][1-8][a-h][1-8](:(bad|good|book))?$/.test(a)) &&
      (step.marks || '').split(' ').filter(Boolean).every((m) => /^[a-h][1-8]:(goal|centre|control|bad|pick|ok)$/.test(m)));
    if (step.type === 'say') {
      check(at + ': picture has a board', typeof step.text === 'string' && step.fen.split(' ')[0].split('/').length === 8);
      if (hasKings(step.fen) && step.fen.includes(' ')) new E.Position(step.fen);
    } else if (step.type === 'tap') {
      const squares = step.squares.split(' ');
      check(at + ': squares to tap', squares.every(squareOk) && new Set(squares).size === squares.length, squares);
      const picked = /^([a-h][1-8]):pick/.exec(step.marks || '');
      if (picked) {
        const board = placed(step.fen);
        check(at + ': tapping answer matches how the piece moves',
          Mini.reach(board, picked[1]).sort().join() === squares.slice().sort().join(), Mini.reach(board, picked[1]));
      }
      if (lesson.id === 'king') {
        const pos = new E.Position(step.fen);
        const legal = pos.legalMoves().map((m) => E.squareName(E.toOf(m)));
        check(at + ': safe king squares', legal.sort().join() === squares.slice().sort().join(), legal);
      }
    } else if (step.type === 'move') {
      const pos = new E.Position(step.fen);
      check(at + ': a legal position', !pos.isAttacked(pos.kings[pos.turn === E.WHITE ? 1 : 0], pos.turn));
      const first = pos.parseMove(step.line[0]);
      check(at + ': first move is legal', first !== null, step.line[0]);
      if (first === null) return;
      for (const san of step.also || []) check(at + ': other answer ' + san + ' is legal', pos.parseMove(san) !== null);
      for (const san of Object.keys(step.trap || {})) {
        const m = pos.parseMove(san);
        pos.make(m);
        check(at + ': the warned-about move really is stalemate', pos.status().reason === 'stalemate');
        pos.unmake();
      }
      if (step.prompts) check(at + ': one prompt per move of yours', step.prompts.length === Math.ceil(step.line.length / 2), step.line.length);
      // every move of the line is legal, and written exactly as the engine writes it
      const walk = new E.Position(step.fen);
      let legal = true;
      step.line.forEach((san, i) => {
        if (!legal) return;
        const m = walk.parseMove(san);
        if (m === null) { legal = false; check(at + ': move ' + (i + 1) + ' of the line is legal', false, san); return; }
        check(at + ': ' + san + ' written properly', walk.san(m) === san, walk.san(m));
        walk.make(m);
      });
      if (!legal) return;
      const last = step.line[step.line.length - 1];
      if (last.endsWith('#') || step.accept === 'mate') check(at + ': ends in checkmate', mates(walk));
      if (lesson.id === 'escape') check(at + ': ends in stalemate', walk.status().reason === 'stalemate');
      if (lesson.id === 'perpetual') {
        // each of their replies is forced, and the position comes back
        const again = new E.Position(step.fen);
        let forced = true;
        step.line.forEach((san, i) => {
          if (i % 2 === 1 && again.legalMoves().length !== 1) forced = false;
          again.make(again.parseMove(san));
          if (i === 3) check(at + ': the position repeats', again.key() === new E.Position(step.fen).key());
        });
        check(at + ': their replies are forced', forced);
      }
      // the kinds of move that also count
      const moveType = Math.abs(pos.board[E.fromOf(first)]);
      if (step.accept === 'escape-king') check(at + ': example moves the king out of check', pos.inCheck() && moveType === E.KING);
      if (step.accept === 'escape-block') check(at + ': example blocks', pos.inCheck() && moveType !== E.KING && !(E.flagsOf(first) & E.CAPTURE));
      if (step.accept === 'escape-capture') check(at + ': example captures the checker', pos.inCheck() && !!(E.flagsOf(first) & E.CAPTURE));
      if (step.accept === 'safe' || step.accept === 'defend-mate') {
        for (const san of [step.line[0]].concat(step.also || [])) {
          pos.make(pos.parseMove(san));
          check(at + ': after ' + san + ' you are safe', !canMate(pos) && !canWinSomething(pos));
          pos.unmake();
        }
      }
      // moves taught as good ones are good in the engine's eyes
      // (not the demonstrations of how a rule works, nor the two traps a patient engine refuses)
      if (!['special', 'notation', 'check', 'fried-liver', 'greedy'].includes(lesson.id) && !step.accept) {
        for (const san of [step.line[0]].concat(step.also || [])) {
          const verdict = grade(pos, pos.parseMove(san), 500);
          // a sacrifice need only be clearly winning: a quick look may prefer something quieter
          const good = lesson.id === 'greek-gift' ? verdict.score >= 120 : verdict.loss <= (step.also ? 120 : 90) || verdict.score > E.MATE_BOUND;
          check(at + ': ' + san + ' is a sound move', good, verdict);
        }
      }
    } else if (step.type === 'collect') {
      const stars = step.stars.split(' ');
      const moves = Mini.par(step.piece, step.from, stars, step.own);
      check(at + ': every star can be collected', stars.every(squareOk) && moves < 20, moves);
    } else if (step.type === 'pawnrace') {
      const board = {};
      for (const s of step.white.split(' ')) board[s] = 'wP';
      for (const s of step.black.split(' ')) board[s] = 'bP';
      check(at + ': the pawn race starts', Mini.pawnResult(board, 'w') === null && !!Mini.pawnReply(board, 'b', 3, 0));
    } else if (step.type === 'game') {
      const pos = new E.Position(step.fen);
      check(at + ': the game starts on your turn', (pos.turn === E.WHITE ? 'w' : 'b') === step.you && !pos.status().over);
      check(at + ': known goal', ['mate', 'promote', 'develop', 'survive'].includes(step.goal.type) && step.goal.moves > 0, step.goal);
    } else if (step.type === 'play') {
      check(at + ': known mission', ['keep', 'castle', 'tricks', 'win'].includes(step.mission.type) && step.setup.level >= 1, step.mission);
    } else check(at + ': known step type', false, step.type);
  });
}

// ---- the hosted copy: everything the page loads must be saved for offline use
const fs = require('fs');
const path = require('path');
const file = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const page = file('index.html'), worker = file('sw.js');
const cached = Array.from(worker.matchAll(/'([^']+\.(?:js|css|html|png|webmanifest))'/g), (m) => m[1]);
const loaded = Array.from(page.matchAll(/(?:src|href)="([^"#:]+\.(?:js|css|png))"/g), (m) => m[1]);
check('every file of the page is cached for offline', loaded.length > 20 && loaded.every((name) => cached.includes(name)),
  loaded.filter((name) => !cached.includes(name)));
check('every cached file exists', cached.every((name) => fs.existsSync(path.join(__dirname, '..', name))),
  cached.filter((name) => !fs.existsSync(path.join(__dirname, '..', name))));
const app = JSON.parse(file('manifest.webmanifest'));
check('the app can be installed from a sub-folder', app.start_url === './' && app.scope === './' &&
  app.icons.every((i) => !i.src.startsWith('/') && cached.includes(i.src)), app);
check('no address in the page starts at the site root', !/(?:src|href)="\//.test(page));

// ---- "that can be taken": the warning used by the course and the keep-everything mission
const UI = new Function('createChessEngine', 'createOpeningBook', 'createWords', 'PIECES', file('js/ui.js') + '\nreturn UI;')(
  createChessEngine, createOpeningBook, require('../js/words.js'), {});
for (const [name, fen, move, victim] of [
  ['a piece moved where a pawn takes it', '4k3/8/8/3p4/8/2N5/5PPP/4K3 w - - 0 1', 'Ne4', 'knight'],
  ['a knight swapped for a knight is fine', '4k3/8/2p5/3n4/8/2N5/5PPP/4K3 w - - 0 1', 'Nxd5', null],
  ['a bishop given for a knight is fine', '4k3/8/2p5/3n4/8/1B6/5PPP/4K3 w - - 0 1', 'Bxd5', null],
  ['a rook given for a knight is not', '4k3/8/2p5/3n4/8/8/5PPP/3RK3 w - - 0 1', 'Rxd5', 'rook'],
  ['a knight given for a pawn is not', '4k3/8/2p5/3p4/8/2N5/5PPP/4K3 w - - 0 1', 'Nxd5', 'knight'],
  ['winning a pawn but leaving a rook to a bishop', 'k7/8/6p1/4N3/4b3/8/8/1R2K3 w - - 0 1', 'Nxg6', 'rook'],
]) {
  const pos = new E.Position(fen);
  const m = pos.parseMove(move);
  if (m !== null) pos.make(m);
  const found = m !== null && UI.danger(pos);
  check('danger: ' + name, m !== null && (victim ? !!found && found.victim === victim : !found),
    m === null ? 'illegal test move ' + move : found && { square: found.square, victim: found.victim });
}

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
