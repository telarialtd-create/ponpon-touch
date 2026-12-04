// ぽんぽんタッチ 第3弾：ふみきり・くるまぬりぬり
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

ORDER.push('crossing', 'paintcar');
