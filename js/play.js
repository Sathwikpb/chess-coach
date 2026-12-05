/* play.js: a game against the computer with the coach watching. */
const Play = (() => {
  const { esc } = UI;
  const Insight = createInsight(E);
  const LEVELS = ['', 'Beginner', 'Casual', 'Improver', 'Club player', 'Strongest'];
  const DEFAULTS = {
    color: 'white', level: 1, opening: '', coach: 'full', board: 'normal',
    guard: true, scan: false, showBook: true, speak: false, visual: true, tricks: true,
  };
  const WEAK = ['inaccuracy', 'mistake', 'blunder'];

  /** The trick spotter: what each kind is called, and a clue that does not give it away. */
  const TRICKS = {
    mate: { name: 'checkmate', clue: 'There is a checkmate in one move. Look at every check.' },
    mate2: { name: 'checkmate in two', clue: 'You can force checkmate in two moves. Look at your checks first.' },
    free: { name: 'free piece', clue: 'One of their pieces can be won. Look at every capture.' },
    fork: { name: 'fork', clue: 'A fork: one of your moves attacks two things at once.' },
    pin: { name: 'pin', clue: 'A pin: attack a piece that cannot move without losing the one behind it.' },
    skewer: { name: 'skewer', clue: 'A skewer: attack a big piece so that what stands behind it falls.' },
    discovered: { name: 'discovered attack', clue: 'Move one piece out of the way of another one behind it.' },
    combo: { name: 'winning sequence', clue: 'Something can be won. Look at checks and captures, then their answers.' },
  };
  const MISSIONS = {
    keep: (m) => 'make ' + m.moves + ' moves without leaving anything to be taken',
    castle: (m) => 'castle within your first ' + m.moves + ' moves',
    tricks: (m) => 'find and play ' + m.count + (m.count === 1 ? ' trick' : ' tricks'),
    win: () => 'win the game',
  };

  const TEMPLATE = `
    <div class="layout">
      <div class="board-col">
        <div class="player" data-el="top"></div>
        <div class="board-row">
          <div class="evalbar" data-el="evalbar" title="Who is better (positive favours White)">
            <div class="evalfill" data-el="evalfill"></div><span data-el="evallabel"></span>
          </div>
          <div class="board-holder" data-el="holder"></div>
        </div>
        <div class="player" data-el="bottom"></div>
        <div class="preview-bar" data-el="preview" hidden></div>
        <form class="move-form" data-el="form">
          <input data-el="input" autocomplete="off" spellcheck="false" aria-label="Type a move"
                 placeholder="Or type from and to: e2 e4">
          <button type="submit">Move</button>
        </form>
        <p class="flash" data-el="flash" role="status"></p>
      </div>
      <div class="side-col">
        <div class="btn-row">
          <button class="primary" data-act="new">New game</button>
          <button data-act="takeback">Take back</button>
          <button data-act="flip">Flip board</button>
          <button data-act="visual" title="Arrows for standard moves and for what they attack">Visual guide</button>
          <button data-act="peek">Peek</button>
          <button data-act="resign">Resign</button>
        </div>
        <div class="card" data-el="status"></div>
        <div class="card coach" data-el="coach" aria-live="polite"></div>
        <div class="card">
          <div class="btn-row">
            <button data-act="hint">Hint</button>
            <button data-act="threats">Their threats</button>
            <button data-act="options">What can I do?</button>
          </div>
          <div class="help" data-el="help"></div>
        </div>
        <details class="card checklist" data-el="checklist" open>
          <summary>Think before you move</summary>
          <label><input type="checkbox"><span><b>Their move:</b> what does it attack or threaten now?</span></label>
          <label><input type="checkbox"><span><b>Forcing moves:</b> checks, captures, threats. Mine, then theirs.</span></label>
          <label><input type="checkbox"><span><b>Loose pieces:</b> is anything undefended, mine or theirs?</span></label>
          <label><input type="checkbox"><span><b>Candidates:</b> choose two or three moves and compare them.</span></label>
          <label><input type="checkbox"><span><b>Blunder check:</b> after my move, what can they do?</span></label>
        </details>
        <div class="card"><h3>Moves</h3><div class="move-list" data-el="moves"></div></div>
      </div>
    </div>
    <div class="modal" data-el="modal" hidden></div>`;

  let root, board, els = {}, game = null, flashTimer = 0;

  // ---------------------------------------------------------------- setup
  function init(section) {
    root = section;
    root.innerHTML = TEMPLATE;
    for (const node of root.querySelectorAll('[data-el]')) els[node.dataset.el] = node;
    board = new BoardView(els.holder, {
      onMove: onBoardMove,
      onSquare,
      canPick: (square) => !!game && game.state === 'human' && (game.board === 'hidden' || UI.ownPiece(game.pos, square)),
      targets: (square) => (game ? UI.targetsFor(game.pos, square) : []),
    });
    root.addEventListener('click', onClick);
    els.form.addEventListener('submit', onTyped);
    document.addEventListener('keydown', onKey);
  }

  const settings = (override) => Object.assign({}, DEFAULTS, Store.data.settings, override || {});

  function createGame(extra) {
    const options = settings(extra.settings);
    if (extra.mission && extra.mission.type === 'tricks') options.tricks = true;
    const human = extra.human || (options.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : options.color[0]);
    return Object.assign(options, {
      human,
      level: Number(options.level),
      fen: extra.fen || null,
      drill: extra.drill || null,
      mission: extra.mission || null, // a course lesson to complete in this game
      missionDone: false,
      again: extra, // to start the same game over
      trick: null, // the trick on offer this turn
      trickShown: 0, // 1: clue given, 2: move shown
      trickPromise: null,
      pos: new E.Position(extra.fen || E.START_FEN),
      history: [],
      state: 'idle', // idle | human | scan | analysing | guard | cpu | over
      token: 0,
      evalWhite: 0,
      view: null,
      preview: null,
      arrows: [],
      marks: {},
      peeks: 0,
      takebacks: 0,
      hints: 0,
      result: null,
      recorded: false,
    });
  }

  const payload = () => ({ fen: game.fen || undefined, moves: game.history.map((h) => h.uci) });
  const humanColour = () => (game.human === 'w' ? E.WHITE : E.BLACK);

  function start(extra) {
    game = createGame(extra || {});
    els.modal.hidden = true;
    board.setOrientation(game.human);
    clearHelp();
    resetChecklist();
    els.flash.textContent = '';
    begin();
  }

  function begin() {
    if (game.pos.turn === humanColour()) humanTurn();
    else cpuTurn();
  }

  function show(argument) {
    if (argument && argument.start) { start(argument.start); return; }
    if (!game) {
      game = createGame({});
      board.setOrientation(game.human);
      render();
      openDialog();
    } else render();
  }

  // ---------------------------------------------------------------- the game loop
  function applyMove(move, by) {
    const pos = game.pos;
    const entry = {
      uci: E.uciOf(move), san: pos.san(move), by, fenBefore: pos.fen(),
      number: pos.full, white: pos.turn === E.WHITE,
    };
    const capture = (E.flagsOf(move) & E.CAPTURE) !== 0;
    pos.make(move);
    entry.fenAfter = pos.fen();
    entry.opening = game.fen ? '' : Book.nameOf(pos);
    game.history.push(entry);
    game.view = null;
    game.preview = null;
    UI.tock(capture);
    return entry;
  }

  function humanTurn() {
    const g = game;
    g.state = g.scan ? 'scan' : 'human';
    g.marks = {};
    g.picked = new Set();
    g.scanResult = null;
    g.trick = null;
    g.trickShown = 0;
    g.trickPromise = null;
    clearHelp();
    resetChecklist();
    render();
    const token = g.token;
    // Start thinking now so the feedback arrives sooner.
    Brain.call('prepare', { game: payload() }).then((r) => {
      if (game === g && g.token === token) {
        g.evalWhite = r.score;
        renderEval();
      }
    }).catch((error) => console.error(error));
    if (g.tricks && !g.drill && g.coach !== 'off') {
      g.trickPromise = Brain.call('tricks', { game: payload() }).catch((error) => { console.error(error); return null; });
      g.trickPromise.then((trick) => {
        if (game !== g || g.token !== token) return;
        g.trick = trick;
        renderStatus();
      });
    }
  }

  /** Was their trick played, or something just as strong? */
  function tookTrick(entry, trick, feedback) {
    if (entry.uci === trick.uci) return true;
    if (trick.kind === 'mate') return entry.san.endsWith('#');
    return !!feedback && !WEAK.includes(feedback.classification) && feedback.loss <= 40;
  }

  async function playHuman(move) {
    const g = game;
    const before = payload();
    const spotted = g.trickPromise, helped = g.trickShown;
    const entry = applyMove(move, 'you');
    g.state = 'analysing';
    g.token++;
    g.marks = {};
    clearHelp();
    render();
    let feedback = null;
    try {
      feedback = await Brain.call('analyzeMove', { game: before, move: entry.uci });
    } catch (error) {
      console.error(error);
      flash('The coach could not analyse that move.');
    }
    const trick = spotted ? await spotted : null;
    if (game !== g || g.history[g.history.length - 1] !== entry || g.state !== 'analysing') return;
    if (trick) entry.trick = Object.assign({ found: tookTrick(entry, trick, feedback), helped }, trick);
    if (feedback) {
      entry.feedback = feedback;
      g.evalWhite = feedback.evalAfter;
      remember(entry);
    }
    const stop = feedback && g.guard && g.coach !== 'off' && !g.pos.status().over &&
      (feedback.classification === 'mistake' || feedback.classification === 'blunder');
    // the "keep everything" mission warns before anything is actually lost
    g.loose = !!(g.mission && g.mission.type === 'keep' && !g.missionDone && !(feedback && feedback.book) &&
      !g.pos.status().over && UI.danger(g.pos));
    if (stop || g.loose) {
      g.state = 'guard';
      g.revealed = false;
      render();
      return;
    }
    proceed();
  }

  function proceed() {
    const last = game.history[game.history.length - 1];
    // a standard opening move is never held against the "keep everything" mission
    if (game.mission && game.mission.type === 'keep' && last) {
      last.dropped = !(last.feedback && last.feedback.book) && !!UI.danger(game.pos);
    }
    const status = game.pos.status();
    if (status.over) finish(status);
    else if (!drillWon()) {
      checkMission();
      cpuTurn();
    }
  }

  // ---------------------------------------------------------------- course missions
  /** How the mission stands, worked out from the moves on the board (so taking back works). */
  function missionState() {
    const g = game, m = g.mission;
    const mine = g.history.filter((h) => h.by === 'you');
    let done = false, failed = '', count = '';
    if (m.type === 'keep') {
      const kept = mine.filter((h) => h.dropped === false).length;
      if (mine.some((h) => h.dropped)) failed = 'A move left something that could be taken. Take it back, or start again.';
      else done = kept >= m.moves;
      count = kept + ' of ' + m.moves + ' safe moves';
    } else if (m.type === 'castle') {
      done = mine.some((h) => h.san.startsWith('O-O'));
      const rights = g.pos.fen().split(' ')[2];
      if (!done && !(g.human === 'w' ? /[KQ]/ : /[kq]/).test(rights)) failed = 'Your king or rooks moved, so you cannot castle any more.';
      else if (!done && mine.length >= m.moves) failed = 'That was ' + m.moves + ' moves without castling.';
      count = 'move ' + mine.length + ' of ' + m.moves;
    } else if (m.type === 'tricks') {
      const got = mine.filter((h) => h.trick && h.trick.found && h.trick.helped < 2).length;
      done = got >= m.count;
      count = got + ' of ' + m.count + ' so far';
    } else done = g.state === 'over' && g.result.outcome === 'win';
    if (!done && !failed && g.state === 'over') failed = 'The game ended first.';
    return { done, failed, count };
  }

  function checkMission() {
    const g = game;
    if (!g.mission || g.missionDone || !missionState().done) return;
    g.missionDone = true;
    const course = Store.data.course;
    (course.done || (course.done = {}))[g.mission.lesson] = true;
    Store.save();
  }

  function missionHTML() {
    const g = game;
    if (!g.mission) return '';
    const state = missionState();
    const back = '<button data-act="mission-back">Back to the lessons</button>';
    let html = '<div class="mission' + (g.missionDone ? ' done' : state.failed ? ' failed' : '') + '"><b>Mission:</b> ' +
      esc(MISSIONS[g.mission.type](g.mission)) + '.';
    if (g.missionDone) html += '<p><b>✓ Mission complete!</b></p><div class="btn-row">' + back + '</div>';
    else if (state.failed) {
      html += '<p>' + esc(state.failed) + '</p><div class="btn-row"><button class="primary" data-act="mission-retry">Start again</button>' +
        back + '</div>';
    } else if (state.count) html += ' <span class="muted">' + state.count + '</span>';
    return html + '</div>';
  }

  // ---------------------------------------------------------------- the trick spotter
  function trickHTML() {
    const g = game, trick = g.trick;
    if (!trick || g.state !== 'human') return '';
    let html = '<div class="trick"><b>★ There is a trick here!</b> ';
    if (!g.trickShown) html += 'Can you find it?<div class="btn-row"><button data-act="trick-clue">Give me a clue</button></div>';
    else if (g.trickShown === 1) {
      html += '<p>' + TRICKS[trick.kind].clue + '</p><div class="btn-row"><button data-act="trick-show">Show me</button></div>';
    } else {
      html += '<p>' + UI.chip(trick.san, g.pos.turn === E.WHITE ? 'w' : 'b') + ' <b>' + esc(capital(UI.moveText(trick.san))) + '.</b> ' +
        esc(UI.prose(trick.explain)) + '</p>';
    }
    return html + '</div>';
  }

  function trickResultHTML(entry) {
    const trick = entry.trick;
    if (!trick) return '';
    const { name } = TRICKS[trick.kind];
    if (trick.found) {
      const same = entry.uci === trick.uci || trick.kind === 'mate';
      return '<p class="trick-found">★ ' + (!same ? 'Just as strong as the ' + name + ' that was there. Well done.'
        : (trick.helped >= 2 ? 'That is the ' + name + '. ' : 'You found the ' + name + '! ') + esc(UI.prose(trick.explain))) + '</p>';
    }
    return '<div class="trick missed"><b>There was a ' + name + ':</b> ' + UI.chip(trick.san, entry.white ? 'w' : 'b') + ' ' +
      esc(UI.moveText(trick.san)) + '. ' + esc(UI.prose(trick.explain)) +
      '<div class="btn-row"><button data-act="show-trick">Show me on the board</button></div></div>';
  }

  /** The promotion drill is won once a new queen survives. */
  function drillWon() {
    if (!game.drill || !game.drill.promote) return false;
    const last = game.history[game.history.length - 1];
    if (!last || !last.uci[4]) return false;
    const square = E.squareIndex(last.uci.slice(2, 4));
    if (game.pos.legalMoves().some((m) => E.toOf(m) === square)) return false;
    finish({ over: true, result: game.human === 'w' ? '1-0' : '0-1', reason: 'promoting your pawn' });
    return true;
  }

  async function cpuTurn() {
    const g = game;
    g.state = 'cpu';
    const token = ++g.token;
    render();
    const started = Date.now();
    let reply;
    try {
      reply = await Brain.call('computerMove', { game: payload(), level: g.level, opening: g.opening });
    } catch (error) {
      console.error(error);
      flash('The computer could not move: ' + error.message);
      return;
    }
    await UI.sleep(Math.max(0, 500 - (Date.now() - started)));
    if (game !== g || g.token !== token || !reply) return;
    const entry = applyMove(g.pos.parseMove(reply.uci), 'cpu');
    if (g.speak) UI.speak(UI.spokenMove(entry.san));
    const status = g.pos.status();
    if (status.over) finish(status);
    else humanTurn();
  }

  function takeBack() {
    const g = game;
    if (!g.history.length) return;
    g.token++;
    while (g.history.length) {
      const entry = g.history.pop();
      g.pos.unmake();
      if (entry.by === 'you') break;
    }
    g.takebacks++;
    g.result = null;
    g.view = null;
    g.preview = null;
    const last = [...g.history].reverse().find((h) => h.feedback);
    g.evalWhite = last ? last.feedback.evalAfter : 0;
    begin();
  }

  function finish(status) {
    const g = game;
    g.state = 'over';
    g.token++;
    const mine = g.human === 'w' ? '1-0' : '0-1';
    g.result = {
      outcome: status.result === '1/2-1/2' ? 'draw' : status.result === mine ? 'win' : 'loss',
      reason: status.reason,
    };
    clearHelp();
    saveGame();
    checkMission();
    render();
    if (g.speak) UI.speak(resultText());
  }

  // ---------------------------------------------------------------- progress
  function remember(entry) {
    const f = entry.feedback;
    for (const tag of f.tags) Store.data.tags[tag] = (Store.data.tags[tag] || 0) + 1;
    if ((f.classification === 'mistake' || f.classification === 'blunder') && f.best.uci !== entry.uci &&
        !Store.data.mistakes.some((m) => m.fen === entry.fenBefore)) {
      Store.data.mistakes.push({
        fen: entry.fenBefore, played: entry.san, bestSan: f.best.san, bestUci: f.best.uci,
        reason: f.reasons[0] || '', kind: f.classification, box: 0, due: Store.today(), runs: 0,
      });
      if (Store.data.mistakes.length > 150) Store.data.mistakes.shift();
    }
    Store.save();
  }

  function tally(entries) {
    const counts = {};
    for (const key of Object.keys(UI.CLASSES)) counts[key] = 0;
    for (const e of entries) counts[e.feedback.classification]++;
    return counts;
  }

  const analysed = () => game.history.filter((h) => h.by === 'you' && h.feedback);
  const accuracyOf = (entries) =>
    entries.length ? Math.round(entries.reduce((sum, e) => sum + e.feedback.accuracy, 0) / entries.length) : null;

  function saveGame() {
    const g = game;
    const mine = analysed();
    if (g.drill && g.result.outcome === 'win') Store.data.endgames[g.drill.id] = true;
    if (!g.recorded && mine.length) {
      g.recorded = true;
      Store.data.games.push({
        date: new Date().toISOString(), result: g.result.outcome, level: g.level, board: g.board,
        drill: g.drill ? g.drill.id : null, accuracy: accuracyOf(mine), moves: mine.length,
        counts: tally(mine), takebacks: g.takebacks, peeks: g.peeks,
      });
      if (Store.data.games.length > 200) Store.data.games.shift();
    }
    Store.save();
  }

  // ---------------------------------------------------------------- rendering
  /** A move of the game as a picture: the piece and its square. */
  const moveTag = (entry) => UI.chip(entry.san, entry.white ? 'w' : 'b');
  const capital = (words) => words[0].toUpperCase() + words.slice(1);

  /** Who is better, in words, from the player's side. `evalWhite` is in hundredths of a pawn. */
  function standing(evalWhite) {
    const value = evalWhite * humanColour();
    const exact = UI.shorthand() ? ' (' + UI.formatScore(evalWhite) + ')' : '';
    if (Math.abs(value) > E.MATE_BOUND) return (value > 0 ? 'you can force mate' : 'they can force mate') + exact;
    if (Math.abs(value) < 80) return 'even game' + exact;
    return (value > 0 ? 'you’re ' : 'they’re ') + (Math.abs(value) < 250 ? 'a bit ahead' : 'well ahead') + exact;
  }

  function resultText() {
    const r = game.result;
    if (!r) return 'Game over';
    const who = r.outcome === 'win' ? 'You win' : r.outcome === 'loss' ? 'You lose' : 'Draw';
    return who + ' by ' + r.reason;
  }

  function render() {
    if (!game) return;
    renderBoard();
    renderPlayers();
    renderStatus();
    renderCoach();
    renderMoves();
    renderEval();
    renderControls();
    renderPreviewBar();
  }

  // ---------------------------------------------------------------- visual guide
  const guideOn = () => game.visual && game.state === 'human' && game.board === 'normal';

  /** Standard moves in this position; just the chosen line's move while practising one. */
  function standardMoves() {
    const g = game;
    if (!g.showBook || g.fen) return [];
    const line = g.opening && Book.lineById(g.opening);
    const step = line && Book.steps(line).find((s) => s.key === g.pos.key());
    return step ? [step] : Book.lookup(g.pos).slice(0, 3);
  }

  /** What the computer's last move does, or null. */
  function theirLastMove() {
    const last = game.history[game.history.length - 1];
    if (!last || last.by !== 'cpu') return null;
    const before = new E.Position(last.fenBefore);
    return Insight.describe(before, before.parseMove(last.uci), false, true);
  }

  /** Red arrows for what their last move attacks, blue arrows for standard replies. */
  function guideArrows() {
    if (!guideOn()) return [];
    const info = theirLastMove();
    const arrows = (info ? info.attacks : []).filter((a) => a.strong).map((a) => ({ from: a.from, to: a.to, kind: 'bad' }));
    return arrows.concat(standardMoves().map((s) => UI.arrow(s.uci, 'book')));
  }

  function guideHTML() {
    const g = game;
    const html = '<p class="guide-key">' + (standardMoves().length ? '<i class="key book"></i> blue: standard move ' : '') +
      '<i class="key bad"></i> red: they are attacking</p>';
    if (g.fen || g.history.length >= 30) return html;
    const done = Insight.scorecard(g.pos, humanColour());
    const jobs = [];
    if (!done.centre) jobs.push('put a pawn in the centre');
    if (done.knights < 2) jobs.push(done.knights ? 'bring out your other knight' : 'bring out your knights');
    if (done.bishops < 2) jobs.push(done.bishops ? 'bring out your other bishop' : 'bring out your bishops');
    if (!done.safe) jobs.push('castle');
    return html + '<p class="guide-jobs">' + (jobs.length ? '<b>Opening to-do list:</b> ' + jobs.join(', ') + '.'
      : '<b>Opening done.</b> Now improve your worst-placed piece.') + '</p>';
  }

  function renderBoard() {
    const g = game;
    let fen = g.pos.fen(), lastMove = [], arrows = g.arrows, marks = g.marks;
    let visibility = g.peeking ? 'normal' : g.board;
    const last = g.history[g.history.length - 1];
    if (g.preview) {
      const frame = g.preview.frames[g.preview.index];
      fen = frame.fen;
      lastMove = frame.last || [];
      arrows = frame.arrows || [];
      marks = {};
      visibility = 'normal';
    } else if (g.view !== null) {
      fen = g.history[g.view].fenAfter;
      lastMove = UI.squaresOf(g.history[g.view].uci);
      arrows = [];
      marks = {};
    } else {
      if (last && visibility === 'normal') lastMove = UI.squaresOf(last.uci);
      // a hint or threat arrow that was asked for replaces the automatic ones
      if (!arrows.length) arrows = guideArrows();
    }
    board.setFen(fen);
    board.set({
      visibility,
      lastMove,
      arrows,
      marks,
      check: visibility === 'normal' ? UI.checkSquare(new E.Position(fen)) : null,
      enabled: g.state === 'human' && !g.preview && g.view === null,
    });
  }

  function renderPlayers() {
    const g = game;
    const lead = (g.pos.material(E.WHITE) - g.pos.material(E.BLACK)) * humanColour();
    const ahead = (points) => 'ahead by ' + points + (points === 1 ? ' point' : ' points');
    const showLead = g.board === 'normal' && lead >= 100 ? ahead(Math.round(lead / 100)) : '';
    const theirLead = g.board === 'normal' && lead <= -100 ? ahead(Math.round(-lead / 100)) : '';
    const you = '<span class="dot ' + g.human + '"></span>You (' + (g.human === 'w' ? 'White' : 'Black') + ') <b>' + showLead + '</b>';
    const cpu = '<span class="dot ' + (g.human === 'w' ? 'b' : 'w') + '"></span>Computer: ' + LEVELS[g.level] + ' <b>' + theirLead + '</b>';
    const youBelow = board.orientation === g.human;
    els.bottom.innerHTML = youBelow ? you : cpu;
    els.top.innerHTML = youBelow ? cpu : you;
  }

  function renderStatus() {
    const g = game;
    let html = missionHTML();
    if (g.drill) html += '<p class="drill-goal"><b>' + esc(g.drill.title) + '.</b> ' + esc(g.drill.goal) + '</p>';
    const named = [...g.history].reverse().find((h) => h.opening);
    if (named) html += '<p class="opening-name">' + esc(named.opening) + '</p>';
    const states = {
      idle: 'Ready', human: 'Your move', scan: 'Before you move: spot the danger',
      analysing: 'Coach is looking at your move…', guard: 'Hold on, look again', cpu: 'Computer is thinking…',
      over: resultText(),
    };
    html += '<p class="turn">' + esc(states[g.state]) + '</p>';
    html += trickHTML();
    const last = g.history[g.history.length - 1];
    if (last && last.by === 'cpu' && g.state !== 'over') {
      html += '<p>Computer played ' + moveTag(last) + ' <span class="muted">' + esc(UI.moveText(last.san)) + '</span></p>';
      const info = g.coach !== 'off' && g.board === 'normal' ? theirLastMove() : null;
      if (info && info.facts.length) {
        html += '<ul class="facts">' + info.facts.slice(0, 2).map((f) => '<li class="' + f.kind + '">' + esc(f.text) + '</li>').join('') + '</ul>';
      }
    }
    if (g.state === 'human' && g.showBook && g.coach !== 'off' && !g.fen) {
      const book = Book.lookup(g.pos);
      if (book.length) {
        const colour = g.pos.turn === E.WHITE ? 'w' : 'b';
        html += '<div class="book"><span class="muted">Standard moves here (tap one):</span> ' +
          book.map((b) => '<button class="chip" data-book="' + b.uci + '">' + UI.chip(b.san, colour) + '</button>').join('') +
          '<p class="book-note" data-note></p></div>';
      }
    }
    if (guideOn()) html += guideHTML();
    els.status.innerHTML = html;
  }

  const verdictHTML = (entry) => {
    const f = entry.feedback;
    // A score next to a book move only worries a learner, so leave it off there.
    const score = entry.san.endsWith('#') ? 'checkmate' : f.book ? '' : standing(f.evalAfter);
    return '<div class="verdict"><span class="badge ' + f.classification + '">' + UI.CLASSES[f.classification].label +
      '</span>' + moveTag(entry) + '<span class="score">' + score + '</span></div>';
  };

  /** `told`: the best move has already been shown as a missed trick, so leave out what repeats it. */
  function detailsHTML(entry, hideBest, told) {
    const f = entry.feedback;
    const weak = WEAK.includes(f.classification);
    let html = '';
    const colour = entry.white ? 'w' : 'b';
    const reasons = told ? f.reasons.filter((r, i) => !String(f.tags[i]).startsWith('missed-')) : f.reasons;
    if (f.book) {
      html += '<p><b>A standard opening move' + (f.book.opening ? ' (' + esc(f.book.opening) + ')' : '') + '.</b> ' +
        esc(UI.prose(f.book.note || f.praise)) + '</p>';
    } else if (f.praise) html += '<p>' + esc(UI.prose(f.praise)) + '</p>';
    if (reasons.length) html += '<ul class="reasons">' + reasons.map((r) => '<li>' + esc(UI.prose(r)) + '</li>').join('') + '</ul>';
    if (!hideBest && !f.book && !f.isBest && f.best.uci !== f.uci) {
      html += '<p class="better"><b>' + (weak ? 'Better was ' : 'Also strong: ') + UI.chip(f.best.san, colour) + ' ' +
        esc(UI.moveText(f.best.san)) + '.</b> ' + esc(UI.prose(f.best.idea)) + '</p>';
    }
    if (!hideBest && !f.book && f.bookMoves.length) {
      html += '<p class="muted">Standard opening moves here: ' + f.bookMoves.map((san) => UI.chip(san, colour)).join(' ') + '</p>';
    }
    html += f.notes.map((n) => '<p class="tip">' + esc(UI.prose(n)) + '</p>').join('');
    const buttons = [];
    if (weak && f.pv.length > 1) buttons.push('<button data-act="show-reply">Show what they can do</button>');
    if (!hideBest && !f.book && !f.isBest && f.best.uci !== f.uci) buttons.push('<button data-act="show-best">Show the better line</button>');
    if (buttons.length) html += '<div class="btn-row">' + buttons.join('') + '</div>';
    return html;
  }

  function summaryHTML() {
    const mine = analysed();
    const counts = tally(mine);
    let html = '<h2 class="result ' + game.result.outcome + '">' + esc(resultText()) + '</h2>';
    if (mine.length) {
      const offered = mine.filter((h) => h.trick);
      if (offered.length) {
        html += '<p>Tricks: you found <b>' + offered.filter((h) => h.trick.found).length + '</b> of ' + offered.length + '.</p>';
      }
      html += '<p>Your accuracy: <b>' + accuracyOf(mine) + '%</b> over ' + mine.length + ' moves.</p><div class="counts">' +
        Object.keys(counts).filter((k) => counts[k]).map((k) =>
          '<span class="badge ' + k + '">' + counts[k] + ' ' + UI.CLASSES[k].label + '</span>').join('') + '</div>';
      const moments = game.history
        .map((h, i) => ({ h, i }))
        .filter(({ h }) => h.by === 'you' && h.feedback && WEAK.includes(h.feedback.classification))
        .sort((a, b) => b.h.feedback.loss - a.h.feedback.loss)
        .slice(0, 4);
      if (moments.length) {
        // For quiet errors, the broken principle teaches more than the engine's best reply.
        const why = (f) => (f.tags.includes('positional') && f.notes[0]) || f.reasons[0] || f.notes[0] || '';
        html += '<h4>Key moments (tap to replay)</h4><ul class="moments">' + moments.map(({ h, i }) =>
          '<li><button class="chip" data-moment="' + i + '">Move ' + h.number + ' ' + moveTag(h) + '</button> ' +
          esc(UI.prose(why(h.feedback))) + '</li>').join('') + '</ul>';
        const tags = {};
        for (const { h } of moments) for (const t of h.feedback.tags) tags[t] = (tags[t] || 0) + 1;
        // The catch-all "positional" advice is the lesson only when nothing more specific exists.
        const top = Object.keys(tags).filter((t) => UI.ADVICE[t])
          .sort((a, b) => (a === 'positional') - (b === 'positional') || tags[b] - tags[a])[0];
        if (top) html += '<p class="tip"><b>Lesson from this game:</b> ' + esc(UI.ADVICE[top][1]) + '</p>';
      } else html += '<p>No inaccuracies or worse. Excellent game.</p>';
    }
    html += '<div class="btn-row"><button class="primary" data-act="new">New game</button>' +
      '<button data-act="practise">Practise my mistakes</button></div>';
    return html;
  }

  function scanHTML() {
    const r = game.scanResult;
    if (!r) {
      return '<h3>Spot the danger</h3><p>Tap every piece that could be won right now, yours and theirs. ' +
        'If there is none, just press Check.</p><div class="btn-row"><button class="primary" data-act="scan-check">Check</button>' +
        '<button data-act="scan-skip">Skip</button></div>';
    }
    const perfect = !r.missed.length && !r.wrong.length;
    return '<h3>' + (perfect ? 'All spotted' : 'Look at the marked squares') + '</h3>' +
      '<p>' + (r.found.length ? 'Found: ' + r.found.join(', ') + '. ' : '') +
      (r.missed.length ? '<b>Missed: ' + r.missed.join(', ') + '.</b> ' : '') +
      (r.wrong.length ? 'Not actually in danger: ' + r.wrong.join(', ') + '.' : '') +
      (!r.total ? 'Nothing is hanging right now.' : '') + '</p>' +
      '<div class="btn-row"><button class="primary" data-act="scan-skip">Now make my move</button></div>';
  }

  function renderCoach() {
    const g = game;
    const entry = [...g.history].reverse().find((h) => h.by === 'you');
    let html;
    if (g.state === 'over') html = summaryHTML();
    else if (g.state === 'scan') html = scanHTML();
    else if (g.state === 'analysing') html = '<p class="muted">Checking your move…</p>';
    else if (g.coach === 'off') html = '<p class="muted">The coach is silent this game. Mistakes are still saved so you can practise them later.</p>';
    else if (!entry || !entry.feedback) html = '<h3>Coach</h3><p>Make your move. I will tell you what it does, what you missed, and which moves are standard.</p>';
    else if (g.state === 'guard') {
      html = verdictHTML(entry) + '<p class="warn">Stop: that ' + (g.loose ? 'leaves something to be taken'
        : 'looks like ' + (entry.feedback.classification === 'blunder' ? 'a blunder' : 'a mistake')) +
        '. The computer has not replied yet.</p>' +
        (g.revealed ? detailsHTML(entry, true)
          : '<p>Before I tell you why: what are your opponent’s <b>checks, captures and threats</b> now?</p>') +
        '<div class="btn-row"><button class="primary" data-act="takeback">Take it back</button>' +
        (g.revealed ? '' : '<button data-act="reveal">Tell me why</button>') +
        '<button data-act="continue">Play it anyway</button></div>';
    } else if (g.coach === 'grade' && !entry.expanded) {
      html = trickResultHTML(entry) + verdictHTML(entry) + '<div class="btn-row"><button data-act="expand">Explain</button></div>';
    } else {
      // a missed trick that is also the best move has just been shown: do not say it twice
      const told = !!(entry.trick && !entry.trick.found && entry.trick.uci === entry.feedback.best.uci);
      html = trickResultHTML(entry) + verdictHTML(entry) + detailsHTML(entry, told, told);
    }
    els.coach.innerHTML = html;
  }

  function renderMoves() {
    const g = game;
    if (g.board === 'hidden' && !g.showMoves && g.state !== 'over') {
      els.moves.innerHTML = '<p class="muted">Hidden for blindfold practice.</p><button data-act="show-moves">Show moves</button>';
      return;
    }
    const rows = [];
    g.history.forEach((entry, i) => {
      let row = rows[rows.length - 1];
      if (!row || row.number !== entry.number) rows.push((row = { number: entry.number, w: '', b: '' }));
      const cls = entry.feedback && g.coach !== 'off' ? entry.feedback.classification : '';
      const mark = cls ? UI.CLASSES[cls].mark : '';
      row[entry.white ? 'w' : 'b'] = '<button class="mv ' + cls + '" data-move="' + i + '">' + moveTag(entry) +
        (mark ? '<sup>' + mark + '</sup>' : '') + '</button>';
    });
    els.moves.innerHTML = rows.length
      ? '<div class="move-row head"><span></span><div>White</div><div>Black</div></div>' +
        rows.map((r) => '<div class="move-row"><span>' + r.number + '.</span><div>' + (r.w || '…') + '</div><div>' + r.b + '</div></div>').join('')
      : '<p class="muted">No moves yet.</p>';
    els.moves.scrollTop = els.moves.scrollHeight;
  }

  function renderEval() {
    const g = game;
    const off = g.coach === 'off' || g.board !== 'normal';
    els.evalbar.classList.toggle('off', off);
    els.evalbar.classList.toggle('flipped', board.orientation === 'b');
    if (off) return;
    els.evalfill.style.height = Math.round(UI.winChance(g.evalWhite) * 100) + '%';
    els.evallabel.textContent = UI.shorthand() ? UI.formatScore(g.evalWhite) : '';
    els.evalbar.title = 'Who is better: the more white in this bar, the better White is doing';
  }

  function renderControls() {
    const g = game;
    const set = (act, property, value) => {
      for (const node of root.querySelectorAll('.side-col > .btn-row [data-act="' + act + '"]')) node[property] = value;
    };
    set('takeback', 'disabled', !g.history.some((h) => h.by === 'you'));
    set('resign', 'disabled', g.state === 'over' || g.state === 'idle');
    set('peek', 'hidden', g.board === 'normal');
    set('visual', 'hidden', g.board !== 'normal');
    root.querySelector('[data-act="visual"]').setAttribute('aria-pressed', String(!!g.visual));
    for (const node of root.querySelectorAll('[data-act="threats"], [data-act="options"], .side-col [data-act="hint"]')) {
      node.disabled = g.state !== 'human';
    }
    const resign = root.querySelector('[data-act="resign"]');
    resign.textContent = 'Resign';
    delete resign.dataset.sure;
    els.checklist.hidden = g.state === 'over';
  }

  function renderPreviewBar() {
    const g = game;
    if (g.preview) {
      const { frames, index, title } = g.preview;
      els.preview.hidden = false;
      els.preview.innerHTML = '<span><b>' + esc(title) + '</b> ' + frames.slice(1, index + 1).map((f) => f.tag).join(' ') +
        '</span><span class="btn-row"><button data-act="step-back"' + (index === 0 ? ' disabled' : '') + '>◀</button>' +
        '<button data-act="step-forward"' + (index === frames.length - 1 ? ' disabled' : '') + '>Next ▶</button>' +
        '<button data-act="close-preview">Back to game</button></span>';
    } else if (g.view !== null) {
      els.preview.hidden = false;
      els.preview.innerHTML = '<span>Looking back at move ' + g.history[g.view].number + ' ' + moveTag(g.history[g.view]) + '</span>' +
        '<span class="btn-row"><button data-act="step-back">◀</button><button data-act="step-forward">▶</button>' +
        '<button data-act="close-preview">Back to game</button></span>';
    } else els.preview.hidden = true;
  }

  // ---------------------------------------------------------------- helpers
  function flash(message) {
    els.flash.textContent = message;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { els.flash.textContent = ''; }, 3500);
  }

  function clearHelp() {
    els.help.innerHTML = '';
    if (!game) return;
    game.arrows = [];
    game.hint = null;
    game.hintStep = 0;
  }

  const resetChecklist = () => { for (const box of els.checklist.querySelectorAll('input')) box.checked = false; };

  /** Walk through a line of play on the board without touching the game. */
  function showLine(title, fen, ucis, extraArrow) {
    const pos = new E.Position(fen);
    const moves = [];
    for (const uci of ucis.slice(0, 8)) {
      const move = pos.parseMove(uci);
      if (move === null) break;
      const tag = UI.chip(pos.san(move), pos.turn === E.WHITE ? 'w' : 'b');
      pos.make(move);
      moves.push({ uci, tag, fen: pos.fen() });
    }
    const frames = [{ fen, arrows: moves.length ? [UI.arrow(moves[0].uci)] : [] }];
    if (extraArrow) frames[0].arrows.unshift(extraArrow);
    moves.forEach((m, i) => frames.push({
      fen: m.fen, tag: m.tag, last: UI.squaresOf(m.uci),
      arrows: moves[i + 1] ? [UI.arrow(moves[i + 1].uci)] : [],
    }));
    game.preview = { title, frames, index: 0 };
    game.view = null;
    renderBoard();
    renderPreviewBar();
  }

  function step(delta) {
    const g = game;
    if (g.preview) g.preview.index = Math.max(0, Math.min(g.preview.frames.length - 1, g.preview.index + delta));
    else if (g.view !== null) {
      g.view += delta;
      if (g.view >= g.history.length - 1) g.view = null;
      else g.view = Math.max(0, g.view);
    } else if (delta < 0 && g.history.length > 1) g.view = g.history.length - 2;
    renderBoard();
    renderPreviewBar();
  }

  // ---------------------------------------------------------------- help from the coach
  async function help(kind) {
    const g = game;
    if (g.state !== 'human') { flash('Help is available on your turn.'); return; }
    g.preview = null;
    g.view = null;
    renderPreviewBar();
    const length = g.history.length, token = g.token;
    const stale = () => game !== g || g.token !== token || g.history.length !== length || g.state !== 'human';
    try {
      if (kind === 'hint') {
        if (!g.hint) {
          els.help.innerHTML = '<p class="muted">Thinking…</p>';
          const hint = await Brain.call('hint', { game: payload() });
          if (stale()) return;
          g.hint = hint;
          g.hintStep = 1;
          g.hints++;
        } else g.hintStep = Math.min(3, g.hintStep + 1);
        const colour = g.pos.turn === E.WHITE ? 'w' : 'b';
        let html = '<p>' + esc(g.hint.nudge) + '</p>';
        if (g.hintStep >= 2) html += '<p>' + esc(g.hint.piece) + '</p>';
        if (g.hintStep >= 3) {
          html += '<p class="better">' + UI.chip(g.hint.san, colour) + ' <b>' + esc(capital(UI.moveText(g.hint.san))) + '.</b> ' +
            esc(UI.prose(g.hint.why)) + '</p>' + (g.hint.also.length
              ? '<p class="muted">Also standard: ' + g.hint.also.map((san) => UI.chip(san, colour)).join(' ') + '</p>' : '');
        } else html += '<button data-act="hint">Tell me more</button>';
        els.help.innerHTML = html;
        g.arrows = g.hintStep >= 3 ? [{ from: g.hint.from, to: g.hint.to, kind: 'good' }] : [];
      } else if (kind === 'threats') {
        clearHelp();
        els.help.innerHTML = '<p class="muted">Looking…</p>';
        const result = await Brain.call('threats', { game: payload() });
        if (stale()) return;
        els.help.innerHTML = result.items.length
          ? '<ul class="reasons">' + result.items.map((i) => '<li>' + esc(UI.prose(i.text)) + '</li>').join('') + '</ul>'
          : '<p>No immediate threats. Use the time to improve your pieces.</p>';
        g.arrows = result.items.map((i) => ({ from: i.from, to: i.to, kind: 'bad' }));
      } else {
        clearHelp();
        els.help.innerHTML = '<p class="muted">Looking at your options…</p>';
        const r = await Brain.call('options', { game: payload() });
        if (stale()) return;
        const colour = g.pos.turn === E.WHITE ? 'w' : 'b';
        const chip = (m) => '<button class="chip" data-arrow="' + m.uci + '">' + UI.chip(m.san, colour) + '</button> ';
        let html = '<p class="muted">Tap a move to see its arrow.</p>';
        if (r.book.length && !g.fen) {
          html += '<h4>Standard opening moves</h4><ul>' + r.book.map((b) => '<li>' + chip(b) +
            '<b>' + esc(b.opening) + '</b> ' + esc(UI.prose(b.note)) + '</li>').join('') + '</ul>';
        }
        html += '<h4>Strong moves to consider</h4><ul>' + r.candidates.map((c) => '<li>' + chip(c) + esc(UI.prose(c.idea)) +
          '<br><span class="muted">It could go: ' + UI.chips(c.line, colour) + '</span></li>').join('') + '</ul>';
        html += '<h4>Forcing moves</h4><p>Checks: ' + (r.checks.map((san) => UI.chip(san, colour)).join(' ') || 'none') + '</p><p>Captures: ' +
          (r.captures.map((c) => UI.chip(c.san, colour) + (c.safe ? '' : ' <span class="muted">(loses material)</span>')).join(' ') || 'none') + '</p>';
        html += '<h4>Plans (' + esc(r.phase) + ')</h4><ul>' + r.plans.map((p) => '<li>' + esc(UI.prose(p)) + '</li>').join('') + '</ul>';
        els.help.innerHTML = html;
      }
      renderBoard();
    } catch (error) {
      console.error(error);
      els.help.innerHTML = '<p>Sorry, that did not work. Try again.</p>';
    }
  }

  async function checkScan() {
    const g = game;
    const result = await Brain.call('scan', { game: payload() });
    if (game !== g || g.state !== 'scan') return;
    const danger = [...new Set(result.mine.concat(result.theirs))];
    const picked = [...g.picked];
    g.scanResult = {
      total: danger.length,
      found: picked.filter((s) => danger.includes(s)),
      wrong: picked.filter((s) => !danger.includes(s)),
      missed: danger.filter((s) => !g.picked.has(s)),
    };
    g.marks = {};
    for (const s of g.scanResult.found) g.marks[s] = 'ok';
    for (const s of g.scanResult.wrong) g.marks[s] = 'bad';
    for (const s of g.scanResult.missed) g.marks[s] = 'miss';
    renderBoard();
    renderCoach();
  }

  // ---------------------------------------------------------------- new game dialog
  function openDialog() {
    const s = settings();
    const option = (value, label, current) =>
      '<option value="' + value + '"' + (String(value) === String(current) ? ' selected' : '') + '>' + esc(label) + '</option>';
    const openings = (side) => Book.lines.filter((l) => l.side === side).map((l) => option(l.id, UI.prose(l.name), '')).join('');
    const tick = (name, label) =>
      '<label class="check"><input type="checkbox" name="' + name + '"' + (s[name] ? ' checked' : '') + '> ' + label + '</label>';
    els.modal.innerHTML = `
      <form class="dialog">
        <h2>New game</h2>
        <label>You play<select name="color">${option('white', 'White', s.color)}${option('black', 'Black', s.color)}${option('random', 'Random', s.color)}</select></label>
        <label>Opponent strength<select name="level">${[1, 2, 3, 4, 5].map((n) => option(n, n + '. ' + LEVELS[n], s.level)).join('')}</select></label>
        <label>Opening to practise<select name="opening">
          <option value="">Any standard opening</option>
          <optgroup label="You play White">${openings('w')}</optgroup>
          <optgroup label="You play Black">${openings('b')}</optgroup>
          <optgroup label="Traps">${Book.traps.map((t) => option(t.id, t.name + (t.side === 'w' ? ' (you: White)' : ' (you: Black)'), '')).join('')}</optgroup>
        </select></label>
        <label>Coach<select name="coach">${option('full', 'Explain every move', s.coach)}${option('grade', 'Grade only', s.coach)}${option('off', 'Silent', s.coach)}</select></label>
        <label>Board<select name="board">${option('normal', 'Normal pieces', s.board)}${option('discs', 'Blindfold step 1: plain discs', s.board)}${option('hidden', 'Blindfold step 2: empty board', s.board)}</select></label>
        ${tick('guard', 'Blunder guard: stop me before a bad move is answered')}
        ${tick('showBook', 'Show the standard opening moves')}
        ${tick('visual', 'Visual guide: arrows for standard moves and for their attacks')}
        ${tick('scan', 'Danger drill: spot loose pieces before each move')}
        ${tick('tricks', 'Trick spotter: tell me when there is a trick to find')}
        ${tick('speak', 'Say the computer’s moves aloud')}
        <div class="btn-row end"><button type="button" data-act="cancel">Cancel</button><button type="submit" class="primary">Start game</button></div>
      </form>`;
    const form = els.modal.querySelector('form');
    // You take the side the line is written for; the computer plays the replies.
    form.opening.addEventListener('change', () => {
      const line = Book.lineById(form.opening.value);
      if (line) form.color.value = line.side === 'w' ? 'white' : 'black';
    });
    form.board.addEventListener('change', () => { if (form.board.value === 'hidden') form.speak.checked = true; });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const chosen = {
        color: form.color.value, level: Number(form.level.value), coach: form.coach.value, board: form.board.value,
        guard: form.guard.checked, showBook: form.showBook.checked, scan: form.scan.checked, speak: form.speak.checked,
        visual: form.visual.checked, tricks: form.tricks.checked,
      };
      Store.data.settings = chosen;
      Store.save();
      start({ settings: { opening: form.opening.value } });
    });
    els.modal.hidden = false;
  }

  // ---------------------------------------------------------------- input
  async function onBoardMove(from, to) {
    const g = game;
    if (!g || g.state !== 'human') return;
    const move = await UI.chooseMove(board, g.pos, from, to);
    if (game !== g || g.state !== 'human') return;
    if (move === null) {
      flash(from + ' to ' + to + ' is not a legal move.');
      return;
    }
    playHuman(move);
  }

  function onTyped(event) {
    event.preventDefault();
    const text = els.input.value.trim();
    if (!text || !game) return;
    if (game.state !== 'human') { flash('Wait for your turn.'); return; }
    const move = game.pos.parseMove(text);
    if (move === null) { flash('"' + text + '" is not a legal move here.'); return; }
    els.input.value = '';
    playHuman(move);
  }

  function onSquare(square) {
    const g = game;
    if (!g || g.state !== 'scan' || g.scanResult) return;
    if (g.picked.has(square)) g.picked.delete(square);
    else g.picked.add(square);
    g.marks = {};
    for (const s of g.picked) g.marks[s] = 'pick';
    renderBoard();
  }

  function onKey(event) {
    if (root.hidden || !game || /INPUT|SELECT|TEXTAREA/.test(event.target.tagName)) return;
    if (event.key === 'ArrowLeft') step(-1);
    else if (event.key === 'ArrowRight') step(1);
  }

  const lastFeedback = () => [...game.history].reverse().find((h) => h.by === 'you');

  const ACTIONS = {
    new: () => openDialog(),
    cancel: () => { els.modal.hidden = true; if (game.state === 'idle') begin(); },
    takeback: () => takeBack(),
    flip: () => {
      board.setOrientation(board.orientation === 'w' ? 'b' : 'w');
      renderBoard();
      renderPlayers();
      renderEval();
    },
    visual: () => {
      game.visual = !game.visual;
      Store.data.settings = Object.assign({}, Store.data.settings, { visual: game.visual });
      Store.save();
      render();
    },
    peek: () => {
      const g = game;
      if (g.board === 'normal' || g.peeking) return;
      g.peeks++;
      g.peeking = true;
      renderBoard();
      setTimeout(() => { g.peeking = false; if (game === g) renderBoard(); }, 3000);
    },
    resign: (button) => {
      if (!button.dataset.sure) {
        button.dataset.sure = '1';
        button.textContent = 'Really resign?';
        return;
      }
      finish({ result: game.human === 'w' ? '0-1' : '1-0', reason: 'resignation' });
    },
    hint: () => help('hint'),
    'trick-clue': () => { game.trickShown = 1; renderStatus(); },
    'trick-show': () => {
      game.trickShown = 2;
      game.preview = null;
      game.view = null;
      game.arrows = [{ from: game.trick.from, to: game.trick.to, kind: 'good' }];
      renderStatus();
      renderBoard();
      renderPreviewBar();
    },
    'show-trick': () => {
      const entry = lastFeedback();
      showLine('The ' + TRICKS[entry.trick.kind].name + ':', entry.fenBefore, entry.trick.line, UI.arrow(entry.uci, 'bad'));
    },
    'mission-retry': () => start(game.again),
    'mission-back': () => App.go('course'),
    threats: () => help('threats'),
    options: () => help('options'),
    reveal: () => { game.revealed = true; renderCoach(); },
    continue: () => { if (game.state === 'guard') proceed(); },
    expand: () => { lastFeedback().expanded = true; renderCoach(); },
    'show-reply': () => {
      const entry = lastFeedback();
      showLine('What they can do:', entry.fenAfter, entry.feedback.pv.slice(1));
    },
    'show-best': () => {
      const entry = lastFeedback();
      showLine('The better line:', entry.fenBefore, entry.feedback.best.pv, UI.arrow(entry.uci, 'bad'));
    },
    'step-back': () => step(-1),
    'step-forward': () => step(1),
    'close-preview': () => { game.preview = null; game.view = null; renderBoard(); renderPreviewBar(); },
    'show-moves': () => { game.showMoves = true; game.peeks++; renderMoves(); },
    'scan-check': () => checkScan(),
    'scan-skip': () => { game.state = 'human'; game.marks = {}; render(); },
    practise: () => App.go('train', 'mistakes'),
  };

  function onClick(event) {
    const button = event.target.closest('button');
    if (!button || !game) return;
    const data = button.dataset;
    if (data.act && ACTIONS[data.act]) ACTIONS[data.act](button);
    else if (data.book) {
      const entry = Book.lookup(game.pos).find((b) => b.uci === data.book);
      if (!entry) return;
      game.arrows = [UI.arrow(entry.uci, 'book')];
      renderBoard();
      els.status.querySelector('[data-note]').textContent = capital(UI.moveText(entry.san)) +
        (entry.opening ? ' (' + entry.opening + ')' : '') + (entry.note ? ': ' + UI.prose(entry.note) : '');
    } else if (data.arrow) {
      game.arrows = [UI.arrow(data.arrow, 'good')];
      game.preview = null;
      renderBoard();
      renderPreviewBar();
    } else if (data.move !== undefined) {
      const index = Number(data.move);
      game.preview = null;
      game.view = index === game.history.length - 1 ? null : index;
      renderBoard();
      renderPreviewBar();
    } else if (data.moment !== undefined) {
      const entry = game.history[Number(data.moment)];
      showLine('You played ' + UI.moveText(entry.san) + '. Better was ' + UI.moveText(entry.feedback.best.san) + ':', entry.fenBefore,
        entry.feedback.best.pv, UI.arrow(entry.uci, 'bad'));
    }
  }

  return { init, show };
})();
