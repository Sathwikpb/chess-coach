/* mini.js: the little practice games that are not full chess: collecting stars with one
 * piece, and the pawn race. Pure logic, also used by the tests.
 * A board here is { square: code }, for example { a1: 'wR', e7: 'bP' }.
 */
function createMini() {
  'use strict';
  const FILES = 'abcdefgh';
  const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const DIAGONAL = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];

  const at = (f, r) => FILES[f] + (r + 1);
  const coords = (square) => [FILES.indexOf(square[0]), Number(square[1]) - 1];
  const on = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;

  /** Squares the piece on `from` may move to. Checks and special moves are not considered. */
  function reach(board, from) {
    const code = board[from];
    if (!code) return [];
    const colour = code[0], type = code[1];
    const [f, r] = coords(from);
    const out = [];
    if (type === 'P') {
      const forward = colour === 'w' ? 1 : -1, home = colour === 'w' ? 1 : 6;
      const free = (x, y) => on(x, y) && !board[at(x, y)];
      if (free(f, r + forward)) {
        out.push(at(f, r + forward));
        if (r === home && free(f, r + 2 * forward)) out.push(at(f, r + 2 * forward));
      }
      for (const side of [-1, 1]) {
        const there = on(f + side, r + forward) && board[at(f + side, r + forward)];
        if (there && there[0] !== colour) out.push(at(f + side, r + forward));
      }
      return out;
    }
    const steps = type === 'N' ? JUMPS : type === 'B' ? DIAGONAL : type === 'R' ? STRAIGHT : STRAIGHT.concat(DIAGONAL);
    const slides = type === 'B' || type === 'R' || type === 'Q';
    for (const [df, dr] of steps) {
      for (let x = f + df, y = r + dr; on(x, y); x += df, y += dr) {
        const there = board[at(x, y)];
        if (there && there[0] === colour) break;
        out.push(at(x, y));
        if (there || !slides) break;
      }
    }
    return out;
  }

  /** Fewest moves that land `piece` on every star, or Infinity. `own`: your pieces in the way. */
  function par(piece, from, stars, own) {
    const index = new Map(stars.map((square, i) => [square, i]));
    const all = (1 << stars.length) - 1;
    const seen = new Set([from + ':0']);
    let edge = [[from, 0]];
    for (let moves = 0; edge.length; moves++) {
      const next = [];
      for (const [square, got] of edge) {
        if (got === all) return moves;
        const board = Object.assign({}, own, { [square]: piece });
        for (const to of reach(board, square)) {
          const now = index.has(to) ? got | (1 << index.get(to)) : got;
          if (seen.has(to + ':' + now)) continue;
          seen.add(to + ':' + now);
          next.push([to, now]);
        }
      }
      edge = next;
    }
    return Infinity;
  }

  // ---------------------------------------------------------------- the pawn race
  const other = (side) => (side === 'w' ? 'b' : 'w');

  function pawnMoves(board, side) {
    const moves = [];
    for (const from of Object.keys(board)) {
      if (board[from][0] === side) for (const to of reach(board, from)) moves.push({ from, to });
    }
    return moves;
  }

  function apply(board, move) {
    const next = Object.assign({}, board);
    next[move.to] = next[move.from];
    delete next[move.from];
    return next;
  }

  /** 'w', 'b', 'draw', or null while the game goes on. `side` is to move. */
  function pawnResult(board, side) {
    let white = 0, black = 0;
    for (const square of Object.keys(board)) {
      if (board[square] === 'wP') { white++; if (square[1] === '8') return 'w'; }
      else { black++; if (square[1] === '1') return 'b'; }
    }
    if (!white) return 'b';
    if (!black) return 'w';
    return pawnMoves(board, side).length ? null : 'draw';
  }

  function evaluate(board, side) {
    let score = 0;
    const pawns = Object.keys(board).map((square) => ({ colour: board[square][0], f: coords(square)[0], r: coords(square)[1] }));
    for (const p of pawns) {
      const steps = p.colour === 'w' ? p.r - 1 : 6 - p.r;
      const blocked = pawns.some((q) => q.colour !== p.colour && Math.abs(q.f - p.f) <= 1 &&
        (p.colour === 'w' ? q.r > p.r : q.r < p.r));
      const value = 100 + 4 * steps * steps + (blocked ? 0 : 40 + 25 * steps);
      score += p.colour === side ? value : -value;
    }
    return score;
  }

  function search(board, side, depth, alpha, beta) {
    const result = pawnResult(board, side);
    if (result) return result === 'draw' ? 0 : result === side ? 10000 + depth : -10000 - depth;
    if (depth === 0) return evaluate(board, side);
    for (const move of pawnMoves(board, side)) {
      const score = -search(apply(board, move), other(side), depth - 1, -beta, -alpha);
      if (score >= beta) return score;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  /** The computer's pawn move. `depth` sets how far it looks, `noise` how often it slips. */
  function pawnReply(board, side, depth, noise, random) {
    const roll = random || Math.random;
    let best = null, top = -Infinity;
    for (const move of pawnMoves(board, side)) {
      const score = -search(apply(board, move), other(side), depth - 1, -20000, 20000) + roll() * (noise || 0);
      if (score > top) { top = score; best = move; }
    }
    return best;
  }

  return { reach, par, pawnMoves, apply, pawnResult, pawnReply };
}

if (typeof module !== 'undefined' && module.exports) module.exports = createMini;
