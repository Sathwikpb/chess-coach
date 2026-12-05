/* coach.js: turns engine searches into teaching feedback.
 * Needs the engine (E) and the opening book. Runs inside the Web Worker and in Node.
 */
function createChessCoach(E, Book) {
  'use strict';

  const { PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, NAMES, VALUE, MATE, MATE_BOUND, FILES } = E;
  const searcher = new E.Searcher();
  const cache = new Map();

  // Playing strength of the computer opponent.
  const LEVELS = {
    1: { depth: 1, noise: 160, random: 0.22, book: 0.6 },
    2: { depth: 2, noise: 90, random: 0.1, book: 0.8 },
    3: { depth: 3, noise: 45, random: 0.03, book: 0.9 },
    4: { depth: 4, noise: 15, random: 0, book: 1 },
    5: { timeMs: 2000, noise: 0, random: 0, book: 1 },
  };

  // ---------------------------------------------------------------- small helpers
  const sqName = E.squareName;
  const colourIndex = (color) => (color === E.WHITE ? 0 : 1);
  const typeAt = (pos, s) => Math.abs(pos.board[s]);
  const pieceAt = (pos, s) => NAMES[typeAt(pos, s)];
  const isCapture = (m) => (E.flagsOf(m) & E.CAPTURE) !== 0;
  const isCastle = (m) => (E.flagsOf(m) & (E.CASTLE_K | E.CASTLE_Q)) !== 0;
  const victimSquare = (pos, m) => (E.flagsOf(m) & E.EN_PASSANT ? E.toOf(m) - 16 * pos.turn : E.toOf(m));
  const victimType = (pos, m) => (E.flagsOf(m) & E.EN_PASSANT ? PAWN : typeAt(pos, E.toOf(m)));
  const CENTRE = ['d4', 'e4', 'd5', 'e5'].map(E.squareIndex);
  const centreDistance = (s) => Math.abs((s & 7) - 3.5) + Math.abs((s >> 4) - 3.5);

  const joinWords = (parts) =>
    parts.length < 2 ? parts.join('') : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
  const sentence = (phrases) => {
    const text = joinWords(phrases);
    return text ? text[0].toUpperCase() + text.slice(1) + '.' : '';
  };
  const listPieces = (targets) =>
    joinWords(targets.slice().sort((a, b) => VALUE[b.type] - VALUE[a.type]).map((t) => NAMES[t.type] + ' on ' + sqName(t.sq)));

  function buildPosition(game) {
    const pos = new E.Position(game.fen || E.START_FEN);
    for (const text of game.moves || []) {
      const move = pos.parseMove(text);
      if (move === null) throw new Error('Illegal move in history: ' + text);
      pos.make(move);
    }
    return pos;
  }

  /** The same position with the other side to move, or null if that would be illegal. */
  function passTurn(pos) {
    if (pos.inCheck()) return null;
    const parts = pos.fen().split(' ');
    parts[1] = parts[1] === 'w' ? 'b' : 'w';
    parts[3] = '-';
    return new E.Position(parts.join(' '));
  }

  /** Captures by the side to move that come out ahead, best one per victim. */
  function winningCaptures(pos) {
    const best = new Map();
    for (const m of pos.legalMoves()) {
      if (!isCapture(m)) continue;
      const gain = pos.see(m);
      if (gain <= 0) continue;
      const square = victimSquare(pos, m);
      const previous = best.get(square);
      if (!previous || gain > previous.gain) {
        best.set(square, { move: m, gain, square, victim: victimType(pos, m), attacker: typeAt(pos, E.fromOf(m)) });
      }
    }
    return Array.from(best.values()).sort((a, b) => b.gain - a.gain);
  }

  /** Pieces of `color` that the other side could win if it were their move. */
  function threatened(pos, color) {
    const probe = pos.turn === color ? passTurn(pos) : pos;
    return probe ? winningCaptures(probe) : [];
  }

  function matingMoves(pos) {
    return pos.legalMoves().filter((m) => {
      pos.make(m);
      const mate = pos.inCheck() && pos.legalMoves().length === 0;
      pos.unmake();
      return mate;
    });
  }

  /** Can the side to move take (or at least trade off) the piece on `square`? */
  const canBeHit = (pos, square) =>
    pos.legalMoves().some((m) => E.toOf(m) === square && isCapture(m) && pos.see(m) >= -50);

  // ---------------------------------------------------------------- tactical patterns
  /** Targets forked by move `m`, or null. */
  function forkBy(pos, m) {
    pos.make(m);
    const square = E.toOf(m);
    const attacker = typeAt(pos, square);
    const enemy = pos.turn;
    const targets = [];
    for (const t of pos.attacksFrom(square)) {
      const type = pos.board[t] * enemy;
      if (type <= 0) continue;
      const defended = pos.isAttacked(t, enemy);
      if (type === KING || VALUE[type] > VALUE[attacker] + 50 || (!defended && type !== PAWN)) targets.push({ sq: t, type });
    }
    const result = targets.length >= 2 && !canBeHit(pos, square) ? targets : null;
    pos.unmake();
    return result;
  }

  /** Pin or skewer created by a long-range piece on its new square, or null. */
  function lineTacticBy(pos, m) {
    pos.make(m);
    const square = E.toOf(m);
    const attacker = typeAt(pos, square);
    const enemy = pos.turn;
    let result = null;
    if (attacker === BISHOP || attacker === ROOK || attacker === QUEEN) {
      const dirs = attacker === BISHOP ? [17, 15, -15, -17] : attacker === ROOK ? [16, 1, -1, -16]
        : [17, 16, 15, 1, -1, -15, -16, -17];
      for (let i = 0; i < dirs.length && !result; i++) {
        let first = -1;
        for (let t = square + dirs[i]; E.onBoard(t); t += dirs[i]) {
          const p = pos.board[t];
          if (!p) continue;
          if (p * enemy < 0) break;
          if (first < 0) { first = t; continue; }
          const a = typeAt(pos, first), b = Math.abs(p);
          if (a !== PAWN && b !== PAWN) {
            let kind = '';
            if (b === KING) kind = 'pin';
            else if (a === KING) kind = 'skewer';
            else if (VALUE[b] > VALUE[a] && VALUE[b] > VALUE[attacker]) kind = 'pin';
            else if (VALUE[a] > VALUE[b] && VALUE[a] > VALUE[attacker]) kind = 'skewer';
            if (kind) result = { kind, front: { sq: first, type: a }, back: { sq: t, type: b } };
          }
          break;
        }
      }
      if (result && canBeHit(pos, square)) result = null;
    }
    pos.unmake();
    return result;
  }

  const lineTacticText = (t, whose) =>
    t.kind === 'pin'
      ? 'pins ' + whose + ' ' + NAMES[t.front.type] + ' to ' + whose + ' ' + NAMES[t.back.type]
      : 'skewers ' + whose + ' ' + NAMES[t.front.type] + ', winning the ' + NAMES[t.back.type] + ' behind it';

  /** An attack uncovered by moving a piece out of the way, or null. */
  function discoveredBy(pos, m) {
    const color = pos.turn;
    const from = E.fromOf(m);
    const sliders = pos.pieces(color).filter((p) => p.sq !== from && (p.type === BISHOP || p.type === ROOK || p.type === QUEEN));
    const before = new Set();
    for (const s of sliders) for (const t of pos.attacksFrom(s.sq)) if (pos.board[t] * color < 0) before.add(s.sq + ':' + t);
    pos.make(m);
    let found = null;
    for (const s of sliders) {
      if (pos.board[s.sq] * color <= 0) continue;
      for (const t of pos.attacksFrom(s.sq)) {
        const type = pos.board[t] * -color;
        if (type <= 0 || before.has(s.sq + ':' + t)) continue;
        const worthIt = type === KING || VALUE[type] > VALUE[s.type] || (type > PAWN && !pos.isAttacked(t, -color));
        if (worthIt && (!found || VALUE[type] > VALUE[found.type])) found = { sq: t, type, by: s.sq };
      }
    }
    pos.unmake();
    return found;
  }

  // ---------------------------------------------------------------- notation and scores
  function lineText(pos, moves, max) {
    const parts = [];
    let made = 0;
    for (const m of moves.slice(0, max || 6)) {
      if (!pos.legalMoves().includes(m)) break;
      const white = pos.turn === E.WHITE;
      const number = pos.full;
      const san = pos.san(m);
      parts.push(white ? number + '.' + san : made === 0 ? number + '...' + san : san);
      pos.make(m);
      made++;
    }
    while (made-- > 0) pos.unmake();
    return parts.join(' ');
  }

  const materialLead = (pos, color) => pos.material(color) - pos.material(-color);

  /** Change in material balance for `color` if the line is played out. */
  function materialSwing(pos, moves, color, plies) {
    const start = materialLead(pos, color);
    let made = 0;
    for (const m of moves) {
      if (made >= plies && (!isCapture(m) || made >= plies + 4)) break;
      if (!pos.legalMoves().includes(m)) break;
      pos.make(m);
      made++;
    }
    let delta = materialLead(pos, color) - start;
    const pending = winningCaptures(pos)[0];
    if (pending) delta += (pos.turn === color ? 1 : -1) * pending.gain;
    while (made-- > 0) pos.unmake();
    return delta;
  }

  function materialWord(value) {
    const v = Math.abs(value);
    if (v >= 750) return 'a queen’s worth of material';
    if (v >= 430) return 'a rook’s worth of material';
    if (v >= 250) return 'a piece';
    if (v >= 150) return 'two pawns’ worth of material';
    return 'a pawn';
  }

  const mateIn = (score) => Math.ceil((MATE - Math.abs(score)) / 2);
  const clampScore = (score) => Math.max(-2000, Math.min(2000, score));
  const winChance = (score) =>
    score > MATE_BOUND ? 1 : score < -MATE_BOUND ? 0 : 1 / (1 + Math.exp(-0.00368208 * score));

  /** Grade a move from the mover's point of view. */
  function classify(bestScore, playedScore, isEngineMove, isBook) {
    if (isBook) return 'book';
    const loss = Math.max(0, clampScore(bestScore) - clampScore(playedScore));
    const drop = Math.max(0, winChance(bestScore) - winChance(playedScore));
    if (isEngineMove || loss <= 8) return 'best';
    if (playedScore < -MATE_BOUND && bestScore >= -MATE_BOUND) return 'blunder';
    if (bestScore > MATE_BOUND && playedScore <= MATE_BOUND) return playedScore > 500 ? 'inaccuracy' : 'blunder';
    if (bestScore > 900 && playedScore > 700) return loss > 300 ? 'inaccuracy' : 'good';
    if (bestScore < -900) return loss > 300 ? 'inaccuracy' : 'good';
    if (drop >= 0.2 || (loss >= 220 && playedScore < 500)) return 'blunder';
    if (drop >= 0.1 || (loss >= 120 && playedScore < 500)) return 'mistake';
    if (drop >= 0.05 || (loss >= 60 && playedScore < 400)) return 'inaccuracy';
    return loss >= 25 ? 'good' : 'excellent';
  }

  // ---------------------------------------------------------------- position features
  function undevelopedMinors(pos, color) {
    const rank = color === E.WHITE ? 0 : 7;
    const out = [];
    for (const [file, type] of [[1, KNIGHT], [6, KNIGHT], [2, BISHOP], [5, BISHOP]]) {
      if (pos.board[rank * 16 + file] === color * type) out.push(rank * 16 + file);
    }
    return out;
  }

  function gamePhase(pos) {
    let points = 0;
    for (const p of pos.pieces()) points += [0, 0, 3, 3, 5, 9, 0][p.type];
    if (points <= 20) return 'endgame';
    const stuck = undevelopedMinors(pos, E.WHITE).length + undevelopedMinors(pos, E.BLACK).length;
    return pos.full <= 10 && stuck >= 2 ? 'opening' : 'middlegame';
  }

  const pawnsOf = (pos, color) => pos.pieces(color).filter((p) => p.type === PAWN);
  const pawnsOnFile = (pos, color, file) => pawnsOf(pos, color).filter((p) => (p.sq & 7) === file).length;

  function isPassed(pos, square, color) {
    return !pawnsOf(pos, -color).some((p) =>
      Math.abs((p.sq & 7) - (square & 7)) <= 1 && ((p.sq >> 4) - (square >> 4)) * color > 0);
  }

  const isolatedPawns = (pos, color) => pawnsOf(pos, color).filter((p) => {
    const file = p.sq & 7;
    return !pawnsOnFile(pos, color, file - 1) && !pawnsOnFile(pos, color, file + 1);
  });

  function bishopMobility(pos, color) {
    let total = 0;
    for (const p of pos.pieces(color)) {
      if (p.type !== BISHOP) continue;
      total += pos.attacksFrom(p.sq).filter((t) => pos.board[t] * color <= 0).length;
    }
    return total;
  }

  function rooksConnected(pos, color) {
    const rooks = pos.pieces(color).filter((p) => p.type === ROOK);
    return rooks.length === 2 && pos.attacksFrom(rooks[0].sq).includes(rooks[1].sq);
  }

  // ---------------------------------------------------------------- explaining ideas
  /** Plain-language reasons why a move is useful, most important first. */
  function ideasFor(pos, m) {
    const color = pos.turn;
    const from = E.fromOf(m), to = E.toOf(m);
    const type = typeAt(pos, from);
    const phase = gamePhase(pos);
    const capture = isCapture(m);
    const victim = capture ? victimType(pos, m) : 0;
    const exchange = capture ? pos.see(m) : 0;
    const winnableBefore = new Set(winningCaptures(pos).map((c) => c.square));
    const dangerBefore = threatened(pos, color);
    const mobilityBefore = bishopMobility(pos, color);
    const connectedBefore = rooksConnected(pos, color);
    const fork = forkBy(pos, m);
    const lineTactic = fork ? null : lineTacticBy(pos, m);
    const discovered = discoveredBy(pos, m);
    const homeRank = color === E.WHITE ? 0 : 7;
    const ideas = [];

    pos.make(m);
    const givesCheck = pos.inCheck();
    if (givesCheck && pos.legalMoves().length === 0) {
      pos.unmake();
      return ['delivers checkmate'];
    }
    if (capture) {
      if (exchange >= VALUE[victim] - 20) ideas.push('wins the ' + NAMES[victim] + ' for nothing');
      else if (exchange > 50) ideas.push('wins material by taking the ' + NAMES[victim]);
      else if (exchange >= -50 && victim === type) ideas.push('trades ' + NAMES[type] + 's');
      else ideas.push('captures the ' + NAMES[victim]);
    }
    if (fork) ideas.push('forks the ' + listPieces(fork));
    if (lineTactic) ideas.push(lineTacticText(lineTactic, 'the'));
    if (discovered) ideas.push('uncovers an attack on the ' + NAMES[discovered.type]);
    if (E.promoOf(m)) ideas.push('promotes to a ' + NAMES[E.promoOf(m)]);

    const dangerAfter = new Set(winningCaptures(pos).map((c) => c.square));
    for (const d of dangerBefore) {
      if (d.square === from) {
        if (!dangerAfter.has(to)) ideas.push('moves your attacked ' + NAMES[d.victim] + ' to safety');
      } else if (!dangerAfter.has(d.square)) {
        ideas.push('protects your ' + NAMES[d.victim] + ' on ' + sqName(d.square));
        break;
      }
    }

    const probe = givesCheck ? null : passTurn(pos);
    if (probe) {
      if (matingMoves(probe).length) ideas.push('threatens checkmate');
      const fresh = winningCaptures(probe).filter((c) => !winnableBefore.has(c.square));
      if (fresh.length && !fork) ideas.push('attacks the ' + NAMES[fresh[0].victim] + ' on ' + sqName(fresh[0].square));
    }
    if (givesCheck) ideas.push('gives check');
    if (isCastle(m)) ideas.push('gets your king safe and brings a rook into play');
    if ((type === KNIGHT || type === BISHOP) && (from >> 4) === homeRank && (to >> 4) !== homeRank && phase !== 'endgame') {
      ideas.push('develops your ' + NAMES[type]);
    }
    if (type === PAWN && CENTRE.includes(to)) ideas.push('claims space in the centre');
    else if (phase === 'opening' && (type === KNIGHT || type === BISHOP)) {
      const watched = pos.attacksFrom(to).filter((s) => CENTRE.includes(s));
      if (watched.length) ideas.push('watches ' + joinWords(watched.map(sqName)) + ' in the centre');
    }
    if (type === ROOK && !pawnsOnFile(pos, color, to & 7)) {
      ideas.push('puts your rook on the ' + (pawnsOnFile(pos, -color, to & 7) ? 'half-open ' : 'open ') + FILES[to & 7] + '-file');
    }
    if (!connectedBefore && rooksConnected(pos, color)) ideas.push('connects your rooks');
    if (type === PAWN && phase !== 'opening' && isPassed(pos, to, color)) ideas.push('advances your passed pawn');
    if (type === PAWN && phase === 'opening' && bishopMobility(pos, color) > mobilityBefore) {
      ideas.push('opens a path for your bishop');
    }
    if (type === KING && phase === 'endgame' && centreDistance(to) < centreDistance(from)) {
      ideas.push('brings your king into the game');
    }
    pos.unmake();
    if (!ideas.length) ideas.push('improves your ' + NAMES[type]);
    return ideas;
  }

  /** Opening principles the move goes against. */
  function principleNotes(pos, m) {
    const notes = [];
    const add = (tag, text) => notes.push({ tag, text });
    const color = pos.turn;
    const from = E.fromOf(m), to = E.toOf(m);
    const type = typeAt(pos, from);
    const move = pos.full;
    const homeRank = color === E.WHITE ? 0 : 7;
    const stuck = undevelopedMinors(pos, color).length;
    const rights = pos.castling & (color === E.WHITE ? 3 : 12);
    const phase = gamePhase(pos);

    if (type === QUEEN && move <= 7 && !isCapture(m) && stuck >= 3) {
      add('early-queen', 'Your queen came out early. Your opponent gains time by attacking it. Knights and bishops first.');
    }
    if ((type === KNIGHT || type === BISHOP) && move <= 10 && !isCapture(m) && stuck >= 2 && (from >> 4) !== homeRank &&
        !threatened(pos, color).some((t) => t.square === from)) {
      add('moved-twice', 'You moved the same piece again while others are still at home. Try to bring out a new piece each turn.');
    }
    if (type === KING && !isCastle(m) && rights && phase !== 'endgame') {
      add('lost-castling', 'Your king moved, so you can no longer castle.');
    }
    const rookRight = { 0: 2, 7: 1, 112: 8, 119: 4 }[from];
    if (type === ROOK && move <= 12 && rookRight && (pos.castling & rookRight)) {
      add('lost-castling', 'Moving this rook gives up castling on that side.');
    }
    if (type === PAWN && (from & 7) === 5 && !isCapture(m) && move <= 15 && (to >> 4) === (color === E.WHITE ? 2 : 5)) {
      add('weak-f-pawn', 'Moving the f-pawn one step opens lines towards your own king.');
    }
    if (type === KNIGHT && !isCapture(m) && move <= 20 && ((to & 7) === 0 || (to & 7) === 7)) {
      add('knight-rim', 'A knight on the edge reaches few squares: "a knight on the rim is dim".');
    }
    if (type === PAWN && ((from & 7) === 0 || (from & 7) === 7) && !isCapture(m) && move <= 6) {
      add('edge-pawn', 'Edge-pawn moves rarely help early on. Centre, development and king safety come first.');
    }
    return notes;
  }

  // ---------------------------------------------------------------- analysis
  function baseline(pos, timeMs) {
    const key = pos.fen() + '|' + pos.stack.length;
    let entry = cache.get(key);
    if (!entry || entry.timeMs < timeMs) {
      entry = searcher.search(pos, { timeMs });
      entry.timeMs = timeMs;
      cache.set(key, entry);
      if (cache.size > 300) cache.delete(cache.keys().next().value);
    }
    return entry;
  }

  /** Concrete reasons a weak move is weak. */
  function findProblems(pos, m, base, played) {
    const reasons = [], tags = [];
    const add = (tag, text) => { tags.push(tag); reasons.push(text); };
    const color = pos.turn;
    const bestSan = pos.san(base.move);

    if (played.score < -MATE_BOUND && base.score >= -MATE_BOUND) {
      pos.make(m);
      const line = lineText(pos, played.pv.slice(1), 9);
      pos.unmake();
      add('allowed-mate', 'This allows checkmate in ' + mateIn(played.score) + (line ? ': ' + line : '') + '.');
      return { reasons, tags };
    }
    if (base.score > MATE_BOUND && played.score <= MATE_BOUND) {
      add('missed-mate', 'You had a forced checkmate in ' + mateIn(base.score) + ', starting with ' + bestSan + '.');
    }

    const from = E.fromOf(m), to = E.toOf(m);
    const movedType = typeAt(pos, from);
    const captured = isCapture(m) ? victimType(pos, m) : 0;
    const dangerBefore = threatened(pos, color);
    const guardedByMover = new Set(pos.attacksFrom(from));

    pos.make(m);
    const reply = played.pv[1];
    const legal = pos.legalMoves();
    if (!legal.length && !pos.inCheck()) {
      add('stalemate', 'This is stalemate: their king is not in check but has no legal move, so the game is only a draw.');
    } else if (pos.isRepetition(2) && base.score > 150) {
      add('repetition', 'This repeats the same position for the third time, which makes the game a draw.');
    }
    if (reply && legal.includes(reply)) {
      const replySan = pos.san(reply, legal);
      const exchange = isCapture(reply) ? pos.see(reply) : 0;
      let explained = false;
      if (exchange > 0) {
        const square = victimSquare(pos, reply);
        const victim = victimType(pos, reply);
        const attacker = typeAt(pos, E.fromOf(reply));
        explained = true;
        if (square === to) {
          if (captured && VALUE[captured] >= VALUE[victim] - 50) {
            explained = false;
          } else if (captured) {
            add('bad-trade', 'You take a ' + NAMES[captured] + ', but after ' + replySan + ' you lose your ' +
              NAMES[victim] + '. That trade favours your opponent.');
          } else {
            const why = !pos.isAttacked(square, color) ? 'nothing protects it there'
              : VALUE[attacker] < VALUE[victim] ? 'a ' + NAMES[attacker] + ' is worth less than your ' + NAMES[victim]
                : 'it is attacked more times than it is protected';
            add('hung-piece', 'You moved your ' + NAMES[victim] + ' to ' + sqName(square) + ', where ' + replySan +
              ' wins it: ' + why + '.');
          }
        } else if (dangerBefore.some((d) => d.square === square)) {
          add('ignored-threat', 'Your ' + NAMES[victim] + ' on ' + sqName(square) +
            ' was already under attack and this move did not deal with it: ' + replySan + ' wins it.');
        } else if (guardedByMover.has(square)) {
          add('removed-defender', 'Your ' + NAMES[movedType] + ' was guarding the ' + NAMES[victim] + ' on ' +
            sqName(square) + '. Once it left, ' + replySan + ' wins it.');
        } else {
          add('hung-piece', 'This leaves your ' + NAMES[victim] + ' on ' + sqName(square) + ' open to ' + replySan + '.');
        }
      }
      if (!explained) {
        const swing = materialSwing(pos, played.pv.slice(1), color, 5);
        if (swing <= -90) {
          const fork = forkBy(pos, reply);
          const pin = fork ? null : lineTacticBy(pos, reply);
          const discovered = fork || pin ? null : discoveredBy(pos, reply);
          if (fork) {
            add('allowed-fork', 'This allows ' + replySan + ', a fork that attacks your ' + listPieces(fork) + ' at once.');
          } else if (pin) {
            add('allowed-pin', 'This allows ' + replySan + ', which ' + lineTacticText(pin, 'your') + '.');
          } else if (discovered) {
            add('allowed-discovery', 'This allows ' + replySan + ', a discovered attack on your ' + NAMES[discovered.type] + '.');
          } else {
            add('lost-material', 'Your opponent can now win ' + materialWord(swing) + ': ' +
              lineText(pos, played.pv.slice(1), 6) + '.');
          }
        }
      }
    }
    pos.unmake();

    if (base.move !== m && !tags.includes('missed-mate')) {
      const better = base.move;
      const gain = isCapture(better) ? pos.see(better) : 0;
      if (gain >= 90 && !(isCapture(m) && pos.see(m) >= gain - 50)) {
        const victim = victimType(pos, better);
        const square = victimSquare(pos, better);
        add('missed-capture', gain >= VALUE[victim] - 20
          ? 'You could have taken the ' + NAMES[victim] + ' on ' + sqName(square) + ' for free with ' + bestSan + '.'
          : 'You could have won material on ' + sqName(square) + ' with ' + bestSan + '.');
      } else {
        const swing = materialSwing(pos, base.pv, color, 5);
        if (swing >= 90) {
          const fork = forkBy(pos, better);
          const pin = fork ? null : lineTacticBy(pos, better);
          if (fork) add('missed-fork', 'You missed a fork: ' + bestSan + ' attacks the ' + listPieces(fork) + ' at once.');
          else if (pin) add('missed-tactic', 'You missed a chance: ' + bestSan + ' ' + lineTacticText(pin, 'the') + '.');
          else if (swing >= 150) add('missed-tactic', bestSan + ' would have won material: ' + lineText(pos, base.pv, 6) + '.');
        }
      }
    }
    return { reasons, tags };
  }

  /** Full feedback for one move. */
  function analyzeMove({ game, move, timeMs = 700 }) {
    const pos = buildPosition(game);
    const m = pos.parseMove(move);
    if (m === null) throw new Error('Illegal move: ' + move);
    const color = pos.turn;
    const san = pos.san(m);
    const base = baseline(pos, timeMs);
    // A mate can be found at depth 1 or 2, so the played move still gets a proper look.
    const played = m === base.move ? base
      : searcher.search(pos, { only: [m], maxDepth: Math.max(8, base.depth), timeMs: timeMs * 2 });

    const bookMoves = Book.lookup(pos);
    const bookEntry = bookMoves.find((b) => b.uci === E.uciOf(m)) || null;
    const classification = classify(base.score, played.score, m === base.move, !!bookEntry);
    const loss = Math.max(0, clampScore(base.score) - clampScore(played.score));
    const drop = Math.max(0, winChance(base.score) - winChance(played.score));
    const accuracy = classification === 'book' ? 100
      : Math.max(0, Math.min(100, 103.1668 * Math.exp(-4.354 * drop) - 3.1669));
    const weak = classification === 'inaccuracy' || classification === 'mistake' || classification === 'blunder';

    let reasons = [], tags = [];
    if (weak) ({ reasons, tags } = findProblems(pos, m, base, played));
    const notes = classification === 'book' || classification === 'best' ? [] : principleNotes(pos, m);
    const praise = weak ? '' : sentence(ideasFor(pos, m).slice(0, 2));
    const best = {
      uci: E.uciOf(base.move),
      san: pos.san(base.move),
      idea: sentence(ideasFor(pos, base.move).slice(0, 2)),
      line: lineText(pos, base.pv, 6),
      pv: base.pv.slice(0, 8).map(E.uciOf),
    };

    pos.make(m);
    const replyLine = lineText(pos, played.pv.slice(1), 6);
    if (weak && !reasons.length) {
      tags.push('positional');
      const reply = played.pv[1];
      if (reply && pos.legalMoves().includes(reply)) {
        reasons.push('Your opponent’s best answer is ' + pos.san(reply) + ', which ' +
          joinWords(ideasFor(pos, reply).slice(0, 2)).replace(/\byour\b/g, 'their') + '.');
      }
    }
    pos.unmake();

    return {
      san,
      uci: E.uciOf(m),
      classification,
      loss,
      accuracy,
      evalBefore: base.score * color,
      evalAfter: played.score * color,
      depth: base.depth,
      best,
      isBest: m === base.move || classification === 'best',
      pv: played.pv.slice(0, 8).map(E.uciOf),
      replyLine,
      reasons,
      tags: tags.concat(notes.map((n) => n.tag)),
      notes: notes.map((n) => n.text),
      praise,
      book: bookEntry ? { note: bookEntry.note, opening: bookEntry.opening } : null,
      bookMoves: bookEntry ? [] : bookMoves.slice(0, 4).map((b) => b.san),
    };
  }

  /** What the opponent is threatening right now. */
  const threats = ({ game }) => ({ items: threatItems(buildPosition(game)) });

  /** What the side not to move is threatening against the side to move. */
  function threatItems(pos) {
    const color = pos.turn;
    const items = [];
    const push = (text, from, to) => {
      if (!items.some((i) => i.text === text)) items.push({ text, from: sqName(from), to: sqName(to) });
    };
    if (pos.inCheck()) {
      const king = pos.kings[colourIndex(color)];
      for (const a of pos.attackers(king, -color)) {
        push('You are in check from the ' + pieceAt(pos, a) + ' on ' + sqName(a) + '. Move the king, block, or capture it.', a, king);
      }
      return items;
    }
    const probe = passTurn(pos);
    for (const m of matingMoves(probe)) {
      push('They threaten checkmate with ' + probe.san(m) + '!', E.fromOf(m), E.toOf(m));
    }
    for (const c of winningCaptures(probe)) {
      push('Your ' + NAMES[c.victim] + ' on ' + sqName(c.square) + ' can be won by ' + probe.san(c.move) + '.',
        E.fromOf(c.move), E.toOf(c.move));
    }
    for (const m of probe.legalMoves()) {
      if (isCapture(m)) continue;
      const fork = forkBy(probe, m);
      if (fork && fork.some((t) => t.type >= ROOK) && fork.every((t) => t.type !== PAWN)) {
        push('Watch out for ' + probe.san(m) + ', which would fork your ' + listPieces(fork) + '.', E.fromOf(m), E.toOf(m));
      }
    }
    return items.slice(0, 5);
  }

  // ---------------------------------------------------------------- what can they play?
  const trapMoves = new Map(); // position key -> moves played there in the trap lessons
  for (const line of Book.traps) {
    for (const step of Book.steps(line)) {
      if (!trapMoves.has(step.key)) trapMoves.set(step.key, []);
      trapMoves.get(step.key).push(step.uci);
    }
  }

  /** The book's answer, when it is practically as good as the computer's: better to teach that one. */
  function standardAnswer(pos, best, timeMs) {
    const entry = Book.lookup(pos)[0];
    const move = entry ? pos.parseMove(entry.uci) : null;
    if (move === null || move === best.move || Math.abs(best.score) > MATE_BOUND) return null;
    const booked = searcher.search(pos, { only: [move], maxDepth: Math.max(4, best.depth), timeMs });
    return clampScore(best.score) - clampScore(booked.score) <= 50 ? booked : null;
  }

  /** Judge one move of the side to move by finding the best answer to it. Scores are the answerer's. */
  function answerTo(pos, m, timeMs) {
    const answerer = -pos.turn;
    const item = { uci: E.uciOf(m), san: pos.san(m), check: false, score: 0, swing: 0, answer: null, line: [], threats: [] };
    const before = materialLead(pos, answerer);
    pos.make(m);
    item.check = pos.inCheck();
    if (!pos.legalMoves().length) {
      item.score = item.check ? -MATE : 0;
      item.swing = materialLead(pos, answerer) - before;
    } else {
      const found = searcher.search(pos, { timeMs });
      const shown = standardAnswer(pos, found, timeMs) || found;
      item.score = found.score;
      item.swing = materialLead(pos, answerer) - before + materialSwing(pos, shown.pv, answerer, 4);
      item.answer = { uci: E.uciOf(shown.move), san: pos.san(shown.move), idea: sentence(ideasFor(pos, shown.move).slice(0, 2)) };
      item.line = shown.pv.slice(0, 5).map(E.uciOf);
      item.threats = threatItems(pos).slice(0, 2);
    }
    pos.unmake();
    return item;
  }

  /**
   * What the side to move may well play, each with the best answer to it.
   * `also`: moves that must be in the list. `only`: judge just that one move.
   * `loss` is what a move gives away compared with their best one.
   */
  function replies({ game, only, also = [], timeMs = 350, limit = 6 }) {
    const pos = buildPosition(game);
    const total = pos.legalMoves().length;
    if (!total) return { items: [] };
    const best = baseline(pos, timeMs * 2);
    const wanted = [];
    const want = (m) => { if (m !== null && wanted.length < limit && !wanted.includes(m)) wanted.push(m); };
    const known = Book.lookup(pos);

    if (only) {
      want(pos.parseMove(only));
    } else {
      for (const text of also) want(pos.parseMove(text));
      // traps start after move 1 (so a first move like 1.f3 is not offered as normal play)
      if (pos.full > 1) for (const uci of trapMoves.get(pos.key()) || []) want(pos.parseMove(uci));
      for (const entry of known.slice(0, 3)) want(pos.parseMove(entry.uci));
      // then the computer's own favourites, as long as they are nearly as good as its best
      want(best.move);
      const used = [best.move];
      while (used.length < Math.min(3, total) && wanted.length < limit) {
        const next = searcher.search(pos, { exclude: used, maxDepth: Math.max(4, best.depth - 1), timeMs });
        if (!next.move) break;
        used.push(next.move);
        if (clampScore(best.score) - clampScore(next.score) <= 80) want(next.move);
      }
    }

    const items = wanted.map((m) => answerTo(pos, m, timeMs));
    // their best move, measured the same way as the others
    const top = items.find((item) => item.uci === E.uciOf(best.move)) || answerTo(pos, best.move, timeMs);
    for (const item of items) {
      item.book = known.some((entry) => entry.uci === item.uci);
      item.loss = Math.max(0, clampScore(item.score) - clampScore(top.score));
    }
    return { items };
  }

  /** Squares for the "spot the danger" drill. */
  function scan({ game }) {
    const pos = buildPosition(game);
    const color = pos.turn;
    const mine = pos.inCheck()
      ? [sqName(pos.kings[colourIndex(color)])]
      : threatened(pos, color).map((c) => sqName(c.square));
    const theirs = winningCaptures(pos).map((c) => sqName(c.square));
    return { mine, theirs };
  }

  /** Longer-term ideas for the side to move. */
  function plans(pos) {
    const color = pos.turn, enemy = -color;
    const out = [];
    const phase = gamePhase(pos);
    const rights = pos.castling & (color === E.WHITE ? 3 : 12);

    if (phase === 'opening') {
      const stuck = undevelopedMinors(pos, color);
      if (stuck.length) out.push('Develop your ' + joinWords(stuck.map((s) => pieceAt(pos, s) + ' on ' + sqName(s))) + '.');
      const centre = color === E.WHITE ? ['d4', 'e4'] : ['d5', 'e5'];
      if (!centre.some((n) => pos.board[E.squareIndex(n)] === color * PAWN)) {
        out.push('Fight for the centre with a pawn on ' + centre[0] + ' or ' + centre[1] + '.');
      }
      if (rights) out.push('Castle early to keep your king safe.');
      out.push('Once the pieces are out, connect your rooks and put them on central files.');
    } else if (phase === 'middlegame') {
      if (rights) out.push('Your king is still in the centre: think about castling.');
      const open = [], half = [];
      for (let f = 0; f < 8; f++) {
        if (!pawnsOnFile(pos, color, f)) (pawnsOnFile(pos, enemy, f) ? half : open).push(FILES[f]);
      }
      const files = (list) => (list.length === 1 ? list[0] + '-file' : joinWords(list.map((f) => f + '-')) + 'files');
      if (pos.pieces(color).some((p) => p.type === ROOK)) {
        if (open.length) out.push('Put a rook on the open ' + files(open) + '.');
        else if (half.length) out.push('Your rooks can press down the half-open ' + files(half) + '.');
      }
      const weak = isolatedPawns(pos, enemy)[0];
      if (weak) out.push('Target the isolated pawn on ' + sqName(weak.sq) + ': no other pawn can defend it.');
      let worst = null;
      for (const p of pos.pieces(color)) {
        if (p.type !== KNIGHT && p.type !== BISHOP && p.type !== ROOK) continue;
        const squares = pos.attacksFrom(p.sq).filter((t) => pos.board[t] * color <= 0).length;
        if (!worst || squares < worst.squares) worst = { piece: p, squares };
      }
      if (worst && worst.squares <= 3) {
        out.push('Improve your worst piece: the ' + NAMES[worst.piece.type] + ' on ' + sqName(worst.piece.sq) +
          ' has only ' + worst.squares + ' square' + (worst.squares === 1 ? '' : 's') + '.');
      }
    } else {
      out.push('In the endgame the king is a fighting piece: bring it towards the centre.');
      const mine = pawnsOf(pos, color).filter((p) => isPassed(pos, p.sq, color));
      const theirs = pawnsOf(pos, enemy).filter((p) => isPassed(pos, p.sq, enemy));
      if (mine.length) out.push('Push your passed pawn on ' + joinWords(mine.map((p) => sqName(p.sq))) + ', with support.');
      if (theirs.length) out.push('Stop their passed pawn on ' + joinWords(theirs.map((p) => sqName(p.sq))) + '.');
      if (!mine.length && pawnsOf(pos, color).length) out.push('Try to create a passed pawn where you have more pawns.');
      if (!pawnsOf(pos, color).length && !pawnsOf(pos, enemy).length) {
        out.push('To mate a lone king, drive it to the edge and bring your own king close.');
      }
    }
    const lead = materialLead(pos, color);
    if (lead >= 250) out.push('You are ahead in material: trade pieces (not pawns) and keep it simple.');
    else if (lead <= -250) out.push('You are behind: avoid trades and look for threats and tricks.');
    return out.slice(0, 5);
  }

  /** Candidate moves, forcing moves and plans: "what can I do here?" */
  function options({ game, timeMs = 600 }) {
    const pos = buildPosition(game);
    const first = baseline(pos, timeMs);
    const results = [first];
    const used = [first.move];
    const total = pos.legalMoves().length;
    while (results.length < 3 && used.length < total) {
      const next = searcher.search(pos, { exclude: used, maxDepth: Math.max(8, first.depth), timeMs });
      if (!next.move) break;
      results.push(next);
      used.push(next.move);
    }
    const candidates = results
      .filter((r) => r.move && clampScore(first.score) - clampScore(r.score) <= 120)
      .map((r) => ({
        san: pos.san(r.move),
        uci: E.uciOf(r.move),
        idea: sentence(ideasFor(pos, r.move).slice(0, 2)),
        line: lineText(pos, r.pv, 5),
        score: r.score * pos.turn,
      }));
    const legal = pos.legalMoves();
    const checks = [], captures = [];
    for (const m of legal) {
      pos.make(m);
      const check = pos.inCheck();
      pos.unmake();
      if (check) checks.push(pos.san(m, legal));
      if (isCapture(m)) captures.push({ san: pos.san(m, legal), safe: pos.see(m) >= 0 });
    }
    return { candidates, checks, captures, plans: plans(pos), book: Book.lookup(pos), phase: gamePhase(pos) };
  }

  /** Three levels of help, revealed one at a time. */
  function hint({ game, timeMs = 700 }) {
    const pos = buildPosition(game);
    const base = baseline(pos, timeMs);
    // In known opening positions, teach the standard move rather than the computer's own taste.
    const book = Book.lookup(pos);
    const standard = book.length && base.score < MATE_BOUND ? pos.parseMove(book[0].uci) : null;
    const m = standard !== null ? standard : base.move;
    const color = pos.turn;
    const from = E.fromOf(m);
    let nudge;
    if (standard !== null) nudge = 'This is a known opening position. Think: centre, development, king safety.';
    else if (base.score > MATE_BOUND) nudge = 'There is a forced checkmate. Look at every check.';
    else if (pos.inCheck()) nudge = 'You are in check. Compare all the ways out: move the king, block, or capture.';
    else if (isCapture(m) && pos.see(m) > 0) nudge = 'Something can be won. Look at every capture.';
    else if (threatened(pos, color).some((t) => t.victim > PAWN)) nudge = 'One of your pieces is in danger. Find it first.';
    else if (forkBy(pos, m)) nudge = 'Look for a single move that attacks two things at once.';
    else if (gamePhase(pos) === 'opening') nudge = 'Think about development, the centre and king safety.';
    else nudge = 'No quick tactic here. Find your least active piece and give it a better job.';
    const san = pos.san(m);
    const why = (standard !== null && book[0].note) || sentence(ideasFor(pos, m).slice(0, 2));
    const also = standard !== null ? book.slice(1, 4).map((b) => b.san) : [];
    return {
      nudge,
      piece: 'Think about your ' + pieceAt(pos, from) + ' on ' + sqName(from) + '.',
      move: san + ': ' + why + (also.length ? ' Also standard: ' + also.join(', ') + '.' : ''),
      san,
      why,
      also,
      from: sqName(from),
      to: sqName(E.toOf(m)),
      uci: E.uciOf(m),
    };
  }

  function computerMove({ game, level = 2, opening = '' }) {
    const pos = buildPosition(game);
    const legal = pos.legalMoves();
    if (!legal.length) return null;
    const config = LEVELS[level] || LEVELS[2];
    const answer = (m, source) => ({ uci: E.uciOf(m), san: pos.san(m, legal), source });

    const line = opening ? Book.lineById(opening) : null;
    if (line && !game.fen) {
      const steps = Book.steps(line);
      const ply = game.moves.length;
      if (ply < steps.length && steps.slice(0, ply).every((s, i) => s.uci === game.moves[i])) {
        const m = pos.parseMove(steps[ply].uci);
        if (m !== null) return answer(m, 'book');
      }
    }
    const book = Book.lookup(pos);
    if (book.length && Math.random() < config.book) {
      let pick = Math.random() * book.reduce((sum, b) => sum + b.weight, 0);
      for (const entry of book) {
        pick -= entry.weight;
        if (pick <= 0) {
          const m = pos.parseMove(entry.uci);
          if (m !== null) return answer(m, 'book');
        }
      }
    }
    if (config.random && Math.random() < config.random) {
      return answer(legal[Math.floor(Math.random() * legal.length)], 'random');
    }
    if (config.noise) {
      let choice = legal[0], top = -Infinity;
      for (const scored of searcher.scoreMoves(pos, config.depth)) {
        const value = scored.score + (Math.random() * 2 - 1) * config.noise;
        if (value > top) { top = value; choice = scored.move; }
      }
      return answer(choice, 'search');
    }
    return answer(searcher.search(pos, { timeMs: config.timeMs }).move, 'search');
  }

  /** What the other side took on `square` with the move just played. */
  function justTaken(game, square) {
    const moves = game.moves || [];
    if (!moves.length) return 0;
    const before = buildPosition({ fen: game.fen, moves: moves.slice(0, -1) });
    const last = before.parseMove(moves[moves.length - 1]);
    return isCapture(last) && E.toOf(last) === square ? VALUE[victimType(before, last)] : 0;
  }

  /** A tactic waiting for the side to move, if there really is one. For learning to spot them. */
  function tricks({ game, timeMs = 700 }) {
    const pos = buildPosition(game);
    if (!pos.legalMoves().length) return null;
    const color = pos.turn;
    const found = (kind, m, line, explain) => ({
      kind, uci: E.uciOf(m), san: pos.san(m), from: sqName(E.fromOf(m)), to: sqName(E.toOf(m)),
      line: line.map(E.uciOf), explain,
    });
    const mate = matingMoves(pos)[0];
    if (mate !== undefined) return found('mate', mate, [mate], 'It is checkmate: their king has no way out.');

    const base = baseline(pos, timeMs);
    const m = base.move;
    if (base.score > MATE_BOUND) {
      return mateIn(base.score) === 2
        ? found('mate2', m, base.pv.slice(0, 3), 'It forces checkmate on your next move: ' + lineText(pos, base.pv, 3) + '.') : null;
    }
    // Taking back what was just taken is no trick: only what goes beyond that counts.
    const owed = justTaken(game, E.toOf(m));
    const swing = materialSwing(pos, base.pv, color, 5) - owed;
    if (swing < 150) return null;
    const line = base.pv.slice(0, 5);
    if (isCapture(m) && pos.see(m) - owed >= 200) {
      const square = victimSquare(pos, m);
      return found('free', m, line, 'Their ' + NAMES[victimType(pos, m)] + ' on ' + sqName(square) +
        (pos.isAttacked(square, -color) ? ' can be taken and you come out well ahead.' : ' has nothing protecting it.'));
    }
    const fork = forkBy(pos, m);
    if (fork) return found('fork', m, line, 'It attacks their ' + listPieces(fork) + ' at once.');
    const through = lineTacticBy(pos, m);
    if (through) return found(through.kind, m, line, 'It ' + lineTacticText(through, 'their') + '.');
    const uncovered = discoveredBy(pos, m);
    if (uncovered) {
      return found('discovered', m, line, 'Moving out of the way lets another of your pieces hit their ' +
        NAMES[uncovered.type] + '.');
    }
    pos.make(m);
    const check = pos.inCheck();
    pos.unmake();
    return swing >= 250 && (check || isCapture(m))
      ? found('combo', m, line, 'It wins material. The line goes ' + lineText(pos, base.pv, 5) + '.') : null;
  }

  /** Think about the position while the player is thinking. */
  function prepare({ game, timeMs = 700 }) {
    const pos = buildPosition(game);
    if (!pos.legalMoves().length) return { score: 0, depth: 0 };
    const base = baseline(pos, timeMs);
    return { score: base.score * pos.turn, depth: base.depth };
  }

  return {
    LEVELS, analyzeMove, threats, scan, options, hint, computerMove, prepare, replies, tricks,
    // exposed for tests
    buildPosition, forkBy, lineTacticBy, discoveredBy, ideasFor, classify,
  };
}

if (typeof module !== 'undefined' && module.exports) module.exports = createChessCoach;
