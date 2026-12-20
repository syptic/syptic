(() => {
  // ---------- puzzle data ----------
  // Smothered mate: White to move, Nf7# is the only checkmate.
  //   Black Kh8 is boxed in by its own Rg8 and pawns on g7 and h7.
  //   The knight on g5 jumps to f7 and gives check. Nothing can capture it.
  const START = {
    a1: { t: 'K', c: 'w' },
    g5: { t: 'N', c: 'w' },
    h8: { t: 'K', c: 'b' },
    g8: { t: 'R', c: 'b' },
    g7: { t: 'P', c: 'b' },
    h7: { t: 'P', c: 'b' },
  };
  const SOLUTION = { from: 'g5', to: 'f7' };

  const GLYPH = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
  const NAME = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' };
  const NOPE = [
    "Not mate. Count the king's escape squares.",
    'Still no. Which of your pieces actually gives check?',
    "Look at the corner. Only a knight can jump over its own pawns.",
    'Keep going. The answer is a knight jump.',
  ];
  const HINTS = [
    'Hint 1: the white knight on g5 is the piece to watch.',
    'Hint 2: it has to check the king on h8. Where can a knight from g5 land to check it?',
    'Hint 3: play g5 → f7. Click the knight, then click f7.',
  ];
  const DEFAULT_MSG = 'Click a white piece, then click where it goes.';

  const FILES = 'abcdefgh';
  const RANKS = [8, 7, 6, 5, 4, 3, 2, 1];
  const KNIGHT_STEPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const KING_STEPS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const boardEl = $('board');
  const boardWrap = $('boardWrap');
  const stage = $('stage');
  const gate = $('gate');
  const content = $('content');
  const msgEl = $('msg');
  const triesEl = $('tries');
  const hintBtn = $('hintBtn');
  const flashEl = $('flash');
  const body = document.body;

  // ---------- state ----------
  let pos = structuredClone(START);
  let selected = null;
  let targets = [];
  let fails = 0;
  let hintLevel = 0;
  let solved = false;
  let flashSq = null;

  // ---------- helpers ----------
  const coords = (name) => ({ f: FILES.indexOf(name[0]), r: 8 - Number(name[1]) });
  const nameOf = (f, r) => FILES[f] + (8 - r);
  const inBounds = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;

  function legalTargets(name) {
    const p = pos[name];
    if (!p) return [];
    const steps = p.t === 'N' ? KNIGHT_STEPS : p.t === 'K' ? KING_STEPS : [];
    const { f, r } = coords(name);
    return steps
      .map(([df, dr]) => [f + df, r + dr])
      .filter(([nf, nr]) => inBounds(nf, nr))
      .map(([nf, nr]) => nameOf(nf, nr))
      .filter((n) => !pos[n] || pos[n].c !== p.c);
  }

  function msg(text) { msgEl.textContent = text; }

  // ---------- board construction ----------
  const squares = {};
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const name = nameOf(c, r);
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.light = (r + c) % 2 === 0 ? '1' : '0';
      b.dataset.dist = Math.hypot(c - 3.5, r - 3.5).toFixed(2);
      b.dataset.sq = name;
      b.addEventListener('click', () => onSquare(name));
      boardEl.appendChild(b);
      squares[name] = b;
    }
  }

  function render() {
    for (const name in squares) {
      const b = squares[name];
      const p = pos[name];
      b.textContent = p ? GLYPH[p.t] : '';
      const cls = ['sq', b.dataset.light === '1' ? 'light' : 'dark'];
      if (p) cls.push('has-' + p.c);
      if (name === selected) cls.push('sel');
      if (targets.includes(name)) cls.push('target');
      if (name === flashSq) cls.push('wrong');
      b.className = cls.join(' ');
      b.setAttribute(
        'aria-label',
        p ? `${p.c === 'w' ? 'White' : 'Black'} ${NAME[p.t]} on ${name}` : `${name}, empty`
      );
    }
  }

  // ---------- move handling ----------
  function select(name) {
    selected = name;
    targets = legalTargets(name);
    render();
    msg('Now pick a destination.');
  }

  function deselect() {
    selected = null;
    targets = [];
  }

  function onSquare(name) {
    if (solved) return;
    const p = pos[name];

    if (selected) {
      if (name === selected) {
        deselect();
        render();
        msg(DEFAULT_MSG);
        return;
      }
      if (p && p.c === 'w') {
        select(name);
        return;
      }
      attempt(selected, name);
      return;
    }

    if (p && p.c === 'w') {
      select(name);
    } else {
      msg(p ? "That's Black's piece. Pick one of yours." : 'Select a white piece first.');
    }
  }

  function attempt(from, to) {
    if (from === SOLUTION.from && to === SOLUTION.to) {
      succeed(from, to);
      return;
    }

    fails++;
    triesEl.textContent = fails;
    msg(NOPE[Math.min(fails - 1, NOPE.length - 1)]);

    // shake the board and flash the target square
    boardWrap.classList.remove('shake');
    void boardWrap.offsetWidth; // restart the animation
    boardWrap.classList.add('shake');

    deselect();
    flashSq = to;
    render();
    setTimeout(() => {
      if (flashSq === to) {
        flashSq = null;
        render();
      }
    }, 550);
  }

  function succeed(from, to) {
    solved = true;
    deselect();
    pos[to] = pos[from];
    delete pos[from];
    render();
    msg('Checkmate. Smothered. Unlocking…');
    setTimeout(shatter, 900);
  }

  // ---------- unlock sequence ----------
  function shatter() {
    gate.classList.add('out');
    flashEl.classList.add('go');

    for (const name in squares) {
      const b = squares[name];
      const angle = Math.random() * Math.PI * 2;
      const power = 300 + Math.random() * 500;
      b.style.setProperty('--dx', `${Math.cos(angle) * power}px`);
      b.style.setProperty('--dy', `${Math.sin(angle) * power + 250}px`); // a little gravity
      b.style.setProperty('--rot', `${(Math.random() - 0.5) * 720}deg`);
      // ripple outward from the centre
      b.style.setProperty('--delay', `${((4.9 - Number(b.dataset.dist)) * 0.06).toFixed(2)}s`);
    }
    boardEl.classList.add('shatter');

    setTimeout(unlock, 1500);
  }

  function unlock() {
    stage.hidden = true;
    content.hidden = false;
    body.classList.remove('locked');
    body.classList.add('unlocked');
    window.scrollTo(0, 0);
    burst();
  }

  function relock() {
    solved = false;
    fails = 0;
    hintLevel = 0;
    pos = structuredClone(START);
    flashSq = null;
    deselect();

    triesEl.textContent = '0';
    hintBtn.textContent = 'Hint (0/3)';
    msg(DEFAULT_MSG);

    boardEl.classList.remove('shatter');
    for (const name in squares) {
      squares[name].style.removeProperty('--dx');
      squares[name].style.removeProperty('--dy');
    }
    gate.classList.remove('out');
    flashEl.classList.remove('go');

    stage.hidden = false;
    content.hidden = true;
    body.classList.remove('unlocked');
    body.classList.add('locked');
    render();
  }

  // ---------- buttons ----------
  hintBtn.addEventListener('click', () => {
    if (solved) return;
    if (hintLevel < HINTS.length) hintLevel++;
    hintBtn.textContent = `Hint (${hintLevel}/${HINTS.length})`;
    msg(HINTS[hintLevel - 1]);
  });

  $('resetBtn').addEventListener('click', () => {
    if (solved) return;
    deselect();
    render();
    msg(DEFAULT_MSG);
  });

  $('relockBtn').addEventListener('click', relock);

  // ---------- ambient + confetti canvas ----------
  const cv = $('fx');
  const ctx = cv.getContext('2d');
  const particles = [];
  const HUES = [320, 190, 50];
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = innerWidth * dpr;
    cv.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnAmbient() {
    return {
      x: rand(0, innerWidth), y: rand(0, innerHeight),
      vx: rand(-0.15, 0.15), vy: rand(-0.5, -0.1),
      r: rand(0.6, 2.2), hue: pick(HUES), a: rand(0.2, 0.7),
      burst: false,
    };
  }

  function burst() {
    for (let i = 0; i < 160; i++) {
      particles.push({
        x: innerWidth / 2, y: innerHeight / 2,
        vx: rand(-9, 9), vy: rand(-14, 2),
        r: rand(2, 5), hue: pick(HUES), a: 1,
        burst: true,
      });
    }
  }

  for (let i = 0; i < 70; i++) particles.push(spawnAmbient());

  function frame() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (p.burst) {
        p.vy += 0.25; // gravity
        p.vx *= 0.99;
        p.a -= 0.008;
        if (p.a <= 0 || p.y > innerHeight + 20) {
          particles.splice(i, 1);
          continue;
        }
      } else {
        if (p.y < -10) { Object.assign(p, spawnAmbient(), { y: innerHeight + 10 }); }
      }
      p.x += p.vx;
      p.y += p.vy;
      ctx.beginPath();
      ctx.fillStyle = `hsla(${p.hue}, 100%, 60%, ${p.a})`;
      ctx.shadowBlur = 10;
      ctx.shadowColor = ctx.fillStyle;
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  resize();
  render();
  requestAnimationFrame(frame);
})();
