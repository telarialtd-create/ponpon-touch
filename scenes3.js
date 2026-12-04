// ぽんぽんタッチ 第3弾：ふみきり・くるまぬりぬり・いないいないばあ・ふきふき・ぴょんぴょん・おほしさま・がっき・はたらくくるま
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

// ---- ぴょんぴょん ----
// 触るたびに、かえるが葉っぱを1枚ずつ跳んでいく。お花に着いたら「ついたね！」、もう一度触ると最初から
SCENES.pyon = {
  thumb: A('thumb_pyon'),
  spots: [[30, 83], [66, 69], [32, 55], [66, 41], [50, 25]],   // 葉っぱ4枚とお花の位置（画面に対する%）
  mount(root) {
    const scene = el('div', 'scene pyon');
    scene.append(Object.assign(img(J('bg_pond')), { className: 'bg' }));
    const last = this.spots.length - 1;
    const pads = this.spots.map(([x, y], i) => {
      const p = img(A(i === last ? 'pyon_lotus' : 'pyon_pad')); p.className = i === last ? 'pyon-lotus' : 'pyon-pad';
      Object.assign(p.style, { left: x + '%', top: y + '%' }); scene.append(p); return p;
    });
    const frog = img(A('pyon_frog_0')); frog.className = 'pyon-frog';
    scene.append(frog); root.append(scene);
    img(A('pyon_frog_1'));
    Sound.preload(['pyon', 'tsuita']);
    let pos = 0, timer = null, spark = null;
    const ok = gate(600);
    const place = (i) => { const [x, y] = this.spots[i]; Object.assign(frog.style, { left: x + '%', top: y + '%' }); scene.dataset.pos = pos = i; };
    place(0);
    scene.addEventListener('pointerdown', () => {
      if (!ok()) return;
      if (pos === last) {                       // お花からスタートへ戻る
        spark && spark.remove(); spark = null; scene.dataset.mood = ''; scene.querySelector('.caption')?.remove();
        Sound.play('tap'); place(0);
        frog.animate([{ opacity: 0, transform: 'translate(-50%,-80%) scale(.5)' }, { opacity: 1, transform: 'translate(-50%,-80%) scale(1)' }], { duration: 300 });
        return;
      }
      const [x0, y0] = this.spots[pos], [x1, y1] = this.spots[pos + 1];
      const to = pos + 1; place(to);
      frog.src = A('pyon_frog_1');
      frog.animate([                             // 山なりに跳ぶ
        { left: x0 + '%', top: y0 + '%' },
        { left: (x0 + x1) / 2 + '%', top: Math.min(y0, y1) - 12 + '%', offset: .5 },
        { left: x1 + '%', top: y1 + '%' },
      ], { duration: 450, easing: 'ease-in-out' });
      caption(scene, 'ぴょん！'); Sound.play('boing', 1 + to * 0.12); Sound.voice('pyon');
      clearTimeout(timer);
      timer = setTimeout(() => {                 // 着地
        frog.src = A('pyon_frog_0');
        pads[to].animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-46%) scale(1.08,.9)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 300 });
        if (to === last) {
          scene.dataset.mood = 'done'; caption(scene, 'ついたね！'); spark = sparkles(scene);
          Sound.play('fanfare'); Sound.voice('tsuita', 0.2);
        }
      }, 450);
    });
    this.cleanup = () => clearTimeout(timer);
  },
  unmount() { this.cleanup && this.cleanup(); },
};

// ---- おほしさま ----
// 夜空を触ると星がひとつ出て音が鳴る（音階がのぼる）。8個そろうと流れ星が流れて「きらきら！」、そのあと空に戻る
SCENES.hoshi = {
  thumb: A('thumb_hoshi'),
  mount(root) {
    const scene = el('div', 'scene hoshi');
    scene.append(Object.assign(img(J('bg_night')), { className: 'bg' }));
    root.append(scene);
    Sound.preload(['kirakira']);
    let stars = [], timer = null, spark = null, busy = false;
    scene.dataset.count = 0;
    const reset = () => {
      stars.forEach(s => { s.classList.add('out'); setTimeout(() => s.remove(), 500); });
      stars = []; spark && spark.remove(); spark = null; busy = false;
      scene.dataset.mood = ''; scene.dataset.count = 0; scene.querySelector('.caption')?.remove(); scene.querySelector('.shoot')?.remove();
    };
    scene.addEventListener('pointerdown', (ev) => {
      if (busy) return;
      const hit = ev.target.closest('.star');
      if (hit) {                                // 出ている星を触ると、くるっと回って鳴る
        Sound.play('chime', +hit.dataset.n);
        const si = hit.querySelector('img'); si.src = A('star_1'); clearTimeout(hit._t); hit._t = setTimeout(() => { si.src = A('star_0'); }, 600);   // 触ると笑う
        hit.classList.remove('spin'); void hit.offsetWidth; hit.classList.add('spin');
        return;
      }
      const p = pct(ev, scene);
      if (p.y < 9) return;                      // 上のボタン付近は無視
      const s = el('div', 'star'); s.append(img(A('star_0'))); s.dataset.n = stars.length;
      Object.assign(s.style, { left: p.x + '%', top: p.y + '%', pointerEvents: 'auto', animationDelay: rand(0, 1) + 's' });
      scene.append(s); stars.push(s);
      Sound.play('chime', stars.length - 1);
      scene.dataset.count = stars.length;
      if (stars.length < 8) return;
      busy = true; scene.dataset.mood = 'done';
      caption(scene, 'きらきら！'); spark = sparkles(scene, 18);
      const shoot = el('div', 'shoot'); scene.append(shoot);
      Sound.play('whoosh'); Sound.voice('kirakira', 0.3);
      timer = setTimeout(reset, 3200);
    });
    this.cleanup = () => clearTimeout(timer);
  },
  unmount() { this.cleanup && this.cleanup(); },
};

