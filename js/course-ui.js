/* course-ui.js: the Learn screen. A list of short lessons, each step done on the board,
 * many of them as little games against the computer. The lessons themselves are in course.js.
 */
const CoursePage = (() => {
  const { esc, sleep } = UI;
  const Mini = createMini();
  const Insight = createInsight(E);
  const LESSONS = COURSE.reduce((all, chapter) =>
    all.concat(chapter.lessons.map((lesson) => ({ chapter, lesson }))), []);

  const TEMPLATE = `
    <div data-el="home"></div>
    <div class="layout lesson" data-el="stage" hidden>
      <div class="board-col"><div class="board-holder" data-el="holder"></div></div>
      <div class="side-col">
        <div class="card lesson-head" data-el="head"></div>
        <div class="card lesson-body" data-el="body" aria-live="polite"></div>
        <div class="btn-row lesson-buttons" data-el="buttons"></div>
      </div>
    </div>`;

  let root, board, els = {};
  let open = null; // { chapter, lesson }, or null while the list is showing
  let index = 0; // the step; lesson.steps.length is the "complete" screen
  let run = null; // the state of the step being done

  // ---------------------------------------------------------------- progress
  function progress() {
    const p = Store.data.course;
    if (!p.done) p.done = {};
    return p;
  }
  const isDone = (id) => !!progress().done[id];
  const nextUp = () => LESSONS.find((entry) => !isDone(entry.lesson.id)) || null;
  const counts = () => ({ done: LESSONS.filter((entry) => isDone(entry.lesson.id)).length, total: LESSONS.length });

  function markDone(id) {
    progress().done[id] = true;
    Store.save();
  }

  // ---------------------------------------------------------------- small helpers
  /** Lesson text. Chess shorthand is spelled out, except in the lesson that teaches it. */
  const words = (sentence) => esc(run && run.step.raw ? sentence : UI.prose(sentence));
  const named = (san, colour) => UI.chip(san, colour) + ' ' + esc(UI.moveText(san));
  const colourOf = (side) => (side === E.WHITE ? 'w' : 'b');
  const button = (act, label, primary) =>
    '<button' + (primary ? ' class="primary"' : '') + ' data-act="' + act + '">' + label + '</button>';

  const arrowsOf = (text) => (text || '').split(' ').filter(Boolean).map((item) => {
    const [uci, kind] = item.split(':');
    return UI.arrow(uci, kind);
  });
  const marksOf = (text) => (text || '').split(' ').filter(Boolean).reduce((marks, item) => {
    const [square, kind] = item.split(':');
    marks[square] = kind;
    return marks;
  }, {});

  /** { a1: 'wR', … } written as the first part of a FEN. */
  function placement(pieces) {
    const rows = [];
    for (let rank = 8; rank >= 1; rank--) {
      let row = '', gap = 0;
      for (const file of 'abcdefgh') {
        const code = pieces[file + rank];
        if (!code) { gap++; continue; }
        row += (gap || '') + (code[0] === 'w' ? code[1] : code[1].toLowerCase());
        gap = 0;
      }
      rows.push(row + (gap || ''));
    }
    return rows.join('/');
  }

  function checkIn(fen) {
    if (!fen.includes(' ')) return null;
    try { return UI.checkSquare(new E.Position(fen)); } catch (error) { return null; }
  }

  /** Try move `m`, ask a question about the position, take it back. */
  function after(pos, m, question) {
    pos.make(m);
    const answer = question();
    pos.unmake();
    return answer;
  }

  const mated = (pos) => pos.inCheck() && !pos.legalMoves().length;
  const mating = (pos) => pos.legalMoves().find((m) => after(pos, m, () => mated(pos)));
  const threat = (m, text) => ({ from: E.squareName(E.fromOf(m)), to: E.squareName(E.toOf(m)), text });

  /** Right after your move: can they checkmate you, or win something? Said and drawn, or null. */
  function danger(pos) {
    const found = UI.danger(pos);
    if (!found) return null;
    return threat(found.move, found.mate
      ? 'after that they can checkmate you (' + UI.moveText(pos.san(found.move).replace(/[+#]/g, '')) + ').'
      : 'after that they can take your ' + found.victim + ' on ' + found.square + '.');
  }

  function solve(r, message) {
    r.solved = true;
    r.note = message;
    r.mood = 'good';
    if (index === open.lesson.steps.length - 1) markDone(open.lesson.id);
  }

  function fail(r, message) {
    r.over = true;
    r.note = message;
    r.mood = 'bad';
  }

  // ---------------------------------------------------------------- "make this move"
  const expectedMove = (r) => r.pos.parseMove(r.step.line[r.ply]);

  function accepted(r, m, san) {
    const { step, pos } = r;
    if (san === step.line[r.ply]) return true;
    if (r.ply === 0 && (step.also || []).includes(san)) return true;
    const king = Math.abs(pos.board[E.fromOf(m)]) === E.KING;
    const capture = !!(E.flagsOf(m) & E.CAPTURE);
    switch (step.accept) {
      case 'mate': return after(pos, m, () => mated(pos));
      case 'escape-king': return pos.inCheck() && king;
      case 'escape-block': return pos.inCheck() && !king && !capture;
      case 'escape-capture': return pos.inCheck() && capture;
      case 'safe':
      case 'defend-mate': return after(pos, m, () => !danger(pos));
      default: return false;
    }
  }

  const ESCAPES = {
    'escape-king': 'That gets you out of check too, but this time practise moving the king.',
    'escape-block': 'That gets you out of check too, but this time put a piece in the way.',
    'escape-capture': 'That gets you out of check too, but this time capture the piece giving check.',
  };

  /** A move the lesson did not ask for: show it on the board and say what is wrong with it. */
  async function reject(r, m, san) {
    const { step, pos } = r;
    const before = { fen: step.fen, moves: r.history.slice() };
    const uci = E.uciOf(m);
    const wrong = { fen: '', arrows: [], lastMove: UI.squaresOf(uci) };
    const checks = after(pos, m, () => {
      wrong.fen = pos.fen();
      return { check: pos.inCheck(), replies: pos.legalMoves(), threat: danger(pos) };
    });
    r.wrong = wrong;
    r.hint = 0;
    r.mood = 'bad';
    const wanted = step.line[r.ply];
    const point = (t) => { wrong.arrows = [{ from: t.from, to: t.to, kind: 'bad' }]; };

    if (step.trap && step.trap[san]) r.note = esc(step.trap[san]);
    else if (wanted.includes('=') && san.split('=')[0] === wanted.split('=')[0]) {
      r.note = 'Right square! Now think again about which piece to choose.';
    } else if (step.accept === 'mate') {
      r.note = checks.check ? 'Check, but not checkmate: they can still get out (red arrow).' : 'Not checkmate: their king is not even in check.';
      if (checks.check) point(threat(checks.replies[0], ''));
    } else if (ESCAPES[step.accept]) r.note = ESCAPES[step.accept];
    else if ((step.accept === 'safe' || step.accept === 'defend-mate') && checks.threat) {
      r.note = 'Not safe yet: ' + esc(checks.threat.text);
      point(checks.threat);
    } else {
      r.note = 'Not that one. Looking at why…';
      draw();
      render();
      let feedback = null;
      try {
        feedback = await Brain.call('analyzeMove', { game: before, move: uci, timeMs: 350 });
      } catch (error) {
        console.error(error);
      }
      if (run !== r || r.wrong !== wrong) return;
      const weak = feedback && ['inaccuracy', 'mistake', 'blunder'].includes(feedback.classification);
      if (weak && feedback.reasons.length) {
        r.note = 'Not that one. ' + esc(UI.prose(feedback.reasons[0]));
        if (feedback.pv[1]) wrong.arrows = [UI.arrow(feedback.pv[1], 'bad')];
      } else r.note = 'That is a reasonable move, but this lesson is after something else.';
    }
    draw();
    render();
  }

  function retry(r) {
    r.wrong = null;
    r.note = '';
    draw();
    render();
  }

  // ---------------------------------------------------------------- the little games
  const jobs = (r) => Insight.scorecard(r.pos, r.you);
  const allJobs = (r) => { const j = jobs(r); return j.centre && j.knights >= 2 && j.bishops >= 2 && j.safe; };
  const gameSoFar = (r) => ({ fen: r.step.fen, moves: r.history.slice() });

  /** The next move of a scripted attack that does not simply give a piece away. */
  function scripted(r) {
    const script = r.step.script || [];
    while (r.scriptAt < script.length) {
      const m = r.pos.parseMove(script[r.scriptAt++]);
      if (m === null) continue;
      const to = E.toOf(m);
      const loses = after(r.pos, m, () => r.pos.legalMoves().some((x) =>
        E.toOf(x) === to && (E.flagsOf(x) & E.CAPTURE) && r.pos.see(x) > 0));
      if (!loses) return E.uciOf(m);
    }
    return null;
  }

  function outOfMoves(r) {
    const { goal } = r.step;
    if (goal.type === 'survive' || r.used < goal.moves) return false;
    fail(r, 'That was ' + goal.moves + ' moves. Start again and follow the tips: you will get it.');
    return true;
  }

  function yourGameMove(r, m) {
    const { goal } = r.step;
    const colour = colourOf(r.you);
    UI.tock(!!(E.flagsOf(m) & E.CAPTURE));
    r.last = UI.squaresOf(E.uciOf(m));
    r.pos.make(m);
    r.history.push(E.uciOf(m));
    r.used++;
    r.hinted = null;
    r.theirs = null;
    r.note = '';

    const status = r.pos.status();
    if (status.over) {
      if (status.result !== '1/2-1/2') solve(r, 'Checkmate! You did it.');
      else if (status.reason === 'stalemate') {
        fail(r, 'Stalemate: their king is not in check but has no move, so it is only a draw. Always leave a square, or give check.');
      } else fail(r, 'A draw (' + esc(status.reason) + '). Start again.');
      r.over = true;
    } else if (goal.type === 'develop' && allJobs(r)) {
      solve(r, 'All four jobs done. Do this in every game and your openings will be fine.');
      r.over = true;
    } else if (goal.type === 'promote' && E.promoOf(m) && !r.pos.legalMoves().some((x) => E.toOf(x) === E.toOf(m))) {
      solve(r, 'A new queen, and they cannot take it. From here it is easy.');
      r.over = true;
    } else {
      const warning = danger(r.pos);
      if (warning) {
        r.warning = Object.assign(warning, { text: 'Wait: ' + warning.text, colour });
      } else if (!outOfMoves(r)) {
        computerGameMove(r);
        return;
      }
    }
    draw();
    render();
  }

  async function computerGameMove(r) {
    r.busy = true;
    draw();
    render();
    const started = Date.now();
    const mate = mating(r.pos); // never miss a mate: that is the lesson
    let uci = mate ? E.uciOf(mate) : scripted(r);
    if (!uci) {
      try {
        const reply = await Brain.call('computerMove', { game: gameSoFar(r), level: r.step.level });
        uci = reply && reply.uci;
      } catch (error) {
        console.error(error);
      }
    }
    await sleep(Math.max(0, 500 - (Date.now() - started)));
    if (run !== r) return;
    r.busy = false;
    const m = uci ? r.pos.parseMove(uci) : null;
    if (m === null) {
      fail(r, 'The computer could not move. Start again.');
      draw();
      render();
      return;
    }
    r.theirs = { san: r.pos.san(m), colour: colourOf(r.pos.turn) };
    r.last = UI.squaresOf(uci);
    UI.tock(!!(E.flagsOf(m) & E.CAPTURE));
    r.pos.make(m);
    r.history.push(uci);

    const { goal } = r.step;
    const status = r.pos.status();
    if (status.over) {
      if (status.result === '1/2-1/2') fail(r, 'A draw (' + esc(status.reason) + '). Start again.');
      else if (goal.type === 'survive') fail(r, 'Checkmate. Start again, and when their queen comes out, find what it is aiming at.');
      else fail(r, 'Checkmate. Start again and check every reply before you move.');
    } else if (goal.type === 'survive' && r.used >= goal.moves) {
      solve(r, 'You survived the attack. Well defended.');
      r.over = true;
    }
    draw(r.last);
    render();
  }

  function takeBack(r) {
    if (!r.warning) return;
    r.pos.unmake();
    r.history.pop();
    r.used--;
    r.last = [];
    r.warning = null;
    r.note = 'Good. Now find a move that keeps everything safe.';
    r.mood = '';
    draw();
    render();
  }

  function carryOn(r) {
    if (!r.warning) return;
    r.warning = null;
    if (!outOfMoves(r)) { computerGameMove(r); return; }
    draw();
    render();
  }

  function gamePanel(r) {
    const { goal, tips } = r.step;
    let html = '';
    if (goal.type === 'develop') {
      const j = jobs(r);
      const row = (ok, label) => '<li class="' + (ok ? 'ok' : '') + '">' + (ok ? '✓ ' : '○ ') + label + '</li>';
      html += '<ul class="goal-list">' + row(j.centre, 'A pawn in the centre') +
        row(j.knights >= 2, 'Both knights out (' + Math.min(2, j.knights) + ' of 2)') +
        row(j.bishops >= 2, 'Both bishops out (' + Math.min(2, j.bishops) + ' of 2)') +
        row(j.safe, 'King castled') + '</ul>';
    }
    html += '<p class="muted">' + (goal.type === 'survive' ? 'Survived ' + r.used + ' of ' + goal.moves + ' moves.'
      : 'Move ' + r.used + ' of ' + goal.moves + ' allowed.') + '</p>';
    if (r.theirs) html += '<p>The computer played ' + named(r.theirs.san, r.theirs.colour) + '.</p>';
    if (r.warning) {
      html += '<p class="warn">' + esc(r.warning.text) + '</p><div class="btn-row">' + button('undo', 'Take it back', true) +
        button('anyway', 'Play it anyway') + '</div>';
    } else if (r.busy) html += '<p class="muted">The computer is thinking…</p>';
    if (tips && !r.over) {
      html += '<details class="tips" open><summary>How to do it</summary><ul>' +
        tips.map((tip) => '<li>' + words(tip) + '</li>').join('') + '</ul></details>';
    }
    return html;
  }

  // ---------------------------------------------------------------- one entry per kind of step
  const KINDS = {
    say: {
      picture: (r) => ({ fen: r.step.fen, arrows: arrowsOf(r.step.arrows), marks: marksOf(r.step.marks) }),
    },

    tap: {
      start(r) {
        r.wanted = r.step.squares.split(' ');
        r.found = new Set();
        r.miss = '';
      },
      picture(r) {
        const marks = marksOf(r.step.marks);
        for (const square of r.wanted) {
          if (r.found.has(square)) marks[square] = 'ok';
          else if (r.hint) marks[square] = 'miss';
        }
        if (r.miss) marks[r.miss] = 'bad';
        return { fen: r.step.fen, arrows: arrowsOf(r.step.arrows), marks, check: null };
      },
      panel: (r) => '<p class="muted">Tap on the board: ' + r.found.size + ' of ' + r.wanted.length + '.</p>',
      square(r, square) {
        if (r.solved) return;
        r.miss = '';
        r.note = '';
        if (r.wanted.includes(square)) {
          r.found.add(square);
          UI.tock(false);
          if (r.found.size === r.wanted.length) solve(r, r.wanted.length > 1 ? 'Yes, that is all of them.' : 'Yes!');
        } else {
          r.miss = square;
          r.note = 'Not ' + square + '. Try again.';
          r.mood = 'bad';
        }
        draw();
        render();
      },
      hint(r) {
        r.hint = 1;
        r.note = 'The yellow squares are the answer. Tap them.';
        r.mood = '';
      },
    },

    move: {
      start(r) {
        r.pos = new E.Position(r.step.fen);
        r.ply = 0;
        r.history = [];
        r.last = [];
        r.wrong = null;
        r.busy = false;
        r.theirs = null;
      },
      picture(r) {
        if (r.wrong) return { fen: r.wrong.fen, arrows: r.wrong.arrows, lastMove: r.wrong.lastMove };
        const view = {
          fen: r.pos.fen(), lastMove: r.last, enabled: !r.solved && !r.busy,
          arrows: r.ply ? [] : arrowsOf(r.step.arrows), marks: r.ply ? {} : marksOf(r.step.marks),
        };
        if (r.hint && !r.solved && !r.busy) {
          const m = expectedMove(r);
          const from = E.squareName(E.fromOf(m)), to = E.squareName(E.toOf(m));
          if (r.hint === 1) view.marks = Object.assign({}, view.marks, { [from]: 'pick' });
          else {
            view.arrows = [{ from, to, kind: 'good' }];
            view.ghost = [from, to];
          }
        }
        return view;
      },
      panel(r) {
        let html = r.theirs ? '<p>They answered ' + named(r.theirs.san, r.theirs.colour) + '.</p>' : '';
        if (r.solved) return html;
        const prompt = r.step.prompts && r.step.prompts[Math.floor(r.ply / 2)];
        if (prompt) html += '<div class="do">' + words(prompt) + '</div>';
        if (r.hint === 2 && !r.busy) {
          html += '<p>Like this: ' + named(r.step.line[r.ply], colourOf(r.pos.turn)) + '.</p>';
        } else if (!r.wrong && !r.history.length) {
          html += '<p class="muted">Drag the piece, or tap it and then tap where it should go.</p>';
        }
        return html;
      },
      canPick: (r, square) => !r.solved && !r.busy && !r.wrong && UI.ownPiece(r.pos, square),
      targets: (r, square) => UI.targetsFor(r.pos, square),
      square(r) { if (r.wrong) retry(r); }, // touching the board is "let me try again"
      async move(r, from, to) {
        if (r.solved || r.busy || r.wrong) return;
        const m = await UI.chooseMove(board, r.pos, from, to);
        if (m === null || run !== r) return;
        const san = r.pos.san(m);
        if (!accepted(r, m, san)) { reject(r, m, san); return; }
        const written = san === r.step.line[r.ply];
        const done = () => solve(r, '✓ ' + esc(UI.moveText(san)) + '. ' + words(r.step.after || 'Well done.'));
        UI.tock(!!(E.flagsOf(m) & E.CAPTURE));
        r.pos.make(m);
        r.history.push(E.uciOf(m));
        r.last = [from, to];
        r.hint = 0;
        r.note = '';
        r.theirs = null;
        r.ply++;
        // another move that also counts ends the exercise there
        if (!written || r.ply >= r.step.line.length) {
          done();
          draw();
          render();
          return;
        }
        r.busy = true;
        draw();
        render();
        await sleep(700);
        if (run !== r) return;
        const reply = r.pos.parseMove(r.step.line[r.ply]);
        r.theirs = { san: r.pos.san(reply), colour: colourOf(r.pos.turn) };
        r.last = UI.squaresOf(E.uciOf(reply));
        UI.tock(!!(E.flagsOf(reply) & E.CAPTURE));
        r.pos.make(reply);
        r.history.push(E.uciOf(reply));
        r.ply++;
        r.busy = false;
        if (r.ply >= r.step.line.length) solve(r, words(r.step.after || 'Well done.'));
        draw(r.last);
        render();
      },
      hint(r) { if (!r.busy && !r.wrong) r.hint = Math.min(2, r.hint + 1); },
      again: (r) => r.ply > 0 && !r.solved,
    },

    collect: {
      start(r) {
        const stars = r.step.stars.split(' ');
        r.pieces = Object.assign({}, r.step.own, { [r.step.from]: r.step.piece });
        r.at = r.step.from;
        r.stars = new Set(stars);
        r.total = stars.length;
        r.moves = 0;
        r.par = Mini.par(r.step.piece, r.step.from, stars, r.step.own);
      },
      picture(r) {
        const marks = {};
        for (const square of r.stars) marks[square] = 'star';
        return { fen: placement(r.pieces), marks, enabled: !r.solved, check: null };
      },
      panel: (r) => '<p class="muted">Stars: ' + (r.total - r.stars.size) + ' of ' + r.total + '. Moves used: ' + r.moves +
        ' (it can be done in ' + r.par + ').</p>',
      canPick: (r, square) => !r.solved && square === r.at,
      targets: (r, square) => (square === r.at ? Mini.reach(r.pieces, square) : []),
      move(r, from, to) {
        if (r.solved || from !== r.at || !Mini.reach(r.pieces, from).includes(to)) return;
        r.pieces = Mini.apply(r.pieces, { from, to });
        r.at = to;
        r.moves++;
        UI.tock(r.stars.delete(to));
        if (!r.stars.size) {
          solve(r, r.moves <= r.par ? 'All collected, in the fewest moves possible!'
            : 'All collected in ' + r.moves + ' moves. The shortest way takes ' + r.par + '.');
        }
        draw();
        render();
      },
      again: (r) => r.moves > 0,
    },

    pawnrace: {
      start(r) {
        r.pieces = {};
        for (const square of r.step.white.split(' ')) r.pieces[square] = 'wP';
        for (const square of r.step.black.split(' ')) r.pieces[square] = 'bP';
        r.turn = 'w';
        r.last = [];
      },
      picture: (r) => ({ fen: placement(r.pieces), lastMove: r.last, enabled: !r.solved && !r.over && r.turn === 'w', check: null }),
      panel: (r) => (r.solved || r.over ? '' : '<p class="muted">' + (r.turn === 'w' ? 'Your move.' : 'The computer’s move…') + '</p>'),
      canPick: (r, square) => !r.solved && !r.over && r.turn === 'w' && !!r.pieces[square] && r.pieces[square][0] === 'w',
      targets: (r, square) => Mini.reach(r.pieces, square),
      async move(r, from, to) {
        if (r.solved || r.over || r.turn !== 'w' || !Mini.reach(r.pieces, from).includes(to)) return;
        UI.tock(!!r.pieces[to]);
        r.pieces = Mini.apply(r.pieces, { from, to });
        r.last = [from, to];
        r.turn = 'b';
        let result = Mini.pawnResult(r.pieces, 'b');
        let slide = null;
        if (!result) {
          draw();
          render();
          await sleep(600);
          if (run !== r) return;
          const reply = Mini.pawnReply(r.pieces, 'b', 3, 120);
          UI.tock(!!r.pieces[reply.to]);
          r.pieces = Mini.apply(r.pieces, reply);
          r.last = slide = [reply.from, reply.to];
          r.turn = 'w';
          result = Mini.pawnResult(r.pieces, 'w');
        }
        if (result === 'w') solve(r, 'You got there first!');
        else if (result === 'b') fail(r, 'The computer got through first. Start again: look for a pawn nothing can stop.');
        else if (result) fail(r, 'Everything is blocked, so nobody wins. Start again.');
        draw(slide);
        render();
      },
      again: (r) => r.last.length > 0 || r.over,
    },

    game: {
      start(r) {
        r.pos = new E.Position(r.step.fen);
        r.you = r.step.you === 'w' ? E.WHITE : E.BLACK;
        r.history = [];
        r.used = 0;
        r.scriptAt = 0;
        r.last = [];
        r.busy = false;
        r.warning = null;
        r.hinted = null;
        r.theirs = null;
      },
      begin(r) { if (r.pos.turn !== r.you) computerGameMove(r); },
      picture(r) {
        const view = { fen: r.pos.fen(), lastMove: r.last, enabled: !r.over && !r.busy && !r.warning && r.pos.turn === r.you };
        if (r.warning) view.arrows = [{ from: r.warning.from, to: r.warning.to, kind: 'bad' }];
        else if (r.hinted) view.arrows = [r.hinted];
        return view;
      },
      panel: gamePanel,
      canPick: (r, square) => !r.over && !r.busy && !r.warning && r.pos.turn === r.you && UI.ownPiece(r.pos, square),
      targets: (r, square) => UI.targetsFor(r.pos, square),
      async move(r, from, to) {
        if (r.over || r.busy || r.warning || r.pos.turn !== r.you) return;
        const m = await UI.chooseMove(board, r.pos, from, to);
        if (m === null || run !== r || r.busy || r.warning) return;
        yourGameMove(r, m);
      },
      async hint(r) {
        if (r.over || r.busy || r.warning || r.pos.turn !== r.you) return;
        const length = r.history.length;
        r.note = 'Thinking…';
        r.mood = '';
        let found = null;
        try {
          found = await Brain.call('hint', { game: gameSoFar(r), timeMs: 600 });
        } catch (error) {
          console.error(error);
        }
        if (run !== r || r.history.length !== length) return;
        if (found) {
          r.hinted = { from: found.from, to: found.to, kind: 'good' };
          r.note = 'Try ' + named(found.san, colourOf(r.pos.turn)) + '.';
        } else r.note = '';
        draw();
        render();
      },
      again: (r) => r.used > 0 || r.over,
    },

    play: {
      start(r) { r.solved = isDone(open.lesson.id); },
      picture: () => ({ fen: E.START_FEN, check: null }),
      panel: (r) => (r.solved ? '<p class="done-it">✓ You have completed this mission.</p>' : '') +
        '<div class="btn-row">' + button('start-game', r.solved ? 'Play it again' : 'Start the game ›', !r.solved) + '</div>',
    },
  };

  // ---------------------------------------------------------------- drawing
  function draw(slide) {
    if (!run) return;
    const view = KINDS[run.step.type].picture(run);
    board.setFen(view.fen);
    board.set({
      arrows: view.arrows || [],
      marks: view.marks || {},
      lastMove: view.lastMove || [],
      check: view.check === undefined ? checkIn(view.fen) : view.check,
      enabled: !!view.enabled,
    });
    if (slide && slide.length) board.animate(slide[0], slide[1], 350);
    if (view.ghost) board.ghost(view.ghost[0], view.ghost[1]);
  }

  function render() {
    if (!open) return;
    const { chapter, lesson } = open;
    const dots = lesson.steps.map((s, i) => '<i class="' + (i < index ? 'done' : i === index ? 'now' : '') + '"></i>').join('');
    els.head.innerHTML = '<div class="crumbs"><button class="more-link" data-act="home">‹ All lessons</button><span>' +
      esc(chapter.title) + '</span></div><h2>' + esc(lesson.title) + '</h2><p class="dots" title="Step ' +
      Math.min(index + 1, lesson.steps.length) + ' of ' + lesson.steps.length + '">' + dots + '</p>';
    if (!run) { renderEnd(); return; }

    const { step } = run;
    const kind = KINDS[step.type];
    els.body.innerHTML = '<p class="say-text">' + words(step.text) + '</p>' + (kind.panel ? kind.panel(run) : '') +
      (run.note ? '<p class="note ' + run.mood + '">' + run.note + '</p>' : '');

    const last = index === lesson.steps.length - 1;
    let buttons = index > 0 ? button('back', '‹ Back') : '';
    if (run.wrong) buttons += button('retry', 'Try again', true);
    else if (kind.hint && !run.solved && !run.over) buttons += button('hint', step.type === 'move' && run.hint ? 'Show me' : 'Hint');
    if (kind.again && kind.again(run)) buttons += button('again', 'Start again', !!run.over && !run.solved);
    if (step.type === 'say' || run.solved) buttons += button('next', last ? 'Finish ✓' : 'Next ›', true);
    else if (!last) buttons += button('next', 'Skip ›');
    els.buttons.innerHTML = buttons;
  }

  function renderEnd() {
    const next = LESSONS[LESSONS.indexOf(open) + 1];
    els.body.innerHTML = '<p class="done-it"><b>✓ Lesson complete.</b></p>' + (next
      ? '<p>Next: <b>' + esc(next.lesson.title) + '</b><br><span class="muted">' + esc(next.lesson.blurb) + '</span></p>'
      : '<p>That was the last lesson. Now go and play!</p>');
    els.buttons.innerHTML = button('back', '‹ Back') + button('home', 'All lessons') +
      (next ? button('next-lesson', 'Next lesson ›', true) : button('play', 'Play a game', true));
    board.set({ enabled: false });
  }

  function homeHTML() {
    const { done, total } = counts();
    const next = nextUp();
    const hero = '<section class="card course-hero"><h2>Learn chess by playing it</h2>' +
      '<p class="muted">Short lessons, in order. You do every one on the board, and many are games against the computer.</p>' +
      '<p><span class="progress"><i style="width:' + Math.round((100 * done) / total) + '%"></i></span>' +
      done + ' of ' + total + ' lessons done</p>' +
      (next ? '<button class="primary go" data-open="' + next.lesson.id + '">' + (done ? 'Continue' : 'Start here') + ': ' +
        esc(next.lesson.title) + ' ›</button>'
        : '<p class="done-it">You have finished the whole course. Replay any lesson, or go and play.</p>') + '</section>';
    const chapters = COURSE.map((chapter, c) => {
      const finished = chapter.lessons.filter((l) => isDone(l.id)).length;
      return '<section class="chapter"><h3>' + (c + 1) + '. ' + esc(chapter.title) + ' <span class="muted">' + finished + ' / ' +
        chapter.lessons.length + '</span></h3><div class="lesson-grid">' + chapter.lessons.map((l) =>
        '<button class="lesson-item' + (isDone(l.id) ? ' done' : next && next.lesson.id === l.id ? ' next' : '') +
        '" data-open="' + l.id + '"><span class="tick">' + (isDone(l.id) ? '✓' : '') + '</span><span><b>' + esc(l.title) +
        '</b><small>' + esc(l.blurb) + '</small></span></button>').join('') + '</div></section>';
    }).join('');
    return '<div class="course-home">' + hero + chapters + '</div>';
  }

  // ---------------------------------------------------------------- moving about
  function openHome() {
    open = null;
    run = null;
    els.stage.hidden = true;
    els.home.hidden = false;
    els.home.innerHTML = homeHTML();
    window.scrollTo(0, 0);
  }

  function openLesson(id, step) {
    const found = LESSONS.find((entry) => entry.lesson.id === id);
    if (!found) { openHome(); return; }
    open = found;
    els.home.hidden = true;
    els.stage.hidden = false;
    goStep(step);
    window.scrollTo(0, 0);
  }

  /** The side to show at the bottom. An explanation faces the way the exercise after it will. */
  function facing(n) {
    const step = open.lesson.steps[n];
    if (!step) return 'w';
    if (step.type === 'game') return step.you;
    if (step.type === 'move') return step.fen.split(' ')[1] === 'b' ? 'b' : 'w';
    if (step.type === 'say') return facing(n + 1);
    return 'w';
  }

  function goStep(n) {
    const { steps, id } = open.lesson;
    index = Math.max(0, Math.min(steps.length, n));
    progress().at = { lesson: id, step: index < steps.length ? index : 0 };
    if (index === steps.length) {
      run = null;
      markDone(id);
      render();
      return;
    }
    Store.save();
    const step = steps[index];
    run = { step, solved: false, over: false, note: '', mood: '', hint: 0, wrong: null };
    const kind = KINDS[step.type];
    board.setOrientation(facing(index));
    if (kind.start) kind.start(run);
    draw();
    render();
    if (kind.begin) kind.begin(run);
  }

  /** Where to pick a lesson up again. */
  function resume(id) {
    const at = progress().at;
    return at && at.lesson === id && !isDone(id) ? at.step : 0;
  }

  function startGame() {
    const { setup, mission } = run.step;
    App.go('play', {
      start: {
        settings: Object.assign({ opening: '', coach: 'full', board: 'normal', guard: true, scan: false, showBook: true, visual: true }, setup),
        mission: Object.assign({ lesson: open.lesson.id, title: open.lesson.title }, mission),
      },
    });
  }

  const ACTIONS = {
    home: () => openHome(),
    back: () => goStep(index - 1),
    next: () => goStep(index + 1),
    again: () => goStep(index),
    retry: () => retry(run),
    hint: () => { KINDS[run.step.type].hint(run); draw(); render(); },
    undo: () => takeBack(run),
    anyway: () => carryOn(run),
    'next-lesson': () => openLesson(LESSONS[LESSONS.indexOf(open) + 1].lesson.id, 0),
    play: () => App.go('play'),
    'start-game': () => startGame(),
  };

  function onClick(event) {
    const pressed = event.target.closest('button');
    if (!pressed) return;
    if (pressed.dataset.open) openLesson(pressed.dataset.open, resume(pressed.dataset.open));
    else if (ACTIONS[pressed.dataset.act]) ACTIONS[pressed.dataset.act]();
  }

  // ---------------------------------------------------------------- the page
  function init(section) {
    root = section;
    root.innerHTML = TEMPLATE;
    for (const node of root.querySelectorAll('[data-el]')) els[node.dataset.el] = node;
    const kind = () => (run ? KINDS[run.step.type] : {});
    board = new BoardView(els.holder, {
      onMove: (from, to) => { if (kind().move) kind().move(run, from, to); },
      onSquare: (square) => { if (kind().square) kind().square(run, square); },
      canPick: (square) => !!kind().canPick && kind().canPick(run, square),
      targets: (square) => (kind().targets ? kind().targets(run, square) : []),
    });
    root.addEventListener('click', onClick);
  }

  function show(argument) {
    const p = progress();
    if (!p.seen) {
      p.seen = true;
      Store.save();
    }
    if (argument && argument.lesson) openLesson(argument.lesson, 0);
    else if (!open || (argument && argument.home)) openHome();
    else {
      // back from the game a mission asked for
      if (run && run.step.type === 'play') run.solved = isDone(open.lesson.id);
      render();
    }
  }

  return { init, show, counts };
})();
