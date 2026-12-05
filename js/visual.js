/* visual.js: openings taught on the board. Pick a colour, then:
 * "Learn" shows each of your moves, has you make it yourself, and lays out what they can play
 * back and where each choice leads; "Watch" plays the line through; "Test me" asks from memory.
 */
const Visual = (() => {
  const { esc, sleep } = UI;
  const Insight = createInsight(E);
  const Replies = createReplies(E, Book, Insight, BRANCHES);
  const PAUSE = { slow: 5000, normal: 3200, fast: 1700 };
  const SLIDE = 450;
  const THEIR_PAUSE = 1300; // in a side line, before their next move is made for them

  // The first lessons for each colour. `show`: half-moves displayed on the small board.
  const FEATURED = {
    w: [
      { id: 'italian', title: 'Start with 1.e4', note: 'Italian Game. Recommended first.', show: 5 },
      { id: 'london', title: 'Start with 1.d4', note: 'London System. The same setup against almost anything.', show: 3 },
    ],
    b: [
      { id: 'caro-classical', title: 'White played 1.e4', note: 'Caro-Kann. Recommended first.', show: 2 },
      { id: 'italian-black', title: 'White played 1.e4', note: 'Or answer with 1…e5.', show: 2 },
      { id: 'qgd', title: 'White played 1.d4', note: 'Queen’s Gambit Declined.', show: 2 },
      { id: 'flank-black', title: 'White played 1.c4 or 1.Nf3', note: 'One calm setup with …d5 and …e6.', show: 2 },
    ],
  };

  // reply cards: [badge colour, words]
  const KINDS = {
    main: ['best', 'This lesson'],
    normal: ['book', 'Also played'],
    trap: ['mistake', 'Careful!'],
    mistake: ['excellent', 'Their mistake'],
    lesson: ['book', 'Another lesson'],
    idea: ['inaccuracy', 'Your idea'],
  };
  const OUTLOOK = { good: 'Good for you', equal: 'Even game', careful: 'Take care' };
  // the four jobs of the first moves, as shown in the checklist
  const JOBS = [
    { label: 'A pawn in the middle', help: 'on d4, e4, d5 or e5', done: (card) => card.centre },
    { label: 'Both knights out', help: 'off their starting squares', count: (card) => card.knights },
    { label: 'Both bishops out', help: 'off their starting squares', count: (card) => card.bishops },
    { label: 'King safe in a corner', help: 'usually by castling', done: (card) => card.safe },
  ];

  const TEMPLATE = `
    <div class="visual-home" data-el="home"></div>
    <div data-el="player" hidden>
      <div class="layout">
        <div class="board-col">
          <div class="board-holder" data-el="holder"></div>
          <div class="btn-row center controls">
            <button data-act="restart" title="Back to the start">⏮</button>
            <button data-act="back" title="One move back (left arrow key)">◀</button>
            <button data-act="play" class="primary" data-el="play" title="Space bar">▶ Play</button>
            <button data-act="next" data-el="next" title="Right arrow key">Next ▶</button>
            <select data-el="speed" aria-label="Speed">
              <option value="slow">Slow</option><option value="normal">Normal</option><option value="fast">Fast</option>
            </select>
            <label class="check"><input type="checkbox" data-el="voice"> Read aloud</label>
          </div>
          <div class="legend" data-el="legend">
            <span class="keys" data-el="keys"><i class="key book"></i> Your move <i class="key reply"></i> Their choices</span>
            <label class="check"><input type="checkbox" data-layer="attacks"><i class="key bad"></i> Attacks (dashed: defended)</label>
            <label class="check"><input type="checkbox" data-layer="centre"><i class="key control"></i> Centre squares</label>
            <label class="check"><input type="checkbox" data-layer="roads"><i class="key road"></i> Lines opened</label>
          </div>
        </div>
        <div class="side-col">
          <div class="card" data-el="head"></div>
          <div class="card caption" data-el="caption" aria-live="polite"></div>
          <div class="card" data-el="replies" hidden></div>
          <div class="card" data-el="jobs"></div>
          <div class="card" data-el="more"></div>
        </div>
      </div>
    </div>`;

  let root, board, els = {};
  let lesson = null; // { line, steps } for an opening, { rules: true } for the rules pictures
  let index = 0; // moves made so far
  let mode = 'watch'; // 'learn' | 'watch' | 'test'
  let playing = false, run = 0, drawing = 0;
  let practice = null; // "Test me"
  let branch = null; // a side line being played through: { from, card, steps }
  let note = {}; // this step of Learn: { wrong: square, open: card number or 'idea', idea: card }
  let timer = 0; // their next move in a side line
  const found = new Map(); // "lesson:move number" -> reply cards, or null while the coach looks

  function prefs() {
    const p = Store.data.visual;
    p.side = p.side || 'w';
    p.speed = p.speed || 'normal';
    p.layers = p.layers || { attacks: true, centre: true, roads: true };
    p.watched = p.watched || {};
    return p;
  }

  function init(section) {
    root = section;
    root.innerHTML = TEMPLATE;
    for (const node of root.querySelectorAll('[data-el]')) els[node.dataset.el] = node;
    board = new BoardView(els.holder, {
      onMove,
      canPick: (square) => movable() && UI.ownPiece(new E.Position(fenAt(index)), square),
      targets: (square) => UI.targetsFor(new E.Position(fenAt(index)), square),
    });
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', () => { if (!root.hidden && lesson) showHint(); });
    els.speed.value = prefs().speed;
    els.voice.checked = !!prefs().voice;
    for (const box of root.querySelectorAll('[data-layer]')) box.checked = prefs().layers[box.dataset.layer];
  }

  function show(argument) {
    if (argument && argument.id) openLine(argument.id);
    else if (!lesson) openHome();
    else render(false); // coming back: restart whatever was moving
  }

  // ---------------------------------------------------------------- choosing a lesson
  const colourName = (side) => (side === 'w' ? 'White' : 'Black');
  const sideOf = (i) => (i % 2 === 0 ? 'w' : 'b');

  function badge(id) {
    const record = Store.data.openings[id];
    if (record && record.box >= 1) return '<span class="badge best">✓ learned</span>';
    return prefs().watched[id] ? '<span class="badge book">seen</span>' : '';
  }

  function openHome() {
    halt();
    lesson = practice = branch = null;
    els.player.hidden = true;
    els.home.hidden = false;
    renderHome();
  }

  function renderHome() {
    const side = prefs().side;
    const choice = (value, title, small) =>
      '<button data-side="' + value + '" aria-pressed="' + (side === value) + '"><span class="icon">' +
      PIECES[value + 'K'] + '</span><span>' + title + '<small>' + small + '</small></span></button>';
    const item = (line) => '<button class="line-item" data-lesson="' + line.id + '"><span>' + esc(UI.prose(line.name)) +
      '<small>' + esc(UI.prose(line.idea)) + '</small></span>' + badge(line.id) + '</button>';
    const groups = Book.groups.map((g) => ({ name: g.name, lines: Book.lines.filter((l) => l.group === g.id && l.side === side) }))
      .concat([{ name: 'Traps to know', lines: Book.traps.filter((l) => l.side === side) }])
      .filter((g) => g.lines.length);

    els.home.innerHTML =
      '<h2>Learn openings on the board</h2>' +
      '<p class="muted">Choose your colour. Each of your moves is shown, you make it yourself, and then you see what they ' +
      'can play back and where it leads.</p>' +
      '<div class="side-choice">' + choice('w', 'I play White', 'You move first') + choice('b', 'I play Black', 'You answer White') + '</div>' +
      '<div class="card rules-start"><div><h3>New to openings? Start here</h3><p class="muted">The three jobs of every opening, in ' +
      RULES_LESSON.length + ' pictures.</p></div><button class="primary" data-act="rules">Watch the rules</button></div>' +
      '<h3>' + (side === 'w' ? 'Your first move' : 'What did White play first?') + '</h3>' +
      '<div class="features">' + FEATURED[side].map((f) =>
        '<div class="card feature"><h3>' + esc(UI.prose(f.title)) + '</h3><div class="mini" data-lesson="' + f.id + '" data-mini="' + f.show + '"></div>' +
        '<p>' + esc(UI.prose(f.note)) + ' ' + badge(f.id) + '</p><button class="primary" data-lesson="' + f.id + '">Learn</button></div>').join('') + '</div>' +
      '<h3>Every ' + colourName(side) + ' lesson</h3><div class="lesson-list">' +
      groups.map((g) => '<div><h4>' + esc(UI.prose(g.name)) + '</h4>' + g.lines.map(item).join('') + '</div>').join('') + '</div>';

    for (const holder of els.home.querySelectorAll('[data-mini]')) {
      const line = Book.lineById(holder.dataset.lesson);
      const steps = Book.steps(line).slice(0, Number(holder.dataset.mini));
      const own = steps.filter((s, i) => sideOf(i) === line.side).pop();
      const small = new BoardView(holder);
      small.setOrientation(line.side);
      small.setFen(steps[steps.length - 1].fenAfter);
      small.set({ coords: false, arrows: [UI.arrow(own.uci, 'book')] });
    }
  }

  function openLesson(next, ply) {
    halt();
    practice = branch = null;
    lesson = next;
    mode = next.rules ? 'watch' : 'learn';
    index = ply || 0;
    note = {};
    els.home.hidden = true;
    els.player.hidden = false;
    render(false);
    window.scrollTo(0, 0);
    speakStep();
  }

  function openLine(id, ply) {
    const line = Book.lineById(id);
    if (!line) { openHome(); return; }
    prefs().side = line.side;
    Store.save();
    openLesson({ line, steps: Book.steps(line) }, ply);
  }

  // ---------------------------------------------------------------- where we are
  const steps = () => (branch ? branch.steps : lesson.steps);
  const last = () => (lesson.rules ? RULES_LESSON.length - 1 : steps().length);
  const fenAt = (i) => (i === 0 ? E.START_FEN : steps()[i - 1].fenAfter);
  const yours = (i) => sideOf(i) === lesson.line.side;
  const canTry = () => mode === 'test' && !!practice && !practice.done && index < lesson.steps.length && yours(index);

  /** Learn mode: 'show' (your move), 'replies' (their choices), 'wait' (their move in a side line), 'end'. */
  function phase() {
    if (mode !== 'learn' || !lesson || lesson.rules) return '';
    if (index >= steps().length) return 'end';
    if (yours(index)) return 'show';
    return branch ? 'wait' : 'replies';
  }

  /** Are their choices laid out here? */
  function choosing() {
    const stage = phase();
    if (stage === 'replies') return true;
    return stage === 'end' && !branch && !yours(index) && new E.Position(fenAt(index)).legalMoves().length > 0;
  }

  function movable() {
    if (!lesson || lesson.rules) return false;
    return canTry() || phase() === 'show' || choosing();
  }

  // ---------------------------------------------------------------- what they can play
  /** Reply cards at move `ply` of the lesson, or null while the coach is still looking. */
  function repliesAt(ply) {
    const { line, steps: road } = lesson;
    const key = line.id + ':' + ply;
    const request = () => ({ game: { moves: road.slice(0, ply).map((s) => s.uci) }, also: ply < road.length ? [road[ply].uci] : [] });
    if (!found.has(key)) {
      const written = Replies.curated(line, road, ply);
      found.set(key, written);
      if (!written) {
        Brain.call('replies', request())
          .catch((error) => { console.error(error); return { items: [] }; })
          .then((result) => {
            found.set(key, Replies.analysed(result.items, line, road, ply));
            if (lesson && lesson.line === line && index === ply && !branch && choosing()) {
              renderReplies();
              redraw();
            }
          })
          .catch((error) => console.error(error));
      }
    } else if (!found.get(key)) {
      Brain.hurry('replies', request());
    }
    return found.get(key);
  }

  /** A move of theirs the learner tried on the board. */
  function tryIdea(uci) {
    const ply = index;
    const known = (repliesAt(ply) || []).findIndex((card) => card.uci === uci);
    if (known >= 0) {
      note = { open: known };
      renderReplies();
      redraw();
      return;
    }
    const { line } = lesson;
    const fen = fenAt(ply);
    const idea = { uci, loading: true };
    note = { open: 'idea', idea };
    renderReplies();
    redraw();
    Brain.call('replies', { game: { moves: steps().slice(0, ply).map((s) => s.uci) }, only: uci }).then((result) => {
      if (!lesson || lesson.line !== line || index !== ply || note.idea !== idea) return;
      note.idea = Object.assign(Replies.judged(result.items[0], fen, line.side), { kind: 'idea' });
      renderReplies();
      redraw();
    }).catch((error) => console.error(error));
  }

  function openCard(id) {
    note.open = note.open === id ? undefined : id;
    renderReplies();
    redraw();
    const head = els.replies.querySelector('[data-open="' + id + '"]');
    if (head) head.focus({ preventScroll: true });
  }

  function playLine(id) {
    const card = id === 'idea' ? note.idea : repliesAt(index)[id];
    const path = card.steps.map((step, i) => Object.assign({}, step, { note: i === 0 ? card.says : i === 1 ? card.why : '' }));
    branch = { from: index, card, steps: lesson.steps.slice(0, index).concat(path) };
    note = {};
    render(false);
    window.scrollTo(0, 0);
  }

  function leaveLine() {
    index = branch.from;
    branch = null;
    note = {};
    render(false);
  }

  // ---------------------------------------------------------------- moving through Learn
  /** "Continue": they play the lesson's move. */
  function goOn() {
    if (phase() !== 'replies') return;
    index++;
    note = {};
    render(true);
    speakStep();
  }

  function theirMove() {
    if (phase() !== 'wait' || root.hidden) return;
    index++;
    note = {};
    render(true);
    speakStep();
  }

  async function learnMove(from, to) {
    const ply = index;
    const stage = phase();
    const move = await UI.chooseMove(board, new E.Position(fenAt(ply)), from, to);
    if (move === null || index !== ply || phase() !== stage) return;
    const uci = E.uciOf(move);
    if (stage !== 'show') { tryIdea(uci); return; }
    const step = steps()[ply];
    if (uci !== step.uci) {
      note = { wrong: to };
      render(false);
      return;
    }
    index++;
    note = {};
    UI.tock(step.label.includes('x'));
    render(false);
    speakStep();
  }

  /** The see-through piece showing the move to make. */
  function showHint() {
    if (phase() !== 'show') return;
    const uci = steps()[index].uci;
    board.ghost(uci.slice(0, 2), uci.slice(2, 4));
  }

  function speakStep() {
    const stage = phase();
    if (!stage || !prefs().voice) return;
    let words = '';
    if (stage === 'show') {
      words = (index ? 'They played ' + UI.spokenMove(steps()[index - 1].label) + '. ' : '') +
        'Your move: ' + UI.spokenMove(steps()[index].label) + '. ' + noteFor(index + 1);
    } else if (stage === 'replies') {
      words = 'Their turn. The main move is ' + UI.spokenMove(steps()[index].label) + '.';
    } else if (stage === 'end') {
      words = branch ? 'Where this leads: ' + branch.card.leads : 'That is the whole lesson. ' + (lesson.line.plan || '');
    }
    if (words) UI.speak(words);
  }

  // ---------------------------------------------------------------- the board
  /** What move number `i` (1 = the first) does. */
  function insightFor(i) {
    const step = steps()[i - 1];
    const pos = new E.Position(step.fenBefore);
    const mine = yours(i - 1);
    return Object.assign(Insight.describe(pos, pos.parseMove(step.uci), mine, !step.label.includes('?')), { mine, step });
  }

  const noteFor = (i) => Replies.noteOf(steps()[i - 1], lesson.line.side);

  /** Replay one rules picture: the final position, its last move, and whose view it is. */
  function picture(i) {
    const frame = RULES_LESSON[i];
    const pos = new E.Position();
    const sans = frame.moves ? frame.moves.split(' ') : [];
    let info = null;
    sans.forEach((san, n) => {
      const m = pos.parseMove(san);
      if (n === sans.length - 1) info = Insight.describe(pos, m, true, true);
      pos.make(m);
    });
    return { frame, pos, info, side: frame.side || 'w' };
  }

  /** Draw the current step. `slide` animates the move that led to it. */
  function render(slide) {
    const version = ++drawing; // a newer render cancels overlays still waiting for a slide to end
    clearTimeout(timer);
    let info, position, side, overlay;
    if (lesson.rules) {
      const shot = picture(index);
      info = shot.info;
      position = shot.pos;
      side = shot.side;
      overlay = () => ({
        arrows: (shot.frame.arrows || []).map(([from, to, kind]) => ({ from, to, kind })),
        marks: Object.assign({}, shot.frame.marks),
      });
    } else {
      info = index ? insightFor(index) : null;
      position = new E.Position(fenAt(index));
      side = lesson.line.side;
      overlay = () => (mode === 'learn' ? learnOverlay(info) : lineOverlay(info));
    }

    board.setOrientation(side);
    board.set({ arrows: [], marks: {} });
    board.setFen(position.fen());
    board.set({ lastMove: info ? [info.from, info.to] : [], check: UI.checkSquare(position), enabled: movable() });

    const draw = () => {
      if (version !== drawing) return;
      board.set(overlay());
      showHint();
    };
    if (slide && info) {
      board.animate(info.from, info.to, SLIDE);
      if (info.rook) board.animate(info.rook.from, info.rook.to, SLIDE);
      UI.tock(!lesson.rules && steps()[index - 1].label.includes('x'));
      setTimeout(draw, SLIDE);
    } else {
      draw();
    }

    if (!lesson.rules && !practice && !branch && index === last() && !prefs().watched[lesson.line.id]) {
      prefs().watched[lesson.line.id] = true;
      Store.save();
    }
    renderHead();
    renderCaption(info);
    renderReplies();
    renderJobs(position, side);
    renderMore();
    renderControls();

    // have their choices ready by the time you have made your move
    if (phase() === 'show' && !branch) repliesAt(index + 1);
    if (phase() === 'wait') timer = setTimeout(theirMove, THEIR_PAUSE + (slide ? SLIDE : 0));
  }

  /** Redraw arrows and marks only, without moving anything. */
  function redraw() {
    board.set(learnOverlay(index ? insightFor(index) : null));
  }

  function learnOverlay(info) {
    const stage = phase();
    const layers = prefs().layers;
    const arrows = [], marks = {};
    if (stage === 'show') {
      const step = steps()[index];
      if (layers.centre) for (const square of insightFor(index + 1).controls) marks[square] = 'control';
      arrows.push(UI.arrow(step.uci, 'go'));
      marks[step.uci.slice(2, 4)] = 'goal';
    } else {
      if (info && layers.attacks) {
        for (const a of info.attacks) if (a.strong) arrows.push({ from: a.from, to: a.to, kind: 'bad' });
      }
      if (choosing()) {
        const list = repliesAt(index) || [];
        const open = note.open;
        const style = (id) => (open === undefined ? 'reply' : open === id ? 'reply on' : 'reply dim');
        list.forEach((card, i) => arrows.push(Object.assign(UI.arrow(card.uci, style(i)), { label: String(i + 1) })));
        if (note.idea) arrows.push(Object.assign(UI.arrow(note.idea.uci, style('idea')), { label: '?' }));
        const chosen = open === 'idea' ? note.idea : list[open];
        if (chosen && chosen.steps && chosen.steps[1]) arrows.push(UI.arrow(chosen.steps[1].uci, 'then'));
      }
    }
    if (note.wrong) marks[note.wrong] = 'bad';
    return { arrows, marks };
  }

  function lineOverlay(info) {
    const layers = prefs().layers;
    const arrows = [], marks = {};
    if (info) {
      if (layers.centre) for (const square of info.controls.concat(info.holds || [])) marks[square] = 'control';
      if (layers.roads) for (const road of info.opens) arrows.push({ from: road.from, to: road.to, kind: 'road' });
      if (layers.attacks) {
        for (const a of info.attacks) arrows.push({ from: a.from, to: a.to, kind: a.strong ? 'bad' : 'look' });
        // the line carries on behind a pinned piece
        for (const pin of info.pins) arrows.push({ from: pin.from, to: pin.to, kind: 'look' });
      }
    }
    if (canTry() && practice.reveal) arrows.push(UI.arrow(lesson.steps[index].uci, 'book'));
    if (practice && practice.wrong) marks[practice.wrong] = 'bad';
    return { arrows, marks };
  }

  // ---------------------------------------------------------------- the words
  function renderHead() {
    const home = '<button data-act="home">← All lessons</button>';
    if (lesson.rules) {
      els.head.innerHTML = home + '<h2>The opening rules in pictures</h2><p class="muted">Picture ' + (index + 1) + ' of ' +
        RULES_LESSON.length + '</p>';
      return;
    }
    const { line } = lesson;
    const tab = (value, label) => '<button data-mode="' + value + '" aria-pressed="' + (mode === value) + '">' + label + '</button>';
    const list = steps();
    const visible = mode === 'watch' ? list.length : index; // no spoilers while learning
    let moves = '';
    for (let i = 0; i < visible; i++) {
      moves += '<button class="mv' + (i === index - 1 ? ' current' : '') + (branch && i >= branch.from ? ' aside' : '') +
        '" data-ply="' + (i + 1) + '"' + (mode === 'test' ? ' disabled' : '') + '>' +
        (i % 2 === 0 ? '<i>' + (i / 2 + 1) + '.</i> ' : '') + UI.chip(list[i].label, sideOf(i)) + '</button>';
    }
    els.head.innerHTML = '<div class="head-row">' + home + '<div class="modes" role="group" aria-label="How to study this opening">' +
      tab('learn', 'Learn') + tab('watch', 'Watch') + tab('test', 'Test me') + '</div></div><h2>' + words(line.name) + '</h2>' +
      '<p class="muted">You play ' + colourName(line.side) + ' (your side is at the bottom)</p><div class="line-moves">' + moves + '</div>';
  }

  /** A move as a picture and in words: [knight] f3 "knight to f3". `i` is its place in the line. */
  const moveTag = (label, i) => UI.chip(label, sideOf(i)) + ' <span class="muted">' + esc(UI.moveText(label)) + '</span>';
  const words = (sentence) => esc(UI.prose(sentence));

  function moveHeading(info) {
    return '<p class="who"><span class="badge ' + (info.mine ? 'best' : 'book') + '">' + (info.mine ? 'You' : 'Them') + '</span> ' +
      'Move ' + Math.floor((index - 1) / 2 + 1) + ' ' + moveTag(info.step.label, index - 1) + '</p>';
  }

  const factList = (facts) => (facts.length
    ? '<ul class="facts">' + facts.map((f) => '<li class="' + f.kind + '">' + words(f.text) + '</li>').join('') + '</ul>' : '');

  const outlook = (verdict) => (verdict ? '<span class="outlook ' + verdict + '">' + OUTLOOK[verdict] + '</span>' : '');

  function renderCaption(info) {
    if (lesson.rules) {
      const frame = RULES_LESSON[index];
      els.caption.innerHTML = '<h3>' + words(frame.title) + '</h3><p>' + words(frame.text) + '</p>' +
        (index === last() ? '<div class="btn-row"><button class="primary" data-act="home">Now choose an opening</button></div>' : '');
      return;
    }
    els.caption.innerHTML = mode === 'learn' ? learnCaption(info) : watchCaption(info);
  }

  function learnCaption(info) {
    const { line } = lesson;
    const stage = phase();
    const them = colourName(line.side === 'w' ? 'b' : 'w');
    // the move that led here, yours or theirs
    let played = '';
    if (info && info.mine) {
      played = '<p class="done-it">✓ You played ' + moveTag(info.step.label, index - 1) + '</p>';
    } else if (info) {
      const about = noteFor(index) || info.facts.slice(0, 2).map((f) => f.text).join(' ');
      played = '<p class="muted">They played ' + moveTag(info.step.label, index - 1) + '. ' + words(about) + '</p>';
    }
    let html = branch ? '<p class="side-note">Side line: they play ' + moveTag(branch.card.san, branch.from) +
      (branch.card.name ? ' (' + esc(branch.card.name) + ')' : '') + ' <button data-act="leave">Back to the lesson</button></p>' : '';

    if (stage === 'show') {
      const step = steps()[index];
      const why = noteFor(index + 1);
      html += info ? played : '<p class="muted">' + words(line.idea) + '</p>';
      html += '<p class="turn">Your move: ' + moveTag(step.label, index) + '</p>' +
        (why ? '<p>' + words(why) + '</p>' : '') + factList(insightFor(index + 1).facts) +
        '<p class="do">👉 <b>' + esc(Replies.instruction(step.fenBefore, step.uci)) + '</b>' +
        '<small>Drag the piece, or tap it and then tap the square.</small></p>' +
        (note.wrong ? '<p class="oops">Not that move. Follow the blue arrow.</p>' : '') +
        '<div class="btn-row"><button data-act="again">Show me again</button></div>';
    } else if (stage === 'replies') {
      const next = steps()[index];
      html += (played || '<p class="muted">' + words(line.idea) + '</p>') +
        '<p class="turn">' + (index ? 'Now ' + them + ' moves.' : them + ' moves first.') + ' Here is what they can play.</p>' +
        '<div class="btn-row"><button class="primary" data-act="go">Continue: they play ' + UI.chip(next.label, sideOf(index)) + ' ▶</button></div>' +
        '<p class="muted">The numbers on the board match the list below. You can also move one of their pieces to try your own idea.</p>';
    } else if (stage === 'wait') {
      html += played + '<p class="turn">Watch their move…</p>';
    } else if (branch) {
      html += played + '<p class="turn">Where this leads</p><p>' + words(branch.card.leads) + ' ' + outlook(branch.card.verdict) + '</p>' +
        '<div class="btn-row"><button class="primary" data-act="leave">Back to their choices</button>' +
        (branch.card.lesson ? '<button data-lesson="' + branch.card.lesson + '">Open that lesson</button>' : '') +
        '<button data-act="fromhere">Play on from here against the computer</button></div>';
    } else {
      html += played + '<p class="turn">That is the whole lesson.</p>' +
        (line.plan ? '<p class="tip"><b>What comes next:</b> ' + words(line.plan) + '</p>' : '') +
        (choosing() ? '<p class="muted">Below is what they may try now.</p>' : '') +
        '<div class="btn-row"><button class="primary" data-mode="test">Test me from memory</button>' +
        '<button data-act="versus">Play it against the computer</button></div>';
    }
    return html;
  }

  function watchCaption(info) {
    const { line } = lesson;
    let html = practice ? '<p class="turn">' + esc(practice.message) + '</p>' : '';
    if (!info) {
      html += practice ? '' : '<p>' + words(line.idea) + '</p><p class="muted">Press <b>▶ Play</b> to watch it all, or <b>Next</b> for one move at a time.</p>';
    } else {
      const text = noteFor(index);
      html += moveHeading(info) + (text ? '<p>' + words(text) + '</p>' : '') +
        (factList(info.facts) || (text ? '' : '<p>A quiet move that is standard in this line.</p>'));
    }
    if (canTry()) {
      html += '<div class="btn-row"><button data-act="reveal">Show me</button><button data-mode="learn">Stop practising</button></div>';
    } else if (practice) {
      html += '<div class="btn-row">' + (practice.done
        ? '<button class="primary" data-act="try">Play it again</button><button data-act="versus">Play it against the computer</button>' : '') +
        '<button data-mode="learn">' + (practice.done ? 'Back to learning' : 'Stop practising') + '</button></div>';
    } else if (index === last()) {
      html += (line.plan ? '<p class="tip"><b>What comes next:</b> ' + words(line.plan) + '</p>' : '') +
        '<div class="btn-row"><button class="primary" data-act="try">Now you try it</button>' +
        '<button data-act="versus">Play it against the computer</button></div>';
    }
    return html;
  }

  /** One reply of theirs. `id` is its number in the list, or 'idea'. */
  function cardHtml(card, id) {
    if (card.loading) return '<li class="reply open"><p class="muted">Looking at your idea…</p></li>';
    const open = note.open === id;
    const [colour, kind] = KINDS[card.kind];
    const answer = card.steps[1];
    const theirs = sideOf(branch ? branch.from : index), mine = theirs === 'w' ? 'b' : 'w';
    let html = '<li class="reply' + (open ? ' open' : '') + '"><button class="reply-head" data-open="' + id + '" aria-expanded="' + open + '">' +
      '<span class="num">' + (id === 'idea' ? '?' : id + 1) + '</span>' + UI.chip(card.san, theirs) + ' <span class="muted">' +
      esc(UI.moveText(card.san)) + '</span> <span class="badge ' + colour + '">' + kind + '</span></button>' +
      '<p>' + (card.name ? '<b>' + esc(card.name) + '.</b> ' : '') + words(card.says) + '</p>' +
      '<p class="then">' + (answer ? 'You answer ' + UI.chip(answer.label, mine) + ' ' : '') +
      '<span class="muted">' + words(card.leads) + '</span> ' + outlook(card.verdict) + '</p>';
    if (open) {
      if (answer && card.why) html += '<p><b>Why ' + esc(UI.moveText(answer.label)) + ':</b> ' + words(card.why) + '</p>';
      if (answer) {
        html += '<p class="muted">How it goes: ' + UI.chips(Replies.numbered(card.steps), theirs) + '</p><div class="mini" data-end="' + id + '"></div>' +
          '<p class="muted">Where you end up.</p>';
      }
      const buttons = (card.lesson ? '<button data-lesson="' + card.lesson + '">Open that lesson</button>' : '') +
        (card.kind === 'main' ? '<button class="primary" data-act="go">Continue with this ▶</button>'
          : answer ? '<button class="primary" data-branch="' + id + '">Play this line through ▶</button>' : '');
      if (buttons && !(card.kind === 'main' && phase() === 'end')) html += '<div class="btn-row">' + buttons + '</div>';
    } else {
      html += '<button class="more-link" data-open="' + id + '">Show how it goes</button>';
    }
    return html + '</li>';
  }

  function renderReplies() {
    const wanted = mode === 'learn' && !lesson.rules && choosing();
    els.replies.hidden = !wanted;
    if (!wanted) { els.replies.innerHTML = ''; return; }
    const list = repliesAt(index);
    let html = '<h3>' + (phase() === 'end' ? 'What they may try next' : 'What can they play?') + '</h3>';
    if (note.idea) html += '<ol class="replies">' + cardHtml(note.idea, 'idea') + '</ol>';
    html += list ? '<ol class="replies">' + list.map(cardHtml).join('') + '</ol>' : '<p class="muted">Looking at their options…</p>';
    els.replies.innerHTML = html;

    const holder = els.replies.querySelector('[data-end]');
    if (holder) {
      const card = holder.dataset.end === 'idea' ? note.idea : list[Number(holder.dataset.end)];
      const end = card.steps[card.steps.length - 1];
      const small = new BoardView(holder);
      small.setOrientation(lesson.line.side);
      small.setFen(end.fenAfter);
      small.set({ coords: false, lastMove: UI.squaresOf(end.uci), check: UI.checkSquare(new E.Position(end.fenAfter)) });
    }
  }

  function renderJobs(position, side) {
    const sides = [side === 'w' ? E.WHITE : E.BLACK, side === 'w' ? E.BLACK : E.WHITE]
      .map((colour) => Insight.scorecard(position, colour));
    const cell = (job, card) => {
      const done = job.done ? job.done(card) : job.count(card) === 2;
      return '<td class="' + (done ? 'done' : '') + '">' + (done ? '✓' : job.count ? job.count(card) + ' of 2' : 'not yet') + '</td>';
    };
    els.jobs.innerHTML = '<h3>Opening checklist</h3><p class="muted">Four jobs for your first moves. ✓ means done.</p>' +
      '<table class="jobs"><thead><tr><th>Job</th><th>You</th><th>Them</th></tr></thead><tbody>' +
      JOBS.map((job) => '<tr><td>' + job.label + '<small>' + job.help + '</small></td>' + cell(job, sides[0]) + cell(job, sides[1]) + '</tr>').join('') +
      '</tbody></table><button class="more-link" data-act="jobs-help">Why these four? Open the lesson</button>';
  }

  /** Watch mode: other book moves from this position, with a lesson for the same colour where there is one. */
  function alternatives() {
    if (lesson.rules || mode !== 'watch' || index >= last()) return [];
    const position = new E.Position(fenAt(index));
    return Book.lookup(position).filter((entry) => entry.uci !== lesson.steps[index].uci).slice(0, 5).map((entry) => {
      const line = entry.lines.map(Book.lineById).filter((l) => l.side === lesson.line.side)
        .sort((a, b) => (b.group === 'start') - (a.group === 'start'))[0];
      const ply = line ? Book.steps(line).findIndex((s) => s.key === position.key() && s.uci === entry.uci) + 1 : 0;
      return { san: entry.san, opening: entry.opening, line: ply ? line : null, ply };
    });
  }

  function renderMore() {
    const others = alternatives();
    els.more.hidden = !others.length;
    if (!others.length) return;
    const mine = yours(index);
    const lessons = others.filter((o) => o.line);
    const rest = others.filter((o) => !o.line);
    els.more.innerHTML = '<h3>' + (mine ? 'You could also play' : 'They could also play') + '</h3>' +
      lessons.map((o) => '<button class="chip" data-jump="' + o.line.id + '" data-ply="' + o.ply + '">' +
        UI.chip(o.san, sideOf(index)) + ' · ' + esc(o.line.name) + '</button>').join('') +
      (rest.length ? '<p class="muted">Also standard: ' + rest.map((o) => UI.chip(o.san, sideOf(index)) + (o.opening ? ' (' + esc(o.opening) + ')' : '')).join(', ') +
        (mine ? '.' : '. If you meet one, keep doing your opening jobs.') + '</p>' : '');
  }

  function renderControls() {
    if (!lesson) return;
    const learning = mode === 'learn' && !lesson.rules;
    els.play.hidden = learning;
    els.speed.hidden = learning;
    els.play.textContent = playing ? '❚❚ Pause' : '▶ Play';
    els.play.disabled = !!practice;
    els.next.textContent = learning ? 'Continue ▶' : 'Next ▶';
    for (const button of root.querySelectorAll('.controls [data-act]')) {
      const act = button.dataset.act;
      if (act === 'restart' || act === 'back') button.disabled = !!practice || index === 0;
      if (act === 'next') button.disabled = !!practice || (learning ? phase() !== 'replies' : index === last());
    }
    els.legend.hidden = !!lesson.rules;
    els.keys.hidden = !learning;
  }

  // ---------------------------------------------------------------- watching
  function narration() {
    if (lesson.rules) return RULES_LESSON[index].title + '. ' + RULES_LESSON[index].text;
    if (!index) return lesson.line.idea;
    const info = insightFor(index);
    const words = noteFor(index) || info.facts.slice(0, 2).map((f) => f.text).join(' ');
    return (info.mine ? 'You: ' : 'They: ') + UI.spokenMove(info.step.label) + '. ' + words;
  }

  function halt() {
    run++;
    playing = false;
    clearTimeout(timer);
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    renderControls();
  }

  async function play() {
    if (mode !== 'watch') return;
    if (playing) { halt(); return; }
    halt();
    const session = run;
    playing = true;
    const replay = index === last();
    if (replay) index = 0;
    // the rules pictures are read from the first one; a line starts by making its first move
    if (replay || (lesson.rules && index === 0)) {
      render(false);
      if (lesson.rules) await pauseAfter();
      else await sleep(700);
    }
    while (session === run && index < last()) {
      if (root.hidden) { halt(); return; }
      index++;
      render(true);
      await pauseAfter();
    }
    if (session === run) {
      playing = false;
      renderControls();
    }
  }

  /** Long enough to read the step, or to hear it when reading aloud. */
  function pauseAfter() {
    const wait = sleep(PAUSE[prefs().speed]);
    return prefs().voice ? Promise.all([wait, UI.speak(narration())]) : wait;
  }

  function jumpTo(ply, slide) {
    halt();
    if (branch && ply <= branch.from) branch = null;
    index = Math.max(0, Math.min(last(), ply));
    note = {};
    render(slide);
    if (mode === 'learn') speakStep();
    else if (prefs().voice && slide) UI.speak(narration());
  }

  function back() {
    if (!branch) { jumpTo(index - 1, false); return; }
    // in a side line their moves make themselves, so go back to your previous one
    let to = index - 1;
    while (to > branch.from && !yours(to)) to--;
    if (to > branch.from) jumpTo(to, false);
    else leaveLine();
  }

  const forward = () => (phase() ? goOn() : jumpTo(index + 1, true));

  function setMode(value) {
    if (value === 'test') { startPractice(); return; }
    halt();
    if (branch) index = branch.from;
    else if (practice) index = 0;
    practice = branch = null;
    mode = value;
    note = {};
    render(false);
    speakStep();
  }

  // ---------------------------------------------------------------- test me
  function startPractice() {
    halt();
    branch = null;
    mode = 'test';
    practice = { errors: 0, tries: 0, done: false, reveal: false, wrong: null, message: '' };
    practice.message = lesson.line.side === 'w' ? 'Your turn: make the first move.' : 'Watch their move, then answer it.';
    index = 0;
    note = {};
    render(false);
    reply();
  }

  /** Make the other side's moves until it is the learner's turn. */
  async function reply() {
    const session = practice;
    while (session && practice === session && index < lesson.steps.length && !yours(index)) {
      await sleep(index ? 1600 : 700);
      if (practice !== session) return;
      index++;
      session.message = index < lesson.steps.length ? 'Your turn.' : '';
      render(true);
      if (prefs().voice) UI.speak(UI.spokenMove(lesson.steps[index - 1].label));
    }
    if (practice === session && session && !session.done && index >= lesson.steps.length) finishPractice();
  }

  async function testMove(from, to) {
    if (!canTry()) return;
    const session = practice;
    const step = lesson.steps[index];
    const position = new E.Position(step.fenBefore);
    const move = await UI.chooseMove(board, position, from, to);
    if (move === null || practice !== session || lesson.steps[index] !== step) return;
    if (E.uciOf(move) === step.uci) {
      Object.assign(session, { tries: 0, reveal: false, wrong: null, message: '✓ Correct.' });
      index++;
      UI.tock(step.label.includes('x'));
      render(false);
      reply();
      return;
    }
    const known = Book.lookup(position).some((b) => b.uci === E.uciOf(move));
    if (!known) session.errors++;
    session.tries++;
    session.wrong = to;
    session.reveal = session.reveal || session.tries >= 2;
    session.message = session.reveal ? 'Follow the blue arrow.'
      : known ? 'A standard move too, but this lesson plays something else. Try again.' : 'Not that one. Try again.';
    render(false);
  }

  function finishPractice() {
    practice.done = true;
    const record = Store.data.openings[lesson.line.id] || (Store.data.openings[lesson.line.id] = { box: 0, due: 0, runs: 0 });
    Store.review(record, practice.errors === 0);
    Store.save();
    const days = record.due - Store.today();
    practice.message = practice.errors === 0
      ? 'You played the whole line with no mistake. Come back to it in ' + days + ' day' + (days === 1 ? '' : 's') + '.'
      : 'Line finished with ' + practice.errors + ' slip' + (practice.errors === 1 ? '' : 's') + '. Play it again until it is clean.';
    render(false);
  }

  // ---------------------------------------------------------------- input
  function onMove(from, to) {
    if (mode === 'learn') learnMove(from, to);
    else testMove(from, to);
  }

  const cardId = (value) => (value === 'idea' ? 'idea' : Number(value));

  function onClick(event) {
    const node = event.target.closest('[data-act], [data-lesson], [data-side], [data-jump], [data-ply], [data-mode], [data-open], [data-branch]');
    if (!node || node.disabled) return;
    const { act, ply, jump, side, open } = node.dataset;
    const wanted = node.dataset.mode, line = node.dataset.branch;
    if (side) { prefs().side = side; Store.save(); renderHome(); }
    else if (node.dataset.lesson) openLine(node.dataset.lesson);
    else if (jump) openLine(jump, Number(ply));
    else if (wanted) { if (wanted !== mode) setMode(wanted); }
    else if (open !== undefined) openCard(cardId(open));
    else if (line !== undefined) playLine(cardId(line));
    else if (ply) jumpTo(Number(ply), false);
    else if (act === 'rules') openLesson({ rules: true });
    else if (act === 'home') openHome();
    else if (act === 'restart') { branch = null; jumpTo(0, false); }
    else if (act === 'back') back();
    else if (act === 'next') forward();
    else if (act === 'play') play();
    else if (act === 'go') goOn();
    else if (act === 'jobs-help') { halt(); App.go('course', { lesson: 'opening-jobs' }); }
    else if (act === 'again') showHint();
    else if (act === 'leave') leaveLine();
    else if (act === 'try') startPractice();
    else if (act === 'reveal') { practice.reveal = true; practice.errors++; practice.message = 'Follow the blue arrow.'; render(false); }
    else if (act === 'versus' || act === 'fromhere') {
      const start = act === 'fromhere'
        ? { fen: fenAt(index), human: lesson.line.side, settings: { board: 'normal' } }
        : { human: lesson.line.side, settings: { opening: lesson.line.id, board: 'normal' } };
      halt();
      App.go('play', { start });
    }
  }

  function onChange(event) {
    const input = event.target;
    if (input.dataset.layer) {
      prefs().layers[input.dataset.layer] = input.checked;
      render(false);
    } else if (input === els.speed) {
      prefs().speed = input.value;
    } else if (input === els.voice) {
      prefs().voice = input.checked;
      if (!input.checked) { if (window.speechSynthesis) window.speechSynthesis.cancel(); }
      else if (phase()) speakStep();
      else UI.speak(narration());
    }
    Store.save();
  }

  function onKey(event) {
    if (root.hidden || !lesson || practice || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest && event.target.closest('input, select, textarea')) return;
    if (event.key === 'ArrowRight') forward();
    else if (event.key === 'ArrowLeft') back();
    else if (event.key === ' ' && !(event.target.closest && event.target.closest('button'))) {
      event.preventDefault();
      if (phase()) goOn();
      else play();
    }
  }

  return { init, show };
})();
