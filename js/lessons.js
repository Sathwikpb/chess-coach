/* lessons.js: the opening rules, told as a series of pictures.
 * moves: played from the start position; the last one is animated.
 * arrows: [from, to, kind] where kind is 'bad' (attacks) or 'road' (a line that opened).
 * marks: squares to light up. Checked against the engine by tests/test.js.
 */
const RULES_LESSON = [
  {
    title: 'Your three jobs',
    text: 'In the first ten moves: fight for these four middle squares, bring your pieces out, and get your king safe.',
    moves: '',
    marks: { d4: 'centre', e4: 'centre', d5: 'centre', e5: 'centre' },
  },
  {
    title: 'Job 1: put a pawn in the centre',
    text: 'One move takes space, controls d5 and f5, and opens a road for your bishop and your queen.',
    moves: 'e4',
    arrows: [['f1', 'a6', 'road'], ['d1', 'h5', 'road']],
    marks: { d5: 'control', f5: 'control' },
  },
  {
    title: 'Two centre pawns are even better',
    text: 'If they let you, add a second. Together the pawns control four squares their pieces cannot safely use.',
    moves: 'e4 a6 d4',
    marks: { c5: 'control', d5: 'control', e5: 'control', f5: 'control' },
  },
  {
    title: 'Job 2: knights towards the middle',
    text: 'From f3 a knight touches 8 squares.',
    moves: 'Nf3',
    marks: { d4: 'control', e5: 'control', g5: 'control', h4: 'control', h2: 'control', g1: 'control', e1: 'control', d2: 'control' },
  },
  {
    title: 'A knight on the edge is weak',
    text: 'From h3 the same knight touches only 4 squares. Keep knights near the centre.',
    moves: 'Nh3',
    marks: { g5: 'control', f4: 'control', f2: 'control', g1: 'control' },
  },
  {
    title: 'Bishops aim at weak squares',
    text: 'f7 is defended only by the black king (and f2 only by yours). A bishop pointed there causes trouble.',
    moves: 'e4 e5 Nf3 Nc6 Bc4',
    arrows: [['c4', 'f7', 'bad']],
  },
  {
    title: 'Job 3: castle',
    text: 'Your king hides behind three pawns and your rook comes towards the middle.',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O',
    marks: { f2: 'ok', g2: 'ok', h2: 'ok' },
  },
  {
    title: 'Why you must castle',
    text: 'Black’s king is still in the middle and the file in front of it is open. Your knight steps aside: the queen gives check, and the knight takes their queen next.',
    moves: 'e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Nf6 Nc6+',
    arrows: [['e2', 'e8', 'bad'], ['c6', 'd8', 'bad']],
  },
  {
    title: 'Do not bring the queen out early',
    text: 'Their queen came out. Your knight develops AND attacks it, so they waste a move running away.',
    moves: 'e4 d5 exd5 Qxd5 Nc3',
    arrows: [['c3', 'd5', 'bad']],
  },
  {
    title: 'Danger: the four-move checkmate',
    text: 'Their queen and bishop both aim at f7. If you ignore it, Qxf7 is checkmate. Always ask what their move threatens.',
    moves: 'e4 e5 Bc4 Nc6 Qh5',
    arrows: [['h5', 'f7', 'bad'], ['c4', 'f7', 'bad']],
    side: 'b',
  },
  {
    title: 'The answer: g6',
    text: 'The pawn blocks the queen’s path to f7 and attacks the queen at the same time.',
    moves: 'e4 e5 Bc4 Nc6 Qh5 g6',
    arrows: [['g6', 'h5', 'bad']],
    side: 'b',
  },
  {
    title: 'All jobs done',
    text: 'Centre pawn, knight out, bishop out, king safe. When you do not know a position, do these jobs in this order.',
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O',
    marks: { e4: 'ok', f3: 'ok', c4: 'ok', g1: 'ok' },
  },
];

if (typeof module !== 'undefined' && module.exports) module.exports = RULES_LESSON;
