/* openings-ui.js: study standard lines move by move, then drill them from memory. */
const Openings = (() => {
  const { esc } = UI;
  const TEMPLATE = `
    <div class="layout three">
      <div class="list-col card" data-el="list"></div>
      <div class="board-col">
        <div class="board-holder" data-el="holder"></div>
        <div class="btn-row center">
          <button data-act="first" title="Start">⏮</button>
          <button data-act="back">◀ Back</button>
          <button data-act="next" class="primary">Next move ▶</button>
          <button data-act="last" title="End">⏭</button>
        </div>
      </div>
      <div class="side-col">
        <div class="card" data-el="info"></div>
        <div class="card" data-el="note" aria-live="polite"></div>
      </div>
    </div>`;

  let root, board, els = {};
  let line = null, steps = [], index = 0, practice = null;

  function init(section) {
    root = section;
    root.innerHTML = TEMPLATE;
    for (const node of root.querySelectorAll('[data-el]')) els[node.dataset.el] = node;
    board = new BoardView(els.holder, {
      onMove,
      canPick: (square) => canPlay() && UI.ownPiece(new E.Position(currentFen()), square),
      targets: (square) => UI.targetsFor(new E.Position(currentFen()), square),
    });
    root.addEventListener('click', onClick);
    document.addEventListener('keydown', (event) => {
      if (root.hidden || practice) return;
      if (event.key === 'ArrowRight') go(index + 1);
      else if (event.key === 'ArrowLeft') go(index - 1);
    });
    open('italian');
  }

  function show(argument) {
    if (argument && argument.id) open(argument.id);
    else renderList();
  }

  function open(id) {
    line = Book.lineById(id);
    steps = Book.steps(line);
    index = 0;
    practice = null;
    board.setOrientation(line.side);
    render();
    renderList();
  }

  const currentFen = () => (index === 0 ? E.START_FEN : steps[index - 1].fenAfter);
  const sideOf = (i) => (i % 2 === 0 ? 'w' : 'b');
  const canPlay = () => !!practice && !practice.done && practice.i < steps.length && sideOf(practice.i) === line.side;
  const colourOfPly = (i) => (i % 2 === 0 ? 'w' : 'b');
  const moveTag = (i) => UI.chip(steps[i].label, colourOfPly(i));

  function noteFor(i) {
    const step = steps[i];
    if (step.note) return step.note;
    const entry = Book.lookup(new E.Position(step.fenBefore)).find((b) => b.uci === step.uci);
    return entry ? entry.note : '';
  }

  function progressBadge(id) {
    const record = Store.data.openings[id];
    if (!record || !record.runs) return '';
    if (Store.isDue(record)) return '<span class="badge inaccuracy">review</span>';
    return '<span class="pips" title="Memory strength">' + '●'.repeat(record.box) + '○'.repeat(5 - record.box) + '</span>';
  }

  function renderList() {
    const item = (l) => '<button class="line-item' + (line && l.id === line.id ? ' active' : '') + '" data-line="' + l.id + '">' +
      '<span>' + esc(UI.prose(l.name)) + '<small>You play ' + (l.side === 'w' ? 'White' : 'Black') +
      (l.level ? ' · ' + ['', 'easy', 'medium', 'advanced'][l.level] : '') + '</small></span>' + progressBadge(l.id) + '</button>';
    const due = Book.lines.concat(Book.traps).filter((l) => Store.isDue(Store.data.openings[l.id]));
    let html = due.length ? '<h4>Due for review (' + due.length + ')</h4>' + due.map(item).join('') : '';
    for (const group of Book.groups) {
      html += '<h4>' + esc(UI.prose(group.name)) + '</h4>' + Book.lines.filter((l) => l.group === group.id).map(item).join('');
    }
    html += '<h4>Traps to know</h4>' + Book.traps.map(item).join('');
    const scroll = els.list.scrollTop;
    els.list.innerHTML = html;
    els.list.scrollTop = scroll;
  }

  function render() {
    board.setFen(currentFen());
    const next = steps[index];
    let arrows = [];
    if (!practice && next) arrows = [UI.arrow(next.uci, 'book')];
    if (practice && practice.reveal && canPlay()) arrows = [UI.arrow(steps[practice.i].uci, 'good')];
    board.set({
      arrows,
      lastMove: index ? UI.squaresOf(steps[index - 1].uci) : [],
      check: UI.checkSquare(new E.Position(currentFen())),
      enabled: canPlay(),
    });
    renderInfo();
    renderNote();
    for (const button of root.querySelectorAll('.board-col [data-act]')) {
      const backwards = button.dataset.act === 'first' || button.dataset.act === 'back';
      button.disabled = !!practice || (backwards ? index === 0 : index === steps.length);
    }
  }

  function renderInfo() {
    const visible = practice ? index : steps.length;
    let moves = '';
    for (let i = 0; i < visible; i++) {
      moves += '<button class="mv' + (i === index - 1 ? ' current' : '') + '" data-ply="' + (i + 1) + '"' +
        (practice ? ' disabled' : '') + '>' + (i % 2 === 0 ? '<i>' + (i / 2 + 1) + '.</i> ' : '') + moveTag(i) + '</button>';
    }
    els.info.innerHTML = '<h2>' + esc(UI.prose(line.name)) + '</h2><p class="muted">You play ' + (line.side === 'w' ? 'White' : 'Black') +
      '</p><p>' + esc(UI.prose(line.idea)) + '</p><div class="line-moves">' + (moves || '<span class="muted">Moves appear as you play.</span>') + '</div>' +
      '<div class="btn-row">' + (practice
        ? '<button data-act="stop">Back to study</button><button data-act="practise">Restart</button>'
        : '<button class="primary" data-act="practise">Practise from memory</button><button data-act="watch">Learn it on the board</button>' +
          '<button data-act="versus">Play it against the computer</button>') +
      '</div>';
  }

  function renderNote() {
    const position = new E.Position(currentFen());
    const opening = Book.nameOf(position);
    let html = opening ? '<p class="opening-name">' + esc(UI.prose(opening)) + '</p>' : '';
    if (practice) {
      html += '<p>' + esc(UI.prose(practice.message)) + '</p>';
      if (practice.done) html += '<div class="btn-row"><button class="primary" data-act="practise">Run it again</button></div>';
    } else if (index === 0) {
      html += '<p>Press <b>Next move</b>. The arrow shows what comes next.</p>';
    } else {
      html += '<h3>' + moveTag(index - 1) + ' <span class="muted">' + esc(UI.moveText(steps[index - 1].label)) + '</span></h3><p>' +
        esc(UI.prose(noteFor(index - 1) || 'A standard developing move in this line.')) + '</p>';
    }
    if (index === steps.length && line.plan) html += '<p class="tip"><b>What comes next:</b> ' + esc(UI.prose(line.plan)) + '</p>';
    els.note.innerHTML = html;
  }

  function go(ply) {
    if (practice) return;
    const next = Math.max(0, Math.min(steps.length, ply));
    if (next === index + 1) UI.tock(steps[index].label.includes('x'));
    index = next;
    render();
  }

  // ---------------------------------------------------------------- practice
  function startPractice() {
    practice = {
      i: 0, errors: 0, tries: 0, done: false, reveal: false,
      message: 'Play ' + (line.side === 'w' ? 'White' : 'Black') + '’s moves from memory.',
    };
    index = 0;
    render();
    autoReply();
  }

  async function autoReply() {
    const session = practice;
    while (session && practice === session && session.i < steps.length && sideOf(session.i) !== line.side) {
      await UI.sleep(700);
      if (practice !== session) return;
      session.i++;
      index = session.i;
      UI.tock(false);
      render();
    }
    if (practice === session && session && !session.done && session.i >= steps.length) complete();
  }

  async function onMove(from, to) {
    if (!canPlay()) return;
    const session = practice;
    const step = steps[session.i];
    const position = new E.Position(step.fenBefore);
    const move = await UI.chooseMove(board, position, from, to);
    if (move === null || practice !== session) return;
    if (E.uciOf(move) === step.uci) {
      const note = noteFor(session.i);
      session.i++;
      index = session.i;
      session.tries = 0;
      session.reveal = false;
      session.message = 'Correct: ' + UI.moveText(step.label) + '. ' + note;
      UI.tock(step.label.includes('x'));
      render();
      autoReply();
      return;
    }
    const other = Book.lookup(position).find((b) => b.uci === E.uciOf(move));
    if (other) {
      session.message = 'The move ' + UI.moveText(other.san) + ' is also standard, but this line plays something else. Try again.';
    } else {
      session.errors++;
      session.tries++;
      session.message = 'Not the standard move here. Try again.';
    }
    if (session.tries >= 2) {
      session.reveal = true;
      session.message = 'Follow the arrow: ' + UI.moveText(step.label) + '. ' + noteFor(session.i);
    }
    render();
  }

  function complete() {
    practice.done = true;
    const record = Store.data.openings[line.id] || (Store.data.openings[line.id] = { box: 0, due: 0, runs: 0 });
    Store.review(record, practice.errors === 0);
    Store.save();
    const days = record.due - Store.today();
    practice.message = practice.errors === 0
      ? 'Line complete without a mistake. Review it again in ' + days + ' day' + (days === 1 ? '' : 's') + '.'
      : 'Line complete with ' + practice.errors + ' slip' + (practice.errors === 1 ? '' : 's') + '. Run it again until it is clean.';
    render();
    renderList();
  }

  function onClick(event) {
    const button = event.target.closest('button');
    if (!button) return;
    const { act, ply } = button.dataset;
    if (button.dataset.line) open(button.dataset.line);
    else if (ply) go(Number(ply));
    else if (act === 'first') go(0);
    else if (act === 'back') go(index - 1);
    else if (act === 'next') go(index + 1);
    else if (act === 'last') go(steps.length);
    else if (act === 'practise') startPractice();
    else if (act === 'watch') App.go('visual', { id: line.id });
    else if (act === 'stop') { practice = null; index = 0; render(); }
    else if (act === 'versus') {
      // You keep your side of the line; the computer follows the line's other moves.
      App.go('play', { start: { human: line.side, settings: { opening: line.id, board: 'normal' } } });
    }
  }

  return { init, show };
})();
