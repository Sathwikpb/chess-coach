/* board.js: an interactive chess board.
 * options: onMove(from, to), canPick(square), targets(from) -> squares, onSquare(square)
 */
class BoardView {
  constructor(holder, options) {
    this.options = options || {};
    this.orientation = 'w';
    this.visibility = 'normal'; // 'normal' | 'discs' | 'hidden'
    this.coords = true;
    this.enabled = true;
    this.pieces = new Map();
    this.selected = null;
    this.targets = [];
    this.lastMove = [];
    this.check = null;
    this.marks = {};
    this.arrows = [];
    this.drag = null;
    this.slides = []; // pieces still moving
    this.hint = null; // the see-through piece showing a move to make

    this.root = document.createElement('div');
    this.root.className = 'board';
    this.grid = document.createElement('div');
    this.grid.className = 'board-grid';
    this.overlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.overlay.setAttribute('viewBox', '0 0 8 8');
    this.overlay.setAttribute('class', 'board-arrows');
    this.root.append(this.grid, this.overlay);
    holder.innerHTML = '';
    holder.append(this.root);
    this.cells = new Map();
    this.build();

    if (this.options.onMove || this.options.onSquare) {
      this.root.classList.add('interactive');
      this.root.addEventListener('pointerdown', (e) => this.pointerDown(e));
      this.root.addEventListener('pointermove', (e) => this.pointerMove(e));
      this.root.addEventListener('pointerup', (e) => this.pointerUp(e));
      this.root.addEventListener('pointercancel', (e) => this.pointerUp(e));
    }
  }

