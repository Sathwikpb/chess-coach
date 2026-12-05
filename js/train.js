/* train.js: tactics, your own mistakes, endgames and the blindfold ladder. */
const Train = (() => {
  const { esc, sleep } = UI;
  const EMPTY = '8/8/8/8/8/8/8/8 w - - 0 1';
  const FILES = 'abcdefgh';

  const ENDGAMES = [
    { id: 'two-rooks', title: 'Mate with two rooks', fen: '4k3/8/8/8/8/8/8/R3K2R w - - 0 1',
      goal: 'Use the ladder: one rook fences the king off, the other checks. Then swap their jobs.' },
    { id: 'queen', title: 'Mate with king and queen', fen: '4k3/8/8/8/8/8/8/3QK3 w - - 0 1',
      goal: 'Shrink their box with the queen, then bring your king up. Do not give stalemate.' },
    { id: 'rook', title: 'Mate with king and rook', fen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1',
      goal: 'Cut the king off with the rook, walk your king opposite theirs, then check.' },
    { id: 'pawn', title: 'Promote the pawn', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', promote: true,
      goal: 'Your king leads the way and the pawn follows. Get a new queen safely.' },
  ];

  const DRILLS = [
    { id: 'colour', title: 'Square colours', text: 'Is c5 light or dark? 45 seconds.', target: 20 },
    { id: 'find', title: 'Find the square', text: 'Tap the named square on an unlabelled board. 45 seconds.', target: 15 },
    { id: 'name', title: 'Name the square', text: 'Name the highlighted square. 45 seconds.', target: 12 },
    { id: 'lines', title: 'Diagonals and knight jumps', text: 'Answer in your head, no board. 60 seconds.', target: 12 },
    { id: 'knight', title: 'Knight vision', text: 'Find every square a knight can reach. Best streak.', target: 8 },
    { id: 'follow', title: 'Follow the game', text: 'Hear moves without seeing them, then say what is where. Longest run in half-moves.', target: 10 },
  ];

  const PROMPTS = {
    win: 'find the strongest move', mate1: 'checkmate in one move', mate2: 'checkmate in two moves',
    defend: 'a threat is coming, stop it',
  };

  let root, board = null, panel = null, state = null, view = '', timer = 0;

  function init(section) {
    root = section;
    root.addEventListener('click', onClick);
    root.addEventListener('submit', onSubmit);
    document.addEventListener('keydown', onKey);
  }

  function show(argument) {
    if (argument === 'mistakes') mistakes();
    else if (argument === 'puzzles') puzzles();
    else if (!view || argument === 'menu' || view === 'menu') menu();
  }

  function leave() {
    clearInterval(timer);
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    state = null;
    board = null;
    panel = null;
  }

  // ---------------------------------------------------------------- menu
  function menu() {
    leave();
    view = 'menu';
    const solved = PUZZLES.filter((p) => Store.data.puzzles[p.id]).length;
    const due = Store.data.mistakes.filter(Store.isDue).length;
    const drill = (d, i) => {
      const best = Store.data.drills[d.id] || 0;
      return '<button class="drill-item' + (best >= d.target ? ' done' : '') + '" data-drill="' + d.id + '"><span><b>' +
        (i + 1) + '. ' + d.title + '</b><small>' + d.text + '</small></span><span class="score">' +
        (best >= d.target ? '✓ ' : '') + best + ' / ' + d.target + '</span></button>';
    };
    root.innerHTML = `
      <div class="train">
        <section class="card">
          <h2>Spot the tactic</h2>
          <p>Forks, pins, skewers, discovered attacks and mating patterns, one clean example each.</p>
          <p class="muted">${solved} of ${PUZZLES.length} solved</p>
          <button class="primary" data-act="puzzles">Start puzzles</button>
        </section>
        <section class="card">
          <h2>Fix my mistakes</h2>
          <p>Positions where you went wrong come back until you get them right.</p>
          <p class="muted">${due} due now, ${Store.data.mistakes.length} saved</p>
          <button data-act="mistakes"${due ? '' : ' disabled'}>Practise</button>
        </section>
        <section class="card">
          <h2>Checkmates and endgames</h2>
          ${ENDGAMES.map((e) => '<button class="drill-item' + (Store.data.endgames[e.id] ? ' done' : '') + '" data-endgame="' + e.id +
            '"><span><b>' + e.title + '</b></span><span class="score">' + (Store.data.endgames[e.id] ? '✓' : 'play') + '</span></button>').join('')}
        </section>
        <section class="card wide">
          <h2>Blindfold ladder</h2>
          <p>Blindfold chess is a skill built in steps. Reach each target, in order. After these, play with plain discs, then on an empty board (New game → Board).</p>
          ${DRILLS.map(drill).join('')}
        </section>
      </div>`;
  }

  function frame(title, options) {
    leave();
    root.innerHTML = '<div class="drill-head"><button data-act="menu">← All training</button><h2>' + esc(title) + '</h2></div>' +
      '<div class="layout"><div class="board-col"><div class="board-holder"></div></div>' +
      '<div class="side-col"><div class="card drill-panel" aria-live="polite"></div></div></div>';
    panel = root.querySelector('.drill-panel');
    board = new BoardView(root.querySelector('.board-holder'), options);
  }

  // ---------------------------------------------------------------- tactics
  const movable = {
    canPick: (square) => !!state && !state.done && !state.busy && UI.ownPiece(state.pos, square),
    targets: (square) => UI.targetsFor(state.pos, square),
  };

  function puzzles() {
    frame('Spot the tactic', Object.assign({ onMove: puzzleMove }, movable));
    view = 'puzzles';
    const next = PUZZLES.findIndex((p) => !Store.data.puzzles[p.id]);
    loadPuzzle(next < 0 ? 0 : next);
  }

  function loadPuzzle(index) {
    const puzzle = PUZZLES[(index + PUZZLES.length) % PUZZLES.length];
    state = {
      puzzle, index: PUZZLES.indexOf(puzzle), pos: new E.Position(puzzle.fen), step: 0,
      done: false, busy: false, hint: 0, message: '', last: [], marks: {},
      before: !!Store.data.puzzles[puzzle.id],
    };
    board.setOrientation(state.pos.turn === E.WHITE ? 'w' : 'b');
    paintPuzzle();
  }

  function paintPuzzle(arrows) {
    const s = state;
    board.setFen(s.pos.fen());
    board.set({ arrows: arrows || [], marks: s.marks, lastMove: s.last, check: UI.checkSquare(s.pos), enabled: !s.done && !s.busy });
    const side = new E.Position(s.puzzle.fen).turn === E.WHITE ? 'White' : 'Black';
    panel.innerHTML = '<p class="muted">Puzzle ' + (s.index + 1) + ' of ' + PUZZLES.length +
      (s.before ? ' · solved before' : '') + '</p>' +
      '<h3>' + side + ' to move: ' + PROMPTS[s.puzzle.goal] + '</h3>' +
      (s.done || s.hint ? '<p><span class="badge book">' + esc(s.puzzle.theme) + '</span></p>' : '') +
      (s.message ? '<p>' + esc(UI.prose(s.message)) + '</p>' : '') +
      '<div class="btn-row">' +
      (s.done ? '' : '<button data-act="puzzle-hint">Hint</button><button data-act="puzzle-answer">Show answer</button>') +
      '<button data-act="puzzle-prev">Previous</button>' +
      '<button' + (s.done ? ' class="primary"' : '') + ' data-act="puzzle-next">Next</button></div>';
  }

  const isMate = (pos) => pos.inCheck() && pos.legalMoves().length === 0;
  /** The coach's first reason that does not give the answer away. */
  const spoilerFree = (feedback) => feedback.reasons.find((r) => !r.includes(feedback.best.san)) || '';

  async function puzzleMove(from, to) {
    const s = state;
    if (!s || s.done || s.busy) return;
    const move = await UI.chooseMove(board, s.pos, from, to);
    if (move === null || state !== s) return;
    const expected = [s.puzzle.line[s.step]].concat(s.step === 0 ? s.puzzle.also || [] : []);
    let right = expected.some((san) => s.pos.parseMove(san) === move);
    if (!right && (s.puzzle.goal === 'mate1' || s.step === 2)) {
      s.pos.make(move);
      right = isMate(s.pos);
      s.pos.unmake();
    }
    s.marks = {};
    if (!right) {
      const fen = s.pos.fen();
      const san = s.pos.san(move);
      s.message = 'The move ' + UI.moveText(san) + ' is not it. Checking why…';
      s.busy = true;
      paintPuzzle();
      let why = '';
      try {
        const feedback = await Brain.call('analyzeMove', { game: { fen, moves: [] }, move: E.uciOf(move), timeMs: 400 });
        why = spoilerFree(feedback);
      } catch (error) { console.error(error); }
      if (state !== s) return;
      s.busy = false;
      s.message = 'The move ' + UI.moveText(san) + ' is not it. ' + (why || 'Look again at every check, capture and threat.');
      paintPuzzle();
      return;
    }
    UI.tock((E.flagsOf(move) & E.CAPTURE) !== 0);
    s.pos.make(move);
    s.last = UI.squaresOf(E.uciOf(move));
    s.step++;
    if (s.puzzle.goal === 'mate2' && s.step === 1 && !isMate(s.pos)) {
      s.busy = true;
      s.message = 'Good. Watch their reply…';
      paintPuzzle();
      await sleep(700);
      if (state !== s) return;
      const reply = s.pos.parseMove(s.puzzle.line[1]);
      s.pos.make(reply !== null ? reply : s.pos.legalMoves()[0]);
      s.last = [];
      s.step++;
      s.busy = false;
      s.message = 'Now finish it.';
      paintPuzzle();
      return;
    }
    s.done = true;
    s.message = 'Solved! ' + s.puzzle.why;
    Store.data.puzzles[s.puzzle.id] = true;
    Store.save();
    paintPuzzle();
  }

  async function puzzleAnswer() {
    const s = state;
    if (!s || s.done || s.busy) return;
    s.busy = true;
    for (let i = s.step; i < s.puzzle.line.length; i++) {
      const move = s.pos.parseMove(s.puzzle.line[i]);
      if (move === null) break;
      s.message = 'The move is ' + UI.moveText(s.puzzle.line[i]) + '.';
      paintPuzzle([UI.arrow(E.uciOf(move))]);
      await sleep(1100);
      if (state !== s) return;
      s.pos.make(move);
      s.last = UI.squaresOf(E.uciOf(move));
      paintPuzzle();
      await sleep(400);
      if (state !== s) return;
    }
    s.busy = false;
    s.done = true;
    s.message = s.puzzle.why + ' Try this one again later without help.';
    paintPuzzle();
  }

  function puzzleHint() {
    const s = state;
    s.hint++;
    if (s.hint >= 2) {
      const move = s.pos.parseMove(s.puzzle.line[s.step]);
      if (move !== null) s.marks = { [E.squareName(E.fromOf(move))]: 'pick' };
      s.message = 'The marked piece makes the move.';
    } else s.message = 'Theme: ' + s.puzzle.theme + '. Press Hint again to see which piece.';
    paintPuzzle();
  }

  // ---------------------------------------------------------------- your mistakes
  function mistakes() {
    frame('Fix my mistakes', Object.assign({ onMove: mistakeMove }, movable));
    view = 'mistakes';
    nextMistake();
  }

  function nextMistake() {
    const due = Store.data.mistakes.filter(Store.isDue);
    if (!due.length) {
      state = null;
      board.setFen(E.START_FEN);
      board.set({ enabled: false, arrows: [], lastMove: [], check: null });
      panel.innerHTML = '<h3>Nothing to review</h3><p>Play a coached game. Positions where you make a mistake are saved here.</p>' +
        '<button class="primary" data-act="to-play">Play a game</button>';
      return;
    }
    const item = due[0];
    state = { item, pos: new E.Position(item.fen), done: false, busy: false, missed: false, message: '', due: due.length };
    board.setOrientation(state.pos.turn === E.WHITE ? 'w' : 'b');
    paintMistake();
  }

  function paintMistake(arrows) {
    const s = state;
    board.setFen(s.pos.fen());
    board.set({ arrows: arrows || [], marks: {}, lastMove: [], check: UI.checkSquare(s.pos), enabled: !s.done && !s.busy });
    const side = new E.Position(s.item.fen).turn === E.WHITE ? 'White' : 'Black';
    panel.innerHTML = '<p class="muted">' + s.due + ' to review</p><h3>' + side + ' to move</h3>' +
      '<p>In your game you played ' + UI.chip(s.item.played, side === 'White' ? 'w' : 'b') + ' here, a ' + esc(s.item.kind) + '. Find a better move.</p>' +
      (s.message ? '<p>' + esc(UI.prose(s.message)) + '</p>' : '') +
      '<div class="btn-row">' + (s.done ? '<button class="primary" data-act="mistake-next">Next</button>'
        : '<button data-act="mistake-answer">Show answer</button>') +
      '<button data-act="mistake-drop">Remove this one</button></div>';
  }

  /** Put the reviewed position at the back of the queue, or retire it once mastered. */
  function settle(item, clean) {
    const list = Store.data.mistakes;
    const at = list.indexOf(item);
    if (at >= 0) list.splice(at, 1);
    Store.review(item, clean);
    // solved on three separate reviews: retire it
    if (item.box < 3) list.push(item);
    Store.save();
  }

  async function mistakeMove(from, to) {
    const s = state;
    if (!s || s.done || s.busy) return;
    const move = await UI.chooseMove(board, s.pos, from, to);
    if (move === null || state !== s) return;
    const san = s.pos.san(move);
    s.busy = true;
    s.message = 'Checking ' + UI.moveText(san) + '…';
    paintMistake();
    let feedback;
    try {
      feedback = await Brain.call('analyzeMove', { game: { fen: s.item.fen, moves: [] }, move: E.uciOf(move) });
    } catch (error) {
      console.error(error);
      s.busy = false;
      return;
    }
    if (state !== s) return;
    s.busy = false;
    if (['book', 'best', 'excellent', 'good'].includes(feedback.classification)) {
      s.pos.make(move);
      s.done = true;
      s.message = 'Yes, ' + UI.moveText(san) + ' works. ' + feedback.praise;
      settle(s.item, !s.missed);
    } else {
      s.missed = true;
      s.message = 'The move ' + UI.moveText(san) + ' is still not good enough. ' + (spoilerFree(feedback) || 'Try again.');
    }
    paintMistake();
  }

  function mistakeAnswer() {
    const s = state;
    s.done = true;
    s.message = 'Best was ' + UI.moveText(s.item.bestSan) + '. ' + (s.item.reason ? 'What went wrong before: ' + s.item.reason : '');
    settle(s.item, false);
    paintMistake([UI.arrow(s.item.bestUci)]);
  }

  // ---------------------------------------------------------------- blindfold ladder
  const randomSquare = () => FILES[Math.floor(Math.random() * 8)] + (1 + Math.floor(Math.random() * 8));
  const coordsOf = (square) => [FILES.indexOf(square[0]), Number(square[1]) - 1];
  const isDark = (square) => { const [f, r] = coordsOf(square); return (f + r) % 2 === 0; };
  const knightTargets = (square) => {
    const [f, r] = coordsOf(square);
    return [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]
      .map(([df, dr]) => [f + df, r + dr])
      .filter(([x, y]) => x >= 0 && x < 8 && y >= 0 && y < 8)
      .map(([x, y]) => FILES[x] + (y + 1));
  };
  const sameDiagonal = (a, b) => {
    const [f1, r1] = coordsOf(a), [f2, r2] = coordsOf(b);
    return a !== b && Math.abs(f1 - f2) === Math.abs(r1 - r2);
  };

  function pickDiagonalPartner(square, wantTrue) {
    for (let i = 0; i < 200; i++) {
      const other = randomSquare();
      if (other !== square && sameDiagonal(square, other) === wantTrue) return other;
    }
    return square[0] === 'a' ? 'h1' : 'a1';
  }

  const QUESTIONS = {
    colour() {
      const square = randomSquare();
      return {
        html: '<div class="big">' + square + '</div><div class="btn-row center">' +
          '<button data-answer="light">Light (L)</button><button data-answer="dark">Dark (D)</button></div>',
        answer: isDark(square) ? 'dark' : 'light',
        reveal: square + ' is ' + (isDark(square) ? 'dark' : 'light'),
      };
    },
    find() {
      const square = randomSquare();
      return { html: '<p>Tap this square:</p><div class="big">' + square + '</div>', answer: square, reveal: 'That was ' + square };
    },
    name() {
      const square = randomSquare();
      return {
        html: '<p>Which square is marked?</p><form class="move-form"><input name="answer" autocomplete="off" maxlength="2" placeholder="e.g. e4"><button type="submit">OK</button></form>',
        answer: square, reveal: 'It was ' + square, marks: { [square]: 'pick' },
      };
    },
    lines() {
      const square = randomSquare();
      const wantTrue = Math.random() < 0.5;
      const buttons = '<div class="btn-row center"><button data-answer="yes">Yes (Y)</button><button data-answer="no">No (N)</button></div>';
      if (Math.random() < 0.5) {
        const other = pickDiagonalPartner(square, wantTrue);
        const truth = sameDiagonal(square, other);
        return {
          html: '<p>Are these on the same diagonal?</p><div class="big">' + square + ' – ' + other + '</div>' + buttons,
          answer: truth ? 'yes' : 'no', reveal: square + ' and ' + other + (truth ? ' are' : ' are not') + ' on one diagonal',
        };
      }
      const jumps = knightTargets(square);
      let other = jumps[Math.floor(Math.random() * jumps.length)];
      if (!wantTrue) do other = randomSquare(); while (other === square || jumps.includes(other));
      const truth = jumps.includes(other);
      return {
        html: '<p>Can a knight jump between them?</p><div class="big">' + square + ' – ' + other + '</div>' + buttons,
        answer: truth ? 'yes' : 'no', reveal: square + ' to ' + other + (truth ? ' is' : ' is not') + ' a knight’s move',
      };
    },
  };
  const SECONDS = { colour: 45, find: 45, name: 45, lines: 60 };

  function timedDrill(id) {
    const info = DRILLS.find((d) => d.id === id);
    frame(info.title, id === 'find' ? { onSquare: (square) => answer(square) } : {});
    view = id;
    const withBoard = id === 'find' || id === 'name';
    board.setFen(EMPTY);
    board.set({ coords: false });
    root.querySelector('.board-col').hidden = !withBoard;
    state = { id, info, running: false, score: 0, left: SECONDS[id], question: null, result: '' };
    paintIntro();
  }

  function paintIntro() {
    const { info, result } = state;
    panel.innerHTML = '<p>' + info.text + '</p><p class="muted">Best: ' + (Store.data.drills[info.id] || 0) +
      ' · Target: ' + info.target + '</p>' + (result ? '<h3>' + result + '</h3>' : '') +
      '<button class="primary" data-act="drill-start">' + (result ? 'Again' : 'Start') + '</button>';
  }

  function startTimed() {
    const s = state;
    clearInterval(timer);
    s.running = true;
    s.score = 0;
    s.left = SECONDS[s.id];
    s.feedback = '';
    nextQuestion();
    timer = setInterval(() => {
      if (state !== s) { clearInterval(timer); return; }
      s.left--;
      if (s.left <= 0) {
        clearInterval(timer);
        s.running = false;
        const record = Store.best(s.id, s.score);
        s.result = 'Score: ' + s.score + (record ? ' (new best!)' : '');
        board.set({ marks: {} });
        paintIntro();
        return;
      }
      const clock = panel.querySelector('.clock');
      if (clock) clock.textContent = s.left + ' s';
    }, 1000);
  }

  function nextQuestion() {
    const s = state;
    let question = QUESTIONS[s.id]();
    while (s.question && question.reveal === s.question.reveal) question = QUESTIONS[s.id]();
    s.question = question;
    board.set({ marks: question.marks || {} });
    panel.innerHTML = '<div class="drill-stats"><span>Score: <b>' + s.score + '</b></span><span class="clock">' + s.left + ' s</span></div>' +
      question.html + '<p class="drill-feedback ' + (s.wasRight ? 'right' : 'wrong') + '">' + (s.feedback || '') + '</p>';
    const input = panel.querySelector('input');
    if (input) input.focus();
  }

  function answer(value) {
    const s = state;
    if (!s || !s.running) return;
    s.wasRight = value === s.question.answer;
    if (s.wasRight) s.score++;
    s.feedback = s.wasRight ? 'Correct' : 'No: ' + s.question.reveal;
    nextQuestion();
  }

  // knight vision: tap every target
  function knightDrill() {
    frame('Knight vision', {
      onSquare: (square) => {
        const s = state;
        if (!s || s.checked || square === s.square) return;
        if (s.picked.has(square)) s.picked.delete(square);
        else s.picked.add(square);
        paintKnight();
      },
    });
    view = 'knight';
    state = { streak: 0 };
    newKnight();
  }

  function newKnight() {
    const previous = state.square;
    let square = randomSquare();
    while (square === previous) square = randomSquare();
    Object.assign(state, { square, blind: state.streak >= 4, picked: new Set(), checked: false, message: '' });
    paintKnight();
  }

  function paintKnight() {
    const s = state;
    const blind = s.blind;
    const file = FILES.indexOf(s.square[0]), rank = Number(s.square[1]);
    // draw a lone knight unless the streak is long enough to go without it
    const rows = [];
    for (let r = 8; r >= 1; r--) rows.push(r === rank && !blind ? (file || '') + 'N' + (7 - file || '') : '8');
    board.setFen(rows.join('/') + ' w - - 0 1');
    const marks = {};
    if (s.checked) {
      const truth = knightTargets(s.square);
      for (const q of truth) marks[q] = s.picked.has(q) ? 'ok' : 'miss';
      for (const q of s.picked) if (!truth.includes(q)) marks[q] = 'bad';
    } else for (const q of s.picked) marks[q] = 'pick';
    board.set({ marks, coords: !blind });
    panel.innerHTML = '<div class="drill-stats"><span>Streak: <b>' + s.streak + '</b></span><span>Best: ' +
      (Store.data.drills.knight || 0) + '</span></div><p>Tap every square a knight can jump to from</p><div class="big">' +
      s.square + '</div>' + (blind ? '<p class="muted">No knight and no labels now: picture it.</p>' : '') +
      (s.message ? '<p>' + s.message + '</p>' : '') +
      '<div class="btn-row center">' + (s.checked ? '<button class="primary" data-act="knight-next">Next</button>'
        : '<button class="primary" data-act="knight-check">Check</button>') + '</div>';
  }

  function checkKnight() {
    const s = state;
    const truth = knightTargets(s.square);
    const right = s.picked.size === truth.length && truth.every((q) => s.picked.has(q));
    s.checked = true;
    if (right) {
      s.streak++;
      Store.best('knight', s.streak);
      s.message = 'All ' + truth.length + ' squares. Well seen.';
    } else {
      s.message = 'The squares are ' + truth.join(', ') + '. Green: found, yellow: missed, red: wrong.';
      s.streak = 0;
    }
    paintKnight();
  }

  // follow the game: listen, then answer
  function followDrill() {
    frame('Follow the game', {});
    view = 'follow';
    const best = Store.data.drills.follow || 0;
    state = { length: Math.min(20, Math.max(4, best + 2)), voice: true, phase: 'intro' };
    board.setFen(EMPTY);
    paintFollowIntro();
  }

  function paintFollowIntro() {
    const s = state;
    panel.innerHTML = '<p>Moves from a real opening are read out one at a time. The pieces stay invisible: picture the board. Then answer three questions.</p>' +
      '<p class="muted">Best: ' + (Store.data.drills.follow || 0) + ' half-moves · Target: 10</p>' +
      '<label>Length <select data-change="length">' + [4, 6, 8, 10, 12, 14, 16, 18, 20].map((n) =>
        '<option value="' + n + '"' + (n === s.length ? ' selected' : '') + '>' + n + ' half-moves</option>').join('') + '</select></label>' +
      '<label class="check"><input type="checkbox" data-change="voice"' + (s.voice ? ' checked' : '') + '> Speak the moves</label>' +
      '<button class="primary" data-act="follow-start">Start</button>';
    panel.querySelector('[data-change="length"]').addEventListener('change', (e) => { s.length = Number(e.target.value); });
    panel.querySelector('[data-change="voice"]').addEventListener('change', (e) => { s.voice = e.target.checked; });
  }

  function startFollow() {
    const s = state;
    const long = Book.lines.filter((l) => l.moves.length >= s.length);
    const pool = long.length ? long : Book.lines.slice().sort((a, b) => b.moves.length - a.moves.length).slice(0, 3);
    let line = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1) while (line === s.line) line = pool[Math.floor(Math.random() * pool.length)];
    s.line = line;
    s.steps = Book.steps(line).slice(0, s.length);
    board.setFen(EMPTY);
    playSequence();
  }

  async function playSequence() {
    const s = state;
    s.phase = 'listen';
    const run = (s.run = (s.run || 0) + 1);
    for (let i = 0; i < s.steps.length; i++) {
      const colour = i % 2 === 0 ? 'w' : 'b';
      panel.innerHTML = '<p class="muted">Move ' + (i + 1) + ' of ' + s.steps.length + ' · ' + (colour === 'w' ? 'White' : 'Black') +
        '</p><div class="big">' + esc(UI.moveText(s.steps[i].label)) + '</div>';
      if (s.voice) UI.speak((i % 2 === 0 ? 'White: ' : 'Black: ') + UI.spokenMove(s.steps[i].label.replace(/[!?]/g, '')));
      await sleep(2300);
      if (state !== s || s.run !== run) return;
    }
    s.phase = 'ready';
    panel.innerHTML = '<h3>Picture the position.</h3><p>Take your time, then answer.</p><div class="btn-row center">' +
      '<button data-act="follow-replay">Hear it again</button><button class="primary" data-act="follow-quiz">Ask me</button></div>';
  }

  function startQuiz() {
    const s = state;
    const fen = s.steps[s.steps.length - 1].fenAfter;
    board.setFen(fen);
    const finalPieces = new Map(board.pieces);
    board.setFen(EMPTY);
    // ask mostly about squares where something happened
    const touched = UI.shuffle([...new Set(s.steps.flatMap((step) => UI.squaresOf(step.uci)))]);
    const occupied = touched.filter((q) => finalPieces.has(q));
    const vacated = touched.filter((q) => !finalPieces.has(q));
    const squares = UI.shuffle([...new Set(occupied.slice(0, 2).concat(vacated.slice(0, 1), touched, ['d4', 'e5', 'c3']))].slice(0, 3));
    s.phase = 'quiz';
    s.quiz = { fen, pieces: finalPieces, squares, at: 0, right: 0, feedback: '', log: [] };
    paintQuiz();
  }

  function paintQuiz() {
    const s = state, q = s.quiz;
    const button = (code) => '<button class="piece-answer" data-piece="' + code + '" aria-label="' + code + '">' + PIECES[code] + '</button>';
    board.set({ marks: { [q.squares[q.at]]: 'pick' } });
    panel.innerHTML = '<p class="muted">Question ' + (q.at + 1) + ' of ' + q.squares.length + '</p><h3>What stands on ' + q.squares[q.at] + '?</h3>' +
      '<div class="piece-grid">' + ['wP', 'wN', 'wB', 'wR', 'wQ', 'wK', 'bP', 'bN', 'bB', 'bR', 'bQ', 'bK'].map(button).join('') + '</div>' +
      '<button data-piece="">Nothing: the square is empty</button><p>' + q.feedback + '</p>';
  }

  function answerQuiz(code) {
    const s = state, q = s.quiz;
    if (!q || s.phase !== 'quiz') return;
    const square = q.squares[q.at];
    const truth = q.pieces.get(square) || '';
    const describe = (c) => (c ? (c[0] === 'w' ? 'a white ' : 'a black ') + E.NAMES['PNBRQK'.indexOf(c[1]) + 1] : 'nothing');
    const right = code === truth;
    if (right) q.right++;
    q.feedback = (right ? 'Correct: ' : 'No: ') + square + ' holds ' + describe(truth) + '.';
    q.log.push(q.feedback);
    q.at++;
    if (q.at < q.squares.length) { paintQuiz(); return; }
    s.phase = 'result';
    const passed = q.right === q.squares.length;
    if (passed) Store.best('follow', s.steps.length);
    board.setFen(q.fen);
    board.set({ marks: {} });
    const played = s.steps.map((step, i) => UI.chip(step.label, i % 2 === 0 ? 'w' : 'b')).join(' ');
    panel.innerHTML = '<h3>' + q.right + ' of ' + q.squares.length + (passed ? ': passed!' : '') + '</h3><ul>' +
      q.log.map((entry) => '<li>' + esc(entry) + '</li>').join('') + '</ul>' +
      '<p class="muted">' + esc(UI.prose(s.line.name)) + ': ' + played + '</p><div class="btn-row center">' +
      (passed && s.length < 20 ? '<button class="primary" data-act="follow-longer">Longer</button>' : '') +
      '<button data-act="follow-start">Another one</button></div>';
  }

  // ---------------------------------------------------------------- events
  const ACTIONS = {
    menu, puzzles, mistakes,
    'to-play': () => App.go('play'),
    'puzzle-next': () => loadPuzzle(state.index + 1),
    'puzzle-prev': () => loadPuzzle(state.index - 1),
    'puzzle-hint': puzzleHint,
    'puzzle-answer': puzzleAnswer,
    'mistake-next': nextMistake,
    'mistake-answer': mistakeAnswer,
    'mistake-drop': () => {
      const at = Store.data.mistakes.indexOf(state.item);
      if (at >= 0) Store.data.mistakes.splice(at, 1);
      Store.save();
      nextMistake();
    },
    'drill-start': startTimed,
    'knight-check': checkKnight,
    'knight-next': newKnight,
    'follow-start': startFollow,
    'follow-replay': playSequence,
    'follow-quiz': startQuiz,
    'follow-longer': () => { state.length += 2; startFollow(); },
  };

  function onClick(event) {
    const button = event.target.closest('button');
    if (!button) return;
    const data = button.dataset;
    if (data.act && ACTIONS[data.act]) ACTIONS[data.act]();
    else if (data.answer) answer(data.answer);
    else if (data.piece !== undefined && view === 'follow') answerQuiz(data.piece);
    else if (data.drill) {
      if (data.drill === 'knight') knightDrill();
      else if (data.drill === 'follow') followDrill();
      else timedDrill(data.drill);
    } else if (data.endgame) {
      const endgame = ENDGAMES.find((e) => e.id === data.endgame);
      App.go('play', {
        start: {
          fen: endgame.fen, human: 'w', drill: endgame,
          settings: { level: 5, opening: '', coach: 'full', board: 'normal', scan: false, guard: true },
        },
      });
    }
  }

  function onSubmit(event) {
    event.preventDefault();
    const input = event.target.elements.answer;
    if (!input || !input.value.trim()) return;
    answer(input.value.trim().toLowerCase());
  }

  function onKey(event) {
    if (!root || root.hidden || !state || !state.running || event.target.tagName === 'INPUT') return;
    const key = event.key.toLowerCase();
    const map = state.id === 'colour' ? { l: 'light', d: 'dark' } : state.id === 'lines' ? { y: 'yes', n: 'no' } : {};
    if (map[key]) answer(map[key]);
  }

  return { init, show, ENDGAMES, DRILLS };
})();
