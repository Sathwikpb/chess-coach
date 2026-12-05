/* engine.js: chess rules, notation, evaluation and search.
 *
 * Everything lives inside one function so the same source can run in three places:
 * the page, a Web Worker (built from this function's own text, which works even
 * when index.html is opened by double-click) and Node (for the tests).
 */
function createChessEngine() {
  'use strict';

  const WHITE = 1, BLACK = -1;
  const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
  const FILES = 'abcdefgh';
  const LETTERS = ['', '', 'N', 'B', 'R', 'Q', 'K'];
  const NAMES = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
  const VALUE = [0, 100, 320, 330, 500, 900, 20000];
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  // Board squares use the 0x88 layout: index = rank * 16 + file, a1 = 0, h8 = 119.
  const KNIGHT_STEPS = [33, 31, 18, 14, -14, -18, -31, -33];
  const DIAGONALS = [17, 15, -15, -17];
  const STRAIGHTS = [16, 1, -1, -16];
  const ALL_DIRS = [17, 16, 15, 1, -1, -15, -16, -17];

  // Move flags.
  const CAPTURE = 1, EN_PASSANT = 2, DOUBLE = 4, CASTLE_K = 8, CASTLE_Q = 16;

  const squareName = (sq) => FILES[sq & 7] + ((sq >> 4) + 1);
  const squareIndex = (name) => (name.charCodeAt(1) - 49) * 16 + (name.charCodeAt(0) - 97);
  const fileOf = (sq) => sq & 7;
  const rankOf = (sq) => sq >> 4;
  const onBoard = (sq) => (sq & 0x88) === 0;

  const encode = (from, to, flags, promo) => from | (to << 7) | ((promo || 0) << 14) | ((flags || 0) << 17);
  const fromOf = (m) => m & 127;
  const toOf = (m) => (m >> 7) & 127;
  const promoOf = (m) => (m >> 14) & 7;
  const flagsOf = (m) => m >> 17;
  const uciOf = (m) => squareName(fromOf(m)) + squareName(toOf(m)) + (promoOf(m) ? 'nbrq'[promoOf(m) - 2] : '');

  const CASTLE_MASK = new Array(128).fill(15);
  CASTLE_MASK[0] = 13;   // a1: white loses queenside
  CASTLE_MASK[4] = 12;   // e1: white loses both
  CASTLE_MASK[7] = 14;   // h1: white loses kingside
  CASTLE_MASK[112] = 7;  // a8: black loses queenside
  CASTLE_MASK[116] = 3;  // e8: black loses both
  CASTLE_MASK[119] = 11; // h8: black loses kingside

  // ---------------------------------------------------------------- hashing
  let seed = 0x2545f491;
  const random32 = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed | 0;
  };
  const Z_LO = new Int32Array(13 * 128), Z_HI = new Int32Array(13 * 128);
  for (let i = 0; i < Z_LO.length; i++) { Z_LO[i] = random32(); Z_HI[i] = random32(); }
  const Z_SIDE_LO = random32(), Z_SIDE_HI = random32();
  const Z_CASTLE_LO = [], Z_CASTLE_HI = [], Z_EP_LO = [], Z_EP_HI = [];
  for (let i = 0; i < 16; i++) { Z_CASTLE_LO.push(random32()); Z_CASTLE_HI.push(random32()); }
  for (let i = 0; i < 8; i++) { Z_EP_LO.push(random32()); Z_EP_HI.push(random32()); }

  // ---------------------------------------------------------------- evaluation tables
  // Written as seen from White, rank 8 on the first row.
  const TABLE_PAWN = [
     0,  0,  0,  0,  0,  0,  0,  0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
     5,  5, 10, 25, 25, 10,  5,  5,
     0,  0,  0, 20, 20,  0,  0,  0,
     5, -5,-10,  0,  0,-10, -5,  5,
     5, 10, 10,-20,-20, 10, 10,  5,
     0,  0,  0,  0,  0,  0,  0,  0];
  const TABLE_PAWN_END = [
     0,  0,  0,  0,  0,  0,  0,  0,
    80, 80, 80, 80, 80, 80, 80, 80,
    50, 50, 50, 50, 50, 50, 50, 50,
    30, 30, 30, 30, 30, 30, 30, 30,
    15, 15, 15, 15, 15, 15, 15, 15,
     5,  5,  5,  5,  5,  5,  5,  5,
     0,  0,  0,  0,  0,  0,  0,  0,
     0,  0,  0,  0,  0,  0,  0,  0];
  const TABLE_KNIGHT = [
   -50,-40,-30,-30,-30,-30,-40,-50,
   -40,-20,  0,  0,  0,  0,-20,-40,
   -30,  0, 10, 15, 15, 10,  0,-30,
   -30,  5, 15, 20, 20, 15,  5,-30,
   -30,  0, 15, 20, 20, 15,  0,-30,
   -30,  5, 10, 15, 15, 10,  5,-30,
   -40,-20,  0,  5,  5,  0,-20,-40,
   -50,-40,-30,-30,-30,-30,-40,-50];
  const TABLE_BISHOP = [
   -20,-10,-10,-10,-10,-10,-10,-20,
   -10,  0,  0,  0,  0,  0,  0,-10,
   -10,  0,  5, 10, 10,  5,  0,-10,
   -10,  5,  5, 10, 10,  5,  5,-10,
   -10,  0, 10, 10, 10, 10,  0,-10,
   -10, 10, 10, 10, 10, 10, 10,-10,
   -10,  5,  0,  0,  0,  0,  5,-10,
   -20,-10,-10,-10,-10,-10,-10,-20];
  const TABLE_ROOK = [
     0,  0,  0,  0,  0,  0,  0,  0,
     5, 10, 10, 10, 10, 10, 10,  5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
     0,  0,  0,  5,  5,  0,  0,  0];
  const TABLE_QUEEN = [
   -20,-10,-10, -5, -5,-10,-10,-20,
   -10,  0,  0,  0,  0,  0,  0,-10,
   -10,  0,  5,  5,  5,  5,  0,-10,
    -5,  0,  5,  5,  5,  5,  0, -5,
     0,  0,  5,  5,  5,  5,  0, -5,
   -10,  5,  5,  5,  5,  5,  0,-10,
   -10,  0,  5,  0,  0,  0,  0,-10,
   -20,-10,-10, -5, -5,-10,-10,-20];
  const TABLE_KING = [
   -30,-40,-40,-50,-50,-40,-40,-30,
   -30,-40,-40,-50,-50,-40,-40,-30,
   -30,-40,-40,-50,-50,-40,-40,-30,
   -30,-40,-40,-50,-50,-40,-40,-30,
   -20,-30,-30,-40,-40,-30,-30,-20,
   -10,-20,-20,-20,-20,-20,-20,-10,
    20, 20,  0,  0,  0,  0, 20, 20,
    20, 30, 10,  0,  0, 10, 30, 20];
  const TABLE_KING_END = [
   -50,-40,-30,-20,-20,-30,-40,-50,
   -30,-20,-10,  0,  0,-10,-20,-30,
   -30,-10, 20, 30, 30, 20,-10,-30,
   -30,-10, 30, 40, 40, 30,-10,-30,
   -30,-10, 30, 40, 40, 30,-10,-30,
   -30,-10, 20, 30, 30, 20,-10,-30,
   -30,-30,  0,  0,  0,  0,-30,-30,
   -50,-30,-30,-30,-30,-30,-30,-50];

  const MATERIAL_MG = [0, 100, 320, 330, 500, 900, 0];
  const MATERIAL_EG = [0, 120, 300, 320, 520, 920, 0];
  const PHASE = [0, 0, 1, 1, 2, 4, 0];
  const PASSED_MG = [0, 5, 8, 12, 25, 45, 70, 0];
  const PASSED_EG = [0, 10, 15, 25, 45, 70, 110, 0];
  const PST_MG = new Int16Array(13 * 128), PST_EG = new Int16Array(13 * 128);
  const MG_TABLES = [null, TABLE_PAWN, TABLE_KNIGHT, TABLE_BISHOP, TABLE_ROOK, TABLE_QUEEN, TABLE_KING];
  const EG_TABLES = [null, TABLE_PAWN_END, TABLE_KNIGHT, TABLE_BISHOP, TABLE_ROOK, TABLE_QUEEN, TABLE_KING_END];
  for (let type = 1; type <= 6; type++) {
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) continue;
      const white = (7 - (sq >> 4)) * 8 + (sq & 7);
      const black = (sq >> 4) * 8 + (sq & 7);
      PST_MG[(type + 6) * 128 + sq] = MATERIAL_MG[type] + MG_TABLES[type][white];
      PST_EG[(type + 6) * 128 + sq] = MATERIAL_EG[type] + EG_TABLES[type][white];
      PST_MG[(6 - type) * 128 + sq] = -(MATERIAL_MG[type] + MG_TABLES[type][black]);
      PST_EG[(6 - type) * 128 + sq] = -(MATERIAL_EG[type] + EG_TABLES[type][black]);
    }
  }

  // Scratch space for evaluate().
  const whitePawns = new Int8Array(8), blackPawns = new Int8Array(8);
  const whiteLow = new Int8Array(8), blackHigh = new Int8Array(8);
  const occupied = new Int16Array(64);

  // ---------------------------------------------------------------- position
  class Position {
    constructor(fen) {
      this.load(fen || START_FEN);
    }

    load(fen) {
      const parts = String(fen).trim().split(/\s+/);
      const rows = (parts[0] || '').split('/');
      if (rows.length !== 8) throw new Error('Bad FEN: ' + fen);
      this.board = new Int8Array(128);
      this.kings = [-1, -1];
      this.stack = [];
      for (let r = 0; r < 8; r++) {
        let f = 0;
        for (const ch of rows[r]) {
          if (ch >= '1' && ch <= '8') { f += Number(ch); continue; }
          const type = 'pnbrqk'.indexOf(ch.toLowerCase()) + 1;
          if (!type || f > 7) throw new Error('Bad FEN: ' + fen);
          const color = ch === ch.toUpperCase() ? WHITE : BLACK;
          const sq = (7 - r) * 16 + f;
          this.board[sq] = color * type;
          if (type === KING) this.kings[color === WHITE ? 0 : 1] = sq;
          f++;
        }
      }
      if (this.kings[0] < 0 || this.kings[1] < 0) throw new Error('Bad FEN (missing king): ' + fen);
      this.turn = parts[1] === 'b' ? BLACK : WHITE;
      const rights = parts[2] || '-';
      this.castling = (rights.includes('K') ? 1 : 0) | (rights.includes('Q') ? 2 : 0) |
        (rights.includes('k') ? 4 : 0) | (rights.includes('q') ? 8 : 0);
      this.ep = -1;
      if (parts[3] && parts[3] !== '-') {
        const ep = squareIndex(parts[3]);
        if (this.canCaptureEnPassant(ep - 16 * this.turn, this.turn)) this.ep = ep;
      }
      this.half = parseInt(parts[4] || '0', 10) || 0;
      this.full = parseInt(parts[5] || '1', 10) || 1;
      this.computeState();
      return this;
    }

    canCaptureEnPassant(pawnSquare, capturer) {
      const pawn = capturer * PAWN;
      return (onBoard(pawnSquare - 1) && this.board[pawnSquare - 1] === pawn) ||
        (onBoard(pawnSquare + 1) && this.board[pawnSquare + 1] === pawn);
    }

    computeState() {
      this.hashLo = 0;
      this.hashHi = 0;
      this.mg = 0;
      this.eg = 0;
      this.phase = 0;
      for (let sq = 0; sq < 120; sq++) {
        if (sq & 0x88) { sq += 7; continue; }
        if (this.board[sq]) this._toggle(sq, this.board[sq], 1);
      }
      if (this.turn === BLACK) { this.hashLo ^= Z_SIDE_LO; this.hashHi ^= Z_SIDE_HI; }
      this.hashLo ^= Z_CASTLE_LO[this.castling];
      this.hashHi ^= Z_CASTLE_HI[this.castling];
      if (this.ep >= 0) this._toggleEp(this.ep);
    }

    _toggle(sq, piece, dir) {
      const i = (piece + 6) * 128 + sq;
      this.hashLo ^= Z_LO[i];
      this.hashHi ^= Z_HI[i];
      this.mg += dir * PST_MG[i];
      this.eg += dir * PST_EG[i];
      this.phase += dir * PHASE[piece < 0 ? -piece : piece];
    }

    _toggleEp(sq) {
      this.hashLo ^= Z_EP_LO[sq & 7];
      this.hashHi ^= Z_EP_HI[sq & 7];
    }

    _add(sq, piece) { this.board[sq] = piece; this._toggle(sq, piece, 1); }

    _remove(sq) {
      const piece = this.board[sq];
      this.board[sq] = 0;
      this._toggle(sq, piece, -1);
      return piece;
    }

    _snapshot(m) {
      return {
        m, captured: 0, castling: this.castling, ep: this.ep, half: this.half, full: this.full,
        hashLo: this.hashLo, hashHi: this.hashHi, mg: this.mg, eg: this.eg, phase: this.phase,
      };
    }

    make(m) {
      const from = fromOf(m), to = toOf(m), flags = flagsOf(m), promo = promoOf(m);
      const piece = this.board[from];
      const color = this.turn;
      const undo = this._snapshot(m);
      this.stack.push(undo);

      if (this.ep >= 0) this._toggleEp(this.ep);
      this.ep = -1;
      this.half++;

      if (flags & EN_PASSANT) {
        undo.captured = this._remove(to - 16 * color);
        this.half = 0;
      } else if (this.board[to]) {
        undo.captured = this._remove(to);
        this.half = 0;
      }
      this._remove(from);
      this._add(to, promo ? color * promo : piece);

      const type = piece * color;
      if (type === PAWN) {
        this.half = 0;
        if ((flags & DOUBLE) && this.canCaptureEnPassant(to, -color)) {
          this.ep = from + 16 * color;
          this._toggleEp(this.ep);
        }
      } else if (type === KING) {
        this.kings[color === WHITE ? 0 : 1] = to;
        if (flags & CASTLE_K) this._add(from + 1, this._remove(from + 3));
        else if (flags & CASTLE_Q) this._add(from - 1, this._remove(from - 4));
      }

      const castling = this.castling & CASTLE_MASK[from] & CASTLE_MASK[to];
      if (castling !== this.castling) {
        this.hashLo ^= Z_CASTLE_LO[this.castling] ^ Z_CASTLE_LO[castling];
        this.hashHi ^= Z_CASTLE_HI[this.castling] ^ Z_CASTLE_HI[castling];
        this.castling = castling;
      }
      this.turn = -color;
      this.hashLo ^= Z_SIDE_LO;
      this.hashHi ^= Z_SIDE_HI;
      if (color === BLACK) this.full++;
    }

    unmake() {
      const u = this.stack.pop();
      const m = u.m;
      const from = fromOf(m), to = toOf(m), flags = flagsOf(m), promo = promoOf(m);
      this.turn = -this.turn;
      const color = this.turn;
      const moved = this.board[to];
      this.board[to] = 0;
      this.board[from] = promo ? color * PAWN : moved;
      if (flags & EN_PASSANT) this.board[to - 16 * color] = u.captured;
      else if (u.captured) this.board[to] = u.captured;
      if (this.board[from] === color * KING) {
        this.kings[color === WHITE ? 0 : 1] = from;
        if (flags & CASTLE_K) { this.board[from + 3] = this.board[from + 1]; this.board[from + 1] = 0; }
        else if (flags & CASTLE_Q) { this.board[from - 4] = this.board[from - 1]; this.board[from - 1] = 0; }
      }
      this._restore(u);
    }

    _restore(u) {
      this.castling = u.castling;
      this.ep = u.ep;
      this.half = u.half;
      this.full = u.full;
      this.hashLo = u.hashLo;
      this.hashHi = u.hashHi;
      this.mg = u.mg;
      this.eg = u.eg;
      this.phase = u.phase;
    }

    makeNull() {
      this.stack.push(this._snapshot(0));
      if (this.ep >= 0) this._toggleEp(this.ep);
      this.ep = -1;
      this.half = 0;
      this.turn = -this.turn;
      this.hashLo ^= Z_SIDE_LO;
      this.hashHi ^= Z_SIDE_HI;
    }

    unmakeNull() {
      const u = this.stack.pop();
      this.turn = -this.turn;
      this._restore(u);
    }

    // ------------------------------------------------------------ attacks
    isAttacked(sq, by) {
      const b = this.board;
      let s = sq - 16 * by - 1;
      if (!(s & 0x88) && b[s] === by) return true; // pawn (PAWN === 1)
      s += 2;
      if (!(s & 0x88) && b[s] === by) return true;
      const knight = by * KNIGHT, king = by * KING, bishop = by * BISHOP, rook = by * ROOK, queen = by * QUEEN;
      for (let i = 0; i < 8; i++) {
        s = sq + KNIGHT_STEPS[i];
        if (!(s & 0x88) && b[s] === knight) return true;
        s = sq + ALL_DIRS[i];
        if (!(s & 0x88) && b[s] === king) return true;
      }
      for (let i = 0; i < 4; i++) {
        let d = DIAGONALS[i];
        for (s = sq + d; !(s & 0x88); s += d) {
          const p = b[s];
          if (p) { if (p === bishop || p === queen) return true; break; }
        }
        d = STRAIGHTS[i];
        for (s = sq + d; !(s & 0x88); s += d) {
          const p = b[s];
          if (p) { if (p === rook || p === queen) return true; break; }
        }
      }
      return false;
    }

    inCheck(color) {
      const c = color || this.turn;
      return this.isAttacked(this.kings[c === WHITE ? 0 : 1], -c);
    }

    /** Squares attacked (or defended) by the piece on `sq`. */
    attacksFrom(sq) {
      const p = this.board[sq];
      if (!p) return [];
      const color = p > 0 ? WHITE : BLACK, type = p * color;
      const out = [];
      if (type === PAWN) {
        for (const dx of [-1, 1]) if (onBoard(sq + 16 * color + dx)) out.push(sq + 16 * color + dx);
      } else if (type === KNIGHT || type === KING) {
        for (const d of type === KNIGHT ? KNIGHT_STEPS : ALL_DIRS) if (onBoard(sq + d)) out.push(sq + d);
      } else {
        const dirs = type === BISHOP ? DIAGONALS : type === ROOK ? STRAIGHTS : ALL_DIRS;
        for (const d of dirs) {
          for (let t = sq + d; onBoard(t); t += d) {
            out.push(t);
            if (this.board[t]) break;
          }
        }
      }
      return out;
    }

    /** Squares of the pieces of colour `by` that attack `sq`. */
    attackers(sq, by) {
      const out = [];
      for (const piece of this.pieces(by)) if (this.attacksFrom(piece.sq).includes(sq)) out.push(piece.sq);
      return out;
    }

    pieces(color) {
      const out = [];
      for (let sq = 0; sq < 120; sq++) {
        if (sq & 0x88) { sq += 7; continue; }
        const p = this.board[sq];
        if (p && (!color || p * color > 0)) out.push({ sq, type: Math.abs(p), color: p > 0 ? WHITE : BLACK });
      }
      return out;
    }

    material(color) {
      let total = 0;
      for (const p of this.pieces(color)) if (p.type !== KING) total += VALUE[p.type];
      return total;
    }

    hasPieces(color) {
      for (let sq = 0; sq < 120; sq++) {
        if (sq & 0x88) { sq += 7; continue; }
        const t = this.board[sq] * color;
        if (t > PAWN && t < KING) return true;
      }
      return false;
    }

    leastAttacker(sq, by) {
      const b = this.board;
      let s = sq - 16 * by - 1;
      if (!(s & 0x88) && b[s] === by) return s;
      s += 2;
      if (!(s & 0x88) && b[s] === by) return s;
      for (let i = 0; i < 8; i++) {
        s = sq + KNIGHT_STEPS[i];
        if (!(s & 0x88) && b[s] === by * KNIGHT) return s;
      }
      let rook = -1, queen = -1;
      for (const d of DIAGONALS) {
        for (s = sq + d; !(s & 0x88); s += d) {
          const p = b[s];
          if (!p) continue;
          if (p === by * BISHOP) return s;
          if (p === by * QUEEN) queen = s;
          break;
        }
      }
      for (const d of STRAIGHTS) {
        for (s = sq + d; !(s & 0x88); s += d) {
          const p = b[s];
          if (!p) continue;
          if (p === by * ROOK) rook = s;
          if (p === by * QUEEN) queen = s;
          break;
        }
      }
      if (rook >= 0) return rook;
      if (queen >= 0) return queen;
      for (const d of ALL_DIRS) {
        s = sq + d;
        if (!(s & 0x88) && b[s] === by * KING) return s;
      }
      return -1;
    }

    /** Static exchange evaluation: material won or lost by playing `m` and trading on its target. */
    see(m) {
      const from = fromOf(m), to = toOf(m);
      const b = this.board;
      const lifted = [];
      const lift = (sq) => { lifted.push(sq, b[sq]); b[sq] = 0; };
      let side = b[from] > 0 ? WHITE : BLACK;
      const gain = [b[to] ? VALUE[Math.abs(b[to])] : 0];
      let onSquare = VALUE[Math.abs(b[from])];
      if (flagsOf(m) & EN_PASSANT) { gain[0] = VALUE[PAWN]; lift(to - 16 * side); }
      if (promoOf(m)) { gain[0] += VALUE[promoOf(m)] - VALUE[PAWN]; onSquare = VALUE[promoOf(m)]; }
      lift(from);
      side = -side;
      let d = 0;
      for (;;) {
        const a = this.leastAttacker(to, side);
        if (a < 0) break;
        if (Math.abs(b[a]) === KING) {
          const king = b[a];
          b[a] = 0;
          const defended = this.leastAttacker(to, -side) >= 0;
          b[a] = king;
          if (defended) break;
        }
        d++;
        gain[d] = onSquare - gain[d - 1];
        onSquare = VALUE[Math.abs(b[a])];
        lift(a);
        side = -side;
      }
      while (d > 0) { gain[d - 1] = -Math.max(-gain[d - 1], gain[d]); d--; }
      for (let i = lifted.length - 2; i >= 0; i -= 2) b[lifted[i]] = lifted[i + 1];
      return gain[0];
    }

    // ------------------------------------------------------------ move generation
    generate(capturesOnly) {
      const moves = [];
      const us = this.turn;
      const b = this.board;
      const forward = 16 * us;
      const startRank = us === WHITE ? 1 : 6;
      const lastRank = us === WHITE ? 7 : 0;
      const promotions = (from, to, flags) => {
        for (let piece = QUEEN; piece >= KNIGHT; piece--) moves.push(encode(from, to, flags, piece));
      };
      for (let sq = 0; sq < 120; sq++) {
        if (sq & 0x88) { sq += 7; continue; }
        const type = b[sq] * us;
        if (type <= 0) continue;
        if (type === PAWN) {
          const one = sq + forward;
          const promoting = (one >> 4) === lastRank;
          if (!b[one]) {
            if (promoting) promotions(sq, one, 0);
            else if (!capturesOnly) {
              moves.push(encode(sq, one));
              if ((sq >> 4) === startRank && !b[one + forward]) moves.push(encode(sq, one + forward, DOUBLE));
            }
          }
          for (let dx = -1; dx <= 1; dx += 2) {
            const t = one + dx;
            if (t & 0x88) continue;
            if (b[t] * us < 0) {
              if (promoting) promotions(sq, t, CAPTURE);
              else moves.push(encode(sq, t, CAPTURE));
            } else if (t === this.ep) {
              moves.push(encode(sq, t, CAPTURE | EN_PASSANT));
            }
          }
          continue;
        }
        if (type === KNIGHT || type === KING) {
          const steps = type === KNIGHT ? KNIGHT_STEPS : ALL_DIRS;
          for (let i = 0; i < 8; i++) {
            const t = sq + steps[i];
            if (t & 0x88) continue;
            const target = b[t];
            if (!target) { if (!capturesOnly) moves.push(encode(sq, t)); }
            else if (target * us < 0) moves.push(encode(sq, t, CAPTURE));
          }
          if (type === KING && !capturesOnly) this._castles(moves, sq);
          continue;
        }
        const dirs = type === BISHOP ? DIAGONALS : type === ROOK ? STRAIGHTS : ALL_DIRS;
        for (let i = 0; i < dirs.length; i++) {
          const d = dirs[i];
          for (let t = sq + d; !(t & 0x88); t += d) {
            const target = b[t];
            if (!target) { if (!capturesOnly) moves.push(encode(sq, t)); continue; }
            if (target * us < 0) moves.push(encode(sq, t, CAPTURE));
            break;
          }
        }
      }
      return moves;
    }

    _castles(moves, sq) {
      const us = this.turn, them = -us, b = this.board;
      const home = us === WHITE ? 4 : 116;
      if (sq !== home) return;
      const kingSide = this.castling & (us === WHITE ? 1 : 4);
      const queenSide = this.castling & (us === WHITE ? 2 : 8);
      if ((!kingSide && !queenSide) || this.isAttacked(home, them)) return;
      if (kingSide && b[home + 3] === us * ROOK && !b[home + 1] && !b[home + 2] &&
          !this.isAttacked(home + 1, them) && !this.isAttacked(home + 2, them)) {
        moves.push(encode(home, home + 2, CASTLE_K));
      }
      if (queenSide && b[home - 4] === us * ROOK && !b[home - 1] && !b[home - 2] && !b[home - 3] &&
          !this.isAttacked(home - 1, them) && !this.isAttacked(home - 2, them)) {
        moves.push(encode(home, home - 2, CASTLE_Q));
      }
    }

    legalMoves() {
      const out = [];
      for (const m of this.generate()) {
        this.make(m);
        if (!this.inCheck(-this.turn)) out.push(m);
        this.unmake();
      }
      return out;
    }

    perft(depth) {
      if (depth === 0) return 1;
      let nodes = 0;
      for (const m of this.generate()) {
        this.make(m);
        if (!this.inCheck(-this.turn)) nodes += this.perft(depth - 1);
        this.unmake();
      }
      return nodes;
    }

    // ------------------------------------------------------------ game state
    /** True if the current position already occurred at least `times` times. */
    isRepetition(times) {
      let seen = 0;
      const limit = Math.max(0, this.stack.length - this.half);
      for (let i = this.stack.length - 2; i >= limit; i -= 2) {
        const u = this.stack[i];
        if (u.hashLo === this.hashLo && u.hashHi === this.hashHi && ++seen >= times) return true;
      }
      return false;
    }

    insufficientMaterial() {
      let knights = 0, bishops = 0, bishopColours = 0;
      for (let sq = 0; sq < 120; sq++) {
        if (sq & 0x88) { sq += 7; continue; }
        const type = Math.abs(this.board[sq]);
        if (type === PAWN || type === ROOK || type === QUEEN) return false;
        if (type === KNIGHT) knights++;
        else if (type === BISHOP) { bishops++; bishopColours |= ((sq >> 4) + (sq & 7)) % 2 ? 2 : 1; }
      }
      if (knights + bishops <= 1) return true;
      return knights === 0 && bishopColours !== 3;
    }

    status() {
      if (!this.legalMoves().length) {
        if (this.inCheck()) return { over: true, result: this.turn === WHITE ? '0-1' : '1-0', reason: 'checkmate' };
        return { over: true, result: '1/2-1/2', reason: 'stalemate' };
      }
      if (this.insufficientMaterial()) return { over: true, result: '1/2-1/2', reason: 'not enough material to mate' };
      if (this.half >= 100) return { over: true, result: '1/2-1/2', reason: 'fifty-move rule' };
      if (this.isRepetition(2)) return { over: true, result: '1/2-1/2', reason: 'threefold repetition' };
      return { over: false };
    }

    // ------------------------------------------------------------ notation
    fen() {
      const rows = [];
      for (let r = 7; r >= 0; r--) {
        let row = '', empty = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.board[r * 16 + f];
          if (!p) { empty++; continue; }
          if (empty) { row += empty; empty = 0; }
          const ch = 'pnbrqk'[Math.abs(p) - 1];
          row += p > 0 ? ch.toUpperCase() : ch;
        }
        rows.push(row + (empty || ''));
      }
      const rights = (this.castling & 1 ? 'K' : '') + (this.castling & 2 ? 'Q' : '') +
        (this.castling & 4 ? 'k' : '') + (this.castling & 8 ? 'q' : '');
      return rows.join('/') + ' ' + (this.turn === WHITE ? 'w' : 'b') + ' ' + (rights || '-') + ' ' +
        (this.ep >= 0 ? squareName(this.ep) : '-') + ' ' + this.half + ' ' + this.full;
    }

    /** Position identity without the move counters. */
    key() {
      return this.fen().split(' ').slice(0, 4).join(' ');
    }

    clone() {
      return new Position(this.fen());
    }

    san(m, legalList) {
      const from = fromOf(m), to = toOf(m), flags = flagsOf(m);
      const type = Math.abs(this.board[from]);
      let s;
      if (flags & CASTLE_K) s = 'O-O';
      else if (flags & CASTLE_Q) s = 'O-O-O';
      else if (type === PAWN) {
        s = (flags & CAPTURE ? FILES[from & 7] + 'x' : '') + squareName(to);
        if (promoOf(m)) s += '=' + LETTERS[promoOf(m)];
      } else {
        s = LETTERS[type];
        const legal = legalList || this.legalMoves();
        const rivals = legal.filter((o) => toOf(o) === to && fromOf(o) !== from && this.board[fromOf(o)] === this.board[from]);
        if (rivals.length) {
          if (!rivals.some((o) => fileOf(fromOf(o)) === fileOf(from))) s += FILES[from & 7];
          else if (!rivals.some((o) => rankOf(fromOf(o)) === rankOf(from))) s += (from >> 4) + 1;
          else s += squareName(from);
        }
        if (flags & CAPTURE) s += 'x';
        s += squareName(to);
      }
      this.make(m);
      if (this.inCheck()) s += this.legalMoves().length ? '+' : '#';
      this.unmake();
      return s;
    }

    /** Accepts SAN ("Nf3", "exd5", "O-O") or coordinates ("g1f3"). Returns a legal move or null. */
    parseMove(text) {
      const raw = String(text || '').trim();
      if (!raw) return null;
      const legal = this.legalMoves();
      const coords = raw.toLowerCase().match(/^([a-h][1-8])\s*[- ]?\s*([a-h][1-8])\s*=?\s*([nbrq])?$/);
      if (coords) {
        const found = legal.find((m) => squareName(fromOf(m)) === coords[1] && squareName(toOf(m)) === coords[2] &&
          (!promoOf(m) || 'nbrq'[promoOf(m) - 2] === (coords[3] || 'q')));
        if (found !== undefined) return found;
      }
      const clean = (s) => s.replace(/e\.p\./g, '').replace(/0/g, 'O').replace(/[+#!?=\s]/g, '');
      const wanted = clean(raw);
      const lower = wanted.toLowerCase();
      const noX = (s) => s.replace('x', '');
      const list = legal.map((m) => ({ m, s: clean(this.san(m, legal)) }));
      const tests = [
        (e) => e.s === wanted,
        (e) => noX(e.s) === noX(wanted),
        (e) => promoOf(e.m) === QUEEN && e.s.slice(0, -1) === wanted,
        (e) => e.s.toLowerCase() === lower,
        (e) => noX(e.s.toLowerCase()) === noX(lower),
        (e) => e.s.toLowerCase().replace(/[-x]/g, '') === lower.replace(/[-x]/g, ''),
      ];
      for (const test of tests) {
        const hits = list.filter(test);
        if (hits.length === 1) return hits[0].m;
        if (hits.length > 1) return null;
      }
      return null;
    }

    // ------------------------------------------------------------ evaluation
    /** Score in centipawns from the point of view of the side to move. */
    evaluate() {
      whitePawns.fill(0);
      blackPawns.fill(0);
      whiteLow.fill(8);
      blackHigh.fill(-1);
      const b = this.board;
      let count = 0, whiteBishops = 0, blackBishops = 0, pawnsW = 0, pawnsB = 0;
      for (let sq = 0; sq < 120; sq++) {
        if (sq & 0x88) { sq += 7; continue; }
        const p = b[sq];
        if (!p) continue;
        occupied[count++] = sq;
        if (p === PAWN) {
          whitePawns[sq & 7]++;
          pawnsW++;
          if ((sq >> 4) < whiteLow[sq & 7]) whiteLow[sq & 7] = sq >> 4;
        } else if (p === -PAWN) {
          blackPawns[sq & 7]++;
          pawnsB++;
          if ((sq >> 4) > blackHigh[sq & 7]) blackHigh[sq & 7] = sq >> 4;
        } else if (p === BISHOP) whiteBishops++;
        else if (p === -BISHOP) blackBishops++;
      }
      let mg = this.mg, eg = this.eg;
      if (whiteBishops >= 2) { mg += 30; eg += 45; }
      if (blackBishops >= 2) { mg -= 30; eg -= 45; }

      for (let i = 0; i < count; i++) {
        const sq = occupied[i];
        const p = b[sq];
        const color = p > 0 ? 1 : -1, type = p * color;
        const f = sq & 7, r = sq >> 4;
        const own = color > 0 ? whitePawns : blackPawns;
        const their = color > 0 ? blackPawns : whitePawns;
        if (type === PAWN) {
          if (own[f] > 1) { mg -= 8 * color; eg -= 14 * color; }
          if ((f === 0 || !own[f - 1]) && (f === 7 || !own[f + 1])) { mg -= 12 * color; eg -= 12 * color; }
          let passed = true;
          for (let g = Math.max(0, f - 1); g <= Math.min(7, f + 1); g++) {
            if (color > 0 ? blackHigh[g] > r : whiteLow[g] < r) { passed = false; break; }
          }
          if (passed) {
            const advance = color > 0 ? r : 7 - r;
            mg += color * PASSED_MG[advance];
            eg += color * PASSED_EG[advance];
          }
        } else if (type === KNIGHT) {
          let mobility = 0;
          for (let k = 0; k < 8; k++) {
            const t = sq + KNIGHT_STEPS[k];
            if (!(t & 0x88) && b[t] * color <= 0) mobility++;
          }
          mg += color * 4 * (mobility - 4);
          eg += color * 4 * (mobility - 4);
        } else if (type === KING) {
          if ((color > 0 ? r : 7 - r) <= 1) {
            for (let g = Math.max(0, f - 1); g <= Math.min(7, f + 1); g++) {
              const near = (r + color) * 16 + g, far = (r + 2 * color) * 16 + g;
              if (b[near] === color * PAWN) mg += color * 12;
              else if (!(far & 0x88) && b[far] === color * PAWN) mg += color * 5;
              else mg -= color * 10;
              if (!own[g]) mg -= color * 12;
            }
          }
        } else {
          const dirs = type === BISHOP ? DIAGONALS : type === ROOK ? STRAIGHTS : ALL_DIRS;
          let mobility = 0;
          for (let k = 0; k < dirs.length; k++) {
            const d = dirs[k];
            for (let t = sq + d; !(t & 0x88); t += d) {
              const q = b[t];
              if (!q) { mobility++; continue; }
              if (q * color < 0) mobility++;
              break;
            }
          }
          if (type === BISHOP) {
            mg += color * 4 * (mobility - 6);
            eg += color * 4 * (mobility - 6);
          } else if (type === ROOK) {
            mg += color * 2 * (mobility - 7);
            eg += color * 4 * (mobility - 7);
            if (!own[f]) { const bonus = their[f] ? 12 : 22; mg += color * bonus; eg += color * (bonus >> 1); }
            if ((color > 0 ? r : 7 - r) === 6) { mg += color * 12; eg += color * 20; }
          } else {
            mg += color * (mobility - 14);
            eg += color * 2 * (mobility - 14);
          }
        }
      }

      const phase = Math.min(this.phase, 24);
      let score = Math.trunc((mg * phase + eg * (24 - phase)) / 24);

      // "Mop up": with a big lead and no enemy pawns, drive their king to the edge.
      if (phase <= 10 && Math.abs(score) > 350) {
        const winner = score > 0 ? WHITE : BLACK;
        if ((winner === WHITE ? pawnsB : pawnsW) === 0) {
          const loserKing = this.kings[winner === WHITE ? 1 : 0];
          const winnerKing = this.kings[winner === WHITE ? 0 : 1];
          const centre = Math.abs((loserKing & 7) - 3.5) + Math.abs((loserKing >> 4) - 3.5);
          const apart = Math.abs((loserKing & 7) - (winnerKing & 7)) + Math.abs((loserKing >> 4) - (winnerKing >> 4));
          score += winner * Math.trunc(12 * centre + 6 * (14 - apart));
        }
      }
      return score * this.turn + 8;
    }
  }

  // ---------------------------------------------------------------- search
  const INF = 32000, MATE = 30000, MATE_BOUND = 29000, MAX_PLY = 64, TT_BITS = 18;

  class Searcher {
    constructor() {
      const n = 1 << TT_BITS;
      this.ttMask = n - 1;
      this.ttLo = new Int32Array(n);
      this.ttHi = new Int32Array(n);
      this.ttMove = new Int32Array(n);
      this.ttScore = new Int16Array(n);
      this.ttDepth = new Int8Array(n);
      this.ttFlag = new Uint8Array(n); // 0 empty, 1 exact, 2 lower bound, 3 upper bound
      this.pv = new Int32Array(MAX_PLY * MAX_PLY);
      this.pvLen = new Int32Array(MAX_PLY);
      this.killers = new Int32Array(MAX_PLY * 2);
      this.history = new Int32Array(13 * 128);
    }

    clear() {
      this.ttFlag.fill(0);
      this.history.fill(0);
      this.killers.fill(0);
    }

    _start(pos, timeMs) {
      this.pos = pos;
      this.nodes = 0;
      this.stopped = false;
      this.canStop = false;
      this.deadline = Date.now() + timeMs;
      this.history.fill(0);
      this.killers.fill(0);
    }

    _tick() {
      if ((++this.nodes & 1023) === 0 && this.canStop && Date.now() > this.deadline) this.stopped = true;
    }

    _line(ply) {
      const out = [];
      for (let i = ply; i < this.pvLen[ply]; i++) out.push(this.pv[ply * MAX_PLY + i]);
      return out;
    }

    _savePv(ply, m) {
      const row = ply * MAX_PLY, next = (ply + 1) * MAX_PLY;
      this.pv[row + ply] = m;
      const len = this.pvLen[ply + 1];
      for (let i = ply + 1; i < len; i++) this.pv[row + i] = this.pv[next + i];
      this.pvLen[ply] = Math.max(len, ply + 1);
    }

    _scores(moves, ttMove, ply) {
      const b = this.pos.board;
      const scores = new Array(moves.length);
      for (let i = 0; i < moves.length; i++) {
        const m = moves[i];
        const flags = flagsOf(m);
        if (m === ttMove) scores[i] = 10000000;
        else if (flags & CAPTURE) {
          const victim = Math.abs(b[toOf(m)]) || PAWN;
          scores[i] = 1000000 + victim * 100 - Math.abs(b[fromOf(m)]) + promoOf(m) * 1000;
        } else if (promoOf(m)) scores[i] = 900000 + promoOf(m);
        else if (m === this.killers[ply * 2]) scores[i] = 800000;
        else if (m === this.killers[ply * 2 + 1]) scores[i] = 700000;
        else scores[i] = this.history[(b[fromOf(m)] + 6) * 128 + toOf(m)];
      }
      return scores;
    }

    _pick(moves, scores, i) {
      let best = i;
      for (let j = i + 1; j < moves.length; j++) if (scores[j] > scores[best]) best = j;
      if (best !== i) {
        const m = moves[i]; moves[i] = moves[best]; moves[best] = m;
        const s = scores[i]; scores[i] = scores[best]; scores[best] = s;
      }
      return moves[i];
    }

    negamax(depth, alpha, beta, ply, allowNull) {
      this.pvLen[ply] = ply;
      if (this.stopped) return 0;
      this._tick();
      const pos = this.pos;
      if (ply > 0) {
        if (pos.half >= 100 || pos.isRepetition(1) || pos.insufficientMaterial()) return 0;
        alpha = Math.max(alpha, -MATE + ply);
        beta = Math.min(beta, MATE - ply - 1);
        if (alpha >= beta) return alpha;
      }
      if (ply >= MAX_PLY - 2) return pos.evaluate();
      const inCheck = pos.inCheck();
      if (inCheck && ply < 30) depth++;
      if (depth <= 0) return this.quiesce(alpha, beta, ply);

      const pvNode = beta - alpha > 1;
      const slot = pos.hashLo & this.ttMask;
      let ttMove = 0;
      if (this.ttFlag[slot] && this.ttLo[slot] === pos.hashLo && this.ttHi[slot] === pos.hashHi) {
        ttMove = this.ttMove[slot];
        if (ply > 0 && !pvNode && this.ttDepth[slot] >= depth) {
          let s = this.ttScore[slot];
          if (s > MATE_BOUND) s -= ply; else if (s < -MATE_BOUND) s += ply;
          const flag = this.ttFlag[slot];
          if (flag === 1 || (flag === 2 && s >= beta) || (flag === 3 && s <= alpha)) return s;
        }
      }

      if (allowNull && !pvNode && !inCheck && depth >= 3 && Math.abs(beta) < MATE_BOUND &&
          pos.hasPieces(pos.turn) && pos.evaluate() >= beta) {
        pos.makeNull();
        const s = -this.negamax(depth - 3, -beta, -beta + 1, ply + 1, false);
        pos.unmakeNull();
        if (this.stopped) return 0;
        if (s >= beta) return beta;
        this.pvLen[ply] = ply;
      }

      const moves = pos.generate();
      const scores = this._scores(moves, ttMove, ply);
      let legal = 0, best = -INF, bestMove = 0, flag = 3;
      for (let i = 0; i < moves.length; i++) {
        const m = this._pick(moves, scores, i);
        const piece = pos.board[fromOf(m)];
        pos.make(m);
        if (pos.inCheck(-pos.turn)) { pos.unmake(); continue; }
        legal++;
        const quiet = !(flagsOf(m) & CAPTURE) && !promoOf(m);
        let s;
        if (legal === 1) {
          s = -this.negamax(depth - 1, -beta, -alpha, ply + 1, true);
        } else {
          let reduction = 0;
          if (depth >= 3 && legal > 4 && quiet && !inCheck && !pos.inCheck()) reduction = legal > 14 ? 2 : 1;
          s = -this.negamax(depth - 1 - reduction, -alpha - 1, -alpha, ply + 1, true);
          if (s > alpha && (reduction || s < beta)) s = -this.negamax(depth - 1, -beta, -alpha, ply + 1, true);
        }
        pos.unmake();
        if (this.stopped) return 0;
        if (s > best) {
          best = s;
          bestMove = m;
          if (s > alpha) {
            alpha = s;
            flag = 1;
            this._savePv(ply, m);
            if (s >= beta) {
              flag = 2;
              if (quiet) {
                if (this.killers[ply * 2] !== m) {
                  this.killers[ply * 2 + 1] = this.killers[ply * 2];
                  this.killers[ply * 2] = m;
                }
                this.history[(piece + 6) * 128 + toOf(m)] += depth * depth;
              }
              break;
            }
          }
        }
      }
      if (!legal) return inCheck ? -MATE + ply : 0;

      let stored = best;
      if (stored > MATE_BOUND) stored += ply; else if (stored < -MATE_BOUND) stored -= ply;
      this.ttLo[slot] = pos.hashLo;
      this.ttHi[slot] = pos.hashHi;
      this.ttMove[slot] = bestMove;
      this.ttScore[slot] = stored;
      this.ttDepth[slot] = depth;
      this.ttFlag[slot] = flag;
      return best;
    }

    quiesce(alpha, beta, ply) {
      this.pvLen[ply] = ply;
      if (this.stopped) return 0;
      this._tick();
      const pos = this.pos;
      const stand = pos.evaluate();
      if (ply >= MAX_PLY - 2 || stand >= beta) return stand;
      if (stand > alpha) alpha = stand;
      let best = stand;
      const moves = pos.generate(true);
      const scores = this._scores(moves, 0, ply);
      for (let i = 0; i < moves.length; i++) {
        const m = this._pick(moves, scores, i);
        if (!promoOf(m)) {
          const victim = Math.abs(pos.board[toOf(m)]) || PAWN;
          if (stand + VALUE[victim] + 200 < alpha) continue;
          if (VALUE[Math.abs(pos.board[fromOf(m)])] > VALUE[victim] && pos.see(m) < 0) continue;
        }
        pos.make(m);
        if (pos.inCheck(-pos.turn)) { pos.unmake(); continue; }
        const s = -this.quiesce(-beta, -alpha, ply + 1);
        pos.unmake();
        if (this.stopped) return 0;
        if (s > best) {
          best = s;
          if (s > alpha) {
            alpha = s;
            this._savePv(ply, m);
            if (s >= beta) break;
          }
        }
      }
      return best;
    }

    /**
     * Iterative deepening search.
     * options: maxDepth, timeMs, only (move list to consider), exclude (move list to skip).
     * Returns { move, score, depth, pv } with score from the side to move.
     */
    search(pos, options) {
      const opt = options || {};
      const maxDepth = opt.maxDepth || 30;
      const timeMs = opt.timeMs === undefined ? 1000 : opt.timeMs;
      this._start(pos, timeMs);
      const started = Date.now();
      let rootMoves = pos.legalMoves();
      if (opt.only) rootMoves = rootMoves.filter((m) => opt.only.includes(m));
      if (opt.exclude) rootMoves = rootMoves.filter((m) => !opt.exclude.includes(m));
      if (!rootMoves.length) {
        return { move: 0, score: pos.inCheck() ? -MATE : 0, depth: 0, pv: [] };
      }
      const initial = this._scores(rootMoves, 0, 0);
      for (let i = 0; i < rootMoves.length; i++) this._pick(rootMoves, initial, i);

      let best = { move: rootMoves[0], score: 0, depth: 0, pv: [rootMoves[0]] };
      for (let depth = 1; depth <= maxDepth; depth++) {
        this.canStop = depth > 1;
        let alpha = -INF;
        let found = null;
        for (let i = 0; i < rootMoves.length; i++) {
          const m = rootMoves[i];
          pos.make(m);
          let s;
          if (i === 0) s = -this.negamax(depth - 1, -INF, INF, 1, true);
          else {
            s = -this.negamax(depth - 1, -alpha - 1, -alpha, 1, true);
            if (s > alpha && !this.stopped) s = -this.negamax(depth - 1, -INF, -alpha, 1, true);
          }
          pos.unmake();
          if (this.stopped) break;
          if (s > alpha) {
            alpha = s;
            found = { move: m, score: s, depth, pv: [m].concat(this._line(1)) };
          }
        }
        if (found) {
          best = found;
          rootMoves.splice(rootMoves.indexOf(found.move), 1);
          rootMoves.unshift(found.move);
        }
        if (this.stopped) break;
        if (Math.abs(best.score) > MATE_BOUND && depth >= MATE - Math.abs(best.score) + 1) break;
        if (rootMoves.length === 1 && !opt.only) break;
        if (Date.now() - started > timeMs * 0.55) break;
      }
      best.pv = this.extendLine(pos, best.pv, 8);
      return best;
    }

    /** Lengthen a principal variation using moves remembered in the hash table. */
    extendLine(pos, line, max) {
      const out = line.slice();
      let made = 0;
      for (const m of out) {
        if (!pos.legalMoves().includes(m)) break;
        pos.make(m);
        made++;
      }
      out.length = made;
      while (out.length < max) {
        const slot = pos.hashLo & this.ttMask;
        if (!this.ttFlag[slot] || this.ttLo[slot] !== pos.hashLo || this.ttHi[slot] !== pos.hashHi) break;
        const m = this.ttMove[slot];
        if (!m || pos.isRepetition(1) || !pos.legalMoves().includes(m)) break;
        pos.make(m);
        out.push(m);
        made++;
      }
      while (made-- > 0) pos.unmake();
      return out;
    }

    /** Full-width score for every legal move at a fixed depth (used for weaker playing levels). */
    scoreMoves(pos, depth) {
      this._start(pos, 3600000);
      return pos.legalMoves().map((move) => {
        pos.make(move);
        const score = -this.negamax(depth - 1, -INF, INF, 1, true);
        pos.unmake();
        return { move, score };
      });
    }
  }

  return {
    WHITE, BLACK, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING,
    FILES, LETTERS, NAMES, VALUE, START_FEN, MATE, MATE_BOUND,
    CAPTURE, EN_PASSANT, DOUBLE, CASTLE_K, CASTLE_Q,
    Position, Searcher,
    squareName, squareIndex, fileOf, rankOf, onBoard, encode,
    fromOf, toOf, promoOf, flagsOf, uciOf,
  };
}

if (typeof module !== 'undefined' && module.exports) module.exports = createChessEngine;
