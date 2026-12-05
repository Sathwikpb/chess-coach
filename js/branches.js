/* branches.js: what the other side can play in the first lessons, and where each choice leads.
 * Keyed by lesson, then by the moves played before their turn ('' = their very first move).
 * The lesson's own next move is added by the app, so it is not listed here.
 *   move    their move
 *   name    opening name, if it has one
 *   kind    'trap' (be careful) | 'mistake' (you can punish it) | nothing (a normal choice)
 *   says    what they are up to
 *   line    what happens next, starting with your answer
 *   why     why that answer
 *   leads   where it leaves you
 *   verdict 'good' (good for you) | 'equal' | 'careful'
 *   lesson  id of the lesson that covers this move
 * Every move is checked against the engine by tests/test.js.
 */
const BRANCHES = (() => {
  const queensPawn = {
    move: 'd4', name: "Queen's pawn", lesson: 'qgd', line: 'd5',
    says: 'A different first move. You have a whole lesson for it.',
    why: 'Take your own share of the centre.',
    leads: 'Open the Queen’s Gambit Declined lesson to carry on.', verdict: 'equal',
  };
  const kingsPawn = {
    move: 'e4', name: "King's pawn", lesson: 'caro-classical', line: 'c6',
    says: 'The most popular first move. You have a lesson for it.',
    why: 'Prepare ...d5.',
    leads: 'Open the Caro-Kann lesson to carry on.', verdict: 'equal',
  };
  const english = {
    move: 'c4', name: 'English Opening', lesson: 'flank-black', line: 'e6',
    says: 'They start from the side.',
    why: 'Prepare ...d5. Playing ...d5 at once would bring your queen out too early.',
    leads: 'The same calm set-up as the 1.Nf3 lesson.', verdict: 'equal',
  };
  const reti = {
    move: 'Nf3', name: 'Réti Opening', lesson: 'flank-black', line: 'd5',
    says: 'They develop a knight and wait.',
    why: 'Nobody is stopping you, so take the centre.',
    leads: 'Open the 1.Nf3 lesson to carry on.', verdict: 'equal',
  };

  return {
    italian: {
      'e4': [
        {
          move: 'c5', name: 'Sicilian Defence', line: 'c3 d5 exd5 Qxd5 d4',
          says: 'Very common. They fight for the d4 square from the side instead of copying you.',
          why: 'c3 gets ready for d4, so that you can still have two pawns in the middle.',
          leads: 'An open, balanced game. Develop your knight and bishops, then castle.', verdict: 'equal',
        },
        {
          move: 'e6', name: 'French Defence', line: 'd4 d5 exd5 exd5 Nf3',
          says: 'A quiet pawn move that prepares ...d5 to hit your e4 pawn.',
          why: 'Take the whole centre while they only get ready.',
          leads: 'The pawns get swapped and the position is calm and symmetrical.', verdict: 'equal',
        },
        {
          move: 'c6', name: 'Caro-Kann', line: 'd4 d5 exd5 cxd5 Bd3 Nc6 c3',
          says: 'The same idea as ...e6: they are getting ready to play ...d5.',
          why: 'Take the whole centre first.',
          leads: 'A solid, even game. Your bishop on d3 looks towards their king’s side.', verdict: 'equal',
        },
        {
          move: 'd5', name: 'Scandinavian', line: 'exd5 Qxd5 Nc3 Qa5 d4',
          says: 'They challenge your pawn at once. Their queen has to come out early.',
          why: 'Take the pawn. When the queen takes back, Nc3 develops and attacks her.',
          leads: 'You get a free developing move and more room in the centre.', verdict: 'good',
        },
        {
          move: 'd6', name: 'Pirc Defence', line: 'd4 Nf6 Nc3',
          says: 'A modest set-up: they let you have the centre and plan to hit it later.',
          why: 'Nobody is stopping you, so put a second pawn in the middle.',
          leads: 'Two strong centre pawns and more space for you.', verdict: 'good',
        },
        {
          move: 'Nf6', name: "Alekhine's Defence", line: 'e5 Nd5 d4 d6',
          says: 'Their knight attacks your e4 pawn, hoping to tempt it forward.',
          why: 'Push past: now their knight has to run.',
          leads: 'You have extra space. Keep your advanced pawns protected.', verdict: 'good',
        },
      ],
      'e4 e5 Nf3': [
        {
          move: 'Nf6', name: "Petrov's Defence", line: 'Nxe5 d6 Nf3 Nxe4 d4',
          says: 'Instead of defending e5, they attack your e4 pawn back.',
          why: 'Take the e5 pawn. When ...d6 hits your knight, step back to f3.',
          leads: 'Pawns are equal and the game is calm. Do not leave your knight on e5 once ...d6 attacks it.', verdict: 'equal',
        },
        {
          move: 'd6', name: 'Philidor Defence', line: 'd4 exd4 Nxd4 Nf6 Nc3',
          says: 'They defend e5 with a pawn. Solid, but their pieces get less room.',
          why: 'Open the centre while they are slow.',
          leads: 'Your pieces have more space than theirs.', verdict: 'good',
        },
        {
          move: 'f6', name: 'a common blunder', kind: 'mistake', line: 'Nxe5 fxe5 Qh5+ Ke7 Qxe5+ Kf7 Bc4+',
          says: 'A bad way to defend e5: moving the f-pawn leaves their king wide open.',
          why: 'Give up the knight! If they take it, your queen checks them on h5.',
          leads: 'Their king is dragged into the open and you win back more than you gave. If they play ...Qe7 instead of taking, just bring the knight back to f3.', verdict: 'good',
        },
        {
          move: 'Qf6', name: 'early queen', line: 'Nc3 c6 d4',
          says: 'The queen defends e5, but takes the best square from their own knight.',
          why: 'Keep developing: the queen will become a target.',
          leads: 'You get ahead in development.', verdict: 'good',
        },
        {
          move: 'd5', name: 'Elephant Gambit', kind: 'trap', line: 'exd5 e4 Qe2 Nf6 d3',
          says: 'They offer a pawn to make the game wild.',
          why: 'Take it. When ...e4 hits your knight, Qe2 pins that pawn to their king.',
          leads: 'Stay calm and you stay a pawn ahead.', verdict: 'good',
        },
      ],
      'e4 e5 Nf3 Nc6 Bc4': [
        {
          move: 'Nf6', name: 'Two Knights Defence', line: 'd3 Be7 O-O O-O',
          says: 'They attack your e4 pawn instead of copying your bishop.',
          why: 'd3 protects e4 and keeps things simple. (Ng5, attacking f7, is the sharp choice.)',
          leads: 'A quiet game where your usual c3, Re1 and Nbd2 plan works.', verdict: 'equal',
        },
        {
          move: 'Nd4', name: 'Blackburne Shilling Trap', kind: 'trap', line: 'Nxd4 exd4 O-O',
          says: 'A TRAP. They offer the e5 pawn. Do not take it with your knight: ...Qg5 would attack the knight and g2 together.',
          why: 'Just swap the knight off.',
          leads: 'Their trick is gone and your pieces are better placed.', verdict: 'good',
        },
        {
          move: 'd6', line: 'd4 exd4 Nxd4 Nf6 Nc3',
          says: 'A slow, solid way to protect e5.',
          why: 'Open the centre while their bishop is still shut in.',
          leads: 'More space and freer pieces for you.', verdict: 'good',
        },
        {
          move: 'Be7', name: 'Hungarian Defence', line: 'd4 d6 O-O',
          says: 'A shy bishop move: safe but passive.',
          why: 'Take the centre.',
          leads: 'You have more space. Develop as usual.', verdict: 'good',
        },
        {
          move: 'h6', kind: 'mistake', line: 'd4 exd4 Nxd4 Nf6 Nc3',
          says: 'Beginners often play this to keep your pieces off g5. It does nothing for their development.',
          why: 'Use the free move to open the centre.',
          leads: 'You are a move ahead in development.', verdict: 'good',
        },
        {
          move: 'f5', name: 'Rousseau Gambit', kind: 'trap', line: 'd3 Nf6 Nc3',
          says: 'A wild pawn strike at your e4 pawn.',
          why: 'Stay solid: d3 protects e4.',
          leads: 'Their king’s side is draughty. Develop and castle.', verdict: 'good',
        },
      ],
      'e4 e5 Nf3 Nc6 Bc4 Bc5 c3': [
        {
          move: 'd6', line: 'd4 exd4 cxd4 Bb6 Nc3',
          says: 'They just protect e5 and let you build.',
          why: 'This is why you played c3: now d4, with a pawn ready to take back.',
          leads: 'A big pawn centre on d4 and e4.', verdict: 'good',
        },
        {
          move: 'Qe7', line: 'd4 Bb6 O-O',
          says: 'Their queen helps to hold e5.',
          why: 'Push d4, then get your king safe.',
          leads: 'More space for you. Keep d4 protected.', verdict: 'good',
        },
        {
          move: 'Bb6', line: 'd4 Qe7 O-O',
          says: 'Their bishop steps back before your d-pawn can hit it.',
          why: 'Take the centre anyway.',
          leads: 'A strong centre and an easy game.', verdict: 'good',
        },
      ],
      'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3': [
        {
          move: 'O-O', line: 'O-O d6 Re1',
          says: 'They make their king safe first.',
          why: 'Do the same.',
          leads: 'The same quiet position as in this lesson.', verdict: 'equal',
        },
        {
          move: 'a6', line: 'Bb3 Ba7 O-O',
          says: 'They make a hiding place for their bishop on a7.',
          why: 'Step your own bishop back before it can be chased.',
          leads: 'The same plan as always: castle, Re1, Nbd2.', verdict: 'equal',
        },
        {
          move: 'd5', line: 'exd5 Nxd5 O-O',
          says: 'They strike back in the centre.',
          why: 'Swap, then make your king safe before grabbing anything else.',
          leads: 'An open, even game. Check what attacks e5 and d5 on every move.', verdict: 'equal',
        },
        {
          move: 'Ng4', kind: 'trap', line: 'O-O d6 h3 Nf6',
          says: 'Careful: their knight and bishop both aim at f2.',
          why: 'Castling puts your rook next to f2, so your king is not the only guard.',
          leads: 'The attack fizzles out and the knight has to go back.', verdict: 'equal',
        },
      ],
      'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O': [
        {
          move: 'Bg4', line: 'Nbd2 O-O h3 Bh5',
          says: 'They pin your knight: if it moves, your queen can be taken.',
          why: 'Keep developing, then ask the bishop what it wants with h3.',
          leads: 'The pin is annoying but harmless.', verdict: 'equal',
        },
        {
          move: 'h6', line: 'Nbd2 O-O Re1',
          says: 'A careful move that keeps your pieces off g5.',
          why: 'Start the knight on its way to f1 and g3.',
          leads: 'Your usual position. Play d4 when your pieces are ready.', verdict: 'equal',
        },
        {
          move: 'Na5', line: 'Bb5+ c6 Ba4 b5 Bc2',
          says: 'Their knight goes after your good bishop.',
          why: 'Give a check first, then bring the bishop back to safety.',
          leads: 'Your bishop survives and their knight is stuck on the edge.', verdict: 'equal',
        },
      ],
      'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1': [
        {
          move: 'Ng4', kind: 'trap', line: 'Re2 Kh8 h3 Nh6',
          says: 'Careful: your rook has left f1, so only your king guards f2, and their knight and bishop both aim at it.',
          why: 'The rook slides across to protect f2.',
          leads: 'f2 is safe, and h3 then pushes their knight back.', verdict: 'equal',
        },
        {
          move: 'Be6', line: 'Bxe6 fxe6 d4',
          says: 'They offer to swap bishops.',
          why: 'Swap: they get two pawns stacked on the e-file.',
          leads: 'You push d4 and play in the centre. An even game.', verdict: 'equal',
        },
        {
          move: 'Bg4', line: 'h3 Bh5 Nbd2',
          says: 'They pin your knight to your queen.',
          why: 'Ask the bishop to decide.',
          leads: 'Play continues quietly. Nothing is under attack.', verdict: 'equal',
        },
      ],
    },

    london: {
      'd4': [
        {
          move: 'Nf6', line: 'Bf4 e6 e3 c5 c3',
          says: 'They stop you playing e4 and wait to see your plan.',
          why: 'Your set-up is the same against almost anything.',
          leads: 'Your usual London position.', verdict: 'equal',
        },
        {
          move: 'e6', line: 'Bf4 Nf6 e3',
          says: 'A flexible move that can turn into many things.',
          why: 'Bishop out first, then e3.',
          leads: 'Your usual London position.', verdict: 'equal',
        },
        {
          move: 'f5', name: 'Dutch Defence', line: 'Bf4 Nf6 e3',
          says: 'They grab the e4 square with the f-pawn, which opens up their own king a little.',
          why: 'Keep to your set-up.',
          leads: 'A solid position for you; their king’s side is a bit loose.', verdict: 'equal',
        },
        {
          move: 'c5', line: 'd5 e6 Nc3',
          says: 'They attack your d4 pawn straight away.',
          why: 'Push past it: you take space and cramp them.',
          leads: 'Extra room for you. Keep the d5 pawn protected.', verdict: 'equal',
        },
        {
          move: 'e5', name: 'Englund Gambit', kind: 'trap', line: 'dxe5 Nc6 Nf3 Qe7 Nc3',
          says: 'A trap opening: they give away a pawn and hope you slip. When their queen comes to e7, play Nc3, not Bf4 (...Qb4+ would hurt).',
          why: 'Take the pawn.',
          leads: 'You are a healthy pawn ahead.', verdict: 'good',
        },
      ],
      'd4 d5 Bf4': [
        {
          move: 'c5', line: 'e3 Nc6 c3 Qb6 Qb3 c4 Qc2',
          says: 'They attack your d4 pawn from the side.',
          why: 'Support d4 with e3, then c3.',
          leads: 'Your pawn triangle holds. If their queen hits b2, offer a swap with Qb3.', verdict: 'equal',
        },
        {
          move: 'e6', line: 'e3 Bd6 Bg3',
          says: 'They plan ...Bd6 to swap off your best bishop.',
          why: 'Drop back to g3: if they take there, your h-file opens.',
          leads: 'The usual London, with your bishop safe.', verdict: 'equal',
        },
        {
          move: 'Bf5', line: 'e3 e6 c4',
          says: 'They copy your idea and get their bishop out too.',
          why: 'Then hit d5 with c4.',
          leads: 'Later Qb3 can attack the b7 pawn their bishop left behind.', verdict: 'equal',
        },
        {
          move: 'Nc6', line: 'e3 Nf6 Nf3',
          says: 'A knight comes out in front of their c-pawn.',
          why: 'Carry on as normal.',
          leads: 'A comfortable position for you.', verdict: 'equal',
        },
      ],
      'd4 d5 Bf4 Nf6 e3': [
        {
          move: 'e6', line: 'Nf3 Bd6 Bg3',
          says: 'A solid move that frees their dark-squared bishop.',
          why: 'Develop, and keep your bishop when theirs challenges it.',
          leads: 'The usual London position.', verdict: 'equal',
        },
        {
          move: 'Bf5', line: 'c4 e6 Nc3',
          says: 'They get their light-squared bishop out.',
          why: 'Hit d5 with c4.',
          leads: 'Pressure on their centre. Qb3 is a useful move to remember.', verdict: 'equal',
        },
        {
          move: 'Nh5', kind: 'mistake', line: 'Qxh5',
          says: 'Their knight goes hunting your bishop, but it has stepped where your queen can reach it.',
          why: 'Take the knight for free: since your e-pawn moved, your queen sees all the way to h5.',
          leads: 'You are a whole piece ahead.', verdict: 'good',
        },
      ],
      'd4 d5 Bf4 Nf6 e3 c5 c3': [
        {
          move: 'Qb6', kind: 'trap', line: 'Qb3 c4 Qc2',
          says: 'Careful: their queen attacks your b2 pawn.',
          why: 'Protect b2 with your own queen and offer a swap.',
          leads: 'b2 is safe. If their bishop later hits your queen from f5, step back to c1.', verdict: 'equal',
        },
        {
          move: 'cxd4', line: 'exd4 Nc6 Bd3',
          says: 'They swap on d4.',
          why: 'Take back with the e-pawn: it opens the e-file for your rook later.',
          leads: 'A balanced position with easy moves.', verdict: 'equal',
        },
        {
          move: 'Bf5', line: 'Qb3 Qc8 Nf3',
          says: 'They bring their bishop to a good square, leaving b7 behind.',
          why: 'Attack b7 at once.',
          leads: 'They must spend a move defending.', verdict: 'equal',
        },
      ],
      'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2': [
        {
          move: 'Qb6', kind: 'trap', line: 'Qb3 c4 Qc2',
          says: 'Careful: their queen attacks your b2 pawn.',
          why: 'Defend b2 and offer a swap.',
          leads: 'b2 is safe. If their bishop later hits your queen from f5, step back to c1.', verdict: 'equal',
        },
        {
          move: 'cxd4', line: 'exd4 Bf5 Ngf3',
          says: 'They swap on d4.',
          why: 'Take back with the e-pawn.',
          leads: 'A calm, even position.', verdict: 'equal',
        },
        {
          move: 'Bf5', line: 'Qb3 Qd7 Ngf3',
          says: 'Their bishop comes out and b7 loses a defender.',
          why: 'Point your queen at b7.',
          leads: 'Their queen is tied to defending.', verdict: 'equal',
        },
      ],
      'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3': [
        {
          move: 'Nh5', line: 'Bg5 Be7 Bxe7 Qxe7',
          says: 'Their knight goes after your bishop.',
          why: 'Bg5 saves the bishop and attacks their queen.',
          leads: 'A simple swap of bishops and a calm game.', verdict: 'equal',
        },
        {
          move: 'Qb6', kind: 'trap', line: 'Qb3 c4 Qc2',
          says: 'Careful: their queen attacks your b2 pawn.',
          why: 'Defend b2 and offer a swap.',
          leads: 'b2 is safe and the game stays quiet.', verdict: 'equal',
        },
        {
          move: 'Be7', line: 'Bd3 O-O O-O',
          says: 'A modest square for the bishop.',
          why: 'Your bishop takes its attacking square.',
          leads: 'You are ready for Ne5 and a king’s-side attack.', verdict: 'equal',
        },
      ],
      'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3': [
        {
          move: 'Bxg3', line: 'hxg3 O-O',
          says: 'They swap off your good bishop.',
          why: 'Take back with the h-pawn: your rook now looks up the h-file.',
          leads: 'Chances against their king. Watch out for their ...e5 push.', verdict: 'equal',
        },
        {
          move: 'Qe7', line: 'Ne5 O-O Bd3',
          says: 'They get ready to push ...e5.',
          why: 'Put your knight on e5 first.',
          leads: 'Your knight sits strongly in the middle.', verdict: 'equal',
        },
      ],
    },

    'caro-classical': {
      '': [queensPawn, english, reti],
      'e4 c6': [
        {
          move: 'Nc3', line: 'd5 Nf3 Bg4 h3 Bxf3 Qxf3 e6',
          says: 'They develop a knight before showing their centre.',
          why: 'Play ...d5 anyway: that was the point of ...c6.',
          leads: 'You swap your bishop for their knight and get a very solid position.', verdict: 'equal',
        },
        {
          move: 'Nf3', line: 'd5 Nc3 Bg4',
          says: 'Another knight first.',
          why: 'Play your ...d5.',
          leads: 'Develop the bishop to g4 and then ...e6.', verdict: 'equal',
        },
        {
          move: 'd3', line: 'd5 Nd2 e5',
          says: 'A slow, careful set-up.',
          why: 'Take as much centre as they allow.',
          leads: 'You have the bigger share of the middle.', verdict: 'equal',
        },
        {
          move: 'c4', line: 'd5 exd5 cxd5 cxd5 Nf6',
          says: 'They want to swap away your d5 pawn.',
          why: 'Take back with the c-pawn, and do not hurry to win back the last one.',
          leads: 'Your knight picks up the d5 pawn next.', verdict: 'equal',
        },
        {
          move: 'Bc4', line: 'd5 exd5 cxd5 Bb3 Nf6',
          says: 'Their bishop comes out just where ...d5 will hit it.',
          why: '...d5 attacks the bishop and takes the centre at once.',
          leads: 'You get a free move and a good centre.', verdict: 'equal',
        },
      ],
      'e4 c6 d4 d5': [
        {
          move: 'exd5', name: 'Exchange Variation', line: 'cxd5 Bd3 Nc6 c3 Nf6',
          says: 'They swap pawns early.',
          why: 'Take back with the c-pawn. If c4 comes next, answer with ...Nf6 and ...e6.',
          leads: 'An even position that is easy to play.', verdict: 'equal',
        },
        {
          move: 'e5', name: 'Advance Variation', line: 'Bf5 Nf3 e6 Be2 c5',
          says: 'They push past and take space.',
          why: 'Get your bishop out BEFORE ...e6 shuts it in, then attack d4 with ...c5.',
          leads: 'A solid position where your target is the d4 pawn.', verdict: 'equal',
        },
        {
          move: 'Nd2', line: 'dxe4 Nxe4 Bf5',
          says: 'The other knight defends e4.',
          why: 'Play it exactly like the main line.',
          leads: 'You reach the same position as in this lesson.', verdict: 'equal',
        },
        {
          move: 'f3', line: 'e6 Nc3 Bb4',
          says: 'They prop up e4 with a pawn.',
          why: 'Stay solid and pin the knight.',
          leads: 'The f3 pawn has left their king a bit loose.', verdict: 'equal',
        },
      ],
      'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5': [
        {
          move: 'Nc5', line: 'b6 Nb3 e6',
          says: 'Their knight jumps forward and pokes at b7.',
          why: '...b6 defends and kicks the knight back.',
          leads: 'The knight retreats and you develop comfortably.', verdict: 'equal',
        },
        {
          move: 'Bd3', line: 'Bxe4 Bxe4 Nf6',
          says: 'They add a defender to their knight.',
          why: 'Swap it off now, then hit the bishop with your knight.',
          leads: 'You develop with a free move.', verdict: 'equal',
        },
        {
          move: 'Nf3', kind: 'mistake', line: 'Bxe4 Ng5 Bg6',
          says: 'They forgot that your bishop is attacking their knight on e4.',
          why: 'Take the knight: nothing can take back.',
          leads: 'You are a whole piece ahead. Just move the bishop out of danger.', verdict: 'good',
        },
      ],
      'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6': [
        {
          move: 'Nf3', line: 'Nd7 Bd3 Bxd3 Qxd3 e6',
          says: 'Quiet development.',
          why: '...Nd7 stops their knight coming to e5.',
          leads: 'A very solid position for you.', verdict: 'equal',
        },
        {
          move: 'Bc4', line: 'e6 N1e2 Nf6',
          says: 'Their bishop aims at your f7 and e6.',
          why: '...e6 shuts that diagonal.',
          leads: 'Your pieces come out without trouble.', verdict: 'equal',
        },
        {
          move: 'N1e2', line: 'e6 h4 h6 Nf4 Bh7',
          says: 'Their knight is heading for f4, near your bishop.',
          why: '...e6 first; when h4 comes, make room with ...h6.',
          leads: 'Your bishop stays safe on h7.', verdict: 'equal',
        },
      ],
      'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6': [
        {
          move: 'h5', line: 'Bh7 Nf3 Nd7',
          says: 'They push the pawn on.',
          why: 'Your bishop simply goes to its hiding place.',
          leads: 'You reach the main line.', verdict: 'equal',
        },
        {
          move: 'Bd3', line: 'Bxd3 Qxd3 e6',
          says: 'They offer to swap bishops straight away.',
          why: 'Accept: your bishop was the one being chased.',
          leads: 'A calm, solid position.', verdict: 'equal',
        },
      ],
      'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7': [
        {
          move: 'Bd3', line: 'Bxd3 Qxd3 e6',
          says: 'They offer to swap bishops.',
          why: 'Accept the swap.',
          leads: 'A calm, solid position.', verdict: 'equal',
        },
        {
          move: 'Bc4', line: 'e6 Qe2 Ngf6',
          says: 'Their bishop aims at e6 and f7.',
          why: '...e6 blocks it.',
          leads: 'You finish developing and castle.', verdict: 'equal',
        },
        {
          move: 'Ne5', kind: 'mistake', line: 'Nxe5 dxe5 Qa5+ Bd2 Qxe5+',
          says: 'Their knight jumps to e5 although your knight guards that square.',
          why: 'Take it. When the pawn takes back, a check on a5 picks that pawn up.',
          leads: 'You come out a pawn ahead.', verdict: 'good',
        },
      ],
      'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7': [
        {
          move: 'Bc4', line: 'e6 Qe2 Ngf6',
          says: 'Their bishop aims at e6 and f7.',
          why: '...e6 blocks it.',
          leads: 'A solid position. Castle next.', verdict: 'equal',
        },
      ],
    },

    qgd: {
      '': [kingsPawn, english, reti],
      'd4 d5': [
        {
          move: 'Bf4', name: 'London System', line: 'Nf6 e3 c5 c3 Nc6',
          says: 'A calm set-up that many people play.',
          why: 'Develop, then hit d4 with ...c5.',
          leads: 'A balanced game where your pieces come out easily.', verdict: 'equal',
        },
        {
          move: 'Nf3', line: 'Nf6 c4 e6',
          says: 'They develop first and may play c4 next.',
          why: 'Copy: knight out.',
          leads: 'Usually the same Queen’s Gambit Declined.', verdict: 'equal',
        },
        {
          move: 'e4', name: 'Blackmar-Diemer Gambit', kind: 'trap', line: 'dxe4 Nc3 Nf6 f3 exf3 Nxf3',
          says: 'They give up a pawn to get a quick attack.',
          why: 'Take it.',
          leads: 'You are a pawn up. Develop carefully and castle.', verdict: 'good',
        },
        {
          move: 'Bg5', line: 'h6 Bh4 c5',
          says: 'Their bishop comes out early.',
          why: 'Ask the bishop what it wants, then hit the centre.',
          leads: 'You have easy play.', verdict: 'equal',
        },
      ],
      'd4 d5 c4 e6': [
        {
          move: 'Nf3', line: 'Nf6 Nc3 Be7',
          says: 'The same opening in a different order.',
          why: 'Develop as usual.',
          leads: 'You reach the main line.', verdict: 'equal',
        },
        {
          move: 'cxd5', name: 'Exchange Variation', line: 'exd5 Nc3 Nf6 Bg5 Be7',
          says: 'They swap pawns to fix the shape of the centre.',
          why: 'Take back with the e-pawn: it frees your light-squared bishop.',
          leads: 'A clear position with good squares for your pieces.', verdict: 'equal',
        },
        {
          move: 'e3', line: 'Nf6 Nf3 Be7',
          says: 'A quiet move.',
          why: 'Develop as usual.',
          leads: 'A calm game. ...c5 is your later pawn push.', verdict: 'equal',
        },
        {
          move: 'g3', name: 'Catalan Opening', line: 'Nf6 Bg2 Be7 Nf3 O-O',
          says: 'Their bishop goes to g2 to press along the long diagonal.',
          why: 'Develop and castle.',
          leads: 'A safe position. Watch your queen’s-side pawns.', verdict: 'equal',
        },
      ],
      'd4 d5 c4 e6 Nc3 Nf6': [
        {
          move: 'Nf3', line: 'Be7 Bf4 O-O e3',
          says: 'They develop the knight before the bishop.',
          why: 'Bishop out, then castle.',
          leads: 'A solid position.', verdict: 'equal',
        },
        {
          move: 'cxd5', name: 'Exchange Variation', line: 'exd5 Bg5 c6 e3 Be7',
          says: 'They swap pawns.',
          why: 'Take back with the e-pawn, then support d5 with ...c6.',
          leads: 'A clear plan: your pieces behind a firm d5 pawn.', verdict: 'equal',
        },
        {
          move: 'Bf4', line: 'Be7 e3 O-O',
          says: 'Their bishop takes a different diagonal.',
          why: 'Develop and castle.',
          leads: 'A solid position. ...c5 comes next.', verdict: 'equal',
        },
      ],
      'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7': [
        {
          move: 'Nf3', line: 'O-O e3 h6',
          says: 'The same position in a different order.',
          why: 'Castle.',
          leads: 'You reach the main line.', verdict: 'equal',
        },
        {
          move: 'cxd5', line: 'exd5 e3 c6 Bd3 Nbd7',
          says: 'They swap pawns.',
          why: 'Take back with the e-pawn.',
          leads: 'A solid position with a clear plan.', verdict: 'equal',
        },
        {
          move: 'Bxf6', line: 'Bxf6 Nf3 O-O',
          says: 'They give up their good bishop for your knight.',
          why: 'Take back with the bishop.',
          leads: 'You have two bishops, a long-term plus.', verdict: 'equal',
        },
      ],
      'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O': [
        {
          move: 'Rc1', line: 'h6 Bh4 b6',
          says: 'Their rook gets ready for the c-file.',
          why: 'Ask the bishop, then make room for yours on b7.',
          leads: 'You carry on with your plan.', verdict: 'equal',
        },
        {
          move: 'Qc2', line: 'h6 Bh4 c5',
          says: 'Their queen looks at h7.',
          why: 'Ask the bishop, then strike with ...c5.',
          leads: 'You get play in the centre.', verdict: 'equal',
        },
        {
          move: 'Bd3', line: 'dxc4 Bxc4 c5',
          says: 'Their bishop comes to d3.',
          why: 'Now take on c4: their bishop has to move a second time.',
          leads: 'You gain time and free your position.', verdict: 'equal',
        },
      ],
      'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6': [
        {
          move: 'Bxf6', line: 'Bxf6 Rc1 c6',
          says: 'They swap bishop for knight.',
          why: 'Take back with the bishop.',
          leads: 'You have the two bishops.', verdict: 'equal',
        },
        {
          move: 'Bf4', line: 'c5 dxc5 Bxc5',
          says: 'Their bishop drops back to f4.',
          why: 'Free your game with ...c5.',
          leads: 'Your pieces become active.', verdict: 'equal',
        },
      ],
    },

    'italian-black': {
      '': [queensPawn, english, reti],
      'e4 e5': [
        {
          move: 'Bc4', name: "Bishop's Opening", line: 'Nf6 d3 c6',
          says: 'Their bishop looks at your f7 early.',
          why: 'Develop with an attack on e4.',
          leads: 'You can follow up with ...d5.', verdict: 'equal',
        },
        {
          move: 'Nc3', name: 'Vienna Game', line: 'Nf6 f4 d5',
          says: 'They may push f4 next to attack your e5 pawn.',
          why: 'Knight out. If f4 comes, hit back with ...d5.',
          leads: 'A fair fight in the centre.', verdict: 'equal',
        },
        {
          move: 'f4', name: "King's Gambit", kind: 'trap', line: 'Bc5 Nf3 d6',
          says: 'They offer a pawn to open lines towards your king.',
          why: 'Just say no: ...Bc5 develops. If they take on e5 too soon, ...Qh4+ wins.',
          leads: 'A safe, solid position.', verdict: 'equal',
        },
        {
          move: 'd4', name: 'Centre Game', line: 'exd4 Qxd4 Nc6 Qe3 Nf6',
          says: 'They open the centre at once and their queen comes out early.',
          why: 'Take, then chase the queen with your knight.',
          leads: 'You are ahead in development.', verdict: 'good',
        },
        {
          move: 'Qh5', name: "Scholar's Mate attempt", kind: 'trap', line: 'Nc6 Bc4 g6 Qf3 Nf6',
          says: 'They want to take e5 and then mate you on f7.',
          why: 'First protect e5. When the bishop joins in, block with ...g6.',
          leads: 'Their trick has failed: their queen gets chased about while you develop.', verdict: 'equal',
        },
        {
          move: 'Qf3', kind: 'trap', line: 'Nc6 Bc4 Nf6',
          says: 'Their queen lines up towards f7.',
          why: 'Develop; the knight on f6 will block the queen.',
          leads: 'f7 is safe and their queen is in the way of their own knight.', verdict: 'good',
        },
      ],
      'e4 e5 Nf3 Nc6': [
        {
          move: 'Bb5', name: 'Ruy Lopez', line: 'a6 Ba4 Nf6 O-O Be7',
          says: 'Their bishop leans on the knight that guards your e5 pawn.',
          why: '...a6 asks the bishop what it wants. e5 is not really threatened yet.',
          leads: 'A long, balanced game.', verdict: 'equal',
        },
        {
          move: 'd4', name: 'Scotch Game', line: 'exd4 Nxd4 Nf6',
          says: 'They open the centre.',
          why: 'Take, then attack their e4 pawn.',
          leads: 'Open, active play for both sides.', verdict: 'equal',
        },
        {
          move: 'Nc3', name: 'Four Knights', line: 'Nf6 Bb5 Bb4',
          says: 'Simple development.',
          why: 'Develop your other knight.',
          leads: 'A very safe position.', verdict: 'equal',
        },
        {
          move: 'c3', name: 'Ponziani', line: 'Nf6 d4 Nxe4 d5 Ne7',
          says: 'They want to build a big centre with d4.',
          why: 'Attack e4 before they are ready.',
          leads: 'A lively but fair position.', verdict: 'equal',
        },
      ],
      'e4 e5 Nf3 Nc6 Bc4 Bc5': [
        {
          move: 'd3', line: 'Nf6 Nc3 d6',
          says: 'A calm move.',
          why: 'Keep developing.',
          leads: 'A quiet, level game.', verdict: 'equal',
        },
        {
          move: 'O-O', line: 'Nf6 d3 d6',
          says: 'They castle early.',
          why: 'Keep developing.',
          leads: 'A quiet, level game. Castle next.', verdict: 'equal',
        },
        {
          move: 'b4', name: 'Evans Gambit', kind: 'trap', line: 'Bxb4 c3 Ba5 d4 d6',
          says: 'They give away a pawn to build a centre quickly.',
          why: 'Take it, then bring the bishop back to a5.',
          leads: 'You are a pawn up, but develop and castle fast.', verdict: 'careful',
        },
        {
          move: 'Ng5', kind: 'mistake', line: 'Qxg5 d4 Qxg2',
          says: 'Their knight jumps to g5 to attack f7, and forgets about your queen.',
          why: 'Take it: your e-pawn has moved, so your queen has a clear road to g5. If d4 then hits your queen, ...Qxg2 is stronger still.',
          leads: 'You are a piece ahead.', verdict: 'good',
        },
      ],
      'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6': [
        {
          move: 'd4', line: 'exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5',
          says: 'They strike in the centre.',
          why: 'Take, give a check, then hit back with ...d5.',
          leads: 'Their big centre disappears and the game is level.', verdict: 'equal',
        },
        {
          move: 'Ng5', kind: 'trap', line: 'O-O d3 h6',
          says: 'Their knight and bishop attack f7.',
          why: 'Castle: your rook and king both defend f7.',
          leads: '...h6 then sends the knight back.', verdict: 'good',
        },
        {
          move: 'O-O', line: 'Nxe4 d4 d5',
          says: 'They get the king safe, but leave their e4 pawn with no defender.',
          why: 'Take the free pawn with your knight.',
          leads: 'You are a pawn up. When d4 then hits your bishop, hold your ground with ...d5.', verdict: 'good',
        },
        {
          move: 'b4', line: 'Bb6 d3 d6',
          says: 'They chase your bishop.',
          why: 'Step back, staying on the same diagonal.',
          leads: 'Nothing has changed much.', verdict: 'equal',
        },
      ],
      'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6': [
        {
          move: 'Nbd2', line: 'a6 Bb3 O-O',
          says: 'The knight starts its journey to f1 and g3.',
          why: 'Make a retreat square for your bishop, then castle.',
          leads: 'A level, slow position.', verdict: 'equal',
        },
        {
          move: 'Bg5', line: 'h6 Bh4 g5 Bg3',
          says: 'They pin your knight.',
          why: 'Chase the bishop. This is safe because you have not castled yet.',
          leads: 'The pin is broken.', verdict: 'equal',
        },
      ],
    },

    'flank-black': {
      '': [
        kingsPawn,
        queensPawn,
        {
          move: 'c4', name: 'English Opening', line: 'e6 Nf3 d5',
          says: 'They start from the side.',
          why: 'Prepare ...d5; at once it would bring your queen out too early.',
          leads: 'You reach the same set-up as this lesson.', verdict: 'equal',
        },
        {
          move: 'g3', line: 'd5 Bg2 Nf6',
          says: 'Their bishop is going to the long diagonal.',
          why: 'Take the centre.',
          leads: 'The same set-up works.', verdict: 'equal',
        },
        {
          move: 'b3', line: 'd5 Bb2 Nf6',
          says: 'Their bishop is going to b2.',
          why: 'Take the centre.',
          leads: 'The same set-up works.', verdict: 'equal',
        },
        {
          move: 'f4', name: "Bird's Opening", line: 'd5 Nf3 Nf6',
          says: 'They start with the f-pawn, which loosens their king a little.',
          why: 'Take the centre.',
          leads: 'A comfortable position.', verdict: 'equal',
        },
      ],
      'Nf3 d5': [
        {
          move: 'g3', line: 'Nf6 Bg2 e6',
          says: 'Their bishop is going to g2.',
          why: 'Develop and support d5.',
          leads: 'The same set-up works.', verdict: 'equal',
        },
        {
          move: 'd4', line: 'Nf6 c4 e6',
          says: 'Now it turns into a Queen’s Gambit.',
          why: 'Play it like your Queen’s Gambit Declined.',
          leads: 'A position you already know.', verdict: 'equal',
        },
        {
          move: 'e3', line: 'Nf6 c4 e6',
          says: 'A quiet move.',
          why: 'Develop.',
          leads: 'A calm, level game.', verdict: 'equal',
        },
        {
          move: 'b3', line: 'Nf6 Bb2 e6',
          says: 'Their bishop is going to b2.',
          why: 'Develop and support d5.',
          leads: 'The same set-up works.', verdict: 'equal',
        },
      ],
      'Nf3 d5 c4 e6': [
        {
          move: 'Nc3', line: 'Nf6 d4 Be7',
          says: 'They add pressure on d5.',
          why: 'Defend it with a knight.',
          leads: 'A Queen’s Gambit Declined by another road.', verdict: 'equal',
        },
        {
          move: 'cxd5', line: 'exd5 d4 Nf6',
          says: 'They swap pawns.',
          why: 'Take back with the e-pawn: it frees your bishop.',
          leads: 'A level position with room for your pieces.', verdict: 'equal',
        },
        {
          move: 'd4', line: 'Nf6 Nc3 Be7',
          says: 'Now it is a Queen’s Gambit Declined.',
          why: 'Play it like that lesson.',
          leads: 'A position you already know.', verdict: 'equal',
        },
        {
          move: 'b3', line: 'Nf6 Bb2 Be7',
          says: 'Their bishop is going to b2.',
          why: 'Carry on developing.',
          leads: 'Castle next.', verdict: 'equal',
        },
      ],
      'Nf3 d5 c4 e6 g3 Nf6': [
        {
          move: 'd4', line: 'Be7 Bg2 O-O',
          says: 'They take the centre after all.',
          why: 'Carry on developing.',
          leads: 'You castle and have a solid game.', verdict: 'equal',
        },
      ],
      'Nf3 d5 c4 e6 g3 Nf6 Bg2 Be7': [
        {
          move: 'd4', line: 'O-O O-O c6',
          says: 'They take the centre now.',
          why: 'Castle first.',
          leads: 'A solid position. ...c6 or ...c5 comes next.', verdict: 'equal',
        },
      ],
    },
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = BRANCHES;
