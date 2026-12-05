/* course.js: the lessons, from "what is a square" to sacrifices, each learnt by doing.
 * Checked move by move against the engine by tests/test.js.
 *
 * Steps:
 *   say      read, look at the board, press Next
 *   tap      tap every square listed in `squares`
 *   move     make the move; `line` alternates your moves and the computer's answers
 *            `also` lists other first moves that count; `accept` counts any move of a kind
 *   collect  one piece gathers the stars
 *   pawnrace pawns only, first to the far side wins, against the computer
 *   game     play the computer from `fen` until the goal is met
 *   play     a real game on the Play screen with a mission
 * `arrows` is a list like "e2e4 d8g5:bad"; `marks` like "d4:centre f7:bad".
 * `raw` keeps chess shorthand in a step's text instead of spelling it out.
 */
const COURSE = (() => {
  const EMPTY = '8/8/8/8/8/8/8/8 w - - 0 1';
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const CENTRE = 'd4:centre e4:centre d5:centre e5:centre';

  const say = (text, fen, extra) => Object.assign({ type: 'say', text, fen: fen || START }, extra);
  const tap = (text, squares, fen, extra) => Object.assign({ type: 'tap', text, squares, fen: fen || EMPTY }, extra);
  const move = (text, fen, line, extra) => Object.assign({ type: 'move', text, fen, line }, extra);
  const collect = (text, piece, from, stars, extra) => Object.assign({ type: 'collect', text, piece, from, stars }, extra);
  const game = (text, fen, goal, extra) => Object.assign({ type: 'game', text, fen, goal, you: 'w', level: 2 }, extra);
  const play = (text, setup, mission) => ({ type: 'play', text, setup, mission });

  return [
    {
      id: 'basics', title: 'The board and the pieces',
      lessons: [
        {
          id: 'board', title: 'The board', blurb: 'Every square has a name',
          steps: [
            say('A chess board has 64 squares. Columns are lettered a to h, rows are numbered 1 to 8. White starts at the bottom, on rows 1 and 2.'),
            say('Every square has a name: the column letter, then the row number. The marked square is e4: column e, row 4.', EMPTY, { marks: 'e4:goal' }),
            tap('Tap the square d5.', 'd5'),
            tap('Now tap f7. You will meet this square a lot.', 'f7'),
            tap('Tap all four middle squares: d4, e4, d5 and e5.', 'd4 e4 d5 e5'),
            say('Those four are the centre. Whoever controls the centre usually controls the game.', START, { marks: CENTRE }),
            say('The start: pawns in front; rooks in the corners, then knights, then bishops. The queen stands on her own colour (white queen on a light square), the king beside her.', START, { marks: 'd1:goal e1:goal' }),
          ],
        },
        {
          id: 'pawn', title: 'The pawn', blurb: 'Straight ahead, captures sideways',
          steps: [
            say('A pawn goes straight forward one square. On its very first move it may go two.', '4k3/8/8/8/8/8/4P3/4K3', { arrows: 'e2e3 e2e4' }),
            tap('Tap every square this pawn can move to.', 'e3 e4', '4k3/8/8/8/8/8/4P3/4K3', { marks: 'e2:pick' }),
            move('A pawn captures one square diagonally forward, never straight ahead. Take the black knight with your pawn.',
              '4k3/8/8/3n4/4P3/8/8/4K3 w - - 0 1', ['exd5'], { after: 'Pawns walk straight and capture diagonally.' }),
            { type: 'pawnrace', text: 'Pawn race! Get any one of your pawns to the far side first. The computer plays black.', white: 'c2 d2 e2 f2', black: 'c7 d7 e7 f7' },
          ],
        },
        {
          id: 'rook', title: 'The rook', blurb: 'Straight lines',
          steps: [
            say('The rook moves in straight lines, as far as it likes: up, down, left or right. It cannot jump over anything.', '8/8/8/8/3R4/8/8/8', { arrows: 'd4d8 d4d1 d4a4 d4h4' }),
            tap('Tap every square this rook can go to. Your own pawn is in its way upwards.', 'a2 b1 c1 d1 e1 f1 g1 h1', '8/8/8/8/8/P7/8/R7', { marks: 'a1:pick' }),
            collect('Collect every star with your rook.', 'wR', 'a1', 'a6 f6 f2 c2 c8'),
          ],
        },
        {
          id: 'bishop', title: 'The bishop', blurb: 'Diagonals only',
          steps: [
            say('The bishop moves diagonally, as far as it likes. A bishop that starts on a dark square stays on dark squares for the whole game.', '8/8/8/8/3B4/8/8/8', { arrows: 'd4a7 d4h8 d4a1 d4g1' }),
            tap('Tap every square this bishop can go to.', 'b5 a6 d5 b3 a2 d3 e2 f1', '8/8/4P3/8/2B5/8/8/8', { marks: 'c4:pick' }),
            collect('Collect every star with your bishop.', 'wB', 'c1', 'a3 e7 h4 f2 a7'),
          ],
        },
        {
          id: 'queen', title: 'The queen', blurb: 'Rook and bishop together',
          steps: [
            say('The queen moves like a rook and a bishop together. She is your strongest piece, so look after her.', '8/8/8/8/3Q4/8/8/8', { arrows: 'd4d8 d4d1 d4a4 d4h4 d4a7 d4h8 d4a1 d4g1' }),
            collect('Collect every star with your queen.', 'wQ', 'd1', 'd7 a4 h4 e1 e8'),
          ],
        },
        {
          id: 'knight', title: 'The knight', blurb: 'The L-shaped jumper',
          steps: [
            say('The knight jumps in an L shape: two squares one way, then one to the side. It is the only piece that can jump over others.', '8/8/8/8/3N4/8/8/8', { arrows: 'd4b3 d4b5 d4c2 d4c6 d4e2 d4e6 d4f3 d4f5' }),
            tap('Tap all eight squares this knight can jump to.', 'c3 c5 d2 d6 f2 f6 g3 g5', '8/8/8/8/4N3/8/8/8', { marks: 'e4:pick' }),
            collect('Collect every star with your knight.', 'wN', 'b1', 'c3 d5 f4 h5 g7'),
          ],
        },
        {
          id: 'king', title: 'The king', blurb: 'One step, and never into danger',
          steps: [
            say('The king moves one square in any direction. It may never step onto a square an enemy piece attacks.', '8/8/8/8/3K4/8/8/8', { marks: 'c3:control c4:control c5:control d3:control d5:control e3:control e4:control e5:control' }),
            tap('The black rook attacks the whole e column. Tap every square your king may safely move to.', 'c3 c4 c5 d3 d5', '4r1k1/8/8/8/3K4/8/8/8 w - - 0 1', { arrows: 'e8e1:bad' }),
            say('So the two kings can never stand next to each other: the marked squares are out of bounds for both.', '8/8/8/3k4/8/3K4/8/8', { marks: 'c4:bad d4:bad e4:bad' }),
          ],
        },
        {
          id: 'special', title: 'Three special moves', blurb: 'Castling, promotion, en passant',
          steps: [
            say('Castling: the king goes two squares towards a rook, and that rook hops to the other side of him. It is the one time two pieces move at once.', '4k3/8/8/8/8/8/5PPP/4K2R w K - 0 1', { arrows: 'e1g1' }),
            move('Castle now: move your king two squares towards the rook.', '4k3/8/8/8/8/8/5PPP/4K2R w K - 0 1', ['O-O'],
              { after: 'Your king is tucked away and your rook has woken up. Castle early in your games.' }),
            say('You may not castle if the king or that rook has already moved, if a piece stands between them, if you are in check, or if the king would cross an attacked square.', '4k3/8/8/8/8/8/5PPP/4K2R w K - 0 1'),
            move('Promotion: a pawn that reaches the far end becomes a queen, rook, bishop or knight. Push your pawn and choose a queen.',
              '8/P6k/8/8/8/8/8/4K3 w - - 0 1', ['a8=Q'], { after: 'A new queen. This is how endgames are won.' }),
            say('En passant (“in passing”): their pawn has just jumped two squares and landed beside yours. For one turn you may take it as if it had moved only one.', '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2', { arrows: 'd7d5:bad e5d6' }),
            move('Take the black pawn en passant: move your pawn diagonally onto the empty square behind it.',
              '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2', ['exd6'], { after: 'That was en passant. It is rare, but now it will never surprise you.' }),
          ],
        },
        {
          id: 'notation', title: 'Reading “Nc6”', blurb: 'The secret code in chess books',
          steps: [
            say('Chess books write each move as a short code. The capital letter is the piece: N = knight, B = bishop, R = rook, Q = queen, K = king. No capital means a pawn. Then comes the square it goes to.', START, { raw: true }),
            move('Make the move “e4”. No capital letter, so it is a pawn, going to e4.', START, ['e4'], { raw: true, after: 'e4 = pawn to e4.' }),
            move('Now you are Black. Make the move “Nc6”.', 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', ['Nc6'],
              { raw: true, after: 'Nc6 = knight to c6. You just read chess.' }),
            move('Back as White. Make the move “Bc4”.', 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', ['Bc4'],
              { raw: true, after: 'Bc4 = bishop to c4.' }),
            say('More signs: x means takes (Bxf7 = bishop takes f7). + means check. # means checkmate. O-O means castle on the king’s side, O-O-O on the queen’s side.', START, { raw: true }),
            move('Make the move “O-O”.', 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', ['O-O'],
              { raw: true, after: 'O-O = castling.' }),
            move('Last one: “Qxf7#”. Queen, takes, f7, checkmate.', 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', ['Qxf7#'],
              { raw: true, after: 'You can read any chess book now. The app speaks in words and pictures; you can switch the code on in the Guide.' }),
          ],
        },
      ],
    },
    {
      id: 'winning', title: 'How a game is won',
      lessons: [
        {
          id: 'check', title: 'Check', blurb: 'Three ways out',
          steps: [
            say('Check means your king is attacked right now, and you must deal with it at once. There are only three ways: move the king, block the line, or capture the attacker.', '4r1k1/8/8/8/Q7/8/8/4KB2 w - - 0 1', { arrows: 'e8e1:bad' }),
            move('Way 1: move your king out of the line.', '4r1k1/8/8/8/Q7/8/8/4KB2 w - - 0 1', ['Kd2'],
              { accept: 'escape-king', arrows: 'e8e1:bad', after: 'Out of the way.' }),
            move('Way 2: block. Put one of your pieces between the rook and your king.', '4r1k1/8/8/8/Q7/8/8/4KB2 w - - 0 1', ['Be2'],
              { accept: 'escape-block', arrows: 'e8e1:bad', after: 'Blocked.' }),
            move('Way 3: capture the piece that is giving check.', '4r1k1/8/8/8/Q7/8/8/4KB2 w - - 0 1', ['Qxe8+'],
              { accept: 'escape-capture', arrows: 'e8e1:bad', after: 'Gone, and with check back at them. Always look for all three ways.' }),
          ],
        },
        {
          id: 'mate', title: 'Checkmate', blurb: 'Check with no way out',
          steps: [
            say('Checkmate is a check with no way out: the king cannot move, nothing can block, nothing can capture. The game is over.', '3R2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1', { arrows: 'd8g8:bad' }),
            move('Checkmate in one move! Look at the king trapped behind its own pawns.', '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', ['Rd8#'],
              { accept: 'mate', after: 'The “back row” mate. No square to run to, nothing to block with.' }),
            move('Queen and bishop together. Find the mate.', 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', ['Qxf7#'],
              { accept: 'mate', after: 'The king cannot take her, because your bishop protects f7.' }),
            move('King and rook: the classic ending. Mate in one.', '6k1/8/6K1/8/8/8/8/R7 w - - 0 1', ['Ra8#'],
              { accept: 'mate', after: 'Your king covers the escape squares, your rook gives check.' }),
            move('Queen and knight. Mate in one.', '5rk1/5p1p/8/6NQ/8/8/6PP/6K1 w - - 0 1', ['Qxh7#'],
              { accept: 'mate', after: 'The knight guards the queen, so the king cannot take her.' }),
          ],
        },
        {
          id: 'stalemate', title: 'Stalemate', blurb: 'Do not let a win slip',
          steps: [
            say('Stalemate: it is their turn, their king is NOT in check, but they have no legal move. The game is a draw, even if you have ten queens.', '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'),
            move('Win it, do not draw it: find checkmate. One natural queen move is stalemate, so look carefully.', '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1', ['Qf8#'],
              { accept: 'mate', trap: { Qf7: 'That is stalemate! Their king is not in check and has no move, so it is only a draw. Try again.' }, after: 'Mate. Always check their king still has a move, or that you are giving check.' }),
          ],
        },
        {
          id: 'two-rooks', title: 'Mate with two rooks', blurb: 'The ladder, against the computer',
          steps: [
            say('The ladder: one rook fences off a row, the other checks on the next row. Then they swap jobs, and the king is pushed to the edge.', '4k3/8/8/8/8/8/8/R3K2R w - - 0 1', { arrows: 'a1a6 h1h7' }),
            game('Checkmate the computer’s king.', '4k3/8/8/8/8/8/8/R3K2R w - - 0 1', { type: 'mate', moves: 30 },
              { level: 4, tips: ['Cut off a whole row with one rook.', 'Check on the next row with the other.', 'If their king comes near a rook, move that rook far away along its row.'] }),
          ],
        },
        {
          id: 'queen-mate', title: 'Mate with the queen', blurb: 'Shrink the box',
          steps: [
            say('Use the queen to shrink the king’s box (stand a knight’s jump away from him). When he is on the edge, bring your own king up and mate. Watch out for stalemate.', '4k3/8/8/8/8/8/8/3QK3 w - - 0 1'),
            game('Checkmate with queen and king.', '4k3/8/8/8/8/8/8/3QK3 w - - 0 1', { type: 'mate', moves: 40 },
              { level: 4, tips: ['Place the queen a knight’s jump from their king, and follow him.', 'On the edge, stop chasing: walk your king over.', 'Before each move, make sure their king still has a square, or that it is check.'] }),
          ],
        },
        {
          id: 'new-queen', title: 'Make a new queen', blurb: 'King first, pawn second',
          steps: [
            say('In a king and pawn ending your king must lead: get him in front of the pawn, then push.', '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', { arrows: 'e6d7 e6f7' }),
            game('Get your pawn to the far end and keep the new queen.', '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', { type: 'promote', moves: 30 },
              { level: 4, tips: ['Move your king diagonally forward first.', 'Push the pawn only when your king covers the squares ahead.'] }),
          ],
        },
      ],
    },
    {
      id: 'material', title: 'Keep your pieces',
      lessons: [
        {
          id: 'values', title: 'What pieces are worth', blurb: 'Count before you take',
          steps: [
            say('Pawn 1, knight 3, bishop 3, rook 5, queen 9. The king is priceless. When pieces are swapped, count what you get and what you give.'),
            move('Your knight can take a rook or a bishop. Which is worth more?', '6k1/8/2r5/5b2/3N4/8/8/6K1 w - - 0 1', ['Nxc6'],
              { after: 'Rook 5 beats bishop 3.' }),
            move('Take the more valuable thing, even though it is protected.', '4k3/3q1ppp/8/8/8/8/5PPP/n2R2K1 w - - 0 1', ['Rxd7'],
              { after: 'You give a rook (5) and get a queen (9). A great deal.' }),
          ],
        },
        {
          id: 'free', title: 'Take free pieces', blurb: 'Look at every capture',
          steps: [
            move('One black piece has no protector. Take it.', '4k3/5ppp/8/3r4/8/8/5PBP/4K3 w - - 0 1', ['Bxd5'],
              { after: 'A whole rook for nothing. Checking every capture, every turn, wins more games than anything else.' }),
            move('Your queen can take two things. Only one is free.', '4k3/2p5/3p4/8/n2Q4/8/8/4K3 w - - 0 1', ['Qxa4+'],
              { after: 'The pawn was protected by another pawn; the knight was not.' }),
            move('Your bishop can take a knight or a bishop. Which one is free?', '4k3/8/2p5/3b4/8/7n/PP4B1/4K3 w - - 0 1', ['Bxh3'],
              { after: 'The black bishop is guarded by a pawn. The knight on the edge had no friends.' }),
          ],
        },
        {
          id: 'save', title: 'Save your pieces', blurb: 'Move it, guard it, or take the attacker',
          steps: [
            say('After every move of theirs, ask: what are they attacking now? Then move the piece, guard it, or capture the attacker.', '4k3/8/8/3p4/4N3/8/5PPP/4K3 w - - 0 1', { arrows: 'd5e4:bad' }),
            move('A pawn attacks your knight. Save the knight.', '4k3/8/8/3p4/4N3/8/5PPP/4K3 w - - 0 1', ['Nc3'],
              { accept: 'safe', arrows: 'd5e4:bad', after: 'Safe. When something cheap attacks something dear, move the dear one.' }),
            move('A rook attacks your bishop. Move it to safety, or guard it.', '2r1k3/8/8/8/2B5/8/1P3PPP/4K3 w - - 0 1', ['b3'],
              { accept: 'safe', arrows: 'c8c4:bad', after: 'Safe. A rook would lose by taking a guarded bishop.' }),
            move('A knight attacks your rook. Best of all: capture the attacker.', '4k3/8/8/8/3n4/8/1BR2PPP/4K3 w - - 0 1', ['Bxd4'],
              { arrows: 'd4c2:bad', after: 'The attacker is gone and you are a knight ahead.' }),
          ],
        },
        {
          id: 'keep-game', title: 'Game: drop nothing', blurb: '10 moves without giving a piece away',
          steps: [
            play('A real game against the Beginner. Mission: make 10 moves without leaving anything to be taken. The coach stops you if a move drops material.',
              { level: 1, color: 'white' }, { type: 'keep', moves: 10 }),
          ],
        },
      ],
    },
    {
      id: 'opening', title: 'Your first moves',
      lessons: [
        {
          id: 'opening-jobs', title: 'The four jobs', blurb: 'What to do before anything else',
          steps: [
            say('In your first moves do four jobs: put a pawn in the centre, bring out both knights, bring out both bishops, and castle to make your king safe.', START, { marks: CENTRE }),
            move('Job 1: a pawn in the centre.', START, ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O'],
              { prompts: ['Job 1: push your king’s pawn two squares.', 'Bring a knight out towards the centre (it attacks their pawn too).', 'Bring a bishop out to a strong diagonal.', 'Now make your king safe: castle.'], after: 'Four moves, and your king is safe. This is the famous Italian Game.' }),
            say('Three habits to avoid: moving the same piece twice, bringing the queen out early, and pushing pawns on the edge.'),
            game('Your turn: do all four jobs within 12 moves. The checklist shows what is left.', START, { type: 'develop', moves: 12 }, { level: 1 }),
          ],
        },
        {
          id: 'defend-mate', title: 'Stop the 4-move checkmate', blurb: 'The trick beginners fall for most',
          steps: [
            say('A favourite trick: bishop to c4 and queen to h5, both aiming at f7. Only your king guards that square.', 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', { arrows: 'h5f7:bad c4f7:bad' }),
            move('You are Black. Stop the checkmate.', 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', ['g6'],
              { also: ['Qe7', 'Qf6'], arrows: 'h5f7:bad c4f7:bad', after: 'The threat is stopped.' }),
            move('Their queen stepped back to f3 and still aims at f7. Stop it again, with a developing move.', 'r1bqkbnr/pppp1p1p/2n3p1/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR b KQkq - 1 4', ['Nf6'],
              { also: ['Qf6', 'Qe7'], arrows: 'f3f7:bad', after: 'Safe. Their queen came out early and now you are ahead.' }),
            game('Play Black. The computer will try the trick. Survive 8 moves.', 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', { type: 'survive', moves: 8 },
              { you: 'b', level: 2, script: ['Bc4', 'Qh5', 'Qf3'], tips: ['First: push your king’s pawn two squares.', 'Develop a knight.', 'When their queen comes out, find what it threatens before you move.'] }),
          ],
        },
        {
          id: 'give-mate', title: 'Deliver it yourself', blurb: 'Checkmate in four moves',
          steps: [
            move('White to play. Open with the king’s pawn.', START, ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'],
              { prompts: ['Push your king’s pawn two squares.', 'Bishop out, aiming at f7.', 'Queen out, aiming at f7 too.', 'They did not see it. Checkmate!'], after: 'Checkmate in four moves. It only works if they do not look: a good opponent blocks it and chases your queen.' }),
          ],
        },
        {
          id: 'greedy', title: 'The greedy pawn trap', blurb: 'A free pawn that is not free',
          steps: [
            say('As Black you can set a trap: leave your e5 pawn “free”. If White grabs it, they are in trouble.', 'r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', { arrows: 'f3e5:bad' }),
            move('White took the bait. Your queen has a double attack.', 'r1bqkbnr/pppp1ppp/8/4N3/2BnP3/8/PPPP1PPP/RNBQK2R b KQkq - 0 4', ['Qg5', 'Nxf7', 'Qxg2', 'Rf1', 'Qxe4+', 'Be2', 'Nf3#'],
              { prompts: ['Attack their knight and the g2 pawn at once.', 'Ignore the knight: take the pawn and hit their rook.', 'Take the centre pawn with check.', 'Finish it: your knight gives mate.'], after: 'Checkmate by a knight. Lesson: before grabbing a pawn, look at what their queen can do.' }),
          ],
        },
        {
          id: 'legal', title: 'Give up the queen, win', blurb: 'Légal’s mate',
          steps: [
            say('Their bishop pins your knight to your queen, so they think the knight cannot move. Watch.', 'rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5', { arrows: 'g4d1:bad' }),
            move('Move the “pinned” knight anyway and take the pawn.', 'rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5', ['Nxe5', 'Bxd1', 'Bxf7+', 'Ke7', 'Nd5#'],
              { prompts: ['Take the e5 pawn with your knight.', 'They took your queen. Give check with your bishop.', 'Now mate with your other knight.'], after: 'You gave up the queen and checkmated with three small pieces. A pin to the queen can be broken if you have something bigger.' }),
          ],
        },
        {
          id: 'fried-liver', title: 'The Fried Liver attack', blurb: 'A famous knight sacrifice',
          steps: [
            say('This attack comes up if Black takes back on d5 with the knight. As White you can give up a knight to drag the black king out.', 'r1bqkb1r/ppp2ppp/2n5/3np1N1/2B5/8/PPPP1PPP/RNBQK2R w KQkq - 0 6', { arrows: 'g5f7 c4d5' }),
            move('Sacrifice the knight on f7.', 'r1bqkb1r/ppp2ppp/2n5/3np1N1/2B5/8/PPPP1PPP/RNBQK2R w KQkq - 0 6', ['Nxf7', 'Kxf7', 'Qf3+', 'Ke6', 'Nc3'],
              { prompts: ['Knight takes f7.', 'Check with the queen, hitting the king and the knight.', 'Add one more attacker to d5.'], after: 'Their king is stuck in the middle and under fire. As Black, do not take back on d5: move your knight to a5 instead.' }),
          ],
        },
        {
          id: 'castle-game', title: 'Game: castle early', blurb: 'Castle within 10 moves',
          steps: [
            play('A real game against the Beginner. Mission: castle within your first 10 moves.', { level: 1, color: 'white' }, { type: 'castle', moves: 10 }),
          ],
        },
      ],
    },
    {
      id: 'tricks', title: 'Tricks that win',
      lessons: [
        {
          id: 'fork', title: 'The fork', blurb: 'One piece, two targets',
          steps: [
            say('A fork: one piece attacks two things at once. Only one can get away.', '6k1/3q1p1p/5N2/8/8/8/5PPP/6K1 b - - 0 1', { arrows: 'f6g8:bad f6d7:bad' }),
            move('Fork their king and queen with your knight.', '6k1/3q1p1p/8/8/4N3/8/5PPP/6K1 w - - 0 1', ['Nf6+', 'Kg7', 'Nxd7'],
              { prompts: ['Find the square that attacks king and queen.', 'The king stepped away. Collect the queen.'], after: 'A queen won by one knight jump.' }),
            move('Even a pawn can fork. Attack both knights.', '4k3/8/2n1n3/8/2PPP3/8/8/4K3 w - - 0 1', ['d5'], { after: 'Only one knight can run.' }),
            move('The knight again: king and rook.', 'r3k3/5ppp/8/3N4/8/8/5PPP/4K3 w - - 0 1', ['Nc7+', 'Kd7', 'Nxa8'],
              { prompts: ['Attack king and rook at once.', 'Take the rook.'], after: 'This exact fork wins thousands of games.' }),
            move('Your queen can fork too: one check that also hits the rook.', '4k3/5ppp/8/r7/8/8/5PPP/3Q2K1 w - - 0 1', ['Qe1+', 'Kd7', 'Qxa5'],
              { prompts: ['Check the king and look at the rook from the same square.', 'Take it.'], after: 'Look for checks that also attack something loose.' }),
          ],
        },
        {
          id: 'pin', title: 'The pin', blurb: 'A piece that cannot move',
          steps: [
            say('A pin: a piece cannot (or dare not) move, because something more valuable stands behind it. Here the knight is stuck in front of its king.', '4k3/8/2n5/1B6/8/8/8/4K3 b - - 0 1', { arrows: 'b5e8:bad' }),
            move('Their knight is pinned. Attack it with something cheap.', '4k3/1p3ppp/2n5/1B6/3P4/8/5PPP/4K3 w - - 0 1', ['d5'], { after: 'It cannot run. “Pin it and win it.”' }),
            move('Pin their queen against their king with your rook.', '4k3/4q3/8/8/8/8/3K1PPP/7R w - - 0 1', ['Re1', 'Qxe1+', 'Kxe1'],
              { prompts: ['Put the rook on the same column as queen and king.', 'All they could do was swap. Take back.'], after: 'A rook (5) for a queen (9).' }),
          ],
        },
        {
          id: 'skewer', title: 'The skewer', blurb: 'A pin in reverse',
          steps: [
            say('A skewer is a pin turned around: the valuable piece is in front. It has to move, and what hides behind it falls.', '8/6q1/8/4k3/8/8/1B4PP/6K1 b - - 0 1', { arrows: 'b2g7:bad' }),
            move('Skewer the king and queen with your bishop.', '8/6q1/8/4k3/8/8/6PP/2B3K1 w - - 0 1', ['Bb2+', 'Kd5', 'Bxg7'],
              { prompts: ['Give check on the long diagonal.', 'Now take what was behind.'], after: 'The queen was hiding behind her king.' }),
            move('Now with the rook, along a column.', '4q3/8/4k3/8/8/8/6PP/R5K1 w - - 0 1', ['Re1+', 'Kf6', 'Rxe8'],
              { prompts: ['Check from the far end.', 'Take the queen.'], after: 'Kings and queens on one line are a gift.' }),
          ],
        },
        {
          id: 'discovered', title: 'Discovered and double check', blurb: 'The hidden attacker',
          steps: [
            say('Move one piece out of the way and the one behind it attacks: a discovered attack. If the moving piece attacks too, they face two threats at once.', '3qk3/8/8/1B6/8/8/8/3R2K1 b - - 0 1', { arrows: 'b5e8:bad d1d8:bad' }),
            move('Move the bishop with check, and let your rook see their queen.', '3qk3/5ppp/8/8/8/3B4/5PPP/3R2K1 w - - 0 1', ['Bb5+', 'Kf8', 'Rxd8+'],
              { prompts: ['Give check with the bishop, getting out of the rook’s way.', 'They had to answer the check. Take the queen.'], after: 'Two attacks with one move.' }),
            move('Double check: both pieces give check at once. The king must move.', '2q1k3/8/8/8/4N3/8/6PP/4R1K1 w - - 0 1', ['Nd6+', 'Kd7', 'Nxc8'],
              { prompts: ['Move the knight so that it AND the rook give check.', 'Collect the queen.'], after: 'A double check cannot be blocked, and you cannot capture two pieces at once.' }),
          ],
        },
        {
          id: 'back-rank', title: 'The back row', blurb: 'Win with it, and guard against it',
          steps: [
            say('A castled king behind its own pawns can be mated by a rook or queen on the last row.', '3R2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1', { arrows: 'd8g8:bad' }),
            move('Mate in two! Give up your queen to drag their only guard away.', '3r2k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1', ['Qe8+', 'Rxe8', 'Rxe8#'],
              { prompts: ['Offer your queen with check.', 'Now finish it.'], after: 'Luring a guard away like this is called deflection.' }),
            move('Now defend yourself: they threaten to mate you on your back row. Give your king an escape square.', '3r2k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1', ['h3'],
              { accept: 'defend-mate', arrows: 'd8d1:bad', after: 'That little escape square saves you again and again.' }),
          ],
        },
        {
          id: 'guard', title: 'Take away the guard', blurb: 'Remove the defender first',
          steps: [
            say('Their bishop is protected only by the knight. Get rid of the knight and the bishop is yours.', '6k1/5ppp/5n2/3b2B1/8/2N5/5PPP/6K1 w - - 0 1', { arrows: 'f6d5 g5f6:bad' }),
            move('Take the guard first.', '6k1/5ppp/5n2/3b2B1/8/2N5/5PPP/6K1 w - - 0 1', ['Bxf6', 'gxf6', 'Nxd5'],
              { prompts: ['Capture the knight that protects the bishop.', 'Now the bishop has no friend. Take it.'], after: 'Before saying “it is protected”, ask: can I get rid of the protector?' }),
          ],
        },
        {
          id: 'smothered', title: 'Smothered mate', blurb: 'Choked by its own army',
          steps: [
            move('Their king is surrounded by its own pieces. One knight move ends it.', '6rk/6pp/8/6N1/8/8/6PP/6K1 w - - 0 1', ['Nf7#'],
              { accept: 'mate', after: 'A knight check cannot be blocked, and the king has nowhere to go.' }),
            move('The most beautiful pattern: give up the queen to smother the king.', '5r1k/6pp/7N/8/2Q5/8/6PP/6K1 w - - 0 1', ['Qg8+', 'Rxg8', 'Nf7#'],
              { prompts: ['Offer your queen right next to their king.', 'Their own rook is now in the way. Mate.'], after: 'This is called Philidor’s legacy.' }),
          ],
        },
        {
          id: 'partners', title: 'Mating partners', blurb: 'Pieces that work as a team',
          steps: [
            move('Rook and knight: the Arabian mate.', '7k/R7/5N2/8/8/8/8/6K1 w - - 0 1', ['Rh7#'],
              { accept: 'mate', after: 'The knight guards the rook and covers the escape square.' }),
            move('Queen and bishop aimed at the same square: a battery.', 'r1bq1rk1/ppp2ppp/2n5/3p3Q/3P4/3B4/PPP2PPP/R3K2R w KQ - 0 1', ['Qxh7#'],
              { accept: 'mate', after: 'The bishop stands behind, so the king cannot take the queen.' }),
          ],
        },
        {
          id: 'promote-knight', title: 'Not always a queen', blurb: 'The surprise knight',
          steps: [
            move('Your pawn is about to promote. A queen is not the best choice here.', '8/2q1P1k1/8/8/8/8/6PP/6K1 w - - 0 1', ['e8=N+', 'Kf8', 'Nxc7'],
              { prompts: ['Push, and pick the piece that attacks king and queen together.', 'Now take the queen.'], after: 'A new knight with a fork. Choosing something other than a queen is called underpromotion.' }),
          ],
        },
        {
          id: 'greek-gift', title: 'The bishop sacrifice', blurb: 'Smash the castle (Greek gift)',
          steps: [
            say('Look for this when their knight has left f6: your bishop eats the h7 pawn, then your knight and queen storm in.', 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1', { arrows: 'd3h7 f3g5 d1h5' }),
            move('Begin the attack.', 'r1bq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1',
              ['Bxh7+', 'Kxh7', 'Ng5+', 'Kg8', 'Qh5', 'Re8', 'Qxf7+', 'Kh8', 'Qh5+', 'Kg8', 'Qh7+', 'Kf8', 'Qh8+', 'Ke7', 'Qxg7#'],
              { prompts: ['Sacrifice the bishop on h7.', 'Bring your knight in with check.', 'Queen to h5: she threatens mate on h7.', 'They made room. Take on f7 with check.', 'Check again from h5.', 'And again on h7.', 'Chase him: check on h8.', 'The last move.'], after: 'A whole attack from start to checkmate. You will not always get one, but now you know what to look for.' }),
          ],
        },
        {
          id: 'escape', title: 'The great escape', blurb: 'Save a lost game with stalemate',
          steps: [
            say('You are losing badly. But look: your king has no move at all. If your last other piece disappears, it is stalemate, a draw.', '8/4R3/6pk/6q1/8/7p/7P/7K w - - 0 1'),
            move('Throw your rook away so they have to take it.', '8/4R3/6pk/6q1/8/7p/7P/7K w - - 0 1', ['Rh7+', 'Kxh7'],
              { after: 'Stalemate! A lost game turned into a draw. Never resign without looking for this.' }),
          ],
        },
        {
          id: 'perpetual', title: 'Check for ever', blurb: 'Another way to save a draw',
          steps: [
            say('When you are behind but their king is exposed, checks that never end force a draw (the same position three times).', '4Qrkq/6pp/8/8/8/8/6PP/6K1 w - - 0 1'),
            move('Start checking.', '4Qrkq/6pp/8/8/8/8/6PP/6K1 w - - 0 1', ['Qe6+', 'Rf7', 'Qe8+', 'Rf8', 'Qe6+'],
              { prompts: ['Check with your queen.', 'Check again from e8.', 'And back to e6.'], after: 'They have only one answer every time. This is perpetual check: a draw.' }),
          ],
        },
        {
          id: 'trick-hunt', title: 'Game: hunt for tricks', blurb: 'Find two in a real game',
          steps: [
            play('A real game with the trick spotter on. When it says there is a trick, find it. Mission: pull off two.', { level: 1, color: 'white' }, { type: 'tricks', count: 2 }),
          ],
        },
      ],
    },
    {
      id: 'games', title: 'Play for real',
      lessons: [
        {
          id: 'routine', title: 'Think before you move', blurb: 'Five questions, every turn',
          steps: [
            say('Strong players look in the same order every time: 1. What did their move do? 2. Checks, captures, threats. 3. Which pieces are unprotected? 4. Pick two or three moves. 5. Would my move leave something to be taken?'),
            tap('Question 1. Black has just pushed a pawn. Tap your piece that it attacks.', 'e4', '4k3/8/8/3p4/4N3/8/5PPP/4K3 w - - 0 1', { marks: 'd5:bad' }),
            tap('Question 3. Tap the black piece that nothing protects.', 'd5', '4k3/5ppp/8/3r4/8/8/5PBP/4K3 w - - 0 1'),
            tap('Question 2. Tap their king, then the pawn next to it that only the king protects (a favourite target).', 'e8 f7', START),
            say('Say the five questions to yourself in every game. Soon you will do it without thinking, and that is the real skill.'),
          ],
        },
        {
          id: 'win-1', title: 'Beat the Beginner', blurb: 'Your first full win',
          steps: [play('Win a full game against the Beginner level. Use Hint whenever you are stuck.', { level: 1, color: 'white' }, { type: 'win' })],
        },
        {
          id: 'win-2', title: 'Beat the Casual player', blurb: 'One step up',
          steps: [play('Win a game against the Casual level.', { level: 2, color: 'white' }, { type: 'win' })],
        },
        {
          id: 'win-3', title: 'Beat the Improver, as Black', blurb: 'The graduation game',
          steps: [play('Win a game against the Improver level, playing Black.', { level: 3, color: 'black' }, { type: 'win' })],
        },
      ],
    },
  ];
})();

if (typeof module !== 'undefined' && module.exports) module.exports = COURSE;
