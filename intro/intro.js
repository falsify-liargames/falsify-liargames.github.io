// 게임 시작 전 만화 인트로. index.html 의 <head> 맨 앞에서 불러온다 (tools/add_intro.py).
(function () {
  var RealAC = window.AudioContext || window.webkitAudioContext;
  var active = true, gameAudio = [];

  // 인트로가 끝날 때까지 게임(Unity) 소리는 멈춰 둔다
  if (RealAC) {
    window.AudioContext = window.webkitAudioContext = class extends RealAC {
      constructor(o) {
        super(o);
        if (active) { gameAudio.push(this); this.suspend(); this.resume = function () { return Promise.resolve(); }; }
      }
    };
  }

  var SCENES = [
    { t: 5.5, de: "Die Wahrheit ruft euch!", ko: "진리께서 너희를 부르신다!", pitch: 0.8, zoom: [1.00, 1.10] },
    { t: 5.0, de: "Ich bin auserwählt!", ko: "내가 선택받았어!", pitch: 1.6, zoom: [1.10, 1.00] },
    { t: 5.0, drone: true, zoom: [1.00, 1.30] },
    { t: 5.0, bell: true, hush: true, de: "Wir sind gerettet!", ko: "우리는 구원받았다!", pitch: 1.3, zoom: [1.08, 1.00] },
    { t: 4.0, stab: true, zoom: [1.02, 1.16] },
    { t: 4.0, zoom: [1.20, 1.05] },
    { t: 7.0, close: true, zoom: [1.00, 1.12] }
  ];

  var css = "#intro{position:fixed;inset:0;z-index:99999;background:#000;color:#fff;font-family:'Malgun Gothic',sans-serif;overflow:hidden;cursor:pointer;user-select:none}" +
    "#intro .box{position:absolute;left:50%;top:50%;width:min(100vw,177.78vh);height:min(56.25vw,100vh);transform:translate(-50%,-50%);overflow:hidden}" +
    "#intro img{position:absolute;width:100%;height:100%;object-fit:cover;opacity:0}" +
    "#intro .sub{position:absolute;left:0;right:0;bottom:6%;text-align:center;font-size:min(3.2vw,5.6vh);text-shadow:0 0 6px #000,0 0 3px #000;transition:opacity .4s;opacity:0}" +
    "#intro .sub small{display:block;font-size:.65em;color:#ddd}" +
    "#intro .lid{position:absolute;left:0;right:0;height:0;background:#000;transition:height 1.4s ease-in-out}" +
    "#intro .start{position:absolute;left:0;right:0;top:46%;text-align:center;font-size:min(3vw,5vh)}" +
    "#intro .skip{position:absolute;right:18px;top:14px;background:rgba(0,0,0,.55);color:#fff;border:1px solid #888;border-radius:6px;padding:7px 14px;font-size:14px;cursor:pointer}";

  var root, box, imgs = [], sub, lidT, lidB, ac, master, music, timers = [], started = false;

  function later(sec, fn) { timers.push(setTimeout(fn, sec * 1000)); }

  function tone(freq, start, dur, vol, type, endFreq) {
    var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + start;
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (type === "sawtooth" ? dur * 0.9 : 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function bell(at) { [1318, 1976, 2637, 3520].forEach(function (f, i) { tone(f, at, 2.2 - i * 0.35, 0.22 / (i + 1)); tone(f * 1.01, at + 0.22, 1.6, 0.14 / (i + 1)); }); }
  function drone() { [55, 58, 82, 110].forEach(function (f) { tone(f, 0, 5, 0.18, "sawtooth", f * 2); }); }
  function stab() { tone(1800, 1.6, 0.18, 0.3, "square", 200); tone(120, 1.75, 0.6, 0.6, "sine", 40); }

  function say(text, pitch) {
    var v = window.speechSynthesis && speechSynthesis.getVoices().filter(function (x) { return /^de/i.test(x.lang); })[0];
    if (!v) {                            // 독일어 음성이 없는 브라우저에서는 쥐 울음소리로 대신한다
      for (var i = 0; i < 5; i++) tone(700 * pitch + (i % 2) * 250, i * 0.16, 0.11, 0.12, "triangle", 500 * pitch);
      return;
    }
    var u = new SpeechSynthesisUtterance(text);
    u.voice = v; u.lang = v.lang; u.pitch = pitch; u.rate = 0.95;
    speechSynthesis.speak(u);
  }

  function fadeMusic(to, sec) {
    if (!music) return;
    var from = music.volume, n = 0, steps = Math.max(1, Math.round(sec * 20));
    var id = setInterval(function () {
      music.volume = Math.max(0, Math.min(1, from + (to - from) * (++n / steps)));
      if (n >= steps) clearInterval(id);
    }, 50);
    timers.push(id);
  }

  function show(i) {
    if (i >= SCENES.length) return finish();
    var s = SCENES[i], img = imgs[i];
    img.style.transform = "scale(" + s.zoom[0] + ")";
    img.style.transition = "none"; img.offsetWidth;
    img.style.transition = "opacity .7s, transform " + (s.t + 0.8) + "s linear";
    img.style.opacity = 1; img.style.transform = "scale(" + s.zoom[1] + ")";
    if (i > 0) later(0.8, function () { imgs[i - 1].style.opacity = 0; });
    sub.style.opacity = 0;
    if (s.de) later(0.9, function () { sub.innerHTML = s.de + "<small>" + s.ko + "</small>"; sub.style.opacity = 1; say(s.de, s.pitch); });
    if (s.drone) { drone(); fadeMusic(1, 4); }
    if (s.hush) fadeMusic(0, 0.2);
    if (s.bell) bell(0.1);
    if (s.stab) stab();
    if (s.close) {                       // 눈이 감겼다 떠졌다 감기고, 딸랑
      img.style.filter = "blur(4px) brightness(.8)";
      later(1.5, function () { lidT.style.height = lidB.style.height = "34%"; });
      later(2.9, function () { lidT.style.height = lidB.style.height = "14%"; });
      later(4.0, function () { lidT.style.height = lidB.style.height = "50.5%"; });
      later(5.2, function () { bell(0); });
    }
    later(s.t, function () { show(i + 1); });
  }

  function start() {
    if (started) return;
    started = true;
    root.querySelector(".start").remove();
    ac = new RealAC(); master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination);
    music = new Audio("intro/music.mp3"); music.loop = true; music.volume = 0.35; music.play().catch(function () {});
    show(0);
  }

  function block(e) {                    // 인트로 중에는 키 입력이 게임에 가지 않게 한다
    e.stopImmediatePropagation();
    if (e.type !== "keydown") return;
    if (e.key === "Escape") finish(); else if (e.key === "Enter" || e.key === " ") start();
  }

  function finish() {
    if (!active) return;
    active = false;
    timers.forEach(clearTimeout);
    if (window.speechSynthesis) speechSynthesis.cancel();
    if (music) music.pause();
    if (ac) ac.close();
    ["keydown", "keyup", "keypress"].forEach(function (n) { window.removeEventListener(n, block, true); });
    gameAudio.forEach(function (c) { delete c.resume; c.resume(); });
    root.remove();
    var c = document.querySelector("#unity-canvas");
    if (c) c.focus();
  }

  ["keydown", "keyup", "keypress"].forEach(function (n) { window.addEventListener(n, block, true); });

  function build() {
    var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    root = document.createElement("div"); root.id = "intro";
    root.innerHTML = "<div class='box'></div><div class='start'>▶ 클릭해서 시작</div><button class='skip'>건너뛰기 ▸▸</button>";
    box = root.querySelector(".box");
    SCENES.forEach(function (_, i) { var im = new Image(); im.src = "intro/" + (i + 1) + ".jpg"; box.appendChild(im); imgs.push(im); });
    lidT = document.createElement("div"); lidT.className = "lid"; lidT.style.top = 0;
    lidB = document.createElement("div"); lidB.className = "lid"; lidB.style.bottom = 0;
    sub = document.createElement("div"); sub.className = "sub";
    box.appendChild(lidT); box.appendChild(lidB); box.appendChild(sub);
    root.addEventListener("click", start);
    root.querySelector(".skip").addEventListener("click", function (e) { e.stopPropagation(); finish(); });
    document.body.appendChild(root);
    if (window.speechSynthesis) speechSynthesis.getVoices();
  }
  if (document.body) build(); else document.addEventListener("DOMContentLoaded", build);
})();
