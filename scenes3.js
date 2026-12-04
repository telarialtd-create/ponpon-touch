// ぽんぽんタッチ 第3弾：ふみきり・くるまぬりぬり・いないいないばあ・ふきふき
// scenes2.js の後に読み込む（SCENES / ORDER / el / img / A / J / caption / sparkles / gate / paintScene を使う）

// ---- ふみきり ----
// 触る→遮断機が下りてカンカン鳴る→触る→電車が通る（通っている間は触ると汽笛）→ばいばい→次は別の電車
SCENES.crossing = {
  thumb: A('thumb_crossing'),
  trains: [['densha', 'でんしゃ'], ['shinkansen', 'しんかんせん'], ['kisha', 'きしゃ']],
  mount(root) {
    const scene = el('div', 'scene crossing');
    scene.append(Object.assign(img(J('bg_crossing')), { className: 'bg' }));
    const train = el('div', 'train'); const ti = img(A('train_0')); train.append(ti);
    const bar = img(A('crossing_bar')); bar.className = 'bar';
    const post = el('div', 'post'); post.append(img(A('crossing_post')), el('i', 'lamp l'), el('i', 'lamp r'));
    scene.append(train, bar, post); root.append(scene);
    Sound.preload(['kankan', 'baibai', ...this.trains.map(t => t[0])]);
    this.trains.forEach((_, i) => img(A('train_' + i)));   // 通る瞬間に絵が間に合うよう、先に3枚とも読み込む
    train.addEventListener('animationend', e => { if (e.animationName === 'toot') train.classList.remove('toot'); });  // 汽笛のあと、いつもの揺れに戻す
    let idx = -1, bell = null, run = null, spark = null, n = 0;
    const ok = gate(450);
    const stopBell = () => { clearInterval(bell); bell = null; };
    scene.dataset.step = 'open';
    const close = () => {
      spark && spark.remove(); spark = null; scene.dataset.mood = '';
      scene.dataset.step = 'closed';
      caption(scene, 'かんかんかん'); Sound.voice('kankan');
      stopBell(); Sound.play('kan', 0); bell = setInterval(() => Sound.play('kan', ++n % 2), 450);
    };
    const pass = () => {
      idx = (idx + 1) % this.trains.length;
      const [key, name] = this.trains[idx];
      ti.src = A('train_' + idx);
      scene.dataset.step = 'train';
      caption(scene, name); Sound.voice(key); Sound.play('train');
      run = train.animate([{ transform: 'translateX(-105%)' }, { transform: 'translateX(72%)' }], { duration: 3600, easing: 'ease-in-out' });
      run.onfinish = () => {
        run = null; stopBell();
        scene.dataset.step = 'bye'; scene.dataset.mood = 'done';
        caption(scene, 'ばいばーい'); spark = sparkles(scene, 10);
        Sound.play('fanfare'); Sound.voice('baibai', 0.2);
      };
    };
    scene.addEventListener('pointerdown', () => {
      if (scene.dataset.step === 'train') {     // 通っている間は汽笛
        Sound.play('horn');
        train.classList.remove('toot'); void train.offsetWidth; train.classList.add('toot');
        return;
      }
      if (!ok()) return;
      scene.dataset.step === 'closed' ? pass() : close();
    });
    this.cleanup = () => { stopBell(); run && run.cancel(); };
  },
  unmount() { this.cleanup && this.cleanup(); },
};

// ---- くるまぬりぬり ----
SCENES.paintcar = paintScene(A('thumb_paintcar'), [['bus', '#f5a031', 'ばす'], ['car', '#ef5350', 'くるま'], ['truck', '#4a90e2', 'とらっく']]);

// ---- いないいないばあ ----
// しげみを触る→動物が「ばあ！」と出て名前を言う→もう一度触ると隠れて、次は別の動物
SCENES.peek = {
  thumb: A('thumb_peek'),
  animals: [['usagi', 'うさぎさん'], ['zou', 'ぞうさん'], ['panda', 'ぱんださん'], ['hiyoko', 'ひよこさん']],
  mount(root) {
    const scene = el('div', 'scene peek');
    scene.append(Object.assign(img(J('bg_peek')), { className: 'bg' }));
    const animal = img(A('peek_0')); animal.className = 'peek-animal';
    const bush = img(A('peek_bush')); bush.className = 'peek-bush';
    scene.append(animal, bush); root.append(scene);
    this.animals.forEach((_, i) => img(A('peek_' + i)));   // 出る瞬間に絵が間に合うよう先に読み込む
    Sound.preload(['inaiinai', 'baa', ...this.animals.map(a => a[0])]);
    let idx = 0, timer = null, spark = null;
    const ok = gate(450);
    const hide = (first) => {
      clearTimeout(timer); spark && spark.remove(); spark = null; scene.dataset.mood = '';
      scene.dataset.step = 'hide'; caption(scene, 'いないいない…');
      if (first) return;
      Sound.play('rustle'); Sound.voice('inaiinai', 0.15);
      timer = setTimeout(() => { idx = (idx + 1) % this.animals.length; animal.src = A('peek_' + idx); }, 350);  // 隠れ終わってから入れ替える
    };
    const pop = () => {
      clearTimeout(timer);
      const [key, name] = this.animals[idx];
      scene.dataset.step = 'show'; scene.dataset.mood = 'done';
      caption(scene, 'ばあ！'); spark = sparkles(scene, 10);
      Sound.play('pop', 1.2); Sound.voice('baa');
      timer = setTimeout(() => { caption(scene, name); Sound.voice(key); }, 900);
    };
    hide(true);
    scene.addEventListener('pointerdown', () => { if (ok()) scene.dataset.step === 'hide' ? pop() : hide(); });
    this.cleanup = () => clearTimeout(timer);
  },
  unmount() { this.cleanup && this.cleanup(); },
};

