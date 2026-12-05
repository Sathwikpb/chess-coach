/* openings.js: standard opening lines, their ideas, and the classic traps.
 * Each move is "SAN" or "SAN|what the move is for".
 * Wrapped in a function so the Web Worker can be built from its own source.
 */
function createOpeningBook(E) {
  'use strict';

  const GROUPS = [
    { id: 'start', name: 'Learn these first' },
    { id: 'open', name: 'Open games (1.e4 e5)' },
    { id: 'semi', name: 'Other replies to 1.e4' },
    { id: 'closed', name: "Queen's pawn games (1.d4)" },
    { id: 'indian', name: 'Indian defences (1.d4 Nf6)' },
    { id: 'flank', name: 'Flank openings' },
  ];

  const LINES = [
    {
      id: 'italian', name: 'Italian Game', group: 'start', side: 'w', level: 1,
      idea: 'Fast, natural development aimed at f7. The best first opening to learn as White.',
      plan: 'Play h3, bring the knight d2-f1-g3, and push d4 once your pieces are ready.',
      moves: [
        'e4|Takes the centre and opens lines for your queen and bishop.',
        'e5|Black claims an equal share of the centre.',
        'Nf3|Develops a knight and attacks the e5 pawn at the same time.',
        'Nc6|Defends e5 while developing a piece.',
        'Bc4|The Italian bishop. It aims at f7, the weakest square near the black king (only the king defends it).',
        'Bc5|Black mirrors you and eyes your f2 square.',
        'c3|Prepares d4 to build a big pawn centre.',
        'Nf6|Develops and attacks your e4 pawn.',
        'd3|Defends e4 and opens your dark-squared bishop. A calm, safe setup.',
        'd6|Black supports e5 and frees the c8 bishop.',
        'O-O|King to safety, rook towards the centre.',
        'O-O|Black gets the king safe too.',
        'Re1|Backs up the e-pawn and prepares d4 later.',
        'a6|Gives the c5 bishop a retreat square on a7.',
        'Bb3|Steps back early so ...Na5 or ...b5 cannot chase the bishop away.',
        'Ba7|Keeps the bishop on its good diagonal, out of reach of d4.',
        'Nbd2|The knight starts its trip to f1 and then g3 or e3.',
      ],
    },
    {
      id: 'london', name: 'London System', group: 'start', side: 'w', level: 1,
      idea: 'One reliable setup against almost anything. Very little to memorise.',
      plan: 'Aim for Ne5, then a kingside attack with Qf3 or f4.',
      moves: [
        'd4|Takes the centre. Your queen already protects this pawn.',
        'd5|Black does the same.',
        'Bf4|The London bishop: get it out BEFORE e3 locks it in.',
        'Nf6|Develops and controls e4.',
        'e3|Solid, and it opens your other bishop.',
        'c5|Black hits your centre from the side.',
        'c3|Builds a sturdy pawn triangle: c3, d4, e3.',
        'Nc6|Adds more pressure on d4.',
        'Nd2|Develops without blocking the c-pawn structure.',
        'e6|Opens the dark-squared bishop.',
        'Ngf3|Completes the knights and controls e5.',
        'Bd6|Challenges your best bishop.',
        'Bg3|Keeps the bishop. If Black takes on g3, recapturing opens the h-file for your rook.',
        'O-O|Black castles.',
        'Bd3|Points at h7, the usual target of the London attack.',
      ],
    },
    {
      id: 'caro-classical', name: 'Caro-Kann: Classical', group: 'start', side: 'b', level: 1,
      idea: 'A rock-solid answer to 1.e4 as Black. Your pieces come out without getting in each other’s way.',
      plan: 'Finish with ...e6, ...Ngf6, ...Be7 and castle.',
      moves: [
        'e4',
        'c6|The Caro-Kann: prepares ...d5 without shutting in your c8 bishop.',
        'd4|White takes the full centre.',
        'd5|Challenge it straight away.',
        'Nc3|Defends e4.',
        'dxe4|Release the tension on your terms.',
        'Nxe4',
        'Bf5|Develop the bishop outside the pawn chain, attacking the knight.',
        'Ng3|The knight retreats and hits your bishop.',
        'Bg6|Stay on the diagonal.',
        'h4|White threatens h5 to trap the bishop.',
        'h6|Gives the bishop a hiding place on h7.',
        'Nf3',
        'Nd7|Stops White’s knight from jumping to e5.',
        'h5',
        'Bh7',
        'Bd3|White offers to trade your good bishop.',
        'Bxd3',
        'Qxd3',
      ],
    },
    {
      id: 'qgd', name: "Queen's Gambit Declined", group: 'start', side: 'b', level: 1,
      idea: 'The classic, dependable answer to 1.d4 as Black.',
      plan: 'Develop the last bishop to b7, then free yourself with ...c5.',
      moves: [
        'd4',
        'd5|Takes an equal share of the centre.',
        'c4|The Queen’s Gambit: offers a side pawn to pull your d-pawn away from the centre.',
        'e6|Declines the gambit and keeps a firm grip on d5.',
        'Nc3|Adds pressure on d5.',
        'Nf6|Defends d5 and develops.',
        'Bg5|Pins your knight to the queen.',
        'Be7|Breaks the pin and prepares to castle.',
        'e3',
        'O-O|King safe before anything else.',
        'Nf3',
        'h6|Asks the bishop what it wants.',
        'Bh4',
        'b6|Prepares ...Bb7 to solve your light-squared bishop.',
      ],
    },
    {
      id: 'italian-black', name: 'Answering 1.e4 with 1...e5', group: 'start', side: 'b', level: 1,
      idea: 'Mirror White: take the centre, bring your pieces out and castle. Easy to remember.',
      plan: 'Keep e5 defended, then bring your last bishop out and connect your rooks.',
      moves: [
        'e4',
        'e5|Take your share of the centre and open lines for your queen and bishop.',
        'Nf3|White attacks your e5 pawn.',
        'Nc6|Defend e5 and develop a piece at the same time.',
        'Bc4|White’s bishop aims at f7, your weakest square.',
        'Bc5|Your bishop takes its best diagonal and eyes f2.',
        'c3|White prepares d4.',
        'Nf6|Develop and attack the e4 pawn.',
        'd3|White defends e4.',
        'd6|Support e5 and free your other bishop.',
        'O-O',
        'O-O|Your king is safe and your rook is ready.',
      ],
    },
    {
      id: 'flank-black', name: 'Answering 1.Nf3 or 1.c4', group: 'start', side: 'b', level: 1,
      idea: 'When White does not open with a centre pawn, take the centre yourself with one calm setup.',
      plan: 'Finish with ...c6 or ...c5 and develop your last bishop.',
      moves: [
        'Nf3',
        'd5|Take the centre while White waits.',
        'c4',
        'e6|Support d5 and open your f8 bishop.',
        'g3',
        'Nf6|Develop and defend d5 again.',
        'Bg2',
        'Be7|A safe, simple square that lets you castle.',
        'O-O',
        'O-O|King safe. You have a solid game.',
      ],
    },
    {
      id: 'italian-d4', name: 'Italian: central attack (c3 + d4)', group: 'open', side: 'w', level: 2,
      idea: 'The aggressive version of the Italian: open the centre while Black’s king is still there.',
      plan: 'Your pieces are active: attack before the game simplifies into an endgame.',
      moves: [
        'e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6',
        'd4|Strikes the centre, with c3 ready to recapture.',
        'exd4',
        'cxd4|Now you own a big pawn centre.',
        'Bb4+|Black must act fast: this check wins time to hit the centre.',
        'Bd2|Blocks the check and develops.',
        'Bxd2+',
        'Nbxd2|Recaptures while developing the other knight.',
        'd5|The key counter-blow against your centre.',
        'exd5',
        'Nxd5',
        'Qb3|Hits the d5 knight and eyes f7.',
        'Nce7|Holds the knight on d5.',
        'O-O',
        'O-O',
        'Rfe1',
      ],
    },
    {
      id: 'two-knights', name: 'Two Knights Defence', group: 'open', side: 'b', level: 2,
      idea: 'Counter-attack against the Italian, and the right way to meet the dangerous Ng5.',
      plan: 'You are a pawn down but well ahead in development: castle and attack.',
      moves: [
        'e4', 'e5', 'Nf3', 'Nc6', 'Bc4',
        'Nf6|Counter-attacks e4 instead of copying with ...Bc5.',
        'Ng5|White attacks f7 twice (knight and bishop).',
        'd5|The only good answer: block the bishop’s diagonal.',
        'exd5',
        'Na5|Do NOT take back on d5. Hit the bishop instead.',
        'Bb5+',
        'c6',
        'dxc6',
        'bxc6|You gave a pawn for quick development and open lines.',
        'Be2',
        'h6|Kick the knight.',
        'Nf3',
        'e4|Gain space and chase the knight again.',
        'Ne5',
        'Bd6',
      ],
    },
    {
      id: 'four-knights', name: 'Four Knights Game', group: 'open', side: 'w', level: 1,
      idea: 'The simplest good opening: knights first, then bishops, then castle.',
      plan: 'A very safe setup. Great for practising piece play without sharp traps.',
      moves: [
        'e4', 'e5', 'Nf3', 'Nc6',
        'Nc3|Plain development that also protects e4.',
        'Nf6',
        'Bb5|Pressures the knight that guards e5.',
        'Bb4',
        'O-O',
        'O-O',
        'd3',
        'd6',
        'Bg5|Pins the f6 knight to the queen.',
      ],
    },
    {
      id: 'ruy-closed', name: 'Ruy Lopez (Spanish)', group: 'open', side: 'w', level: 2,
      idea: 'The most respected opening in chess: slow, lasting pressure.',
      plan: 'Play d4, then manoeuvre the knight d2-f1-g3 and squeeze patiently.',
      moves: [
        'e4', 'e5', 'Nf3', 'Nc6',
        'Bb5|The Spanish bishop pressures the knight that guards e5.',
        'a6|Asks the bishop: take or retreat?',
        'Ba4|Retreat, keeping the pressure.',
        'Nf6',
        'O-O|If Black grabs e4 now, you will win the pawn back.',
        'Be7',
        'Re1|Defends e4, so Bxc6 followed by Nxe5 is now a real threat.',
        'b5|Black breaks the pressure.',
        'Bb3',
        'd6',
        'c3|Prepares d4 and gives the bishop a home on c2.',
        'O-O',
        'h3|Stops ...Bg4 pinning your knight before you push d4.',
      ],
    },
    {
      id: 'ruy-berlin', name: 'Ruy Lopez: Berlin Defence', group: 'open', side: 'b', level: 3,
      idea: 'A famous solid defence that often leads straight to an endgame.',
      plan: 'You have the two bishops. Keep the king in the centre and finish developing.',
      moves: [
        'e4', 'e5', 'Nf3', 'Nc6', 'Bb5',
        'Nf6|The Berlin: attack e4 instead of kicking the bishop.',
        'O-O', 'Nxe4', 'd4', 'Nd6', 'Bxc6', 'dxc6', 'dxe5', 'Nf5', 'Qxd8+', 'Kxd8',
      ],
    },
    {
      id: 'scotch', name: 'Scotch Game', group: 'open', side: 'w', level: 1,
      idea: 'Open the centre on move three and get free, active pieces.',
      plan: 'Develop with Nc3 or g3, castle, and use the open lines.',
      moves: [
        'e4', 'e5', 'Nf3', 'Nc6',
        'd4|Opens the centre immediately.',
        'exd4', 'Nxd4', 'Nf6', 'Nxc6', 'bxc6',
        'e5|Chases the knight.',
        'Qe7', 'Qe2', 'Nd5', 'c4',
      ],
    },
    {
      id: 'petrov', name: "Petrov's Defence", group: 'open', side: 'b', level: 2,
      idea: 'Instead of defending e5, attack e4. Very solid if you know move three.',
      plan: 'Develop with ...Nc6 or ...Be7 and castle.',
      moves: [
        'e4', 'e5', 'Nf3',
        'Nf6|Petrov: attack back.',
        'Nxe5',
        'd6|Important! Chase the knight first. Taking e4 at once loses to Qe2.',
        'Nf3', 'Nxe4', 'd4', 'd5', 'Bd3',
      ],
    },
    {
      id: 'philidor', name: 'Philidor Defence', group: 'open', side: 'b', level: 2,
      idea: 'Defend e5 with a pawn and build a compact position.',
      plan: 'Play ...c6 and ...Qc7, then prepare ...b5.',
      moves: [
        'e4', 'e5', 'Nf3',
        'd6|Defends e5 with a pawn.',
        'd4', 'Nf6', 'Nc3', 'Nbd7', 'Bc4', 'Be7', 'O-O', 'O-O',
      ],
    },
    {
      id: 'kings-gambit', name: "King's Gambit", group: 'open', side: 'w', level: 3,
      idea: 'A romantic gambit: give a pawn for attack. Sharp and double-edged.',
      plan: 'Both kings can come under fire. Good calculation practice.',
      moves: [
        'e4', 'e5',
        'f4|Offers a pawn to open the f-file and take over the centre.',
        'exf4',
        'Nf3|Develops and stops ...Qh4+.',
        'g5', 'h4', 'g4', 'Ne5',
      ],
    },
    {
      id: 'vienna', name: 'Vienna Game', group: 'open', side: 'w', level: 2,
      idea: 'Develop the other knight first and keep the f-pawn free to advance.',
      plan: 'Castle and use the half-open f-file.',
      moves: [
        'e4', 'e5', 'Nc3', 'Nf6',
        'f4|The Vienna Gambit idea.',
        'd5|The best answer: counter in the centre.',
        'fxe5', 'Nxe4', 'Nf3',
      ],
    },
    {
      id: 'sicilian-najdorf', name: 'Sicilian: Najdorf', group: 'semi', side: 'b', level: 3,
      idea: 'The most popular fighting defence at the top level.',
      plan: 'Rooks to c8, push ...b5 and attack the queenside while White attacks the king side.',
      moves: [
        'e4',
        'c5|The Sicilian: fights for d4 from the side and unbalances the game.',
        'Nf3', 'd6', 'd4',
        'cxd4|Trade a wing pawn for a centre pawn.',
        'Nxd4', 'Nf6', 'Nc3',
        'a6|The Najdorf move: stops Nb5 and prepares ...b5.',
        'Be3', 'e5', 'Nb3', 'Be6',
      ],
    },
    {
      id: 'sicilian-dragon', name: 'Sicilian: Dragon', group: 'semi', side: 'b', level: 3,
      idea: 'A sharp setup with a powerful bishop on g7.',
      plan: 'Attack with ...Rc8 and ...Qa5, and watch out for White’s h4-h5.',
      moves: [
        'e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3',
        'g6|The Dragon: the bishop will breathe fire down the long diagonal.',
        'Be3', 'Bg7', 'f3', 'O-O', 'Qd2', 'Nc6',
      ],
    },
    {
      id: 'sicilian-sveshnikov', name: 'Sicilian: Sveshnikov', group: 'semi', side: 'b', level: 3,
      idea: 'Accept a weak square on d5 in return for very active pieces.',
      plan: 'Use the bishop pair and push ...f5.',
      moves: [
        'e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3',
        'e5|Chases the knight and takes space.',
        'Ndb5', 'd6', 'Bg5', 'a6', 'Na3', 'b5',
      ],
    },
    {
      id: 'sicilian-taimanov', name: 'Sicilian: Taimanov', group: 'semi', side: 'b', level: 2,
      idea: 'A flexible Sicilian with easy-to-remember moves.',
      plan: 'Follow with ...a6, ...Nf6 and ...Bb4 or ...Be7.',
      moves: [
        'e4', 'c5', 'Nf3',
        'e6|Opens the f8 bishop and keeps options open.',
        'd4', 'cxd4', 'Nxd4', 'Nc6', 'Nc3', 'Qc7',
      ],
    },
    {
      id: 'sicilian-alapin', name: 'Sicilian: Alapin', group: 'semi', side: 'w', level: 2,
      idea: 'A calm, easy way for White to meet the Sicilian.',
      plan: 'Develop with Bd3 or Be3, castle, and enjoy the central space.',
      moves: [
        'e4', 'c5',
        'c3|Prepares d4 so you keep a full pawn centre.',
        'd5', 'exd5', 'Qxd5', 'd4', 'Nf6', 'Nf3', 'e6',
      ],
    },
    {
      id: 'sicilian-closed', name: 'Sicilian: Closed', group: 'semi', side: 'w', level: 2,
      idea: 'Avoid the heavy theory: build up slowly behind a closed centre.',
      plan: 'Castle, then f4-f5 with a kingside attack.',
      moves: ['e4', 'c5', 'Nc3', 'Nc6', 'g3', 'g6', 'Bg2', 'Bg7', 'd3', 'd6'],
    },
    {
      id: 'french-advance', name: 'French: Advance', group: 'semi', side: 'b', level: 2,
      idea: 'Solid, with a clear target: White’s pawn on d4.',
      plan: 'Keep hitting d4. Your light-squared bishop is the piece to improve.',
      moves: [
        'e4',
        'e6|The French: prepares ...d5.',
        'd4', 'd5',
        'e5|White gains space.',
        'c5|Attack the base of White’s pawn chain.',
        'c3', 'Nc6', 'Nf3',
        'Qb6|Piles up on d4 and b2.',
        'a3',
      ],
    },
    {
      id: 'french-winawer', name: 'French: Winawer', group: 'semi', side: 'b', level: 3,
      idea: 'Pin the c3 knight and damage White’s pawns.',
      plan: 'Target the doubled c-pawns and d4.',
      moves: [
        'e4', 'e6', 'd4', 'd5', 'Nc3',
        'Bb4|The Winawer: pins the knight that protects e4.',
        'e5', 'c5', 'a3', 'Bxc3+', 'bxc3', 'Ne7',
      ],
    },
    {
      id: 'french-exchange', name: 'French: Exchange', group: 'semi', side: 'b', level: 1,
      idea: 'White trades in the centre and the position becomes symmetrical and calm.',
      plan: 'Fight for the open e-file.',
      moves: ['e4', 'e6', 'd4', 'd5', 'exd5', 'exd5', 'Nf3', 'Nf6', 'Bd3', 'Bd6', 'O-O', 'O-O'],
    },
    {
      id: 'caro-advance', name: 'Caro-Kann: Advance', group: 'semi', side: 'b', level: 2,
      idea: 'How to meet e5 in the Caro-Kann.',
      plan: 'Pressure d4 with ...Qb6 and bring the king’s knight via e7.',
      moves: [
        'e4', 'c6', 'd4', 'd5',
        'e5|White grabs space.',
        'Bf5|Get the bishop out BEFORE playing ...e6.',
        'Nf3', 'e6', 'Be2', 'c5', 'O-O', 'Nc6',
      ],
    },
    {
      id: 'scandinavian', name: 'Scandinavian Defence', group: 'semi', side: 'b', level: 1,
      idea: 'Challenge e4 on move one. Short and easy to remember.',
      plan: 'Then ...e6, ...Nbd7 and castle. Keep the queen safe.',
      moves: [
        'e4',
        'd5|The Scandinavian: challenge e4 immediately.',
        'exd5', 'Qxd5',
        'Nc3|White develops with a gain of time against your queen.',
        'Qa5|A safe square for the queen.',
        'd4', 'Nf6', 'Nf3', 'c6', 'Bc4', 'Bf5',
      ],
    },
    {
      id: 'pirc', name: 'Pirc Defence', group: 'semi', side: 'b', level: 2,
      idea: 'Let White build a centre, then attack it.',
      plan: 'Strike with ...c5 or ...e5 at the right moment.',
      moves: [
        'e4', 'd6', 'd4', 'Nf6', 'Nc3',
        'g6|Prepares a bishop on g7 that watches the centre.',
        'f4', 'Bg7', 'Nf3', 'O-O',
      ],
    },
    {
      id: 'alekhine', name: "Alekhine's Defence", group: 'semi', side: 'b', level: 3,
      idea: 'Tempt White’s pawns forward and then undermine them.',
      plan: 'Break up the centre with ...Nc6 and ...dxe5.',
      moves: [
        'e4',
        'Nf6|Invites White’s pawn forward.',
        'e5', 'Nd5', 'd4', 'd6', 'Nf3', 'Bg4', 'Be2', 'e6',
      ],
    },
    {
      id: 'qgd-exchange', name: "Queen's Gambit: Exchange", group: 'closed', side: 'w', level: 2,
      idea: 'Fix the pawn structure early and play a clear long-term plan.',
      plan: 'The "minority attack": push b4-b5 to create a weak pawn for Black.',
      moves: [
        'd4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6',
        'cxd5|Fixes the structure and keeps the diagonal for your bishop.',
        'exd5', 'Bg5', 'c6', 'e3', 'Be7', 'Bd3',
      ],
    },
    {
      id: 'qga', name: "Queen's Gambit Accepted", group: 'closed', side: 'b', level: 2,
      idea: 'Take the c4 pawn, give it back, and develop freely.',
      plan: 'Challenge the centre with ...c5, then ...b5 and ...Bb7.',
      moves: [
        'd4', 'd5', 'c4',
        'dxc4|Accepts. Do not try to hang on to the pawn.',
        'Nf3', 'Nf6', 'e3', 'e6', 'Bxc4', 'c5', 'O-O', 'a6',
      ],
    },
    {
      id: 'slav', name: 'Slav Defence', group: 'closed', side: 'b', level: 2,
      idea: 'Support d5 with the c-pawn so your light-squared bishop stays free.',
      plan: 'Castle, then ...Nbd7 and a break with ...e5 or ...c5.',
      moves: [
        'd4', 'd5', 'c4',
        'c6|The Slav: supports d5 and keeps the c8 bishop free.',
        'Nf3', 'Nf6', 'Nc3', 'dxc4',
        'a4|Stops ...b5.',
        'Bf5', 'e3', 'e6', 'Bxc4', 'Bb4', 'O-O',
      ],
    },
    {
      id: 'semi-slav', name: 'Semi-Slav: Meran', group: 'closed', side: 'b', level: 3,
      idea: 'A rich, solid setup with queenside counterplay.',
      plan: 'Follow with ...a6 and ...c5.',
      moves: ['d4', 'd5', 'c4', 'c6', 'Nc3', 'Nf6', 'Nf3', 'e6', 'e3', 'Nbd7', 'Bd3', 'dxc4', 'Bxc4', 'b5'],
    },
    {
      id: 'colle', name: 'Colle System', group: 'closed', side: 'w', level: 2,
      idea: 'A quiet setup that prepares a central break with e4.',
      plan: 'Prepare e4 to open the diagonal of your d3 bishop.',
      moves: ['d4', 'd5', 'Nf3', 'Nf6', 'e3', 'e6', 'Bd3', 'c5', 'c3', 'Nc6', 'Nbd2', 'Bd6', 'O-O', 'O-O'],
    },
    {
      id: 'dutch', name: 'Dutch Defence', group: 'closed', side: 'b', level: 3,
      idea: 'Fight for e4 with the f-pawn and play for a kingside attack.',
      plan: 'Typical idea: ...Qe8-h5 and attack.',
      moves: [
        'd4',
        'f5|The Dutch: takes control of e4 from the side.',
        'g3', 'Nf6', 'Bg2', 'e6', 'Nf3', 'Be7', 'O-O', 'O-O', 'c4', 'd6',
      ],
    },
    {
      id: 'kings-indian', name: "King's Indian Defence", group: 'indian', side: 'b', level: 2,
      idea: 'Castle fast, let White take space, then hit back hard.',
      plan: 'Move the f6 knight, play ...f5 and attack White’s king.',
      moves: [
        'd4',
        'Nf6|Stops White from playing e4 for free.',
        'c4', 'g6', 'Nc3',
        'Bg7|This bishop will pressure the centre all game.',
        'e4', 'd6', 'Nf3', 'O-O', 'Be2',
        'e5|The counter-strike.',
        'O-O', 'Nc6', 'd5', 'Ne7',
      ],
    },
    {
      id: 'nimzo', name: 'Nimzo-Indian Defence', group: 'indian', side: 'b', level: 2,
      idea: 'One of the most reliable defences: control e4 with pieces.',
      plan: 'Often you trade on c3 to give White doubled pawns.',
      moves: [
        'd4', 'Nf6', 'c4', 'e6', 'Nc3',
        'Bb4|Pins the knight and fights for e4.',
        'e3', 'O-O', 'Bd3', 'd5', 'Nf3', 'c5', 'O-O',
      ],
    },
    {
      id: 'queens-indian', name: "Queen's Indian Defence", group: 'indian', side: 'b', level: 3,
      idea: 'Control e4 with a bishop on b7 or a6.',
      plan: 'Play ...c6 and ...d5 to challenge the centre.',
      moves: [
        'd4', 'Nf6', 'c4', 'e6', 'Nf3',
        'b6|The bishop will watch e4 from the side.',
        'g3', 'Ba6', 'b3', 'Bb4+', 'Bd2', 'Be7',
      ],
    },
    {
      id: 'grunfeld', name: 'Grünfeld Defence', group: 'indian', side: 'b', level: 3,
      idea: 'Give White a big centre on purpose, then bombard it.',
      plan: 'Hit the centre with ...c5, ...Nc6 and ...Bg4.',
      moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5', 'cxd5', 'Nxd5', 'e4', 'Nxc3', 'bxc3', 'Bg7', 'Bc4', 'c5'],
    },
    {
      id: 'benoni', name: 'Modern Benoni', group: 'indian', side: 'b', level: 3,
      idea: 'An unbalanced structure with chances for both sides.',
      plan: 'Use the half-open e-file and your queenside pawns.',
      moves: ['d4', 'Nf6', 'c4', 'c5', 'd5', 'e6', 'Nc3', 'exd5', 'cxd5', 'd6', 'e4', 'g6'],
    },
    {
      id: 'catalan', name: 'Catalan Opening', group: 'indian', side: 'w', level: 3,
      idea: "Queen's Gambit plus a bishop on g2.",
      plan: 'The g2 bishop pressures the queenside for the whole game.',
      moves: ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2', 'Be7', 'Nf3', 'O-O', 'O-O'],
    },
    {
      id: 'english', name: 'English Opening', group: 'flank', side: 'w', level: 2,
      idea: 'Control d5 from the side.',
      plan: 'Use the c-file and the long diagonal.',
      moves: [
        'c4|The English: controls d5 from the side.',
        'e5', 'Nc3', 'Nf6', 'Nf3', 'Nc6', 'g3', 'd5', 'cxd5', 'Nxd5', 'Bg2', 'Nb6',
      ],
    },
    {
      id: 'english-symmetrical', name: 'English: Symmetrical', group: 'flank', side: 'w', level: 3,
      idea: 'Both sides mirror each other and manoeuvre.',
      plan: 'Castle, then look for the d4 or b4 break.',
      moves: ['c4', 'c5', 'Nf3', 'Nc6', 'Nc3', 'g6', 'g3', 'Bg7', 'Bg2'],
    },
    {
      id: 'reti', name: 'Réti Opening', group: 'flank', side: 'w', level: 3,
      idea: 'Control the centre with pieces before committing pawns.',
      plan: 'Castle, then b3/Bb2 or d4 depending on Black’s setup.',
      moves: [
        'Nf3|Flexible: controls d4 and e5 without committing a pawn.',
        'd5', 'c4', 'e6', 'g3', 'Nf6', 'Bg2', 'Be7', 'O-O', 'O-O',
      ],
    },
    {
      id: 'kia', name: "King's Indian Attack", group: 'flank', side: 'w', level: 2,
      idea: 'The same first moves against almost anything.',
      plan: 'Play Nbd2 and e4.',
      moves: ['Nf3', 'd5', 'g3', 'Nf6', 'Bg2', 'c6', 'O-O', 'Bg4', 'd3'],
    },
  ];

  const TRAPS = [
    {
      id: 'scholars-stop', name: "Stop the Scholar's Mate", side: 'b',
      idea: 'Every beginner meets this. Learn the defence once and the early queen only helps you.',
      plan: 'The queen has been chased and you are ahead in development.',
      moves: [
        'e4', 'e5', 'Bc4', 'Nc6',
        'Qh5|White threatens Qxf7 checkmate!',
        'g6|The correct defence: blocks the queen and attacks it.',
        'Qf3|Threatens mate on f7 again.',
        'Nf6|Blocks the f-file and develops.',
        'Ne2', 'Bg7',
      ],
    },
    {
      id: 'scholars', name: "Scholar's Mate (never allow it)", side: 'w',
      idea: 'The four-move checkmate on f7.',
      plan: 'Always ask what a queen and bishop pointed at f7 are threatening.',
      moves: [
        'e4', 'e5', 'Bc4', 'Nc6', 'Qh5',
        'Nf6??|The blunder: attacks the queen but ignores the mate threat.',
        'Qxf7#|Checkmate: the bishop protects the queen.',
      ],
    },
    {
      id: 'fools', name: "Fool's Mate", side: 'b',
      idea: 'The fastest possible checkmate. It shows why the f and g pawns protect your king.',
      plan: 'Keep the pawns in front of your king at home early on.',
      moves: ['f3?|Weakens the king.', 'e5', 'g4??|Opens the diagonal completely.', 'Qh4#'],
    },
    {
      id: 'fried-liver', name: 'Fried Liver Attack', side: 'w',
      idea: 'A famous sacrifice against the Two Knights.',
      plan: 'Black’s king is stuck in the middle: bring every piece to the attack.',
      moves: [
        'e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'Ng5', 'd5', 'exd5',
        'Nxd5?|The risky recapture (...Na5 is right).',
        'Nxf7|A knight sacrifice that drags the king out.',
        'Kxf7', 'Qf3+', 'Ke6',
        'Nc3|Piles more pressure on d5.',
      ],
    },
    {
      id: 'legal', name: "Légal's Mate", side: 'w',
      idea: 'A pin is not always a real pin.',
      plan: 'Before relying on a pin, check what happens if the pinned piece moves anyway.',
      moves: [
        'e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Bg4', 'Nc3',
        'g6?|Too slow.',
        'Nxe5|Ignores the pin on purpose!',
        'Bxd1??|Grabbing the queen walks into mate. ...dxe5 only loses a pawn.',
        'Bxf7+', 'Ke7', 'Nd5#',
      ],
    },
    {
      id: 'blackburne', name: 'Blackburne Shilling Trap', side: 'b',
      idea: 'A cheeky knight move that punishes greed.',
      plan: 'As White, simply take the d4 knight or castle instead of grabbing e5.',
      moves: [
        'e4', 'e5', 'Nf3', 'Nc6', 'Bc4',
        'Nd4?!|Looks odd, but sets a trap.',
        'Nxe5??|Greedy.',
        'Qg5|Attacks e5 and g2 together.',
        'Nxf7??', 'Qxg2', 'Rf1', 'Qxe4+', 'Be2', 'Nf3#',
      ],
    },
    {
      id: 'elephant', name: 'Elephant Trap', side: 'b',
      idea: 'A classic trap in the Queen’s Gambit Declined.',
      plan: 'Black ends up a whole piece ahead.',
      moves: [
        'd4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Nbd7', 'cxd5', 'exd5',
        'Nxd5??|The f6 knight looks pinned...',
        'Nxd5!|...but Black breaks the pin anyway.',
        'Bxd8', 'Bb4+|The point: this check wins the queen back.',
        'Qd2', 'Bxd2+', 'Kxd2', 'Kxd8',
      ],
    },
    {
      id: 'noahs-ark', name: "Noah's Ark Trap", side: 'b',
      idea: 'Pawns can trap a bishop in the Ruy Lopez.',
      plan: 'The b3 bishop is lost.',
      moves: [
        'e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'd6', 'd4', 'b5', 'Bb3', 'Nxd4', 'Nxd4', 'exd4',
        'Qxd4??|The mistake that springs the trap.',
        'c5', 'Qd5', 'Be6', 'Qc6+', 'Bd7', 'Qd5',
        'c4|The bishop on b3 has nowhere to go.',
      ],
    },
  ];

  // Names given to positions reached by these move sequences.
  const NAMES = [
    ['e4', "King's Pawn Opening"], ['d4', "Queen's Pawn Opening"], ['c4', 'English Opening'], ['Nf3', 'Réti Opening'],
    ['e4 e5', 'Open Game'], ['e4 c5', 'Sicilian Defence'], ['e4 e6', 'French Defence'], ['e4 c6', 'Caro-Kann Defence'],
    ['e4 d5', 'Scandinavian Defence'], ['e4 d6', 'Pirc Defence'], ['e4 Nf6', "Alekhine's Defence"],
    ['d4 d5', "Queen's Pawn Game"], ['d4 Nf6', 'Indian Defence'], ['d4 f5', 'Dutch Defence'],
    ['d4 d5 c4', "Queen's Gambit"], ['d4 d5 c4 e6', "Queen's Gambit Declined"],
    ['d4 d5 c4 dxc4', "Queen's Gambit Accepted"], ['d4 d5 c4 c6', 'Slav Defence'],
    ['d4 d5 c4 c6 Nc3 Nf6 Nf3 e6', 'Semi-Slav Defence'], ['d4 d5 c4 e6 Nc3 Nf6 cxd5', "Queen's Gambit: Exchange"],
    ['d4 d5 Bf4', 'London System'], ['d4 d5 Nf3 Nf6 e3', 'Colle System'],
    ['e4 e5 Nf3', "King's Knight Opening"], ['e4 e5 f4', "King's Gambit"], ['e4 e5 Nc3', 'Vienna Game'],
    ['e4 e5 Bc4', "Bishop's Opening"], ['e4 e5 Nf3 Nc6 Bc4', 'Italian Game'],
    ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'Italian Game: Giuoco Piano'], ['e4 e5 Nf3 Nc6 Bc4 Nf6', 'Two Knights Defence'],
    ['e4 e5 Nf3 Nc6 Bb5', 'Ruy Lopez (Spanish)'], ['e4 e5 Nf3 Nc6 Bb5 Nf6', 'Ruy Lopez: Berlin Defence'],
    ['e4 e5 Nf3 Nc6 Bb5 a6', 'Ruy Lopez: Morphy Defence'], ['e4 e5 Nf3 Nc6 d4', 'Scotch Game'],
    ['e4 e5 Nf3 Nc6 Nc3', 'Three Knights Game'], ['e4 e5 Nf3 Nc6 Nc3 Nf6', 'Four Knights Game'],
    ['e4 e5 Nf3 Nf6', "Petrov's Defence"], ['e4 e5 Nf3 d6', 'Philidor Defence'],
    ['e4 c5 c3', 'Sicilian: Alapin'], ['e4 c5 Nc3', 'Sicilian: Closed'],
    ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'Sicilian: Najdorf'],
    ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', 'Sicilian: Dragon'],
    ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5', 'Sicilian: Sveshnikov'],
    ['e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6', 'Sicilian: Taimanov'],
    ['e4 e6 d4 d5 e5', 'French: Advance'], ['e4 e6 d4 d5 Nc3 Bb4', 'French: Winawer'],
    ['e4 e6 d4 d5 exd5', 'French: Exchange'], ['e4 c6 d4 d5 e5', 'Caro-Kann: Advance'],
    ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5', 'Caro-Kann: Classical'],
    ['d4 Nf6 c4 g6 Nc3 Bg7', "King's Indian Defence"], ['d4 Nf6 c4 g6 Nc3 d5', 'Grünfeld Defence'],
    ['d4 Nf6 c4 e6 Nc3 Bb4', 'Nimzo-Indian Defence'], ['d4 Nf6 c4 e6 Nf3 b6', "Queen's Indian Defence"],
    ['d4 Nf6 c4 e6 g3', 'Catalan Opening'], ['d4 Nf6 c4 c5', 'Benoni Defence'],
    ['c4 e5', 'English: Reversed Sicilian'], ['c4 c5', 'English: Symmetrical'], ['Nf3 d5 g3', "King's Indian Attack"],
  ];

  /** Expand a line into steps with positions, ready for the trainer and the index. */
  function steps(line) {
    const pos = new E.Position();
    return line.moves.map((item) => {
      const bar = item.indexOf('|');
      const label = bar < 0 ? item : item.slice(0, bar);
      const note = bar < 0 ? '' : item.slice(bar + 1);
      const move = pos.parseMove(label);
      if (move === null) throw new Error('Illegal book move "' + label + '" in ' + line.id + ' at ' + pos.fen());
      const fenBefore = pos.fen();
      const key = pos.key();
      pos.make(move);
      return { label, note, uci: E.uciOf(move), fenBefore, fenAfter: pos.fen(), key };
    });
  }

  const index = new Map(); // position key -> Map(uci -> entry)
  for (const line of LINES) {
    for (const step of steps(line)) {
      let moves = index.get(step.key);
      if (!moves) index.set(step.key, (moves = new Map()));
      let entry = moves.get(step.uci);
      if (!entry) moves.set(step.uci, (entry = { uci: step.uci, san: step.label.replace(/[!?]/g, ''), note: '', lines: [] }));
      if (!entry.note && step.note) entry.note = step.note;
      if (!entry.lines.includes(line.id)) entry.lines.push(line.id);
    }
  }

  const names = new Map();
  for (const [sequence, name] of NAMES) {
    const pos = new E.Position();
    for (const san of sequence.split(' ')) {
      const move = pos.parseMove(san);
      if (move === null) throw new Error('Bad opening name sequence: ' + sequence);
      pos.make(move);
    }
    names.set(pos.key(), name);
  }

  const nameOf = (pos) => names.get(pos.key()) || '';

  /** Book moves in this position, most common first. */
  function lookup(pos) {
    const moves = index.get(pos.key());
    if (!moves) return [];
    return Array.from(moves.values())
      .map((entry) => {
        const move = pos.parseMove(entry.uci);
        let opening = '';
        if (move !== null) {
          pos.make(move);
          opening = nameOf(pos);
          pos.unmake();
        }
        return { uci: entry.uci, san: entry.san, note: entry.note, lines: entry.lines.slice(), opening, weight: entry.lines.length };
      })
      .sort((a, b) => b.weight - a.weight);
  }

  const lineById = (id) => LINES.find((l) => l.id === id) || TRAPS.find((l) => l.id === id) || null;

  return { groups: GROUPS, lines: LINES, traps: TRAPS, steps, lookup, nameOf, lineById };
}

if (typeof module !== 'undefined' && module.exports) module.exports = createOpeningBook;
