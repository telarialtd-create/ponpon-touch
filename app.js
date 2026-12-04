// ぽんぽんタッチ：画面の切り替えと4つの遊び
const $ = s => document.querySelector(s);
// 描き直し（平らな絵本風・12/5）：新しい絵がある名前は assets/flat/ から読む（無い名前は今までの絵）
const FLAT_PNG = new Set(["baby_0", "baby_1", "baby_2", "baby_3", "ball_blue", "ball_blue_wow", "ball_green", "ball_green_wow", "ball_orange", "ball_orange_wow", "ball_purple", "ball_purple_wow", "ball_red", "ball_red_wow", "btn_sound", "btn_swap", "car_ambulance", "car_fire", "car_police", "crossing_bar", "crossing_post", "dande_flower_0", "dande_flower_1", "dande_head_0", "dande_head_1", "dande_seed", "dande_stem", "egg_burnt", "egg_crack", "egg_fried", "egg_fried2", "egg_raw", "egg_raw2", "egg_whole", "fart", "flush_swirl", "food_banana", "food_cake", "food_lemon", "food_sushi", "food_umeboshi", "fruit_apple", "fruit_apple_wow", "fruit_grape", "fruit_grape_wow", "fruit_orange", "fruit_orange_wow", "gakki_bell", "gakki_drum", "gakki_tamb", "girl_0", "girl_1", "girl_2", "girl_3", "girl_4", "girl_5", "icon", "paint_bed", "paint_bus", "paint_car", "paint_chair", "paint_desk", "paint_door", "paint_shelf", "paint_truck", "pan_0", "pan_1", "peek_0", "peek_1", "peek_2", "peek_3", "peek_bush", "phone_call", "phone_hangup", "phone_mascot", "poop_1", "poop_2", "poop_3", "pyon_frog_0", "pyon_frog_1", "pyon_lotus", "pyon_pad", "star_0", "star_1", "steam", "thumb_ball", "thumb_crossing", "thumb_dandelion", "thumb_egg", "thumb_feed", "thumb_fruit", "thumb_gakki", "thumb_hataraku", "thumb_hoshi", "thumb_paint", "thumb_paintcar", "thumb_peek", "thumb_phone", "thumb_pyon", "thumb_toilet", "thumb_vehicle", "thumb_wipe", "toilet", "train_0", "train_1", "train_2", "work_0_0", "work_0_1", "work_1_0", "work_1_1", "work_2_0", "work_2_1"]);
const FLAT_JPG = new Set(["bg_crossing", "bg_dande", "bg_night", "bg_peek", "bg_pond", "bg_site", "bg_stage", "bg_town", "bg_tree", "title", "wipe_flower", "wipe_moon", "wipe_rainbow"]);
const A = name => FLAT_PNG.has(name) ? `assets/flat/${name}.png` : `assets/${name}.png`;
const J = name => FLAT_JPG.has(name) ? `assets/flat/${name}.jpg` : `assets/${name}.jpg`;
const FA = name => `assets/flat/${name}.png`;   // 描き直し（平らな絵本風）の絵
const FJ = name => `assets/flat/${name}.jpg`;

// 絵をふわっと切り替える（0.35秒かけて溶け合うように）。切り替えの間だけ同じ大きさの絵を上に重ねる
function swapImg(im, src, ms = 350) {
  if (im.getAttribute('src') === src) return;
  im.parentNode.querySelectorAll('img.face.fading').forEach(n => n.remove());
  const top = im.cloneNode(); top.src = src; top.classList.add('fading');
  Object.assign(top.style, { position: 'absolute', left: '0', top: '0', width: '100%', opacity: 0 });
  im.after(top);
  top.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease-out', fill: 'forwards' }).onfinish = () => { im.src = src; setTimeout(() => top.remove(), 30); };
}
// 触った瞬間に、ぷにっとつぶれて戻る
const squash = (node, k = 1) => node.animate([{ transform: 'scale(1,1)' }, { transform: `scale(${1 + .07 * k},${1 - .07 * k})` }, { transform: `scale(${1 - .03 * k},${1 + .03 * k})` }, { transform: 'scale(1,1)' }], { duration: 320, easing: 'ease-out', composite: 'add' });
const rand = (a, b) => a + Math.random() * (b - a);

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
}
function img(src) { const i = new Image(); i.src = src; i.alt = ''; return i; }

