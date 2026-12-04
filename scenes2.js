// ぽんぽんタッチ 第2弾：あーん・ぬりぬり・めだまやき・でんわ・トイレ
// app.js の後に読み込む（SCENES / ORDER / el / img / A / J / rand / pct を使う）

// 上に出す文字（「あーん」「できたね」など）
function caption(scene, text, color) {
  // 前の文字はふわっと消え、新しい文字がふわっと出る（溶け合うように入れ替わる）
  const old = scene.querySelector('.caption');
  if (old && old.textContent === text) return;
  if (old) { old.className = 'caption-old'; old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).onfinish = () => old.remove(); }
  const c = el('div', 'caption'); c.textContent = text; c.style.color = color || '';
  scene.append(c);
  c.animate([{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'scale(1.06)', offset: .6 }, { opacity: 1, transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
}
// キラキラを散らす
function sparkles(scene, n = 14) {
  const box = el('div', 'sparkles');
  for (let i = 0; i < n; i++) {
    const s = el('span', '', '✦');
    Object.assign(s.style, { left: rand(4, 92) + '%', top: rand(12, 92) + '%', fontSize: rand(20, 44) + 'px', animationDelay: rand(0, 0.6) + 's' });   // 星は大きめ・はっきり
    box.append(s);
  }
  scene.append(box);
  return box;
}
// 連打で段階が飛ばないよう、少し間をあける
function gate(ms) { let t = 0; return () => { const n = performance.now(); if (n - t < ms) return false; t = n; return true; }; }
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---- あーん ----
// 触る：食べ物が口に入る→もぐもぐ（ほっぺがふくらむ）→おいしいね／すっぱい→次の「あーん」。顔と文字はふわっと切り替わる
SCENES.feed = {
  thumb: FA('thumb_feed'),
  foods: [['umeboshi', 'sour'], ['cake', 'yum'], ['sushi', 'yum'], ['banana', 'yum'], ['lemon', 'sour']],
  mouth: { x: 49.8, y: 65, w: 21 }, // 女の子の絵の中の口の位置（絵に対する%）
  mount(root) {
    const scene = el('div', 'scene feed');
    const boy = el('div', 'boy'); const face = img(FA('girl_1')); face.className = 'face'; boy.append(face);
    const food = img(''); food.className = 'food hidden';
    Object.assign(food.style, { left: this.mouth.x + '%', top: this.mouth.y + '%', width: this.mouth.w + '%' });
    boy.append(food);
    scene.append(boy);
    root.append(scene);
    [0, 1, 2, 3, 4, 5].forEach(i => img(FA('girl_' + i)));
    Sound.preload(['aan', 'mogu', 'suppai', 'oishii', ...this.foods.map(f => f[0])]);
    let step = 0, queue = [], cur = null, spark = null, chew = null;
    const ok = gate(450);
    const label = { umeboshi: 'うめぼし', cake: 'けーき', sushi: 'おすし', banana: 'ばなな', lemon: 'れもん' };
    const reset = () => {
      scene.dataset.mood = ''; spark && spark.remove(); spark = null; chew && chew.cancel(); chew = null;
      swapImg(face, FA('girl_1')); food.classList.add('hidden');
      caption(scene, 'あーん'); step = 0;
    };
    face.src = FA('girl_1'); caption(scene, 'あーん');
    scene.addEventListener('pointerdown', () => {
      if (!ok()) return;
      squash(boy, .6);
      if (step === 0) {                      // 食べ物が口に入る（入ったあとも小さくゆれる）
        if (!queue.length) queue = shuffle(this.foods);
        cur = queue.pop();
        swapImg(face, FA('girl_2'));
        food.src = FA('food_' + cur[0]); food.classList.remove('hidden');
        food.animate([{ transform: 'translate(-50%,-170%) scale(.6) rotate(-20deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.1) rotate(4deg)', opacity: 1, offset: .7 }, { transform: 'translate(-50%,-50%) scale(1) rotate(0)', opacity: 1 }], { duration: 420, easing: 'ease-out' });
        food.classList.add('wobble');
        caption(scene, label[cur[0]]);
        Sound.play('appear'); Sound.voice(cur[0], 0.15);
      } else if (step === 1) {               // もぐもぐ：ほっぺがふくらんで、もごもご動く
        food.animate([{ opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }, { opacity: 0, transform: 'translate(-50%,-40%) scale(.4)' }], { duration: 300, fill: 'forwards' }).onfinish = (e) => { food.classList.add('hidden'); e.target.cancel(); };
        swapImg(face, FA('girl_3'));
        chew = boy.animate([{ transform: 'scale(1,1)' }, { transform: 'scale(1.035,.975)' }, { transform: 'scale(1,1)' }], { duration: 260, iterations: 4 });
        caption(scene, 'もぐもぐ');
        Sound.play('chew'); Sound.voice('mogu', 0.1);
      } else if (step === 2) {               // すっぱい／おいしいね
        const sour = cur[1] === 'sour';
        swapImg(face, FA(sour ? 'girl_4' : 'girl_5'));
        scene.dataset.mood = sour ? 'sour' : 'yum';
        caption(scene, sour ? 'すっぱい！' : 'おいしいね');
        if (!sour) spark = sparkles(scene, 18);
        boy.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-5%)' }, { transform: 'translateY(0)' }, { transform: 'translateY(-2%)' }, { transform: 'translateY(0)' }], { duration: 600, easing: 'ease-out' });
        Sound.play(sour ? 'sour' : 'fanfare'); Sound.voice(sour ? 'suppai' : 'oishii', 0.2);
      } else {                               // つぎの「あーん」
        reset(); Sound.voice('aan');
        step = -1;
      }
      step++;
    });
    this.cleanup = () => chew && chew.cancel();
  },
  unmount() { this.cleanup && this.cleanup(); },
};

// ---- ぬりぬり ----
// 白い絵を指でぬって色をつける遊び。items＝[絵と声の名前, ぬる色, 上に出す名前] を替えれば別の遊びになる
const paintScene = (thumb, items) => ({
  thumb, items,
  mount(root) {
    const scene = el('div', 'scene paint');
    const cv = el('canvas', 'paint-canvas');
    scene.append(cv); root.append(scene);
    Sound.preload(['nuri', 'dekita', ...this.items.map(i => i[0])]);
    const ctx = cv.getContext('2d');
    let idx = -1, pic = null, colored = null, mask = null, box = null, done = false, taps = 0, lastVoice = 0, spark = null;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    const layout = () => {
      const r = scene.getBoundingClientRect();
      cv.width = r.width * dpr; cv.height = r.height * dpr;
      if (!pic) return;
      const maxW = cv.width * 0.84, maxH = cv.height * 0.58;
      const s = Math.min(maxW / pic.width, maxH / pic.height);
      const w = pic.width * s, h = pic.height * s;
      box = { x: (cv.width - w) / 2, y: cv.height * 0.58 - h / 2, w, h };
    };
    const draw = () => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (!pic || !box) return;
      ctx.drawImage(pic, box.x, box.y, box.w, box.h);
      const t = document.createElement('canvas'); t.width = cv.width; t.height = cv.height;
      const tc = t.getContext('2d');
      tc.drawImage(colored, box.x, box.y, box.w, box.h);
      tc.globalCompositeOperation = 'destination-in';
      tc.drawImage(mask, 0, 0);
      ctx.drawImage(t, 0, 0);
    };
    const next = () => {
      idx = (idx + 1) % this.items.length;
      const [key, color, name] = this.items[idx];
      done = false; taps = 0; scene.dataset.mood = ''; spark && spark.remove(); spark = null;
      const im = new Image();
      im.onload = () => {
        pic = im; layout();
        // 白い絵に色をかけ合わせて「塗った後」の絵を作る
        colored = document.createElement('canvas'); colored.width = im.width; colored.height = im.height;
        const c = colored.getContext('2d');
        c.drawImage(im, 0, 0); c.globalCompositeOperation = 'multiply'; c.fillStyle = color; c.fillRect(0, 0, im.width, im.height);
        c.globalCompositeOperation = 'destination-in'; c.drawImage(im, 0, 0);
        mask = document.createElement('canvas'); mask.width = cv.width; mask.height = cv.height;
        draw();
      };
      im.src = A('paint_' + key);
      caption(scene, name);
      Sound.voice(key);
    };
    // 塗れた割合（絵のある所のうち、塗った所）
    const coverage = () => {
      const a = document.createElement('canvas'); a.width = cv.width; a.height = cv.height;
      const ac = a.getContext('2d'); ac.drawImage(pic, box.x, box.y, box.w, box.h);
      const pa = ac.getImageData(0, 0, a.width, a.height).data;
      const ma = mask.getContext('2d').getImageData(0, 0, a.width, a.height).data;
      let all = 0, hit = 0;
      for (let y = Math.floor(box.y); y < box.y + box.h; y += 6) for (let x = Math.floor(box.x); x < box.x + box.w; x += 6) {
        const i = (y * a.width + x) * 4 + 3;
        if (pa[i] > 100) { all++; if (ma[i] > 100) hit++; }
      }
      return all ? hit / all : 0;
    };
    scene.addEventListener('pointerdown', (ev) => {
      if (!pic) return;
      if (done) { next(); return; }
      const p = pct(ev, scene);
      const x = p.x / 100 * cv.width, y = p.y / 100 * cv.height;
      const m = mask.getContext('2d'); m.fillStyle = '#000';
      const R = box.w * 0.2;
      m.beginPath();                           // 縁がぎざぎざの丸いスタンプ（1回でぱっと大きくぬれる）
      const n = 16, rot = rand(0, Math.PI * 2);
      for (let k = 0; k <= n; k++) { const a = rot + k / n * Math.PI * 2, rr = R * (k % 2 ? rand(0.78, 0.9) : rand(1.0, 1.12)); k ? m.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : m.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      m.fill();
      draw(); Sound.play('splat'); taps++;
      const now = performance.now();
      if (now - lastVoice > 1500 && taps % 2 === 1) { Sound.voice('nuri'); lastVoice = now; caption(scene, 'ぬりぬり', this.items[idx][1]); }
      if (coverage() > 0.85) {
        done = true;
        m.fillRect(0, 0, mask.width, mask.height); draw();
        scene.dataset.mood = 'done';
        caption(scene, 'できたね！', this.items[idx][1]);
        spark = sparkles(scene);
        cv.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 500, easing: 'ease-out' });
        Sound.play('fanfare'); Sound.voice('dekita', 0.3);
      }
    });
    this.onResize = () => { layout(); if (mask) { const old = mask; mask = document.createElement('canvas'); mask.width = cv.width; mask.height = cv.height; mask.getContext('2d').drawImage(old, 0, 0, cv.width, cv.height); } draw(); };
    window.addEventListener('resize', this.onResize);
    next();
  },
  unmount() { window.removeEventListener('resize', this.onResize); },
});
SCENES.paint = paintScene(A('thumb_paint'), [['shelf', '#4a90e2', 'たな'], ['desk', '#6cc04a', 'つくえ'], ['chair', '#ef5fa7', 'いす'], ['bed', '#f5a031', 'べっど'], ['door', '#a070e0', 'どあ']]);

