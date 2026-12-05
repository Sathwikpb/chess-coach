/* words.js: chess shorthand ("Nxe5+") turned into everyday words and piece pictures,
 * so nothing in the app has to be decoded. Works in the browser and in Node (tests).
 * `pieces`: the SVG drawings, used for the little move pictures.
 */
function createWords(pieces) {
  'use strict';
  const NAMES = { P: 'pawn', N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' };

  // castle | piece move | pawn move, then a check or mate sign and any "!?" remarks
  const SAN = /^(?:(O-O-O|O-O)|([KQRBN])([a-h]?[1-8]?)(x?)([a-h][1-8])|(?:([a-h])x)?([a-h][1-8])(?:=([QRBN]))?)([+#]?)[!?]*$/;

  /** The parts of one move written in shorthand, or null if it is not one. */
  function parse(san) {
    const m = SAN.exec(String(san).trim().replace(/^0-0-0/, 'O-O-O').replace(/^0-0/, 'O-O'));
    if (!m) return null;
    const [, castle, piece, from, takes, to, pawnFrom, pawnTo, promo, end] = m;
    return {
      castle: castle ? (castle === 'O-O-O' ? 'queen' : 'king') : '',
      piece: castle ? 'K' : piece || 'P',
      from: (piece ? from : pawnFrom) || '',
      capture: !!(takes || pawnFrom),
      to: castle ? '' : to || pawnTo,
      promo: promo || '',
      check: end === '+',
      mate: end === '#',
    };
  }

  /** "knight takes e5", without the check or mate part. */
  function core(m) {
    if (m.castle) return 'castle on the ' + m.castle + '’s side';
    let subject = NAMES[m.piece];
    if (m.piece === 'P') subject = m.from ? m.from + '-pawn' : 'pawn';
    else if (m.from) subject += ' from ' + (/^\d$/.test(m.from) ? 'row ' : '') + m.from;
    return subject + (m.capture ? ' takes ' : ' to ') + m.to + (m.promo ? ', becoming a ' + NAMES[m.promo] : '');
  }

  /** One move in words: "knight to c6", "queen takes f7, checkmate". */
  function move(san) {
    const m = parse(san);
    return m ? core(m) + (m.mate ? ', checkmate' : m.check ? ', check' : '') : String(san);
  }

  // inside a sentence, so check and mate go in brackets
  const aside = (san) => {
    const m = parse(san);
    return m ? core(m) + (m.mate ? ' (mate)' : m.check ? ' (check)' : '') : san;
  };

  // ---------------------------------------------------------------- shorthand inside sentences
  // Only things that cannot be mistaken for a plain square such as "e4".
  const TOKEN = '(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|[a-h]x[a-h][1-8](?:=[QRBN])?|[a-h][18]=[QRBN])[+#]?';
  const ANY = '(?:' + TOKEN + '|[a-h][1-8](?![0-9a-z=])[+#]?)';
  // "1." "1..." "1…" "…" in front of a move
  const NUMBER = '(?:(?:\\d{1,3}\\s?)?(?:\\.\\.\\.|…)\\s?|\\d{1,3}\\.\\s?)';
  // a numbered move and whatever follows it: "1.e4 e5 2.Nf3"
  const RUN = new RegExp('(?<![A-Za-z0-9])' + NUMBER + ANY + '[!?]*(?:\\s+' + NUMBER + '?' + ANY + '[!?]*)*(?![A-Za-z0-9])', 'g');
  const LONE = new RegExp('(?<![A-Za-z0-9])' + TOKEN + '(?![A-Za-z0-9=])', 'g');
  const PATH = /(?<![A-Za-z0-9])(?:\.\.\.|…)?([KQRBN])([a-h][1-8])-([a-h][1-8])(?![A-Za-z0-9])/g; // "...Qe8-h5"
  const STRIP = new RegExp('^' + NUMBER);

  const capitalise = (words, whole, offset) =>
    (offset === 0 || /[.!?]\s+$/.test(whole.slice(0, offset)) ? words[0].toUpperCase() + words.slice(1) : words);

  /** A sentence with every piece of shorthand spelled out. */
  function text(sentence) {
    return String(sentence)
      .replace(PATH, (match, piece, from, to) => NAMES[piece] + ' from ' + from + ' to ' + to)
      .replace(RUN, (match, offset, whole) => {
        const words = match.split(/\s+/)
          .map((part) => part.replace(STRIP, '').replace(/[!?]+$/, ''))
          .filter(Boolean)
          .map(aside)
          .join(', ');
        // punctuation that belonged to the last move of the run
        const tail = /[!?]+$/.exec(match);
        return capitalise(words, whole, offset) + (tail ? tail[0] : '');
      })
      .replace(LONE, (match, offset, whole) => capitalise(aside(match), whole, offset));
  }

  // ---------------------------------------------------------------- pictures
  const escape = (value) => String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /** One move as a picture: the piece and where it goes. `colour` is 'w' or 'b'. */
  function chip(san, colour, shorthand) {
    const m = parse(san);
    if (!m) return '<span class="mc">' + escape(san) + '</span>';
    const side = colour === 'b' ? 'b' : 'w';
    const icon = (type) => '<i>' + (pieces[side + type] || NAMES[type]) + '</i>';
    let body = icon(m.piece);
    if (m.castle) body += m.castle === 'king' ? 'castle' : 'castle long';
    else body += (m.capture ? '<u>takes</u> ' : '') + m.to;
    if (m.promo) body += ' → ' + icon(m.promo);
    if (m.mate) body += ' <em>mate</em>';
    else if (m.check) body += ' <em>check</em>';
    return '<span class="mc" title="' + escape(move(san)) + '">' + body +
      (shorthand ? ' <small>' + escape(san) + '</small>' : '') + '</span>';
  }

  /**
   * A line of play such as "1.e4 e5 2.Nf3" (or "2...Nc6 3.Bc4") as pictures.
   * `colour` is who moves first when the line carries no move numbers.
   */
  function line(moves, colour, shorthand) {
    let next = colour === 'b' ? 'b' : 'w';
    return String(moves).split(/\s+/).filter(Boolean).map((part) => {
      const number = /^\d{1,3}(\.\.\.|…|\.)/.exec(part);
      const side = number ? (number[1] === '.' ? 'w' : 'b') : next;
      next = side === 'w' ? 'b' : 'w';
      return chip(number ? part.slice(number[0].length) : part, side, shorthand);
    }).join(' ');
  }

  return { parse, move, text, chip, line, NAMES };
}

if (typeof module !== 'undefined' && module.exports) module.exports = createWords;