// 押したときの座標をステージに対する % にする
function pct(ev, box) {
  const r = box.getBoundingClientRect();
  return { x: (ev.clientX - r.left) / r.width * 100, y: (ev.clientY - r.top) / r.height * 100 };
}

// 端末に覚えさせる設定（読めない環境でも動くように try で包む）
const store = {
  get(k, d) { try { const v = localStorage.getItem('ponpon.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ponpon.' + k, JSON.stringify(v)); } catch {} },
};

// ================= 遊び =================
const SCENES = {};

// ---- のりもの ----
// 車は画面のまん中あたりで走り続け、うしろの町が横に流れる。走る音がずっと鳴る。車を触ると速くなる
SCENES.vehicle = {
  thumb: A('thumb_vehicle'),
  mount(root) {
    const cars = ['ambulance', 'fire', 'police'];
    let idx = 0, speed = 22, fastUntil = 0, off = 0, raf, swap = 0, carX = 0;
    const scene = el('div', 'scene vehicle');
    const top = el('div', 'top');
    const town = el('div', 'town');           // 町の絵を4枚（2枚目・4枚目は左右反転）並べて、つぎ目なく横に流す
    for (let k = 0; k < 4; k++) { const t = img(J('bg_town')); if (k % 2) t.className = 'flip'; town.append(t); }
    const car = el('div', 'car bob'); const carImg = img(A('car_' + cars[0])); car.append(carImg);
    top.append(town, car);
    const bottom = el('div', 'bottom');
    const bSiren = el('button', 'ctrl'); bSiren.append(img(A('btn_sound')));
    const bSwap = el('button', 'ctrl'); bSwap.append(img(A('btn_swap')));
    bottom.append(bSiren, bSwap);
    scene.append(top, bottom);
    root.append(scene);
    cars.forEach(c => img(A('car_' + c)));
    Sound.engineStart();
    car.style.pointerEvents = 'auto';
    car.addEventListener('pointerdown', () => { Sound.play('vroom'); fastUntil = performance.now() + 5000; squash(car, .7); });
    bSiren.addEventListener('pointerdown', () => {
      squash(bSiren, .8);
      if (Sound.sirenActive()) { Sound.sirenStop(); bSiren.classList.remove('on'); }
      else { Sound.sirenStart(cars[idx]); bSiren.classList.add('on'); }
    });
    bSwap.addEventListener('pointerdown', () => { squash(bSwap, .8); if (!swap) { Sound.play('tap'); swap = 1; } });
    let last = performance.now();
    const loop = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      const fast = t < fastUntil;
      car.classList.toggle('fast', fast);
      speed += ((fast ? 70 : 22) - speed) * Math.min(1, dt * 2.5);   // 町の流れる速さ（画面幅の何%を1秒で）
      Sound.engineSpeed(Math.min(1, (speed - 22) / 48));
      off = (off + speed * dt) % 200;
      town.style.transform = `translateX(${-off / 4}%)`;
      if (swap === 1) { carX += 260 * dt; if (carX > 130) { swap = 2; carX = -130; idx = (idx + 1) % cars.length; carImg.src = A('car_' + cars[idx]); if (Sound.sirenActive()) Sound.sirenStart(cars[idx]); } }
      else if (swap === 2) { carX = Math.min(0, carX + 200 * dt); if (carX === 0) swap = 0; }
      car.style.transform = `translateX(${carX}%)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    this.cleanup = () => { cancelAnimationFrame(raf); Sound.sirenStop(); Sound.engineStop(); };
  },
  unmount() { this.cleanup && this.cleanup(); },
};

// ---- 木の実 ----
// 実を触る→びっくり顔で少しふるえて0.5秒で落ちる→地面にたまる（着地で先に落ちた実もゆれる）→全部落ちたら次の実が「ぽん」と生える
SCENES.fruit = {
  thumb: FA('thumb_fruit'),
  spots: [[50, 22], [29, 33], [71, 33], [25, 47], [50, 50], [75, 47]],   // 葉っぱの中の実の位置（画面に対する%）
  ground: [[17, 88], [50, 89], [83, 88], [33, 82], [67, 82], [50, 76]],   // 落ちた実がたまる位置（下から積む）
  kinds: ['apple', 'grape', 'orange'],
  mount(root) {
    const scene = el('div', 'scene fruit');
    scene.append(Object.assign(img(FJ('bg_tree')), { className: 'bg' }));
    root.append(scene);
    this.kinds.forEach(k => { img(FA('fruit_' + k)); img(FA('fruit_' + k + '_wow')); });
    let kind = 0, landed = [], timers = [];
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const grow = () => {
      scene.dataset.kind = this.kinds[kind];
      let left = this.spots.length, fallen = 0;   // fallen：触った順に地面の置き場所を決める（着地を待たない）
      this.spots.forEach(([x, y], i) => {
        const f = el('div', 'fruit-item sway');
        const fi = img(FA('fruit_' + this.kinds[kind])); f.append(fi);
        Object.assign(f.style, { left: x + '%', top: y + '%', pointerEvents: 'auto' });
        f.animate([{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%) scale(1.15)', offset: .7 }, { transform: 'translate(-50%,-50%) scale(1)' }],
          { duration: 420, delay: i * 90, easing: 'ease-out', fill: 'backwards' });
        later(() => { Sound.play('appear'); const t = el('div', 'poko', 'ぽん'); Object.assign(t.style, { left: x + rand(-6, 6) + '%', top: y - 7 + '%' }); scene.append(t); later(() => t.remove(), 900); }, i * 90);
        f.addEventListener('pointerdown', () => {
          if (f.dataset.done) return;
          f.dataset.done = 1; f.classList.remove('sway');
          fi.src = FA('fruit_' + this.kinds[kind] + '_wow');
          Sound.play('drop');
          const [gx, gy] = this.ground[fallen++];
          f.animate([{ transform: 'translate(-50%,-50%) rotate(0)' }, { transform: 'translate(-50%,-50%) rotate(-8deg)' }, { transform: 'translate(-50%,-50%) rotate(8deg)' }, { transform: 'translate(-50%,-50%) rotate(0)' }], { duration: 160 });
          f.animate([{ left: x + '%', top: y + '%' }, { left: gx + '%', top: gy + '%' }], { duration: 500, delay: 160, easing: 'cubic-bezier(.5,0,1,1)', fill: 'forwards' })
            .onfinish = () => {                     // 着地：つぶれて、先に落ちた実がゆれて顔を変える
              Object.assign(f.style, { left: gx + '%', top: gy + '%' }); f.classList.add('landed');
              Sound.play('land');
              f.animate([{ transform: 'translate(-50%,-50%) scale(1.18,.82)' }, { transform: 'translate(-50%,-50%) scale(.95,1.06)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 320, easing: 'ease-out' });
              landed.forEach(o => {
                const oi = o.querySelector('img'); oi.src = FA('fruit_' + this.kinds[kind] + '_wow');
                o.animate([{ transform: 'translate(-50%,-50%) rotate(0)' }, { transform: 'translate(-50%,-50%) rotate(-10deg)' }, { transform: 'translate(-50%,-50%) rotate(7deg)' }, { transform: 'translate(-50%,-50%) rotate(0)' }], { duration: 380 });
                later(() => { oi.src = FA('fruit_' + this.kinds[kind]); }, 450);
              });
              later(() => { fi.src = FA('fruit_' + this.kinds[kind]); }, 600);
              landed.push(f);
              if (--left === 0) later(() => {        // 全部落ちたら、ぴょんと跳ねて消え、次の実が生える
                Sound.play('fanfare');
                landed.forEach((n, k) => n.animate([{ transform: 'translate(-50%,-50%)', opacity: 1 }, { transform: 'translate(-50%,-110%)', opacity: 1, offset: .5 }, { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }], { duration: 600, delay: k * 60, fill: 'forwards' }));
                later(() => { landed.forEach(n => n.remove()); landed = []; kind = (kind + 1) % this.kinds.length; grow(); }, 900);
              }, 700);
            };
        });
        scene.append(f);
      });
    };
    grow();
    this.cleanup = () => timers.forEach(clearTimeout);
  },
  unmount() { this.cleanup && this.cleanup(); },
};

// ---- まる ----
SCENES.ball = {
  thumb: A('thumb_ball'),
  colors: [['red', 1], ['blue', 1.12], ['green', 1.26], ['purple', 1.33], ['orange', 1.5]],
  mount(root) {
    const scene = el('div', 'scene ball-scene');
    root.append(scene);
    const balls = [];
    let raf;

    scene.addEventListener('pointerdown', (ev) => {
      const hit = ev.target.closest('.ball');
      if (hit) {
        const b = balls.find(b => b.el === hit);
        if (!b || b.gone) return;
        b.gone = true;
        hit.querySelector('img').src = A('ball_' + b.c + '_wow');   // 消える前に、にっこり笑う
        Sound.play('burst', b.pitch);
        setTimeout(() => { hit.classList.add('out'); setTimeout(() => hit.remove(), 260); }, 140);
        balls.splice(balls.indexOf(b), 1);
        return;
      }
      const p = pct(ev, scene);
      if (p.y < 8) return; // 上のボタン付近は無視
      const [c, pitch] = this.colors[Math.floor(Math.random() * this.colors.length)];
      const e = el('div', 'ball'); e.append(img(A('ball_' + c)));
      e.style.left = p.x + '%'; e.style.top = p.y + '%';
      e.style.pointerEvents = 'auto';
      scene.append(e);
      requestAnimationFrame(() => e.classList.add('in'));
      Sound.play('pop', pitch);
      balls.push({ el: e, x: p.x, y: p.y, vx: rand(-4, 4), vy: rand(-4, 4), pitch, c });
      if (balls.length > 30) { const o = balls.shift(); o.el.classList.add('out'); setTimeout(() => o.el.remove(), 260); }
    });

    // ふわふわ漂わせる
    let last = performance.now();
    const loop = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      balls.forEach(b => {
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < 8 || b.x > 92) b.vx *= -1;
        if (b.y < 12 || b.y > 94) b.vy *= -1;
        b.el.style.left = b.x + '%'; b.el.style.top = b.y + '%';
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    this.cleanup = () => cancelAnimationFrame(raf);
  },
  unmount() { this.cleanup && this.cleanup(); },
};

// ---- たんぽぽ ----
// 綿毛の玉を触ると、玉と横の黄色い花がにっこり笑い、顔のある綿毛のたねが1つ ふわっと飛ぶ
SCENES.dandelion = {
  thumb: A('thumb_dandelion'),
  mount(root) {
    const scene = el('div', 'scene dande');
    scene.append(Object.assign(img(J('bg_dande')), { className: 'bg' }));
    const stem = img(A('dande_stem')); stem.className = 'dande-stem';
    const stem2 = img(A('dande_stem')); stem2.className = 'dande-stem small';
    const head = el('div', 'dande-head'); const hi = img(A('dande_head_0')); head.append(hi);
    const flower = el('div', 'dande-flower'); const fi = img(A('dande_flower_0')); flower.append(fi);
    scene.append(stem2, flower, stem, head); root.append(scene);
    [A('dande_head_1'), A('dande_flower_1'), A('dande_seed')].forEach(img);
    let last = 0, faceT = null;
    scene.addEventListener('pointerdown', (ev) => {
      const r = head.getBoundingClientRect();
      if (Math.hypot(ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2)) > r.width * 0.55) return;
      const now = performance.now();
      if (now - last > 110) Sound.play('fluff');
      last = now;
      hi.src = A('dande_head_1'); fi.src = A('dande_flower_1');
      squash(head, 1); flower.animate([{ transform: 'translate(-50%,-50%) translateY(0)' }, { transform: 'translate(-50%,-50%) translateY(-8%)' }, { transform: 'translate(-50%,-50%) translateY(0)' }], { duration: 300 });
      clearTimeout(faceT); faceT = setTimeout(() => { hi.src = A('dande_head_0'); fi.src = A('dande_flower_0'); }, 650);
      const p = pct(ev, scene);
      const sd = el('div', 'seed'); sd.append(img(A('dande_seed')));
      const sx = p.x, sy = p.y;
      sd.style.left = sx + '%'; sd.style.top = sy + '%';
      scene.append(sd);
      const ex = sx + rand(-35, 35), dur = rand(2600, 3800);
      sd.animate([
        { left: sx + '%', top: sy + '%', transform: 'translate(-50%,-50%) scale(.4) rotate(0deg)' },
        { transform: 'translate(-50%,-50%) scale(1) rotate(-14deg)', offset: .18 },
        { transform: 'translate(-50%,-50%) scale(1) rotate(14deg)', offset: .55 },
        { left: ex + '%', top: '-18%', transform: 'translate(-50%,-50%) scale(.9) rotate(-8deg)' },
      ], { duration: dur, easing: 'ease-out', fill: 'forwards' });
      setTimeout(() => sd.remove(), dur + 50);
      const f = el('div', 'fuwa', 'ふわ');
      f.style.left = (sx + rand(8, 16)) + '%'; f.style.top = (sy + 4) + '%';
      scene.append(f); setTimeout(() => f.remove(), 1700);
    });
    this.cleanup = () => clearTimeout(faceT);
  },
  unmount() { this.cleanup && this.cleanup(); },
};

// ================= 画面の切り替え =================
const ORDER = ['vehicle', 'fruit', 'ball', 'dandelion'];
let current = null;
let favs = store.get('favs', []);

function show(name) {
  if (current) SCENES[current].unmount();
  const stage = $('#stage'); stage.innerHTML = '';
  current = name;
  SCENES[name].mount(stage);
  Stats.start(name);
  Sound.bgmPlay(name);
  $('#btn-fav').classList.toggle('on', favs.includes(name));
  $('#btn-fav').textContent = favs.includes(name) ? '♥' : '♡';
  store.set('last', name);
}

let started = false;
$('#title').addEventListener('pointerdown', () => {
  Sound.init();
  if (!started) { started = true; Sound.play('start'); }
}, true);
$('#btn-play').addEventListener('click', () => {
  Sound.play('tap');
  $('#title').classList.add('hidden'); $('#play').classList.remove('hidden');
  show(store.get('last', 'vehicle'));
});
$('#play').addEventListener('pointerdown', () => Sound.init(), true);

$('#btn-home').addEventListener('click', () => {
  Sound.play('tap');
  if (current) SCENES[current].unmount();
  current = null; Sound.bgmStop(); Stats.stop();
  $('#play').classList.add('hidden'); $('#title').classList.remove('hidden');
});
$('#btn-change').addEventListener('click', () => {
  const others = ORDER.filter(n => n !== current);
  Sound.play('change');
  show(others[Math.floor(Math.random() * others.length)]);
});
// えらぶ：1ページ9個。遊びが増えたら左右のボタンでページを送る
let pickPage = 0;
function drawPicker(move = 0) {
  const pages = Math.ceil(ORDER.length / 9);
  pickPage = (pickPage + move + pages) % pages;
  const grid = $('#picker-grid'); grid.innerHTML = '';
  ORDER.slice(pickPage * 9, pickPage * 9 + 9).forEach(n => {
    const b = el('button', favs.includes(n) ? 'fav' : ''); b.append(img(SCENES[n].thumb));
    b.addEventListener('click', () => { Sound.play('tap'); $('#picker').classList.add('hidden'); show(n); });
    grid.append(b);
  });
  $('#picker-nav').classList.toggle('hidden', pages < 2);
  $('#picker-page').textContent = `${pickPage + 1} / ${pages}`;
}
$('#btn-pick').addEventListener('click', () => {
  Sound.play('tap');
  pickPage = Math.floor(Math.max(0, ORDER.indexOf(current)) / 9);   // 今の遊びがあるページから開く
  drawPicker();
  $('#picker').classList.remove('hidden');
});
$('#picker-prev').addEventListener('click', () => { Sound.play('tap'); drawPicker(-1); });
$('#picker-next').addEventListener('click', () => { Sound.play('tap'); drawPicker(1); });
$('#btn-fav').addEventListener('click', () => {
  Sound.play('tap');
  favs = favs.includes(current) ? favs.filter(n => n !== current) : [...favs, current];
  store.set('favs', favs);
  $('#btn-fav').classList.toggle('on', favs.includes(current));
  $('#btn-fav').textContent = favs.includes(current) ? '♥' : '♡';
});
$('#btn-settings').addEventListener('click', () => { Sound.play('tap'); $('#settings').classList.remove('hidden'); });
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => {
  Sound.play('tap'); b.closest('.modal').classList.add('hidden');
}));
// 曲は最初は止める（遊び中は、触った音がよく聞こえるように）
$('#opt-bgm').checked = store.get('bgm', false); Sound.setBgm($('#opt-bgm').checked);
$('#opt-se').checked = store.get('se', true); Sound.setSe($('#opt-se').checked);
$('#opt-bgm').addEventListener('change', e => { Sound.setBgm(e.target.checked); store.set('bgm', e.target.checked); });
$('#opt-se').addEventListener('change', e => { Sound.setSe(e.target.checked); store.set('se', e.target.checked); });

// 画面を長押し・ダブルタップで拡大させない
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('dblclick', e => e.preventDefault());