// ---- めだまやき ----
// こん→かぱっ→じゅうじゅう（ジューと鳴り続ける）→触ったときの焼け具合で「まだだよ！」「ちょうどいい！」、待ちすぎると「まっくろこげ！」
SCENES.egg = {
  thumb: A('thumb_egg'),
  P: { x: 44.6, y: 35, w: 50 },   // フライパンの中のたまごを置く位置（フライパンの絵に対する%）
  mount(root) {
    const scene = el('div', 'scene egg');
    const pan = el('div', 'pan'); const pi = img(A('pan_1')); pi.className = 'face'; pan.append(pi);
    const egg = img(''); egg.className = 'egg-item hidden'; pan.append(egg);
    scene.append(pan); root.append(scene);
    ['pan_0', 'egg_whole', 'egg_crack', 'egg_raw', 'egg_raw2', 'egg_fried', 'egg_fried2', 'egg_burnt', 'steam'].forEach(n => img(A(n)));
    Sound.preload(['kon', 'kapa', 'jujuu', 'choudoii', 'futagotama', 'madadayo', 'makkuro']);
    let step = 0, twin = false, steams = [], spark = null, cookAt = 0, timers = [];
    const ok = gate(450), P = this.P;
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const at = (src, x, y, w) => { egg.src = A(src); Object.assign(egg.style, { left: x + '%', top: y + '%', width: w + '%' }); egg.classList.remove('hidden'); };
    const finish = (kind) => {
      timers.forEach(clearTimeout); timers = [];
      Sound.loopStop('sizzle'); steams.forEach(n => n.remove()); steams = [];
      if (kind === 'burnt') {
        at('egg_burnt', P.x, P.y, P.w); scene.dataset.mood = 'burnt'; caption(scene, 'まっくろこげ！');
        Sound.play('sour'); Sound.voice('makkuro', 0.2);
      } else if (kind === 'early') {
        scene.dataset.mood = 'early'; caption(scene, 'まだだよ！'); swapImg(pi, A('pan_1'));
        Sound.play('sour'); Sound.voice('madadayo', 0.2);
      } else {
        at(twin ? 'egg_fried2' : 'egg_fried', P.x, P.y, P.w); scene.dataset.mood = 'done'; swapImg(pi, A('pan_1'));
        caption(scene, 'ちょうどいい！'); spark = sparkles(scene);
        Sound.play('fanfare'); Sound.voice('choudoii', 0.25);
      }
      egg.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: 'translate(-50%,-50%) scale(1.08)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 360 });
      step = 4;
    };
    scene.addEventListener('pointerdown', () => {
      if (!ok()) return;
      squash(pan, .4);
      if (step === 0) {                         // こん
        scene.dataset.mood = ''; spark && spark.remove(); spark = null;
        at('egg_whole', P.x + 22, P.y - 30, 22);
        egg.animate([{ transform: 'translate(-50%,-50%) translateY(-60%)' }, { transform: 'translate(-50%,-50%) rotate(-12deg)' }, { transform: 'translate(-50%,-50%) rotate(6deg)' }, { transform: 'translate(-50%,-50%)' }], { duration: 450, easing: 'ease-out' });
        caption(scene, 'こんっ'); Sound.play('knock'); Sound.voice('kon');
      } else if (step === 1) {                  // かぱっ → 生たまごがすべりこむ
        twin = Math.random() < 0.25;
        at('egg_crack', P.x + 6, P.y - 32, 32);
        caption(scene, 'かぱっ'); Sound.play('crack'); Sound.voice('kapa');
        later(() => {
          at(twin ? 'egg_raw2' : 'egg_raw', P.x, P.y, P.w);
          egg.animate([{ transform: 'translate(-50%,-50%) translateX(25%) scale(.6)', opacity: .3 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: 380, easing: 'ease-out' });
        }, 420);
      } else if (step === 2) {                  // じゅうじゅう：鳴り続ける。焼け具合は時間で変わる
        caption(scene, twin ? 'ふたごのたまご！' : 'じゅうじゅう！');
        swapImg(pi, A('pan_0'));
        Sound.loopStart('sizzle', 'sizzle', 0.45); Sound.voice(twin ? 'futagotama' : 'jujuu');
        [[-28, -40], [26, -42]].forEach(([dx, dy], k) => {
          const st = img(A('steam')); st.className = 'steam';
          Object.assign(st.style, { left: (P.x + dx) + '%', top: (P.y + dy) + '%', animationDelay: k * 0.4 + 's' });
          pan.append(st); steams.push(st);
        });
        cookAt = performance.now();
        later(() => { egg.src = A(twin ? 'egg_fried2' : 'egg_fried'); egg.animate([{ opacity: .5 }, { opacity: 1 }], { duration: 400 }); }, 1500);   // 白身がだんだん白く
        later(() => finish('burnt'), 5200);
      } else if (step === 3) {                  // 焼けたかな？
        finish(performance.now() - cookAt < 1500 ? 'early' : 'good');
        return;
      } else {                                  // からっぽに戻す
        egg.animate([{ transform: 'translate(-50%,-50%)' }, { transform: 'translate(160%,-50%) rotate(40deg)', opacity: 0 }], { duration: 380, easing: 'ease-in', fill: 'forwards' })
          .onfinish = () => { egg.classList.add('hidden'); egg.getAnimations().forEach(a => a.cancel()); };
        scene.dataset.mood = ''; spark && spark.remove(); spark = null;
        scene.querySelector('.caption')?.remove(); swapImg(pi, A('pan_1'));
        Sound.play('tap');
        step = -1;
      }
      step++;
    });
    this.cleanup = () => { timers.forEach(clearTimeout); Sound.loopStop('sizzle'); };
  },
  unmount() { this.cleanup && this.cleanup(); },
};

// ---- でんわ ----
SCENES.phone = {
  thumb: A('thumb_phone'),
  mount(root) {
    const scene = el('div', 'scene phone');
    const pad = el('div', 'phone-pad');
    const top = el('div', 'phone-top');
    const bHang = el('button', 'pbtn icon'); bHang.append(img(A('phone_hangup')));
    const bMascot = el('button', 'pbtn icon'); bMascot.append(img(A('phone_mascot')));
    const bCall = el('button', 'pbtn icon'); bCall.append(img(A('phone_call')));
    top.append(bHang, bMascot, bCall);
    const keys = el('div', 'phone-keys');
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '＊', '0', '＃'].forEach((k, i) => {
      const b = el('button', 'pkey' + (i === 9 || i === 11 ? ' sym' : ''), k);
      b.addEventListener('pointerdown', () => {
        Sound.play('dial', i === 10 ? 0 : i === 9 ? 10 : i === 11 ? 11 : i + 1);
        if (/[0-9]/.test(k)) Sound.voice('num_' + k, 0.05);   // 数字を読み上げる
        b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 220);
      });
      keys.append(b);
    });
    pad.append(top, keys); scene.append(pad); root.append(scene);
    Sound.preload(['moshimoshi', ...'0123456789'.split('').map(d => 'num_' + d)]);
    let callT = null;
    const bounce = b => b.animate([{ transform: 'scale(1)' }, { transform: 'scale(.88)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 350 });
    bHang.addEventListener('pointerdown', () => { Sound.play('hangup'); bounce(bHang); });
    const hello = () => {
      Sound.voice('moshimoshi');
      bMascot.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35) rotate(-8deg)' }, { transform: 'scale(1.2) rotate(8deg)' }, { transform: 'scale(1)' }], { duration: 700, easing: 'ease-out' });
    };
    bCall.addEventListener('pointerdown', () => { Sound.play('ring'); bounce(bCall); clearTimeout(callT); callT = setTimeout(hello, 3200); });   // 呼び出し音のあと、くまが出る
    bHang.addEventListener('pointerdown', () => clearTimeout(callT));
    this.cleanup = () => clearTimeout(callT);
    bMascot.addEventListener('pointerdown', () => {
      Sound.voice('moshimoshi');
      bMascot.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-12deg) scale(1.1)' }, { transform: 'rotate(12deg) scale(1.1)' }, { transform: 'rotate(0)' }], { duration: 600 });
    });
  },
  unmount() { this.cleanup && this.cleanup(); },
};

