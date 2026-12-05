/* puzzles.js: one clean position per tactical pattern, in learning order.
 * goal: 'win' (find the key move), 'mate1', 'mate2', 'defend'.
 * Every solution is checked against the engine by tests/test.js.
 */
const PUZZLES = [
  {
    id: 'free-piece', theme: 'Loose piece', goal: 'win',
    fen: '4k3/5ppp/8/3r4/8/8/5PBP/4K3 w - - 0 1', line: ['Bxd5'],
    why: 'The rook had no defender. Checking every capture every turn is the cheapest skill in chess.',
  },
  {
    id: 'mate-back-rank', theme: 'Mate in 1', goal: 'mate1',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', line: ['Rd8#'],
    why: 'Back-rank mate: the king is boxed in by its own pawns.',
  },
  {
    id: 'mate-f7', theme: 'Mate in 1', goal: 'mate1',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', line: ['Qxf7#'],
    why: 'f7 is only guarded by the king, and the bishop protects your queen.',
  },
  {
    id: 'mate-smothered', theme: 'Mate in 1', goal: 'mate1',
    fen: '6rk/6pp/8/6N1/8/8/6PP/6K1 w - - 0 1', line: ['Nf7#'],
    why: 'Smothered mate: the king is surrounded by its own pieces and a knight cannot be blocked.',
  },
  {
    id: 'mate-arabian', theme: 'Mate in 1', goal: 'mate1',
    fen: '7k/R7/5N2/8/8/8/8/6K1 w - - 0 1', line: ['Rh7#'],
    why: 'The Arabian mate: the knight protects the rook and covers the escape square.',
  },
  {
    id: 'mate-battery', theme: 'Mate in 1', goal: 'mate1',
    fen: 'r1bq1rk1/ppp2ppp/2n5/3p3Q/3P4/3B4/PPP2PPP/R3K2R w KQ - 0 1', line: ['Qxh7#'],
    why: 'Queen and bishop on one diagonal aimed at h7.',
  },
  {
    id: 'defend-f7', theme: 'Defence', goal: 'defend',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', line: ['g6'], also: ['Qe7', 'Qf6'],
    why: 'White wanted Qxf7 mate. First find the threat, then choose a move that stops it.',
  },
  {
    id: 'fork-knight-queen', theme: 'Fork', goal: 'win',
    fen: '6k1/3q1p1p/8/8/4N3/8/5PPP/6K1 w - - 0 1', line: ['Nf6+'],
    why: 'The knight checks the king and attacks the queen. The king must move, so the queen falls.',
  },
  {
    id: 'fork-pawn', theme: 'Fork', goal: 'win',
    fen: '4k3/8/2n1n3/8/2PPP3/8/8/4K3 w - - 0 1', line: ['d5'],
    why: 'A pawn fork: both knights are attacked and only one can get away.',
  },
  {
    id: 'fork-knight-rook', theme: 'Fork', goal: 'win',
    fen: 'r3k3/5ppp/8/3N4/8/8/5PPP/4K3 w - - 0 1', line: ['Nc7+'],
    why: 'King and rook stand a knight’s fork apart.',
  },
  {
    id: 'fork-queen', theme: 'Fork', goal: 'win',
    fen: '4k3/5ppp/8/r7/8/8/5PPP/3Q2K1 w - - 0 1', line: ['Qe1+'],
    why: 'One check on the e-file also looks down the diagonal at the rook.',
  },
  {
    id: 'pin-attack', theme: 'Pin', goal: 'win',
    fen: '4k3/1p3ppp/2n5/1B6/3P4/8/5PPP/4K3 w - - 0 1', line: ['d5'],
    why: 'The knight is pinned to the king, so attack it with something cheap. It cannot run.',
  },
  {
    id: 'pin-queen', theme: 'Pin', goal: 'win',
    fen: '4k3/4q3/8/8/8/8/3K1PPP/7R w - - 0 1', line: ['Re1'],
    why: 'The queen is pinned to its king; all it can do is trade itself for your rook.',
  },
  {
    id: 'skewer-bishop', theme: 'Skewer', goal: 'win',
    fen: '8/6q1/8/4k3/8/8/6PP/2B3K1 w - - 0 1', line: ['Bb2+'],
    why: 'A skewer is a pin in reverse: the king must step aside and expose the queen behind it.',
  },
  {
    id: 'skewer-rook', theme: 'Skewer', goal: 'win',
    fen: '4q3/8/4k3/8/8/8/6PP/R5K1 w - - 0 1', line: ['Re1+'],
    why: 'Check along the file: once the king moves, the queen behind it is hit.',
  },
  {
    id: 'discovered', theme: 'Discovered attack', goal: 'win',
    fen: '3qk3/5ppp/8/8/8/3B4/5PPP/3R2K1 w - - 0 1', line: ['Bb5+'],
    why: 'The bishop gets out of the way with check, and your rook is suddenly hitting the queen.',
  },
  {
    id: 'double-check', theme: 'Double check', goal: 'win',
    fen: '2q1k3/8/8/8/4N3/8/6PP/4R1K1 w - - 0 1', line: ['Nd6+'],
    why: 'Two checks at once: the king has to move, and the knight also attacks the queen.',
  },
  {
    id: 'remove-defender', theme: 'Remove the defender', goal: 'win',
    fen: '6k1/5ppp/5n2/3b2B1/8/2N5/5PPP/6K1 w - - 0 1', line: ['Bxf6'],
    why: 'The f6 knight was the only guard of the d5 bishop. Trade the guard first, then take the bishop.',
  },
  {
    id: 'underpromotion', theme: 'Promotion', goal: 'win',
    fen: '8/2q1P1k1/8/8/8/8/6PP/6K1 w - - 0 1', line: ['e8=N+'],
    why: 'Not always a queen! A new knight forks king and queen.',
  },
  {
    id: 'mate2-back-rank', theme: 'Mate in 2', goal: 'mate2',
    fen: '3r2k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1', line: ['Qe8+', 'Rxe8', 'Rxe8#'],
    why: 'Sacrifice the queen to drag the only defender away from the back rank.',
  },
  {
    id: 'mate2-smothered', theme: 'Mate in 2', goal: 'mate2',
    fen: '5r1k/6pp/7N/8/2Q5/8/6PP/6K1 w - - 0 1', line: ['Qg8+', 'Rxg8', 'Nf7#'],
    why: 'Philidor’s legacy: force their own rook to smother the king.',
  },
];

if (typeof module !== 'undefined' && module.exports) module.exports = PUZZLES;
