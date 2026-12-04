// ぽんぽんタッチ：効果音とBGMをすべて Web Audio で合成する（外部の音源ファイルは使わない）
const Sound = (() => {
  let ctx = null, master = null, seBus = null, bgmBus = null;
  let bgmOn = true, seOn = true;
  let bgmTimer = null, bgmStep = 0, bgmNext = 0, bgmSong = null;
  let siren = null;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    // 連打で音が重なっても割れないよう、出口で大きさを抑える（12/5：6回連打で割れたため）
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -9; limiter.knee.value = 6; limiter.ratio.value = 14; limiter.attack.value = 0.002; limiter.release.value = 0.18;
    limiter.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = 0.85; master.connect(limiter);
    seBus = ctx.createGain(); seBus.gain.value = 0.8; seBus.connect(master);
    bgmBus = ctx.createGain(); bgmBus.gain.value = 0.22; bgmBus.connect(master);
    Object.values(SAMPLE).forEach(loadSample);          // 効果音の素材を先に全部読み込む（全部で数百KB）
  }

  const now = () => ctx.currentTime;

  // 音を1つ鳴らす基本部品（周波数の変化と音量の包絡つき）
  function tone({ type = 'sine', f0, f1 = f0, t = 0, dur = 0.2, vol = 0.4, attack = 0.005, bus = seBus, curve = 'exp' }) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    const s = now() + t;
    o.type = type;
    o.frequency.setValueAtTime(f0, s);
    if (f1 !== f0) {
      if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(f1, s + dur);
      else o.frequency.linearRampToValueAtTime(f1, s + dur);
    }
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(vol, s + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    o.connect(g); g.connect(bus);
    o.start(s); o.stop(s + dur + 0.05);
    return o;
  }

  function noise({ t = 0, dur = 0.2, vol = 0.3, freq = 1200, q = 1, freq1 = freq }) {
    const len = Math.ceil(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q;
    const s = now() + t;
    bp.frequency.setValueAtTime(freq, s);
    bp.frequency.exponentialRampToValueAtTime(freq1, s + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, s);
    g.gain.exponentialRampToValueAtTime(vol, s + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    src.connect(bp); bp.connect(g); g.connect(seBus);
    src.start(s); src.stop(s + dur + 0.05);
  }

  // 高さを決まった点どおりに動かす澄んだ音。倍音を少しだけ重ねて、やわらかい木のおもちゃのような音にする
  function glide(pts, { t = 0, vol = 0.4, decay = 0.05, harm = [1, .35, .2, .12, .07, .04] } = {}) {
    const end = pts[pts.length - 1][0];
    harm.map((h, i) => [i + 1, vol * h]).forEach(([k, v]) => {
      if (!v) return;
      const o = ctx.createOscillator(), g = ctx.createGain(), s0 = now() + t;
      o.type = 'sine';
      o.frequency.setValueAtTime(pts[0][1] * k, s0);
      pts.slice(1).forEach(([pt, f]) => o.frequency.exponentialRampToValueAtTime(f * k, s0 + pt));
      g.gain.setValueAtTime(0.0001, s0); g.gain.exponentialRampToValueAtTime(v, s0 + 0.006);
      g.gain.setValueAtTime(v, s0 + Math.max(0.01, end - decay * 0.3)); g.gain.exponentialRampToValueAtTime(0.0001, s0 + end + decay);
      o.connect(g); g.connect(seBus); o.start(s0); o.stop(s0 + end + decay + 0.05);
    });
  }
  // 「ぽよよん」：短い粒が3つ続き、粒ごとに高さが少し下がる
  function boing(k = 1, t = 0, vol = 0.42) {
    [[0, 560, 420, 1], [0.075, 600, 440, 0.75], [0.15, 520, 390, 0.5]].forEach(([d, f0, f1, a]) =>
      glide([[0, f0 * k], [0.06, f1 * k]], { t: t + d, vol: vol * a, decay: 0.03 }));
  }
  // ほめるときのきらきら：高い澄んだ音が少しずつずれて重なる
  function sparkle(t = 0, n = 14, vol = 0.12) {   // きらきらが密に重なり、下で和音が鳴りつづける（約1秒）
    const fs = [1319, 1568, 1760, 2093, 2349, 2637, 3136, 3520];
    for (let i = 0; i < n; i++) {
      const f = fs[Math.floor(Math.random() * fs.length)], d = t + i * 0.045 + Math.random() * 0.02;
      tone({ type: 'sine', f0: f, t: d, dur: 0.55, vol, attack: 0.003 });
      tone({ type: 'sine', f0: f * 2.01, t: d, dur: 0.25, vol: vol * 0.3, attack: 0.003 });
    }
    [523, 659, 784, 1047].forEach(f => tone({ type: 'triangle', f0: f, t, dur: 1.0, vol: 0.07, attack: 0.03 }));
  }

  // 高さが動く澄んだ音（もう1つの形）：pts＝[[秒, Hz], …] の折れ線で高さを動かす。harm＝2倍音の強さ（少し混ぜると丸く豊かになる）
  function slide({ pts, vol = 0.4, t = 0, type = 'sine', harm = 0.25, attack = 0.006, release = 0.05, bus = seBus }) {
    const s0 = now() + t, end = s0 + pts[pts.length - 1][0];
    [[1, 1], [2, harm]].forEach(([mul, g0]) => {
      if (!g0) return;
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = mul === 1 ? type : 'sine';
      pts.forEach(([pt, f], k) => { const at = s0 + pt; if (k === 0) o.frequency.setValueAtTime(f * mul, at); else o.frequency.exponentialRampToValueAtTime(f * mul, at); });
      g.gain.setValueAtTime(0.0001, s0); g.gain.exponentialRampToValueAtTime(vol * g0, s0 + attack);
      g.gain.setValueAtTime(vol * g0, Math.max(s0 + attack, end - release)); g.gain.exponentialRampToValueAtTime(0.0001, end);
      o.connect(g); g.connect(bus); o.start(s0); o.stop(end + 0.03);
    });
  }

  // ---- 効果音 ----
  const se = {
    // ぽよん：いちばんよく鳴る、触った・出てきた・着地した音
    poyon(p = 1) { slide({ pts: [[0, 240 * p], [0.04, 300 * p], [0.11, 700 * p], [0.17, 320 * p]], vol: 0.75, harm: 0.35, release: 0.04 }); },
    // ぴょっ：木の実を触った
    pyo(p = 1) { slide({ pts: [[0, 860 * p], [0.035, 420 * p], [0.1, 1250 * p], [0.15, 1220 * p]], vol: 0.42, harm: 0.3 }); },
    // ぽわわん：たんぽぽ（0.35秒・階段のように上がる）
    fuwan(p = 1) { slide({ pts: [[0, 280 * p], [0.05, 300 * p], [0.07, 500 * p], [0.13, 520 * p], [0.15, 730 * p], [0.21, 760 * p], [0.23, 1100 * p], [0.28, 900 * p], [0.38, 1200 * p]], vol: 0.8, harm: 0.15, release: 0.1 }); },
    // ぬりっ：ぬりぬり（0.4秒・いったん下がって上がる）
    nuri(p = 1) { slide({ pts: [[0, 620 * p], [0.08, 470 * p], [0.18, 480 * p], [0.28, 710 * p], [0.34, 920 * p], [0.44, 1050 * p]], vol: 0.42, harm: 0.4, type: 'triangle', release: 0.08 }); },
    // ぷりっ：トイレ（0.27秒・高さが上下にゆれる）
    puri(p = 1) { slide({ pts: [[0, 170 * p], [0.05, 560 * p], [0.1, 410 * p], [0.15, 600 * p], [0.2, 410 * p], [0.29, 620 * p]], vol: 0.5, harm: 0.4, type: 'triangle', release: 0.06 }); },
    // ふわ〜ん：まるが出る（0.5秒・低い所から高く上がる）
    rise(p = 1) { slide({ pts: [[0, 240 * p], [0.2, 320 * p], [0.32, 450 * p], [0.42, 780 * p], [0.54, 2000 * p]], vol: 0.45, harm: 0.25, release: 0.1 }); },
    // ひゅるん：まるが消える（0.6秒・高い所から下がる）
    fall(p = 1) { slide({ pts: [[0, 2300 * p], [0.12, 1550 * p], [0.3, 1100 * p], [0.62, 690 * p]], vol: 0.4, harm: 0.15, release: 0.15 }); },
    // 切りかえ：遊びが変わる・はじめる（0.6秒・低い所から高くすうっと上がる）
    sweep() { slide({ pts: [[0, 340], [0.15, 540], [0.3, 900], [0.42, 1350], [0.52, 2400], [0.6, 3200]], vol: 0.3, harm: 0.25, release: 0.1 }); },
    // えらぶを開く：短い2つの音
    menu() { slide({ pts: [[0, 1250], [0.08, 800]], vol: 0.25 }); slide({ pts: [[0, 2000], [0.07, 1350]], vol: 0.22, t: 0.1 }); },
    // えらんだ：短く上がる音
    pick() { slide({ pts: [[0, 1350], [0.06, 1650], [0.12, 2600], [0.17, 4000]], vol: 0.45, harm: 0.15 }); },

    // 起動時：キラキラした4音のチャイム
    start() {
      [523, 659, 784, 1047, 1319].forEach((f, i) => {
        tone({ type: 'triangle', f0: f, t: i * 0.09, dur: 0.5, vol: 0.3 });
        tone({ type: 'sine', f0: f * 2, t: i * 0.09, dur: 0.3, vol: 0.08 });
      });
    },
    // ボタン：「ピコッ」（12/5 から pick に置きかえ・下の tapOld は予備）
    tapOld() {
      tone({ type: 'sine', f0: 880, f1: 1500, dur: 0.09, vol: 0.35 });
      tone({ type: 'triangle', f0: 1760, t: 0.07, dur: 0.12, vol: 0.15 });
    },
    // 遊びの切り替え：上がっていくキラキラ
    change() {
      [659, 784, 988, 1175, 1568].forEach((f, i) => tone({ type: 'triangle', f0: f, t: i * 0.05, dur: 0.25, vol: 0.22 }));
      noise({ t: 0, dur: 0.35, vol: 0.06, freq: 4000, freq1: 9000, q: 2 });
    },
    // 車：「ブーン」
    vroom() {
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
      const lp = ctx.createBiquadFilter(), g = ctx.createGain();
      const s = now();
      o1.type = 'sawtooth'; o2.type = 'square';
      o1.frequency.setValueAtTime(70, s); o1.frequency.exponentialRampToValueAtTime(150, s + 0.9); o1.frequency.exponentialRampToValueAtTime(120, s + 1.6);
      o2.frequency.setValueAtTime(72, s); o2.frequency.exponentialRampToValueAtTime(152, s + 0.9); o2.frequency.exponentialRampToValueAtTime(121, s + 1.6);
      lp.type = 'lowpass'; lp.frequency.value = 700;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.25, s + 0.1);
      g.gain.setValueAtTime(0.25, s + 1.1);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 1.8);
      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(seBus);
      o1.start(s); o2.start(s); o1.stop(s + 1.9); o2.stop(s + 1.9);
    },
    // 木の実が落ちる：「ヒュ〜…ポン」
    drop() {   // 木の実を触る：「ぴょっ」（少し下がってから一気に上がる）
      const k = 0.96 + Math.random() * 0.08;
      glide([[0, 470 * k], [0.02, 410 * k], [0.05, 520 * k], [0.08, 1250 * k], [0.12, 1250 * k]], { vol: 0.36, decay: 0.05 });
    },
    // まるが出る：「ぽよん」（色ごとに高さを変える）
    pop(pitch = 1) {   // まるが出る：「ぽよよん」（色ごとに高さを変える）
      boing(pitch * (0.97 + Math.random() * 0.06));
    },
    // まるが消える：「パッ」
    burst(pitch = 1) {   // まるが消える：「ぽっ」と上がって、きらっ
      const k = pitch * (0.97 + Math.random() * 0.06);
      glide([[0, 640 * k], [0.06, 1100 * k], [0.1, 1250 * k]], { vol: 0.3, decay: 0.05 });
      tone({ type: 'sine', f0: 2600 * k, t: 0.05, dur: 0.14, vol: 0.06 });
    },
    // 綿毛：「ふわ〜」
    fluff() {   // 綿毛：「ぽわわん」と階段のように上がる
      const k = 0.96 + Math.random() * 0.08;
      glide([[0, 280 * k], [0.02, 300 * k], [0.04, 500 * k], [0.08, 500 * k], [0.1, 640 * k], [0.13, 730 * k], [0.16, 920 * k], [0.19, 1100 * k], [0.21, 1100 * k]], { vol: 0.42, decay: 0.08 });
    },
    // 食べ物が出る：「ぽわん」
    appear() {   // 食べ物が出る・実が生える：「ぽよよん」
      boing(0.96 + Math.random() * 0.08);
    },
    // もぐもぐ：短い「ぽこぽこ」
    chew() {   // もぐもぐ：短く「ぽっ」と上がる
      glide([[0, 640], [0.05, 700], [0.1, 780]], { vol: 0.3, decay: 0.04 });
    },
    // ぬりぬり：「べちゃっ」
    splat() {
      noise({ dur: 0.18, vol: 0.3, freq: 600, freq1: 250, q: 0.8 });
      tone({ type: 'sine', f0: 350, f1: 160, dur: 0.15, vol: 0.25 });
    },
    // できたね：ファンファーレ
    fanfare() {   // ほめる：「ぽよん」のあと、きらきらが重なる（約1秒）
      glide([[0, 520], [0.05, 780], [0.12, 1040]], { vol: 0.3, decay: 0.08 });
      sparkle(0.08, 8, 0.15);
    },
    // たまご：「こん」
    knock() { tone({ type: 'sine', f0: 900, f1: 600, dur: 0.08, vol: 0.4 }); noise({ dur: 0.05, vol: 0.2, freq: 3000, q: 2 }); },
    // たまご：「かぱっ」
    crack() { noise({ dur: 0.12, vol: 0.3, freq: 2500, freq1: 1200, q: 1 }); tone({ type: 'sine', f0: 700, f1: 300, t: 0.08, dur: 0.15, vol: 0.2 }); },
    // 焼ける：「じゅ〜」
    sizzle() { noise({ dur: 1.6, vol: 0.18, freq: 5000, freq1: 3500, q: 0.6 }); },
    // でんわ：数字ボタン「ピッ」
    dial(i = 0) {
      const lo = [941, 697, 697, 697, 770, 770, 770, 852, 852, 852, 941, 941][i], hi = [1336, 1209, 1336, 1477, 1209, 1336, 1477, 1209, 1336, 1477, 1209, 1477][i];
      tone({ type: 'sine', f0: lo, dur: 0.15, vol: 0.2 }); tone({ type: 'sine', f0: hi, dur: 0.15, vol: 0.2 });
    },
    // でんわ：かけたとき「プルルル」
    ring() {   // 呼び出し音：400Hz の澄んだ音を1秒ずつ2回（よく聞く電話の呼び出しの形）
      [0, 2].forEach(t => { tone({ type: 'sine', f0: 400, t, dur: 1.0, vol: 0.2, attack: 0.02 }); tone({ type: 'sine', f0: 800, t, dur: 1.0, vol: 0.04, attack: 0.02 }); });
    },
    // でんわ：切れたとき「ツー、ツー」
    hangup() { [0, 0.5, 1.0].forEach(t => tone({ type: 'sine', f0: 480, t, dur: 0.3, vol: 0.18, attack: 0.01 })); },
    // うんちが出る：「ぽとん」
    plop() { tone({ type: 'sine', f0: 600, f1: 200, dur: 0.15, vol: 0.35 }); tone({ type: 'sine', f0: 300, f1: 450, t: 0.15, dur: 0.1, vol: 0.2 }); },
    // おなら：「ぷぅ」
    fart() {
      const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter(), s = now();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(110, s); o.frequency.linearRampToValueAtTime(70, s + 0.5);
      lp.type = 'lowpass'; lp.frequency.value = 500;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.35, s + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.55);
      o.connect(lp); lp.connect(g); g.connect(seBus); o.start(s); o.stop(s + 0.6);
    },
    // ふみきり：「カン」（hi で高さを替えて交互に鳴らす）
    kan(hi = 0) {
      const f = hi ? 760 : 700;
      tone({ type: 'triangle', f0: f, dur: 0.32, vol: 0.2 }); tone({ type: 'sine', f0: f * 2.4, dur: 0.14, vol: 0.05 });
    },
    // 電車が通る：「がたんごとん」を約3.4秒
    train() {
      for (let k = 0; k < 8; k++) {
        noise({ t: k * 0.42, dur: 0.11, vol: 0.3, freq: 220, freq1: 140, q: 0.9 });
        noise({ t: k * 0.42 + 0.13, dur: 0.11, vol: 0.22, freq: 180, freq1: 120, q: 0.9 });
      }
      noise({ dur: 3.4, vol: 0.05, freq: 900, freq1: 600, q: 0.5 });
    },
    // 電車の汽笛：「ぷぁーん」
    horn() { [440, 554].forEach(f => tone({ type: 'triangle', f0: f, f1: f * 0.98, dur: 0.5, vol: 0.2, attack: 0.03 })); },
    // 跳ぶ：「ぽいーん」
    boing(p = 1) { tone({ type: 'sine', f0: 260 * p, f1: 620 * p, dur: 0.2, vol: 0.35 }); tone({ type: 'sine', f0: 620 * p, f1: 420 * p, t: 0.2, dur: 0.18, vol: 0.2 }); },
    // 星：鈴の音（番号が進むほど高い・ドレミソラの音階）
    chime(n = 0) {
      const f = [523, 587, 659, 784, 880, 1047, 1175, 1319][n % 8];
      tone({ type: 'sine', f0: f, dur: 0.7, vol: 0.3, attack: 0.003 }); tone({ type: 'sine', f0: f * 2.01, dur: 0.35, vol: 0.1, attack: 0.003 }); tone({ type: 'triangle', f0: f * 3, dur: 0.12, vol: 0.05 });
    },
    // 流れ星：「しゅーん、きらきら」
    whoosh() {
      noise({ dur: 0.9, vol: 0.12, freq: 6000, freq1: 1500, q: 1.2 });
      [1568, 1760, 2093, 2349, 2637].forEach((f, i) => tone({ type: 'sine', f0: f, t: 0.5 + i * 0.09, dur: 0.4, vol: 0.14 }));
    },
    // たいこ：「どん」
    drum() { tone({ type: 'sine', f0: 170, f1: 55, dur: 0.28, vol: 0.6 }); noise({ dur: 0.06, vol: 0.25, freq: 900, q: 0.7 }); },
    // すず：「しゃんしゃん」
    bell() { [0, 0.13].forEach(t => { noise({ t, dur: 0.11, vol: 0.2, freq: 7500, freq1: 6000, q: 2 }); [3100, 4200, 5300].forEach(f => tone({ type: 'sine', f0: f, t, dur: 0.16, vol: 0.06 })); }); },
    // タンバリン：「たんたん」
    tamb() { [0, 0.15].forEach(t => { tone({ type: 'triangle', f0: 320, f1: 200, t, dur: 0.08, vol: 0.3 }); noise({ t, dur: 0.14, vol: 0.16, freq: 6500, q: 1.5 }); }); },
    // はたらく車：「ういーん、がしゃん」
    work() { tone({ type: 'sawtooth', f0: 180, f1: 320, dur: 0.3, vol: 0.12 }); noise({ t: 0.3, dur: 0.14, vol: 0.3, freq: 700, freq1: 300, q: 0.8 }); tone({ type: 'sine', f0: 140, f1: 70, t: 0.3, dur: 0.15, vol: 0.3 }); },
    // 窓をふく：「きゅっ」
    kyu(p = 1) { tone({ type: 'sine', f0: 900 * p, f1: 1500 * p, dur: 0.1, vol: 0.18 }); },
    // しげみが揺れる：「がさっ」
    rustle() { noise({ dur: 0.25, vol: 0.22, freq: 3200, freq1: 1500, q: 0.8 }); },
    tap() { se.pick(); },
    // 実が地面に着く：「ぽよん」
    // 実が地面に着く：「ぽすっ」（予備）
    land() {   // 実が地面に着く：低めの「ぽよよん」
      boing(0.62 + Math.random() * 0.06, 0, 0.45);
    },
    // すっぱい：「ぷるぷる」（素材が無いときの代わり）
    sour() {   // すっぱい：「ぷるるっ」と細かくふるえて下がる
      glide([[0, 700], [0.03, 560], [0.06, 690], [0.09, 540], [0.12, 660], [0.18, 420]], { vol: 0.3, decay: 0.06 });
    },
    // トイレを流す：「ジャー」
    flush() { noise({ dur: 2.2, vol: 0.25, freq: 900, freq1: 300, q: 0.5 }); noise({ t: 0.2, dur: 1.8, vol: 0.12, freq: 3000, freq1: 1500, q: 1 }); },
  };

  // ---- 効果音の素材（assets/sfx/*.mp4） ----
  // 名前→素材。素材が読み込めていない間や、鳴らせないときは、下の合成音で代わりに鳴らす
  const SAMPLE = { sizzle: 'sizzle', crack: 'egg_crack', train: 'train_pass', rustle: 'rustle', splash: 'water_splash', clap: 'clap' };   // 本物っぽさが要る雑音の音だけ素材を使う
  const SCALE = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2];   // おほしさまの星の音階（ド レ ミ ソ ラ ド レ ミ）
  const sampleBuf = {};
  function loadSample(n) {
    if (!(n in sampleBuf)) {
      sampleBuf[n] = null;
      fetch(`assets/sfx/${n}.mp4`).then(r => r.ok ? r.arrayBuffer() : Promise.reject())
        .then(b => new Promise((ok, ng) => ctx.decodeAudioData(b, ok, ng))).then(buf => { sampleBuf[n] = buf; }).catch(() => {});
    }
  }
  function playSample(name, args) {
    const buf = sampleBuf[SAMPLE[name]];
    if (!buf) return false;
    let rate = 0.95 + Math.random() * 0.1;               // 毎回少しだけ高さを変えて、同じ音の繰り返しに聞こえないように
    if ((name === 'pop' || name === 'burst') && args[0]) rate *= 0.85 + (args[0] - 1) * 0.6;   // まるの色ごとの高さ
    if (name === 'chime') rate = SCALE[(args[0] || 0) % SCALE.length] * 0.9;
    if (name === 'boing' && args[0]) rate *= args[0];
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; src.playbackRate.value = rate; g.gain.value = name === 'sizzle' || name === 'train' ? 0.55 : 0.9;
    src.connect(g); g.connect(seBus); src.start(now());
    return true;
  }

  // 遊びの側の音の名前を、上の音につなぐ
  Object.assign(se, {
    appear: (p = 1) => se.poyon(p * (0.96 + Math.random() * 0.08)),     // 食べ物が出る・実が生える
    land: () => se.poyon(0.9 + Math.random() * 0.08),                   // 実が地面に着く
    drop: () => se.pyo(0.96 + Math.random() * 0.08),                    // 木の実を触る
    fluff: () => se.fuwan(0.96 + Math.random() * 0.08),                 // たんぽぽ
    splat: () => se.nuri(0.94 + Math.random() * 0.12),                  // ぬりぬり
    pop: (pitch = 1) => se.rise(0.85 + (pitch - 1) * 0.5),              // まるが出る（色ごとに高さ）
    burst: (pitch = 1) => se.fall(0.85 + (pitch - 1) * 0.5),            // まるが消える
    plop: () => se.puri(0.95 + Math.random() * 0.1),                    // うんちが出る
    change: () => se.sweep(),                                           // 遊びの切りかえ
  });

  // ---- 子どもの声（assets/voice/*.mp4（中身はAAC）を読み込んで鳴らす） ----
  const voiceBuf = {};
  function loadVoice(key) {
    if (!voiceBuf[key]) {
      voiceBuf[key] = fetch(`assets/voice/${key}.mp4`).then(r => r.arrayBuffer())
        .then(b => new Promise((ok, ng) => ctx.decodeAudioData(b, ok, ng))).catch(() => null);
    }
    return voiceBuf[key];
  }
  async function voice(key, delay = 0) {
    const buf = await loadVoice(key);
    if (!buf) return;
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; g.gain.value = 1.2;
    src.connect(g); g.connect(seBus);
    src.start(now() + delay);
  }

  // ---- のりものの走る音（走っている間ずっと低くうなる）。速さ 0〜1 で高さとぶるぶるが変わる ----
  let engine = null;
  function engineStart() {
    engineStop();
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'sawtooth'; o1.frequency.value = 64; o2.frequency.value = 66.5;
    lp.type = 'lowpass'; lp.frequency.value = 480;
    g.gain.setValueAtTime(0.0001, now()); g.gain.exponentialRampToValueAtTime(0.08, now() + 0.5);
    lfo.frequency.value = 11; lg.gain.value = 0.025; lfo.connect(lg); lg.connect(g.gain);
    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(seBus);
    o1.start(); o2.start(); lfo.start();
    engine = { o1, o2, lp, g, lfo };
  }
  function engineSpeed(v) {
    if (!engine) return; const t = now();
    engine.o1.frequency.setTargetAtTime(64 + v * 60, t, 0.3); engine.o2.frequency.setTargetAtTime(66.5 + v * 62, t, 0.3);
    engine.lp.frequency.setTargetAtTime(480 + v * 700, t, 0.3); engine.lfo.frequency.setTargetAtTime(11 + v * 16, t, 0.3);
  }
  function engineStop() {
    if (!engine) return; const e = engine; engine = null; const t = now();
    e.g.gain.cancelScheduledValues(t); e.g.gain.setTargetAtTime(0.0001, t, 0.08); [e.o1, e.o2, e.lfo].forEach(o => o.stop(t + 0.5));
  }
  // ---- 鳴り続ける素材の音（ジュー等）。止めるまでくり返す ----
  const loops = {};
  function loopStart(key, sample, vol = 0.5) {
    loopStop(key);
    const buf = sampleBuf[sample];
    if (!buf) { if (se[key]) se[key](); return; }        // 素材がまだ無いときは合成の音を1回だけ
    const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf; src.loop = true; g.gain.value = vol;
    src.connect(g); g.connect(seBus); src.start(); loops[key] = { src, g };
  }
  function loopStop(key) {
    const l = loops[key]; if (!l) return; delete loops[key]; const t = now();
    l.g.gain.setTargetAtTime(0.0001, t, 0.06); l.src.stop(t + 0.35);
  }

  // ---- サイレン（止めるまで鳴り続ける） ----
  function sirenStart(kind) {
    sirenStop();
    const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
    o.type = kind === 'ambulance' ? 'square' : 'sawtooth';
    lp.type = 'lowpass'; lp.frequency.value = 2200;
    g.gain.value = 0.0001;
    o.connect(lp); lp.connect(g); g.connect(seBus);
    const s = now();
    g.gain.exponentialRampToValueAtTime(kind === 'ambulance' ? 0.09 : 0.11, s + 0.05);
    const f = o.frequency;
    f.setValueAtTime(kind === 'ambulance' ? 960 : 450, s);
    // 30秒ぶんの変化を先に予約し、それ以降はタイマーで継ぎ足す
    let t = s;
    const schedule = (until) => {
      while (t < until) {
        if (kind === 'ambulance') {        // ピーポー：960Hz と 770Hz を 0.65秒ずつ
          f.setValueAtTime(960, t); f.setValueAtTime(770, t + 0.65); t += 1.3;
        } else if (kind === 'police') {    // ウーウー：上がって下がる（速め）
          f.setValueAtTime(500, t); f.linearRampToValueAtTime(1150, t + 1.2); f.linearRampToValueAtTime(500, t + 2.4); t += 2.4;
        } else {                           // 消防車：ゆっくり上がって下がる＋鐘
          f.setValueAtTime(400, t); f.linearRampToValueAtTime(950, t + 2.0); f.linearRampToValueAtTime(400, t + 3.5);
          [0, 0.5, 1.0, 1.5].forEach(d => tone({ type: 'triangle', f0: 1700, t: t - now() + d, dur: 0.35, vol: 0.12 }));
          t += 3.5;
        }
      }
    };
    schedule(s + 8);
    const timer = setInterval(() => schedule(now() + 8), 4000);
    o.start(s);
    siren = { o, g, timer };
  }
  function sirenStop() {
    if (!siren) return;
    clearInterval(siren.timer);
    const s = now();
    siren.g.gain.cancelScheduledValues(s);
    siren.g.gain.setValueAtTime(siren.g.gain.value, s);
    siren.g.gain.exponentialRampToValueAtTime(0.0001, s + 0.15);
    siren.o.stop(s + 0.2);
    siren = null;
  }

  // ---- BGM（オリジナル曲・オルゴール風） ----
  // 音名→周波数。数字はオクターブ。'-' は休符。
  const N = n => {
    if (n === '-') return 0;
    const m = n.match(/^([A-G])(#?)(\d)$/);
    const idx = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0);
    return 440 * Math.pow(2, (idx - 9) / 12 + (+m[3] - 4));
  };
  const songs = {
    // のりもの：元気なマーチ
    vehicle: { bpm: 132, mel: 'C5 E5 G5 E5 F5 A5 G5 - E5 G5 C6 G5 A5 G5 E5 - F5 E5 D5 E5 F5 G5 A5 G5 E5 D5 C5 D5 E5 - C5 -'.split(' '),
               bass: 'C3 G3 F3 C3 C3 G3 F3 G3'.split(' ') },
    // 木の実：ゆったりワルツ風
    fruit: { bpm: 108, mel: 'G4 C5 E5 D5 C5 - A4 C5 F5 E5 D5 - G4 B4 D5 F5 E5 D5 C5 E5 G5 - E5 - F5 E5 D5 C5 D5 - C5 - - -'.split(' '),
             bass: 'C3 F3 G3 C3 F3 G3 C3 C3'.split(' ') },
    // まる：はずむポップ
    ball: { bpm: 144, mel: 'E5 - E5 G5 A5 - G5 E5 D5 - D5 E5 G5 - - - C5 - C5 D5 E5 G5 E5 D5 C5 D5 E5 - D5 - - -'.split(' '),
            bass: 'A2 D3 G2 C3 A2 D3 G2 C3'.split(' ') },
    // たんぽぽ：ふんわり子守唄
    dandelion: { bpm: 92, mel: 'E5 - G5 - A5 G5 E5 - D5 - E5 - G5 - - - E5 - G5 - C6 B5 A5 - G5 - E5 - D5 - - -'.split(' '),
                 bass: 'C3 A2 F2 G2 C3 A2 F2 G2'.split(' ') },
    // あーん：ころころしたスキップ
    feed: { bpm: 126, mel: 'G5 E5 G5 E5 F5 D5 F5 D5 E5 C5 E5 G5 C6 - - - A5 F5 A5 F5 G5 E5 G5 E5 F5 D5 B4 D5 C5 - - -'.split(' '),
            bass: 'C3 G2 C3 F2 F2 C3 G2 C3'.split(' ') },
    // ぬりぬり：のんびりお散歩
    paint: { bpm: 112, mel: 'C5 D5 E5 - G5 - E5 - A5 G5 E5 - D5 - - - C5 D5 E5 - G5 - A5 - G5 E5 D5 - C5 - - -'.split(' '),
             bass: 'C3 A2 F2 G2 C3 A2 G2 C3'.split(' ') },
    // めだまやき：はずむ台所の歌
    egg: { bpm: 138, mel: 'D5 F#5 A5 F#5 B5 A5 F#5 - E5 G5 B5 G5 A5 - - - D5 F#5 A5 B5 A5 F#5 E5 - F#5 E5 C#5 E5 D5 - - -'.split(' '),
           bass: 'D3 G2 A2 D3 D3 G2 A2 D3'.split(' ') },
    // でんわ：ちょこちょこ歩く
    phone: { bpm: 150, mel: 'C5 - C5 E5 G5 - E5 - F5 - F5 A5 G5 - - - E5 - E5 G5 C6 - A5 - G5 F5 E5 D5 C5 - - -'.split(' '),
             bass: 'C3 F2 C3 G2 C3 F2 G2 C3'.split(' ') },
    // ふみきり：とことこ走る
    crossing: { bpm: 140, mel: 'G4 G4 C5 C5 E5 E5 G5 - F5 F5 D5 D5 B4 B4 G4 - G4 G4 C5 C5 E5 G5 C6 - B5 A5 G5 F5 E5 D5 C5 -'.split(' '),
                bass: 'C3 C3 G2 G2 C3 C3 G2 C3'.split(' ') },
    // トイレ：とぼけたおどり
    toilet: { bpm: 120, mel: 'A4 - C5 - E5 D5 C5 - B4 - D5 - F5 E5 D5 - C5 E5 A5 - G5 F5 E5 - D5 - B4 - A4 - - -'.split(' '),
              bass: 'A2 E2 A2 D3 A2 E2 E2 A2'.split(' ') },
  };

  songs.paintcar = songs.paint;
  songs.pyon = songs.ball; songs.hoshi = songs.dandelion;
  songs.hataraku = songs.vehicle;   // がっきは自分で鳴らす遊びなので曲なし
  songs.peek = songs.feed; songs.wipe = songs.dandelion;   // 曲は当面、雰囲気の近い遊びのものを使う

  function bell(f, t, dur, vol) {
    if (!f) return;
    tone({ type: 'sine', f0: f, t, dur, vol, bus: bgmBus, attack: 0.003 });
    tone({ type: 'sine', f0: f * 2.01, t, dur: dur * 0.5, vol: vol * 0.25, bus: bgmBus, attack: 0.003 });
  }

  function bgmTick() {
    const song = songs[bgmSong];
    const step = 60 / song.bpm / 2; // 8分音符
    while (bgmNext < now() + 0.3) {
      const t = bgmNext - now();
      const i = bgmStep % song.mel.length;
      bell(N(song.mel[i]), t, step * 3, 0.35);
      if (i % 4 === 0) {
        const b = song.bass[(i / 4) % song.bass.length];
        tone({ type: 'triangle', f0: N(b), t, dur: step * 3.5, vol: 0.3, bus: bgmBus, attack: 0.01 });
      }
      bgmStep++; bgmNext += step;
    }
  }

  // bgmSong＝今の遊びの曲（BGMオフでも覚えておき、オンに戻したら流す）
  function bgmStart() {
    clearInterval(bgmTimer); bgmTimer = null;
    if (!ctx || !bgmOn || !songs[bgmSong]) return;   // 曲の無い遊びは無音（止まらないように）
    bgmStep = 0; bgmNext = now() + 0.3;
    bgmTimer = setInterval(bgmTick, 80);
  }
  function bgmPlay(name) {
    if (bgmSong === name && bgmTimer) return;
    bgmSong = name;
    bgmStart();
  }
  function bgmStop() { clearInterval(bgmTimer); bgmTimer = null; bgmSong = null; }

  return {
    init,
    play(name, ...a) { if (!ctx || !seOn) return; if (SAMPLE[name] && playSample(name, a)) return; if (se[name]) se[name](...a); },
    sampleNames: () => [...new Set(Object.values(SAMPLE))],
    voice(key, delay) { if (ctx && seOn) voice(key, delay); },
    preload(keys) { if (ctx) keys.forEach(loadVoice); },
    sirenStart(kind) { if (ctx && seOn) sirenStart(kind); },
    sirenStop() { if (ctx) sirenStop(); },
    sirenActive: () => !!siren,
    engineStart() { if (ctx && seOn) engineStart(); }, engineSpeed(v) { if (ctx) engineSpeed(v); }, engineStop() { if (ctx) engineStop(); },
    loopStart(key, sample, vol) { if (ctx && seOn) loopStart(key, sample, vol); }, loopStop(key) { if (ctx) loopStop(key); },
    bgmPlay, bgmStop,
    setBgm(on) { bgmOn = on; bgmStart(); },
    setSe(on) { seOn = on; if (!on) { sirenStop(); engineStop(); Object.keys(loops).forEach(loopStop); } },
    get bgmOn() { return bgmOn; }, get seOn() { return seOn; },
  };
})();