// ---- がっき ----
// たいこ・すず・タンバリンを触ると音が鳴る。8回鳴らすと動物が出てきて「じょうず！」、そのあとまた最初から
SCENES.gakki = {
  thumb: A('thumb_gakki'),
  items: [['drum', 'どん！', 50, 70, 58], ['bell', 'しゃんしゃん！', 24, 37, 34], ['tamb', 'たんたん！', 76, 37, 36]],   // 絵と音の名前・出す文字・位置x,y・幅（%）
  mount(root) {
    const scene = el('div', 'scene gakki');
    scene.append(Object.assign(img(J('bg_stage')), { className: 'bg' }));
    const friend = img(A('peek_0')); friend.className = 'gakki-friend';
    scene.append(friend);
    this.items.forEach(([key, word, x, y, w]) => {
      const b = el('div', 'gakki-item'); b.append(img(A('gakki_' + key)));
      Object.assign(b.style, { left: x + '%', top: y + '%', width: w + '%', pointerEvents: 'auto' });
      b.addEventListener('pointerdown', () => hit(b, key, word));
      scene.append(b);
    });
    root.append(scene);
    Sound.preload(['jouzu']);
    let count = 0, who = 0, timer = null, spark = null;
    scene.dataset.count = 0;
    const hit = (b, key, word) => {
      if (scene.dataset.mood === 'done') return;
      Sound.play(key);
      b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
      caption(scene, word);
      scene.dataset.count = ++count;
      if (count < 8) return;
      scene.dataset.mood = 'done';                // 8回鳴らしたら、ともだちが出てきてほめる
      friend.src = A('peek_' + who); who = (who + 1) % 4;
      caption(scene, 'じょうず！'); spark = sparkles(scene, 12);
      Sound.play('fanfare'); Sound.voice('jouzu', 0.3);
      timer = setTimeout(() => { count = 0; scene.dataset.count = 0; scene.dataset.mood = ''; spark && spark.remove(); spark = null; scene.querySelector('.caption')?.remove(); }, 2600);
    };
    this.cleanup = () => clearTimeout(timer);
  },
  unmount() { this.cleanup && this.cleanup(); },
};

// ---- はたらくくるま ----
// 車が来て名前を言う→触るたびに1回はたらく（3回）→「できたね！」→触ると帰って、次の車が来る
SCENES.hataraku = {
  thumb: A('thumb_hataraku'),
  cars: [['shoberu', 'しょべるかー', 'がしゃん！'], ['danpu', 'だんぷかー', 'ざざー！'], ['kuren', 'くれーんしゃ', 'うぃーん！']],
  mount(root) {
    const scene = el('div', 'scene hataraku');
    scene.append(Object.assign(img(J('bg_site')), { className: 'bg' }));
    const car = el('div', 'work-car'); const ci = img(''); car.append(ci);
    scene.append(car); root.append(scene);
    this.cars.forEach((_, i) => { img(A(`work_${i}_0`)); img(A(`work_${i}_1`)); });
    Sound.preload(['dekita', ...this.cars.flatMap(c => [c[0], c[0] + '_oto'])]);
    let idx = -1, n = 0, doneAt = 0, timers = [], spark = null;
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const arrive = () => {
      idx = (idx + 1) % this.cars.length; n = 0;
      spark && spark.remove(); spark = null;
      Object.assign(scene.dataset, { step: 'in', mood: '', n: 0, car: idx });
      ci.src = A(`work_${idx}_0`);
      car.animate([{ transform: 'translateX(-130%)' }, { transform: 'translateX(0)' }], { duration: 700, easing: 'cubic-bezier(.2,.9,.3,1)' });
      Sound.play('vroom'); caption(scene, this.cars[idx][1]); Sound.voice(this.cars[idx][0], 0.3);
      later(() => { scene.dataset.step = 'ready'; }, 700);
    };
    scene.addEventListener('pointerdown', () => {
      const st = scene.dataset.step;
      if (st === 'ready') {                      // 1回はたらく
        scene.dataset.step = 'work'; scene.dataset.n = ++n;
        ci.src = A(`work_${idx}_1`);
        car.classList.remove('work'); void car.offsetWidth; car.classList.add('work');
        caption(scene, this.cars[idx][2]); Sound.play('work'); Sound.voice(this.cars[idx][0] + '_oto');
        later(() => {
          ci.src = A(`work_${idx}_0`);
          if (n < 3) { scene.dataset.step = 'ready'; return; }
          Object.assign(scene.dataset, { step: 'done', mood: 'done' }); doneAt = performance.now();
          caption(scene, 'できたね！'); spark = sparkles(scene);
          Sound.play('fanfare'); Sound.voice('dekita', 0.3);
        }, 450);
      } else if (st === 'done' && performance.now() - doneAt > 500) {   // 帰って、次の車が来る
        scene.dataset.step = 'out'; Sound.play('vroom');
        car.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(140%)' }], { duration: 500, easing: 'ease-in', fill: 'forwards' })
          .onfinish = (e) => { e.target.cancel(); arrive(); };
      }
    });
    arrive();
    this.cleanup = () => { timers.forEach(clearTimeout); car.getAnimations().forEach(a => a.cancel()); };
  },
  unmount() { this.cleanup && this.cleanup(); },
};

ORDER.push('crossing', 'paintcar', 'peek', 'wipe', 'pyon', 'hoshi', 'gakki', 'hataraku');
