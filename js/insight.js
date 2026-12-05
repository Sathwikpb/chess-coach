/* insight.js: what a move does, as things that can be drawn on a board.
 * Used by the visual lessons and the arrows in Play.
 */
function createInsight(E) {
  'use strict';
  const { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, NAMES, VALUE } = E;
  const name = E.squareName;
  const CENTRE_NAMES = ['d4', 'e4', 'd5', 'e5'];
  const CENTRE = CENTRE_NAMES.map(E.squareIndex);
  const HOME = {
    [E.WHITE]: { [KNIGHT]: ['b1', 'g1'], [BISHOP]: ['c1', 'f1'] },
    [E.BLACK]: { [KNIGHT]: ['b8', 'g8'], [BISHOP]: ['c8', 'f8'] },
  };
  // pawn move that prepares a bishop on the long diagonal: [bishop's square, its new home]
  const FIANCHETTO = {
    [E.WHITE]: { b3: ['c1', 'b2'], g3: ['f1', 'g2'] },
    [E.BLACK]: { b6: ['c8', 'b7'], g6: ['f8', 'g7'] },
  };

  const join = (list) => (list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]);
  const distance = (a, b) => Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 4) - (b >> 4)));
  const isMate = (pos) => pos.inCheck() && pos.legalMoves().length === 0;

  /** A mating move the side that just moved would have if it could move again. */
  function mateThreat(after) {
    if (after.inCheck()) return null;
    const parts = after.fen().split(' ');
    parts[1] = parts[1] === 'w' ? 'b' : 'w';
    parts[3] = '-';
    const probe = new E.Position(parts.join(' '));
    for (const m of probe.legalMoves()) {
      probe.make(m);
      const mate = isMate(probe);
      probe.unmake();
      if (mate) return m;
    }
    return null;
  }

  /** The square of the piece pinned to what stands behind it, seen from a long-range piece; or -1. */
  function pinnedTo(pos, from, target, color) {
    const attacker = Math.abs(pos.board[from]), victim = Math.abs(pos.board[target]);
    if (![BISHOP, ROOK, QUEEN].includes(attacker) || victim === PAWN || victim === KING) return -1;
    const step = Math.sign((target >> 4) - (from >> 4)) * 16 + Math.sign((target & 7) - (from & 7));
    for (let s = target + step; E.onBoard(s); s += step) {
      const piece = pos.board[s] * -color;
      if (!pos.board[s]) continue;
      return piece === KING || (piece > 0 && VALUE[piece] > VALUE[victim] && VALUE[piece] > VALUE[attacker]) ? s : -1;
    }
    return -1;
  }

  /**
   * Describe move `m` in `pos` (the position before it). `yours` picks the wording:
   * true when the person reading is the one who moved. `trusted` skips the "can be
   * taken" warning for moves known to be sound. `pos` is left unchanged.
   */
  function describe(pos, m, yours, trusted) {
    const color = pos.turn;
    const from = E.fromOf(m), to = E.toOf(m), flags = E.flagsOf(m);
    const type = Math.abs(pos.board[from]);
    const captured = flags & E.EN_PASSANT ? PAWN : Math.abs(pos.board[to]);
    const castle = (flags & (E.CASTLE_K | E.CASTLE_Q)) !== 0;
    const mine = yours ? 'your' : 'their';
    const other = yours ? 'their' : 'your';

    // what each long-range piece of the mover could see before the move
    const sliders = pos.pieces(color).filter((p) => p.sq !== from && (p.type === BISHOP || p.type === ROOK || p.type === QUEEN));
    const seen = new Map(sliders.map((p) => [p.sq, pos.attacksFrom(p.sq)]));

    pos.make(m);
    let attacks = [];
    const opens = [], facts = [];
    const add = (kind, text) => facts.push({ kind, text });
    const enemyAt = (sq) => pos.board[sq] * color < 0;
    // strong: a real threat (the target is undefended, worth more than the attacker, or the king)
    const hit = (a, b, uncovered) => {
      const victim = Math.abs(pos.board[b]);
      const defenders = pos.attackers(b, -color);
      const onlyKing = victim === PAWN && defenders.length === 1 && Math.abs(pos.board[defenders[0]]) === KING;
      const strong = victim === KING || onlyKing || !defenders.length || VALUE[victim] > VALUE[Math.abs(pos.board[a])];
      attacks.push({ from: a, to: b, victim, uncovered, onlyKing, strong });
    };

    for (const target of pos.attacksFrom(to)) if (enemyAt(target)) hit(to, target, false);
    for (const p of sliders) {
      if (pos.board[p.sq] !== p.type * color) continue; // the castling rook has moved
      const before = seen.get(p.sq);
      const gained = pos.attacksFrom(p.sq).filter((s) => !before.includes(s));
      for (const target of gained) if (enemyAt(target)) hit(p.sq, target, true);
      const free = gained.filter((s) => !pos.board[s]);
      if (before.includes(from) && free.length >= 2) {
        const far = free.reduce((a, b) => (distance(p.sq, b) > distance(p.sq, a) ? b : a));
        opens.push({ from: p.sq, to: far, piece: p.type });
      }
    }

    const piece = Math.abs(pos.board[to]);
    const holds = piece === PAWN && CENTRE.includes(to) ? name(to) : null;
    const watched = pos.attacksFrom(to).filter((s) => CENTRE.includes(s));
    const mate = isMate(pos);
    const takes = captured ? 'Takes ' + other + ' ' + NAMES[captured] + '.' : '';
    const pins = [];
    for (const a of attacks) {
      const rear = mate ? -1 : pinnedTo(pos, a.from, a.to, color);
      if (rear >= 0) {
        a.strong = true;
        pins.push({ from: a.to, to: rear, victim: a.victim, behind: Math.abs(pos.board[rear]) });
      }
    }

    if (mate) {
      add('warn', 'Checkmate!');
      if (takes) add('capture', takes);
      attacks = attacks.filter((a) => a.victim === KING);
    } else {
      const threat = mateThreat(pos);
      const target = threat === null ? -1 : E.toOf(threat);
      if (threat !== null) {
        add('warn', 'Threatens checkmate on ' + name(target) + '!');
        const drawn = attacks.find((a) => a.from === E.fromOf(threat) && a.to === target);
        if (drawn) drawn.strong = true;
        else attacks.push({ from: E.fromOf(threat), to: target, victim: Math.abs(pos.board[target]), strong: true });
      }
      if (pos.inCheck()) add('attack', 'Gives check.');
      if (takes) add('capture', takes);
      if (castle) add('safe', 'Castles: ' + mine + ' king hides in the corner and the rook joins in.');
      const home = HOME[color][type];
      if (home && home.includes(name(from))) add('develop', 'Brings a ' + NAMES[type] + ' into the game.');
      const nest = piece === PAWN && FIANCHETTO[color][name(to)];
      if (nest && pos.board[E.squareIndex(nest[0])] === color * BISHOP) {
        add('develop', 'Makes room for ' + mine + ' bishop on ' + nest[1] + '.');
      }

      for (const pin of pins) {
        add('attack', 'Pins ' + other + ' ' + NAMES[pin.victim] + ' on ' + name(pin.from) + ' to ' + other + ' ' + NAMES[pin.behind] + '.');
      }

      // one entry per target; real threats are named, plain pressure only if there is nothing else
      const aimed = new Map();
      for (const a of attacks) {
        if (a.victim === KING || a.to === target || pins.some((p) => p.from === a.to)) continue;
        if (!aimed.has(a.to) || (a.strong && !aimed.get(a.to).strong)) aimed.set(a.to, a);
      }
      const list = Array.from(aimed.values())
        .sort((a, b) => b.onlyKing - a.onlyKing || b.strong - a.strong || VALUE[b.victim] - VALUE[a.victim]);
      const strong = list.filter((a) => a.strong);
      for (const a of strong.length ? strong.slice(0, 2) : list.slice(0, 1)) {
        const what = other + ' ' + NAMES[a.victim] + ' on ' + name(a.to);
        if (a.onlyKing) add('attack', 'Aims at ' + name(a.to) + ', which only ' + other + ' king defends.');
        else if (a.strong) add('attack', (a.uncovered ? 'Uncovers an attack on ' : 'Attacks ') + what + '.');
        else add('attack', 'Looks at ' + what + ', which is defended.');
      }

      if (piece === PAWN && (name(to)[0] === 'a' || name(to)[0] === 'h')) {
        for (const s of pos.attacksFrom(to)) {
          if (!pos.board[s]) add('control', 'Guards ' + name(s) + ', so ' + other + ' pieces cannot safely land there.');
        }
      }
      if (holds) add('control', 'Puts a pawn in the centre.');
      for (const s of watched) {
        if (pos.board[s] * color > 0) add('control', 'Defends ' + mine + ' ' + NAMES[Math.abs(pos.board[s])] + ' on ' + name(s) + '.');
      }
      const empty = watched.filter((s) => !pos.board[s]).map(name);
      if (empty.length) add('control', (holds ? 'It also controls ' : 'Controls ') + join(empty) + '.');
      if (opens.length) add('open', 'Opens a line for ' + join(opens.map((o) => mine + ' ' + NAMES[o.piece] + ' on ' + name(o.from))) + '.');

      // a simple exchange count; it cannot see the tactics behind a sound gambit, hence `trusted`
      const loose = !trusted && pos.legalMoves().some((r) =>
        E.toOf(r) === to && (E.flagsOf(r) & E.CAPTURE) && pos.see(r) > VALUE[captured]);
      if (loose) add('warn', (yours ? 'Careful: they can take this ' : 'You can take this ') + NAMES[piece] + '.');
    }
    pos.unmake();

    return {
      from: name(from),
      to: name(to),
      rook: !castle ? null : flags & E.CASTLE_K
        ? { from: name(from + 3), to: name(from + 1) } : { from: name(from - 4), to: name(from - 1) },
      attacks: attacks.map((a) => ({ from: name(a.from), to: name(a.to), victim: a.victim, strong: a.strong })),
      pins: pins.map((p) => ({ from: name(p.from), to: name(p.to) })),
      holds,
      controls: watched.map(name),
      opens: opens.map((o) => ({ from: name(o.from), to: name(o.to) })),
      facts,
    };
  }

  /** How far one side has got with the opening jobs. */
  function scorecard(pos, color) {
    const at = (square) => pos.board[E.squareIndex(square)];
    const out = (type) => HOME[color][type].filter((s) => at(s) !== color * type).length;
    const king = name(pos.kings[color === E.WHITE ? 0 : 1]);
    return {
      centre: CENTRE_NAMES.some((s) => at(s) === color * PAWN),
      knights: out(KNIGHT),
      bishops: out(BISHOP),
      safe: king[1] === (color === E.WHITE ? '1' : '8') && 'abcgh'.includes(king[0]),
    };
  }

  return { describe, scorecard, CENTRE: CENTRE_NAMES };
}

if (typeof module !== 'undefined' && module.exports) module.exports = createInsight;
