/* pages.js: "My path" (what to do next) and the Guide (how to think). */
const PathPage = (() => {
  const { esc } = UI;
  const STARTERS = ['italian', 'caro-classical', 'qgd'];
  const VISION = ['colour', 'find', 'name', 'lines', 'knight'];
  let root, confirming = false;

  function init(section) {
    root = section;
    root.addEventListener('click', onClick);
  }

  const finishedGames = () => Store.data.games.filter((g) => !g.drill);
  const drillBest = (id) => Store.data.drills[id] || 0;
  const drillTarget = (id) => Train.DRILLS.find((d) => d.id === id).target;
  const openingLearned = (id) => !!Store.data.openings[id] && Store.data.openings[id].box >= 1;

  /** The curriculum, in order. Each stage knows how far along you are. */
  function stages() {
    const games = finishedGames();
    const clean = games.filter((g) => g.moves >= 15 && !g.takebacks && !(g.counts && g.counts.blunder));
    const nextOpening = STARTERS.find((id) => !openingLearned(id)) || STARTERS[0];
    return [
      {
        title: 'Learn the basics and the tricks',
        text: 'Short lessons you play on the board: how the pieces move, how to win, and the tricks to look for.',
        done: CoursePage.counts().done, total: CoursePage.counts().total, button: 'Learn', go: ['course', { home: true }],
      },
      {
        title: 'Learn the thinking routine',
        text: 'Five questions to ask before every move. This is the core of everything else.',
        done: Store.data.readGuide ? 1 : 0, total: 1, button: 'Read it', go: ['guide'],
      },
      {
        title: 'Stop giving pieces away',
        text: 'Finish 3 games of 15 moves or more with no blunder and no take-back.',
        done: Math.min(3, clean.length), total: 3, button: 'Play', go: ['play'],
      },
      {
        title: 'Know your first three openings',
        text: 'Italian Game (as White), Caro-Kann (when White starts with the e-pawn) and Queen’s Gambit Declined (when White starts with the d-pawn). Run each one from memory without a mistake.',
        done: STARTERS.filter(openingLearned).length, total: 3, button: 'Learn on the board', go: ['visual', { id: nextOpening }],
      },
      {
        title: 'See the tactics',
        text: 'Solve every puzzle: forks, pins, skewers, discovered attacks and mating patterns.',
        done: PUZZLES.filter((p) => Store.data.puzzles[p.id]).length, total: PUZZLES.length, button: 'Solve', go: ['train', 'puzzles'],
      },
      {
        title: 'Finish what you start',
        text: 'Beat the strongest level in all four basic endings: two rooks, queen, rook and pawn.',
        done: Train.ENDGAMES.filter((e) => Store.data.endgames[e.id]).length, total: Train.ENDGAMES.length,
        button: 'Practise', go: ['train', 'menu'],
      },
      {
        title: 'See the board without looking',
        text: 'Reach the target in the first five blindfold drills.',
        done: VISION.filter((id) => drillBest(id) >= drillTarget(id)).length, total: VISION.length,
        button: 'Drill', go: ['train', 'menu'],
      },
      {
        title: 'Hold a game in your head',
        text: 'Pass “Follow the game” at 10 half-moves.',
        done: Math.min(10, drillBest('follow')), total: 10, button: 'Drill', go: ['train', 'menu'],
      },
      {
        title: 'Play blindfold',
        text: 'Finish one game (10 moves or more) with plain discs and one on an empty board. Choose these under New game → Board.',
        done: ['discs', 'hidden'].filter((b) => games.some((g) => g.board === b && g.moves >= 10)).length, total: 2,
        button: 'Play', go: ['play'],
      },
    ];
  }

  /** A short daily routine built from what is due right now. */
  function today() {
    const dueMistakes = Store.data.mistakes.filter(Store.isDue).length;
    const dueLines = Book.lines.concat(Book.traps).filter((l) => Store.isDue(Store.data.openings[l.id]));
    const drill = Train.DRILLS.find((d) => drillBest(d.id) < d.target) || Train.DRILLS[0];
    return [
      { text: 'Warm up your board vision: <b>' + esc(drill.title) + '</b> (2 minutes)', button: 'Drill', go: ['train', 'menu'] },
      dueMistakes
        ? { text: 'Repair <b>' + dueMistakes + '</b> position' + (dueMistakes === 1 ? '' : 's') + ' from your own games', button: 'Fix', go: ['train', 'mistakes'] }
        : { text: 'Solve three tactics puzzles', button: 'Solve', go: ['train', 'puzzles'] },
      dueLines.length
        ? { text: 'Review <b>' + esc(UI.prose(dueLines[0].name)) + '</b>' + (dueLines.length > 1 ? ' and ' + (dueLines.length - 1) + ' more' : ''), button: 'Review', go: ['openings', { id: dueLines[0].id }] }
        : { text: 'Learn one opening on the board, then play it from memory', button: 'Learn', go: ['visual'] },
      { text: 'Play <b>one slow game</b> with the coach, using the five questions every move', button: 'Play', go: ['play'] },
      { text: 'After the game, click the <b>key moments</b> and say out loud why the better move was better', button: '', go: null },
    ];
  }

  function statsHTML() {
    const games = finishedGames();
    const count = (result) => games.filter((g) => g.result === result).length;
    const recent = games.slice(-10).filter((g) => g.accuracy !== null);
    const accuracy = recent.length ? Math.round(recent.reduce((sum, g) => sum + g.accuracy, 0) / recent.length) + '%' : '–';
    const due = Store.data.mistakes.filter(Store.isDue).length;
    const weak = Object.keys(Store.data.tags).filter((t) => UI.ADVICE[t])
      .sort((a, b) => Store.data.tags[b] - Store.data.tags[a]).slice(0, 3);
    const stat = (value, label) => '<div class="stat"><b>' + value + '</b><span>' + label + '</span></div>';
    return '<div class="stats">' + stat(games.length, 'games') +
      stat(count('win') + ' / ' + count('loss') + ' / ' + count('draw'), 'won / lost / drawn') +
      stat(accuracy, 'accuracy, last 10') + stat(due, 'mistakes to review') + '</div>' +
      (weak.length
        ? '<h4>What costs you most</h4><ul class="weaknesses">' + weak.map((t) => '<li><b>' + esc(UI.ADVICE[t][0]) + '</b> (' +
          Store.data.tags[t] + '×). ' + esc(UI.ADVICE[t][1]) + '</li>').join('') + '</ul>'
        : '<p class="muted">Play a few games and your most common weaknesses will appear here.</p>');
  }

  function show() {
    const list = stages();
    const current = list.findIndex((s) => s.done < s.total);
    const goButton = (go, label, primary) => (go
      ? '<button' + (primary ? ' class="primary"' : '') + " data-go='" + esc(JSON.stringify(go)) + "'>" + label + '</button>' : '');
    const stage = (s, i) => {
      const done = s.done >= s.total;
      return '<li class="stage card' + (done ? ' done' : i === current ? ' current' : '') + '">' +
        '<span class="stage-number">' + (done ? '✓' : i + 1) + '</span><div class="stage-body"><h3>' + s.title +
        (i === current ? ' <span class="badge best">next step</span>' : '') + '</h3><p>' + s.text + '</p>' +
        '<div class="progress" title="' + s.done + ' of ' + s.total + '"><i style="width:' + Math.round((100 * s.done) / s.total) + '%"></i></div>' +
        '<span class="muted">' + s.done + ' / ' + s.total + '</span></div>' + goButton(s.go, s.button, i === current) + '</li>';
    };
    root.innerHTML = `
      <div class="path">
        <div class="path-main">
          <h2>From beginner to blindfold</h2>
          <p class="muted">Work down the list. Nothing is locked, but each step makes the next one much easier.</p>
          <ol class="stages">${list.map(stage).join('')}</ol>
        </div>
        <aside class="path-side">
          <section class="card">
            <h3>Today’s session</h3>
            <ol class="today">${today().map((t) => '<li><span>' + t.text + '</span>' + goButton(t.go, t.button, false) + '</li>').join('')}</ol>
          </section>
          <section class="card"><h3>Your numbers</h3>${statsHTML()}</section>
          <section class="card">
            <p class="muted">Progress is saved in this browser only.</p>
            ${confirming
              ? '<p class="warn">Erase all games, mistakes and progress?</p><div class="btn-row"><button data-act="erase">Yes, erase everything</button><button data-act="keep">Cancel</button></div>'
              : '<button data-act="reset">Reset progress</button>'}
          </section>
        </aside>
      </div>`;
  }

  function onClick(event) {
    const button = event.target.closest('button');
    if (!button) return;
    const { act, go } = button.dataset;
    if (go) {
      const [tab, argument] = JSON.parse(go);
      App.go(tab, argument);
      return;
    }
    if (act === 'reset') confirming = true;
    else if (act === 'keep') confirming = false;
    else if (act === 'erase') { Store.reset(); confirming = false; }
    show();
  }

  return { init, show };
})();