  build() {
    this.unghost();
    this.grid.innerHTML = '';
    this.cells.clear();
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const file = this.orientation === 'w' ? col : 7 - col;
        const rank = this.orientation === 'w' ? 7 - row : row;
        const name = 'abcdefgh'[file] + (rank + 1);
        const cell = document.createElement('div');
        cell.className = 'sq ' + ((file + rank) % 2 ? 'light' : 'dark');
        cell.dataset.square = name;
        const piece = document.createElement('div');
        piece.className = 'piece';
        cell.append(piece);
        if (col === 0) cell.append(this.label('rank', String(rank + 1)));
        if (row === 7) cell.append(this.label('file', 'abcdefgh'[file]));
        this.grid.append(cell);
        this.cells.set(name, cell);
      }
    }
    this.render();
  }

  label(kind, text) {
    const span = document.createElement('span');
    span.className = 'coord ' + kind;
    span.textContent = text;
    return span;
  }

  setOrientation(side) {
    if (side === this.orientation) return;
    this.orientation = side;
    this.build();
  }

  setFen(fen) {
    this.unghost();
    for (const { animation, cell } of this.slides.splice(0)) { // never slide the wrong piece
      animation.onfinish = animation.oncancel = null;
      animation.cancel();
      cell.classList.remove('moving');
    }
    this.pieces.clear();
    fen.split(' ')[0].split('/').forEach((row, r) => {
      let file = 0;
      for (const ch of row) {
        if (ch >= '1' && ch <= '8') { file += Number(ch); continue; }
        const colour = ch === ch.toUpperCase() ? 'w' : 'b';
        this.pieces.set('abcdefgh'[file] + (8 - r), colour + ch.toUpperCase());
        file++;
      }
    });
    this.selected = null;
    this.targets = [];
    this.render();
  }

  /** Update any of: visibility, coords, enabled, lastMove, check, marks, arrows. */
  set(changes) {
    Object.assign(this, changes);
    this.render();
  }

  render() {
    for (const [name, cell] of this.cells) {
      const code = this.pieces.get(name);
      const holder = cell.firstChild;
      const shown = !code || this.visibility === 'hidden' ? ''
        : this.visibility === 'discs' ? 'disc-' + code[0] : code;
      if (holder.dataset.shown !== shown) {
        holder.dataset.shown = shown;
        holder.innerHTML = !shown ? ''
          : shown.startsWith('disc-') ? '<span class="disc ' + (code[0] === 'w' ? 'white' : 'black') + '"></span>'
            : PIECES[code];
      }
      cell.classList.toggle('last', this.lastMove.includes(name));
      cell.classList.toggle('selected', this.selected === name);
      cell.classList.toggle('check', this.check === name);
      cell.classList.toggle('target', this.visibility === 'normal' && this.targets.includes(name));
      cell.classList.toggle('occupied', !!shown);
      cell.dataset.mark = this.marks[name] || '';
    }
    this.root.classList.toggle('no-coords', !this.coords);
    this.drawArrows();
  }

  /** Slide the piece now standing on `to` in from `from`. Call after setFen. */
  animate(from, to, duration) {
    const start = this.cells.get(from), end = this.cells.get(to);
    if (!start || !end || !end.firstChild.animate) return;
    const a = start.getBoundingClientRect(), b = end.getBoundingClientRect();
    if (!b.width) return;
    end.classList.add('moving');
    const slide = end.firstChild.animate(
      [{ transform: 'translate(' + (a.left - b.left) + 'px, ' + (a.top - b.top) + 'px)' }, { transform: 'translate(0, 0)' }],
      { duration: duration || 450, easing: 'ease-in-out' });
    slide.onfinish = slide.oncancel = () => end.classList.remove('moving');
    this.slides.push({ animation: slide, cell: end });
  }

  /** A see-through copy of the piece on `from` that keeps sliding to `to`: "move it like this". */
  ghost(from, to) {
    this.unghost();
    const start = this.cells.get(from), end = this.cells.get(to);
    if (!start || !end || !this.pieces.has(from) || !start.firstChild.animate) return;
    const a = start.getBoundingClientRect(), b = end.getBoundingClientRect();
    if (!b.width) return;
    const copy = start.firstChild.cloneNode(true);
    copy.classList.add('ghost');
    start.append(copy);
    start.classList.add('moving');
    const there = 'translate(' + (b.left - a.left) + 'px, ' + (b.top - a.top) + 'px)';
    const animation = copy.animate([
      { transform: 'translate(0, 0)', opacity: 0, offset: 0 },
      { transform: 'translate(0, 0)', opacity: 0.8, offset: 0.12 },
      { transform: there, opacity: 0.8, offset: 0.62 },
      { transform: there, opacity: 0.8, offset: 0.82 },
      { transform: there, opacity: 0, offset: 1 },
    ], { duration: 2000, iterations: Infinity, easing: 'ease-in-out' });
    this.hint = { copy, cell: start, animation };
  }

  unghost() {
    if (!this.hint) return;
    this.hint.animation.cancel();
    this.hint.copy.remove();
    this.hint.cell.classList.remove('moving');
    this.hint = null;
  }

  centre(name) {
    const file = name.charCodeAt(0) - 97, rank = Number(name[1]) - 1;
    return this.orientation === 'w' ? [file + 0.5, 7.5 - rank] : [7.5 - file, rank + 0.5];
  }

  /** Arrows may carry a `label`, drawn in a round tag on the target square. */
  drawArrows() {
    const tagged = {}; // tags already on each square
    const tags = [];
    const arrows = this.arrows.map(({ from, to, kind, label }) => {
      const [x1, y1] = this.centre(from);
      const [x2, y2] = this.centre(to);
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const tipX = x2 - cos * 0.12, tipY = y2 - sin * 0.12;
      const baseX = tipX - cos * 0.36, baseY = tipY - sin * 0.36;
      const head = [[tipX, tipY], [baseX - sin * 0.22, baseY + cos * 0.22], [baseX + sin * 0.22, baseY - cos * 0.22]];
      if (label) {
        const used = tagged[to] || 0;
        tagged[to] = used + 1;
        const x = x2 + (used % 2 ? -0.28 : 0.28), y = y2 + (used > 1 ? 0.28 : -0.28);
        tags.push('<g class="tag ' + (kind || '') + '"><circle cx="' + x + '" cy="' + y + '" r="0.2"/><text x="' + x + '" y="' +
          (y + 0.09) + '">' + label + '</text></g>');
      }
      return '<g class="arrow ' + (kind || 'good') + '"><line x1="' + (x1 + cos * 0.25) + '" y1="' + (y1 + sin * 0.25) +
        '" x2="' + baseX + '" y2="' + baseY + '"/><polygon points="' + head.map((p) => p.join(',')).join(' ') + '"/></g>';
    });
    this.overlay.innerHTML = arrows.concat(tags).join('');
  }

  select(name) {
    this.selected = name;
    this.targets = this.options.targets ? this.options.targets(name) : [];
    this.render();
  }

  clearSelection() {
    this.selected = null;
    this.targets = [];
    this.render();
  }

  canPick(name) {
    return this.options.canPick ? this.options.canPick(name) : this.pieces.has(name);
  }

  /** With visible pieces only legal targets move; blindfold boards let any attempt through. */
  accepts(to) {
    return this.visibility !== 'normal' || !this.options.targets || this.targets.includes(to);
  }

  pointerDown(event) {
    const cell = event.target.closest('.sq');
    if (!cell) return;
    event.preventDefault();
    const name = cell.dataset.square;
    if (this.options.onSquare) this.options.onSquare(name);
    if (!this.options.onMove || !this.enabled) return;
    if (this.selected === name) { this.clearSelection(); return; }
    if (this.selected && this.accepts(name)) {
      const from = this.selected;
      this.clearSelection();
      this.options.onMove(from, name);
      return;
    }
    if (this.canPick(name)) {
      this.select(name);
      this.startDrag(event, name);
    } else if (this.selected) {
      this.clearSelection();
    }
  }

  startDrag(event, from) {
    if (this.visibility === 'hidden' || !this.pieces.has(from)) return;
    const cell = this.cells.get(from);
    const ghost = cell.firstChild.cloneNode(true);
    ghost.classList.add('drag-ghost');
    const size = cell.getBoundingClientRect().width;
    ghost.style.width = ghost.style.height = size + 'px';
    this.drag = { from, ghost, size, x: event.clientX, y: event.clientY, active: false };
    // Keep receiving the pointer even when it leaves the board.
    try { this.root.setPointerCapture(event.pointerId); } catch (error) { /* not essential */ }
  }

  pointerMove(event) {
    const drag = this.drag;
    if (!drag) return;
    if (!drag.active) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
      drag.active = true;
      document.body.append(drag.ghost);
      this.cells.get(drag.from).classList.add('dragging');
    }
    drag.ghost.style.left = event.clientX - drag.size / 2 + 'px';
    drag.ghost.style.top = event.clientY - drag.size / 2 + 'px';
  }

  pointerUp(event) {
    const drag = this.drag;
    if (!drag) return;
    this.drag = null;
    drag.ghost.remove();
    const origin = this.cells.get(drag.from);
    if (origin) origin.classList.remove('dragging');
    if (!drag.active) return;
    const under = document.elementFromPoint(event.clientX, event.clientY);
    const target = under && under.closest('.sq');
    if (!target || !this.root.contains(target)) return;
    const to = target.dataset.square;
    if (to !== drag.from && this.accepts(to)) {
      this.clearSelection();
      this.options.onMove(drag.from, to);
    }
  }

  askPromotion(colour) {
    return new Promise((resolve) => {
      const chooser = document.createElement('div');
      chooser.className = 'promotion';
      chooser.innerHTML = '<div>' + ['Q', 'R', 'B', 'N'].map((p) =>
        '<button type="button" data-piece="' + p.toLowerCase() + '" aria-label="' + p + '">' + PIECES[colour + p] + '</button>').join('') +
        '<button type="button" data-piece="" aria-label="Cancel">✕</button></div>';
      chooser.addEventListener('pointerdown', (event) => event.stopPropagation());
      chooser.addEventListener('click', (event) => {
        const button = event.target.closest('button');
        if (!button) return;
        chooser.remove();
        resolve(button.dataset.piece || null);
      });
      this.root.append(chooser);
    });
  }
}
