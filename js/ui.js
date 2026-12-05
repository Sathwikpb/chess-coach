/* ui.js: the page's own copy of the engine and book, plus shared helpers. */
const E = createChessEngine();
const Book = createOpeningBook(E);
const Words = createWords(PIECES);

const UI = (() => {
  const CLASSES = {
    book: { label: 'Standard', mark: '' },
    best: { label: 'Best', mark: '★' },
    excellent: { label: 'Excellent', mark: '!' },
    good: { label: 'Good', mark: '' },
    inaccuracy: { label: 'Inaccuracy', mark: '?!' },
    mistake: { label: 'Mistake', mark: '?' },
    blunder: { label: 'Blunder', mark: '??' },
  };

  const ADVICE = {
    'hung-piece': ['Leaving pieces loose', 'Before you let go of a piece, ask: after this move, can they take something for free?'],
    'removed-defender': ['Abandoning a defender', 'Before moving a piece, check what it is guarding.'],
    'ignored-threat': ['Missing their threats', 'Read their last move first: what does it attack now?'],
    'bad-trade': ['Unfavourable trades', 'Count before capturing: pawn 1, knight 3, bishop 3, rook 5, queen 9.'],
    'allowed-mate': ['Allowing checkmate', 'Look at every check they have, especially near your king.'],
    'allowed-fork': ['Walking into forks', 'Watch knight and queen jumps that hit two of your pieces.'],
    'allowed-pin': ['Walking into pins', 'Be careful when two valuable pieces share a line.'],
    'allowed-discovery': ['Missing discovered attacks', 'Look at the lines behind their pieces.'],
    'lost-material': ['Losing material in tactics', 'Calculate their best reply, not the one you hope for.'],
    'missed-mate': ['Missing checkmates', 'Look at every check, even the ones that look silly.'],
    'missed-capture': ['Missing free pieces', 'Scan every possible capture on every turn.'],
    'missed-fork': ['Missing forks', 'Look for one move that attacks two things.'],
    'missed-tactic': ['Missing tactics', 'Checks, captures, threats: calculate them before quiet moves.'],
    'early-queen': ['Early queen moves', 'Bring out knights and bishops before the queen.'],
    'moved-twice': ['Moving one piece repeatedly', 'In the opening, bring out a new piece each turn.'],
    'lost-castling': ['Losing the right to castle', 'Castle before moving your king or rooks.'],
    'weak-f-pawn': ['Weakening the king with the f-pawn', 'Leave the f-pawn at home early on.'],
    'knight-rim': ['Knights on the edge', 'Knights belong near the centre.'],
    'edge-pawn': ['Idle edge-pawn moves', 'Spend opening moves on the centre and development.'],
    positional: ['Drifting positionally', 'Improve your worst piece and keep fighting for the centre.'],
    stalemate: ['Giving stalemate', 'When winning, always leave their king a move until you can give check.'],
    repetition: ['Repeating a winning position', 'When you are ahead, find a move that makes progress.'],
  };

  const esc = (value) => String(value).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const shuffle = (list) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const winChance = (score) =>
    score > E.MATE_BOUND ? 1 : score < -E.MATE_BOUND ? 0 : 1 / (1 + Math.exp(-0.00368208 * score));

  function formatScore(score) {
    if (Math.abs(score) > E.MATE_BOUND) {
      return (score > 0 ? '+' : '-') + 'M' + Math.max(1, Math.ceil((E.MATE - Math.abs(score)) / 2));
    }
    return (score > 0 ? '+' : '') + (score / 100).toFixed(1);
  }

  function spokenMove(san) {
    const end = san.includes('#') ? ', checkmate' : san.includes('+') ? ', check' : '';
    if (san.startsWith('O-O-O')) return 'castles queen side' + end;
    if (san.startsWith('O-O')) return 'castles king side' + end;
    const names = { N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' };
    let text = san.replace(/[+#!?]/g, '');
    let promotion = '';
    const promo = text.match(/=([NBRQ])/);
    if (promo) {
      promotion = ', promotes to ' + names[promo[1]];
      text = text.replace(/=[NBRQ]/, '');
    }
    const piece = names[text[0]] || '';
    if (piece) text = text.slice(1);
    const capture = text.includes('x');
    text = text.replace('x', '');
    const target = text.slice(-2).split('').join(' ');
    const from = text.slice(0, -2);
    let words = piece ? piece + (from ? ' ' + from : '') : capture ? from + ' pawn' : '';
    words += capture ? ' takes ' : words ? ' to ' : '';
    return words + target + promotion + end;
  }

  // ---------------------------------------------------------------- moves in plain words
  const shorthand = () => !!Store.data.shorthand;
  /** One move in words, with the shorthand after it for those who asked for it. */
  const moveText = (san) => Words.move(san) + (shorthand() ? ' (' + String(san).replace(/[!?]/g, '') + ')' : '');
  /** A sentence from the coach or a lesson, with shorthand spelled out. */
  const prose = (sentence) => (shorthand() ? String(sentence) : Words.text(sentence));
  /** One move, or a line of play, as piece pictures. */
  const chip = (san, colour) => Words.chip(san, colour, shorthand());
  const chips = (moves, colour) => Words.line(moves, colour, shorthand());

  /** Read `text` aloud. The promise settles when the voice has finished (or never started). */
  function speak(text) {
    if (!('speechSynthesis' in window)) return Promise.resolve();
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(Words.text(text));
    utterance.lang = 'en-US';
    utterance.rate = 0.9;
    const finished = new Promise((resolve) => { utterance.onend = utterance.onerror = resolve; });
    window.speechSynthesis.speak(utterance);
    // some browsers never report the end, so give up after a generous time
    return Promise.race([finished, sleep(2000 + text.length * 110)]);
  }

  let audio = null;
  function tock(capture) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume(); // phones start it muted
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.value = capture ? 170 : 300;
      gain.gain.setValueAtTime(0.12, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.09);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + 0.1);
    } catch (error) { /* sound is optional */ }
  }

  const targetsFor = (pos, from) =>
    pos.legalMoves().filter((m) => E.squareName(E.fromOf(m)) === from).map((m) => E.squareName(E.toOf(m)));

  const ownPiece = (pos, square) => pos.board[E.squareIndex(square)] * pos.turn > 0;

  /** The legal move between two squares, asking which piece on promotion. */
  async function chooseMove(board, pos, from, to) {
    const matches = pos.legalMoves().filter((m) =>
      E.squareName(E.fromOf(m)) === from && E.squareName(E.toOf(m)) === to);
    if (!matches.length) return null;
    if (matches.length === 1) return matches[0];
    const letter = await board.askPromotion(pos.turn === E.WHITE ? 'w' : 'b');
    if (!letter) return null;
    return matches.find((m) => 'nbrq'[E.promoOf(m) - 2] === letter);
  }

  const squaresOf = (uci) => [uci.slice(0, 2), uci.slice(2, 4)];
  const arrow = (uci, kind) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4), kind: kind || 'good' });

  const checkSquare = (pos) => (pos.inCheck() ? E.squareName(pos.kings[pos.turn === E.WHITE ? 0 : 1]) : null);

  /** What the side to move in `pos` could do at once: checkmate, or win something. Or null.
   *  Taking back on the square where a capture was just made only counts for what it wins
   *  beyond that capture: a fair swap does not leave anything loose. */
  function danger(pos) {
    const last = pos.stack[pos.stack.length - 1];
    const swapped = last && last.captured ? E.VALUE[Math.abs(last.captured)] : 0;
    let worst = null, most = 50;
    for (const m of pos.legalMoves()) {
      pos.make(m);
      const mate = pos.inCheck() && !pos.legalMoves().length;
      pos.unmake();
      if (mate) return { move: m, mate: true };
      if (E.flagsOf(m) & E.CAPTURE) {
        const gain = pos.see(m) - (swapped && E.toOf(m) === E.toOf(last.m) ? swapped : 0);
        if (gain > most) { most = gain; worst = m; }
      }
    }
    if (worst === null) return null;
    return {
      move: worst, mate: false, square: E.squareName(E.toOf(worst)),
      victim: E.NAMES[Math.abs(pos.board[E.toOf(worst)])] || 'pawn', // en passant lands on an empty square
    };
  }

  return {
    CLASSES, ADVICE, esc, danger, sleep, shuffle, winChance, formatScore, spokenMove, speak, tock,
    targetsFor, ownPiece, chooseMove, squaresOf, arrow, checkSquare,
    shorthand, moveText, prose, chip, chips,
  };
})();