const GuidePage = (() => {
  let root;

  const STEPS = [
    ['What did their move do?', 'What does it attack now? What did it stop defending? Which line did it open?'],
    ['Checks, captures, threats', 'Look at every forcing move, theirs first, then yours. Even the ones that look silly.'],
    ['Loose pieces', 'Which pieces, yours or theirs, are not defended? Tactics almost always hit a loose piece.'],
    ['Pick candidate moves', 'Choose two or three moves that improve something. Compare them instead of playing the first idea.'],
    ['Blunder check', 'Imagine your move is already on the board. What are their checks, captures and threats now?'],
  ];

  const DIAGRAMS = [
    { title: 'Fork', fen: '6k1/3q1p1p/5N2/8/8/8/5PPP/6K1', arrows: [['f6', 'g8'], ['f6', 'd7']],
      text: 'One piece attacks two things. Here the knight hits king and queen; the queen is lost.' },
    { title: 'Pin', fen: '4k3/8/2n5/1B6/8/8/8/4K3', arrows: [['b5', 'e8']],
      text: 'A piece cannot move because something more valuable stands behind it. Attack a pinned piece again.' },
    { title: 'Skewer', fen: '8/6q1/8/4k3/8/8/1B4PP/6K1', arrows: [['b2', 'g7']],
      text: 'A pin in reverse: the valuable piece is in front, must move, and what is behind it falls.' },
    { title: 'Discovered attack', fen: '3qk3/8/8/1B6/8/8/8/3R2K1', arrows: [['b5', 'e8'], ['d1', 'd8']],
      text: 'Moving one piece uncovers another. The bishop gave check, and now the rook hits the queen.' },
    { title: 'Back-rank mate', fen: '3R2k1/5ppp/8/8/8/8/5PPP/6K1', arrows: [['d8', 'g8']],
      text: 'A king trapped behind its own pawns is mated along the last rank. Give your king an escape square.' },
    { title: 'Remove the defender', fen: '6k1/5ppp/5n2/3b2B1/8/2N5/5PPP/6K1', arrows: [['g5', 'f6'], ['c3', 'd5', 'book']],
      text: 'The f6 knight is the only guard of the d5 bishop. Take the guard first, then the bishop.' },
  ];

  const card = (title, body) => '<section class="card"><h2>' + title + '</h2>' + body + '</section>';
  const bullets = (items) => '<ul>' + items.map((i) => '<li>' + i + '</li>').join('') + '</ul>';

  function init(section) {
    root = section;
    const routine = '<p>Strong players do not see more by magic. They look in the same order every time. Say these in your head until they are automatic.</p>' +
      '<ol class="routine">' + STEPS.map(([title, text]) => '<li><b>' + title + '</b><span>' + text + '</span></li>').join('') + '</ol>' +
      '<p class="muted">The checklist beside the board in Play is this same routine. Turn on the “danger drill” in New game to train step 3.</p>' +
      '<div class="btn-row" data-el="read"></div>';
    root.innerHTML = '<div class="guide">' +
      card('The thinking algorithm', routine) +
      card('The opening: the first ten moves', bullets([
        '<b>Fight for the centre</b> (e4, d4, e5, d5) with a pawn or two.',
        '<b>Bring out knights and bishops</b> before the queen and rooks.',
        '<b>Castle early</b>, usually before move 10.',
        '<b>Do not move one piece twice</b> without a good reason.',
        '<b>Keep the queen at home</b> until the minor pieces are out.',
        'A “standard” or “book” move is one that masters have tested for years. When you run out of memory, follow these rules.',
      ])) +
      card('What the pieces are worth', '<p class="values"><span>Pawn <b>1</b></span><span>Knight <b>3</b></span><span>Bishop <b>3</b></span><span>Rook <b>5</b></span><span>Queen <b>9</b></span><span>King <b>∞</b></span></p>' +
        '<p>Before any capture, count what you get and what you lose. Count attackers against defenders on the square.</p>') +
      card('What can be achieved: the tactics', '<div class="diagrams">' + DIAGRAMS.map((d, i) =>
        '<figure><div class="mini" data-diagram="' + i + '"></div><figcaption><b>' + d.title + '.</b> ' + d.text + '</figcaption></figure>').join('') + '</div>') +
      card('The middlegame: when nothing is forced', bullets([
        'Find your <b>worst piece</b> and improve it.',
        'Put rooks on <b>open files</b>, knights on protected central squares, bishops on long diagonals.',
        'Attack on the side where you have more pieces.',
        '<b>Ahead in material?</b> Trade pieces and keep pawns. <b>Behind?</b> Trade pawns and keep pieces.',
        'Think twice before pushing the pawns in front of your own king.',
      ])) +
      card('The endgame', bullets([
        'The king becomes a fighter. March it to the centre.',
        'Push passed pawns. Rooks belong <b>behind</b> passed pawns.',
        '<b>Opposition:</b> kings face each other with one square between; whoever has to move gives way.',
        'When winning, always check that their king still has a move, or you will give stalemate.',
        'Practise the four basic wins in Training until you can do them without thinking.',
      ])) +
      card('Reading chess shorthand (“Nc6”)', '<p>Each square has a name: a letter <b>a–h</b> (left to right, seen by White) and a number <b>1–8</b> (from White’s end). Books write moves short:</p>' + bullets([
        'The first capital is the piece: <b>N</b> knight, <b>B</b> bishop, <b>R</b> rook, <b>Q</b> queen, <b>K</b> king. No capital means a pawn.',
        'Then the square it goes to. <b>Nc6</b> means “knight to c6”. <b>e4</b> means “pawn to e4”.',
        '<b>x</b> means takes (<b>Bxf7</b>: bishop takes f7), <b>+</b> check, <b>#</b> checkmate.',
        '<b>O-O</b> is castling on the king’s side, <b>O-O-O</b> on the queen’s side.',
        '<b>e8=Q</b> is a pawn reaching the end and becoming a queen.',
      ]) + '<label class="check"><input type="checkbox" data-el="shorthand"> Also show this shorthand next to the words, everywhere</label>' +
        '<button data-act="learn-notation">Practise it in a lesson</button>') +
      card('The road to blindfold chess', '<ol>' +
        '<li>Know the colour and name of every square instantly (the first three drills).</li>' +
        '<li>See diagonals and knight jumps with your eyes closed (drills four and five).</li>' +
        '<li>Follow opening moves by ear and say what stands where (drill six).</li>' +
        '<li>Play with <b>plain discs</b>: you can see where pieces are, but you must remember which is which.</li>' +
        '<li>Play on an <b>empty board</b>. Peek when lost, and try to peek less each game.</li></ol>' +
        '<h4>Tricks that help</h4>' + bullets([
          'Picture the board in four quarters and check one quarter at a time.',
          'Remember pieces by their job (“my bishop on c4 looks at f7”), not as a list of squares.',
          'Openings you know well are easy to hold in your head, so start blindfold games with them.',
          'Every few moves, replay the game from move 1 in your head.',
        ])) +
      '</div>';
    for (const node of root.querySelectorAll('[data-diagram]')) {
      const diagram = DIAGRAMS[Number(node.dataset.diagram)];
      const view = new BoardView(node);
      view.setFen(diagram.fen);
      view.set({ arrows: diagram.arrows.map(([from, to, kind]) => ({ from, to, kind: kind || 'good' })) });
    }
    root.addEventListener('click', onClick);
    root.addEventListener('change', (event) => {
      if (event.target.dataset.el !== 'shorthand') return;
      Store.data.shorthand = event.target.checked;
      Store.save();
    });
  }

  function show() {
    root.querySelector('[data-el="shorthand"]').checked = !!Store.data.shorthand;
    root.querySelector('[data-el="read"]').innerHTML = Store.data.readGuide
      ? '<span class="badge best">✓ learned</span><button data-act="to-path">Back to my path</button>'
      : '<button class="primary" data-act="read">I’ve got it</button>';
  }

  function onClick(event) {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.act === 'read') {
      Store.data.readGuide = true;
      Store.save();
      show();
    } else if (button.dataset.act === 'to-path') App.go('path');
    else if (button.dataset.act === 'learn-notation') App.go('course', { lesson: 'notation' });
  }

  return { init, show };
})();