// ---- トイレ ----
// 便器のまわりを触ると「ぽとん」（赤ちゃんがふんばって背景が赤くなる）、便器の水を触ると流れて「すっきり」（背景が青くなる）
SCENES.toilet = {
  thumb: A('thumb_toilet'),
  W: { x: 50.1, y: 59.7, rx: 28.9, ry: 21.1 },   // 便器の水（便器の絵に対する%）
  mount(root) {
    const scene = el('div', 'scene toilet');
    const bowl = el('div', 'bowl'); bowl.append(img(A('toilet')));
    const head = el('div', 'baby'); const face = img(A('baby_0')); head.append(face);
    scene.append(bowl, head); root.append(scene);
    [1, 2, 3].forEach(n => { img(A('baby_' + n)); img(A('poop_' + n)); }); img(A('flush_swirl')); img(A('fart'));
    Sound.preload(['poton', 'pu', 'ja', 'sukkiri']);
    const B = this.W;
    let poops = [], flushing = false, faceTimer, moodTimer, spark = null;
    const setFace = (n, ms) => { clearTimeout(faceTimer); face.src = A('baby_' + n); if (ms) faceTimer = setTimeout(() => { face.src = A('baby_0'); }, ms); };
    const setMood = (m, ms) => { clearTimeout(moodTimer); scene.dataset.mood = m; if (ms) moodTimer = setTimeout(() => { scene.dataset.mood = ''; }, ms); };
    scene.addEventListener('pointerdown', (ev) => {
      if (flushing) return;
      const r = bowl.getBoundingClientRect();
      const bx = (ev.clientX - r.left) / r.width * 100, by = (ev.clientY - r.top) / r.height * 100;
      spark && spark.remove(); spark = null;
      const inWater = ((bx - B.x) / B.rx) ** 2 + ((by - B.y) / B.ry) ** 2 <= 1;
      if (!inWater) {
        if (Math.random() < 0.18) {             // たまに、おなら
          setFace(3, 1100); setMood('fart', 900);
          const f = img(A('fart')); f.className = 'fart';
          f.style.left = rand(35, 65) + '%'; f.style.top = '38%';
          scene.append(f); setTimeout(() => f.remove(), 1400);
          Sound.play('fart'); Sound.voice('pu', 0.12);
          return;
        }
        setFace(1, 650); setMood('strain', 650);   // ふんばって、ぽとん
        squash(head, .8);
        const a = rand(0, Math.PI * 2), k = Math.sqrt(Math.random()) * 0.75;
        const x = B.x + Math.cos(a) * B.rx * k, y = B.y + Math.sin(a) * B.ry * k;
        const d = el('div', 'poop'); d.append(img(A('poop_' + (1 + Math.floor(Math.random() * 3)))));
        Object.assign(d.style, { left: x + '%', top: y + '%' });
        d.animate([{ transform: 'translate(-50%,-50%) translateY(-120%) scale(.4)' }, { transform: 'translate(-50%,-50%) scale(1.15,.88)', offset: .7 }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 360, easing: 'ease-out' });
        bowl.append(d); poops.push(d);
        if (poops.length > 16) poops.shift().remove();
        const t = el('div', 'puri-text', 'ぽとん'); Object.assign(t.style, { left: (r.left - scene.getBoundingClientRect().left + r.width * (x + 12) / 100) + 'px', top: (r.top - scene.getBoundingClientRect().top + r.height * (y - 14) / 100) + 'px' });
        scene.append(t); setTimeout(() => t.remove(), 800);
        Sound.play('plop'); Sound.voice('poton', 0.05);
        return;
      }
      // 水を触ると流す
      flushing = true;
      const sw = img(A('flush_swirl')); sw.className = 'swirl';
      Object.assign(sw.style, { left: B.x + '%', top: B.y + '%', width: B.rx * 2 + '%' });
      bowl.insertBefore(sw, poops[0] || null);
      poops.forEach((d, n) => d.animate([{ transform: 'translate(-50%,-50%) rotate(0) scale(1)', left: d.style.left, top: d.style.top },
        { transform: 'translate(-50%,-50%) rotate(540deg) scale(0)', left: B.x + '%', top: B.y + '%' }], { duration: 1400 + n * 40, easing: 'ease-in', fill: 'forwards' }));
      setFace(2); setMood('');
      Sound.play('flush'); Sound.voice('ja', 0.1);
      setTimeout(() => {
        poops.forEach(d => d.remove()); poops = []; sw.remove();
        setMood('clean', 2400); spark = sparkles(scene, 12);
        Sound.play('fanfare'); Sound.voice('sukkiri', 0.15);
        setFace(2, 1800); flushing = false;
      }, 1800);
    });
    this.cleanup = () => { clearTimeout(faceTimer); clearTimeout(moodTimer); };
  },
  unmount() { this.cleanup && this.cleanup(); },
};

ORDER.push('feed', 'paint', 'egg', 'phone', 'toilet');