// ---- ふきふき ----
// くもった窓を指でふく（触る・なぞる）と絵が見えてくる。ふき終わると「ぴかぴか！」、触ると次の絵
SCENES.wipe = {
  thumb: A('thumb_wipe'),
  items: [['rainbow', 'にじ'], ['moon', 'おつきさま'], ['flower', 'おはな']],
  mount(root) {
    const scene = el('div', 'scene wipe');
    const pic = img(''); pic.className = 'bg';
    const cv = el('canvas', 'wipe-canvas');
    scene.append(pic, cv); root.append(scene);
    this.items.forEach(i => img(J('wipe_' + i[0])));
    Sound.preload(['fukifuki', 'pikapika']);
    const ctx = cv.getContext('2d');
    let idx = -1, done = false, doneAt = 0, spark = null, lastSe = 0, lastCheck = 0, down = false;
    // shortcut: くもりは開いたときの画面の大きさで作る。向きを変える・窓を広げる使い方が出たら作り直しを足す
    const fog = () => {
      const r = scene.getBoundingClientRect(); cv.width = r.width; cv.height = r.height;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#e6f1f7'; ctx.fillRect(0, 0, cv.width, cv.height);
      for (let i = 0; i < 40; i++) {            // くもりのむら
        ctx.fillStyle = `rgba(255,255,255,${rand(.15, .45)})`;
        ctx.beginPath(); ctx.arc(rand(0, cv.width), rand(0, cv.height), rand(20, 70), 0, 7); ctx.fill();
      }
    };
    const next = () => {
      idx = (idx + 1) % this.items.length; done = false;
      spark && spark.remove(); spark = null; scene.dataset.mood = ''; scene.dataset.item = this.items[idx][0];
      pic.src = J('wipe_' + this.items[idx][0]); cv.style.opacity = 1; fog();
      caption(scene, 'ふきふき'); Sound.voice('fukifuki');
    };
    const cleared = () => {                      // ふけた割合
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data; let n = 0, all = 0;
      for (let y = 0; y < cv.height; y += 12) for (let x = 0; x < cv.width; x += 12) { all++; if (d[(y * cv.width + x) * 4 + 3] < 40) n++; }
      return n / all;
    };
    const rub = (ev) => {
      const r = cv.getBoundingClientRect();
      ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000';   // 濃さ100%で消す（むらの半透明の色が残っていると半分しか消えない）
      ctx.beginPath(); ctx.arc(ev.clientX - r.left, ev.clientY - r.top, cv.width * 0.17, 0, 7); ctx.fill();
      const now = performance.now();
      if (now - lastSe > 160) { Sound.play('kyu', rand(.9, 1.2)); lastSe = now; }
      if (ev.type === 'pointermove' && now - lastCheck < 150) return;   // なぞっている間は確かめすぎない
      lastCheck = now;
      if (cleared() > 0.8) {
        done = true; doneAt = now; cv.style.opacity = 0; scene.dataset.mood = 'done';
        caption(scene, 'ぴかぴか！'); spark = sparkles(scene);
        Sound.play('fanfare'); Sound.voice('pikapika', 0.3);
      }
    };
    scene.addEventListener('pointerdown', (ev) => {
      if (done) { if (performance.now() - doneAt > 600) next(); return; }   // できた直後の連打で飛ばさない
      down = true; rub(ev);
    });
    scene.addEventListener('pointermove', (ev) => { if (down && !done) rub(ev); });
    const up = () => { down = false; };
    scene.addEventListener('pointerup', up); scene.addEventListener('pointercancel', up);
    next();
  },
  unmount() {},
};

ORDER.push('crossing', 'paintcar', 'peek', 'wipe');
