/* KouSen式：ポイントとイラスト図鑑
   ・ゲームを最後まで終えると 10pt。100pt たまると、まだ持っていないイラストが 1まい もらえる（ランダム）
   ・「結果」画面（#result / #resV）が表示されたとき、またはパズルのクリア時（KSPoints.done() をよぶ）に加算
   ・「やめる」で途中終了したときは加算しない。同じ結果画面の出し直しで重ならないよう、5秒あける
   ・記録はこの端末の中（localStorage）だけに保存し、どこにも送らない
   ・イラストの画像は illust/0001.webp 〜 illust/1000.webp。まだ無い番号は仮の絵を表示する */
(function(){
  'use strict';
  if(window.KSPoints) return;

  var KEY = 'ks-points', PER = 10, NEED = 100, COOL = 5000, TOTAL = 1000;
  var IMG_DIR = 'illust/';
  var BOX_BLACK = '#2A2230';

  /* ---------- 保存 ---------- */
  function fresh(){ return { p:0, got:[], n:0, t:0, seen:0 }; }
  function load(){
    try{
      var o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if(o && typeof o === 'object'){
        var f = fresh();
        f.p = Math.max(0, Number(o.p) || 0);
        f.got = Array.isArray(o.got) ? o.got.filter(function(x){ return x >= 1 && x <= TOTAL; }) : [];
        f.n = Number(o.n) || 0; f.t = Number(o.t) || 0; f.seen = Number(o.seen) || 0;
        return f;
      }
    }catch(e){}
    return fresh();
  }
  function save(o){ try{ localStorage.setItem(KEY, JSON.stringify(o)); }catch(e){} }

  /* ---------- 文字 ---------- */
  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function no4(id){ return ('000' + id).slice(-4); }

  /* ---------- 一覧（ks-illust.js）を必要なときだけ読む ---------- */
  var catWait = null;
  function catalog(){
    if(window.KS_ILLUST) return Promise.resolve(window.KS_ILLUST);
    if(catWait) return catWait;
    catWait = new Promise(function(ok, ng){
      var s = document.createElement('script');
      s.src = 'ks-illust.js';
      s.onload = function(){ window.KS_ILLUST ? ok(window.KS_ILLUST) : ng(); };
      s.onerror = function(){ catWait = null; ng(); };
      document.head.appendChild(s);
    });
    return catWait;
  }
  function info(C, id){
    var a = C.items[id - 1]; if(!a) return null;
    var sub = C.subs[a[3]] || ['', ''];
    return { id:id, name:a[0], yomi:a[1], cat:a[2], catName:C.cats[a[2]].n, sub:sub[0], subYomi:sub[1] };
  }

  /* ---------- 絵（画像が無いときは仮の絵） ---------- */
  var TONES = [
    ['#FFE3EA','#E0607E','#FFF6F8'],   // きせつ
    ['#DDF1E6','#2E9A5E','#F4FBF7'],   // にほんの まち
    ['#E6E4FA','#6B5BD0','#F6F5FF']    // むかしばなし・どうわ
  ];
  var SEASON_MARK = { '春':'🌸', '夏':'🌻', '秋':'🍁', '冬':'⛄' };
  function mark(it){
    if(it.cat === 0) return SEASON_MARK[it.sub] || '🌸';
    if(it.cat === 1) return '🗾';
    return '📖';
  }
  function placeholder(it){
    var t = TONES[it.cat] || TONES[0];
    return '<svg class="ksp-ph" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<rect width="200" height="200" fill="' + t[0] + '"/>' +
      '<circle cx="100" cy="92" r="58" fill="' + t[2] + '"/>' +
      '<path d="M0 160 Q50 138 100 152 T200 146 V200 H0Z" fill="' + t[1] + '" opacity=".22"/>' +
      '<text x="100" y="112" text-anchor="middle" font-size="58">' + mark(it) + '</text>' +
      '<text x="100" y="186" text-anchor="middle" font-size="14" fill="' + t[1] + '" font-family="sans-serif">No.' + no4(it.id) + '</text>' +
      '</svg>';
  }
  /* <div class="ksp-art"> の中に 画像 か 仮の絵 を入れる */
  function art(it, opt){
    addCSS();
    var wrap = document.createElement('div');
    wrap.className = 'ksp-art';
    wrap.innerHTML = placeholder(it);
    // 画像は仮の絵の上に重ねる（DOMの中に置くので、lazy でも正しく読み込まれる）
    var img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    if(opt && opt.lazy) img.loading = 'lazy';
    img.onload = function(){ wrap.classList.add('has-img'); };
    img.onerror = function(){ if(img.parentNode) img.parentNode.removeChild(img); };
    img.src = IMG_DIR + no4(it.id) + '.webp';
    wrap.appendChild(img);
    return wrap;
  }
  /* 名前（漢字にふりがな）。よみ は 全体のひらがな なので、名前に漢字があるときだけ上に小さく出す */
  function nameHTML(it){
    var hasKanji = /[\u4E00-\u9FFF々]/.test(it.name);
    return '<span class="ksp-nm">' + esc(it.name) + '</span>' + (hasKanji ? '<span class="ksp-yomi">' + esc(it.yomi) + '</span>' : '');
  }

  /* ---------- 見た目（このファイルだけで完結させる） ---------- */
  var CSS = [
    '.ksp-toast{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translate(-50%,140%);z-index:2147483000;display:flex;align-items:center;gap:12px;min-width:250px;max-width:calc(100vw - 24px);padding:10px 18px 10px 12px;border-radius:999px;background:#fff;color:#1F2A44;box-shadow:0 4px 0 #183766,0 10px 26px rgba(24,55,102,.25);border:3px solid #274F8E;font-family:var(--font,"Hiragino Maru Gothic ProN","Hiragino Sans",sans-serif);transition:transform .38s cubic-bezier(.2,1.4,.4,1);pointer-events:none}',
    '.ksp-toast.on{transform:translate(-50%,0)}',
    '.ksp-toast .pt{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;width:3.3em;height:3.3em;border-radius:50%;background:#F6C343;color:#5A3B00;font-size:16px;line-height:1;text-align:center;white-space:nowrap;box-shadow:inset 0 -4px 0 rgba(0,0,0,.12)}',
    '.ksp-toast .pt b{display:block;font-weight:400;font-size:1.2em;line-height:1;letter-spacing:-.02em}',
    '.ksp-toast .pt small{display:block;font-size:.65em;line-height:1;margin-top:.15em}',
    '.ksp-toast .tx{display:flex;flex-direction:column;gap:5px;min-width:0;flex:1}',
    '.ksp-toast .tx b{font-weight:400;font-size:.95rem;white-space:nowrap}',
    '.ksp-bar{position:relative;height:12px;border-radius:999px;background:#E6EFF6;overflow:hidden}',
    '.ksp-bar i{position:absolute;inset:0 auto 0 0;width:0;border-radius:inherit;background:linear-gradient(90deg,#F6C343,#F08A24);transition:width .7s ease .25s}',
    '.ksp-modal{position:fixed;inset:0;z-index:2147483001;width:100%;height:100%;max-width:none;max-height:none;margin:0;border:0;display:grid;place-items:center;padding:20px;background:rgba(20,27,40,.62);font-family:var(--font,"Hiragino Maru Gothic ProN","Hiragino Sans",sans-serif);color:#1F2A44}',
    '.ksp-modal::backdrop{background:transparent}',
    '.ksp-card{position:relative;width:min(360px,100%);max-height:calc(100dvh - 40px);overflow:auto;border-radius:26px;background:#FFFBF3;padding:22px 20px 20px;text-align:center;box-shadow:0 8px 0 #B88A2E,0 20px 40px rgba(0,0,0,.35);border:4px solid #E3B64A}',
    '.ksp-card h2{margin:0 0 4px;font-size:1.35rem;font-weight:400;letter-spacing:.04em}',
    '.ksp-card .lead{margin:0 0 12px;color:#5B6782;font-size:.95rem}',
    '.ksp-box{position:relative;width:180px;height:170px;margin:6px auto 14px;border:0;background:none;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent}',
    '.ksp-box:focus,.ksp-card:focus{outline:none}',
    '.ksp-box .body{position:absolute;left:14px;right:14px;bottom:8px;height:96px;border-radius:12px;background:' + BOX_BLACK + ';box-shadow:inset 0 -10px 0 rgba(0,0,0,.25),0 6px 0 #120E16}',
    '.ksp-box .lid{position:absolute;left:6px;right:6px;top:30px;height:40px;border-radius:12px;background:' + BOX_BLACK + ';box-shadow:inset 0 -6px 0 rgba(0,0,0,.25),0 4px 0 #120E16;transform-origin:20% 100%;transition:transform .55s cubic-bezier(.3,1.5,.5,1)}',
    '.ksp-box .lid::before,.ksp-box .body::before{content:"";position:absolute;inset:6px;border-radius:8px;border:2px solid #C9A04A;opacity:.85}',
    '.ksp-box .cord{position:absolute;left:50%;top:22px;bottom:8px;width:14px;margin-left:-7px;background:#D9342B;border-radius:4px;box-shadow:inset -3px 0 0 rgba(0,0,0,.18)}',
    '.ksp-box .knot{position:absolute;left:50%;top:14px;width:54px;height:30px;margin-left:-27px;background:radial-gradient(circle at 50% 55%,#D9342B 0 30%,transparent 31%),radial-gradient(ellipse 30% 48% at 24% 50%,#E8473D 0 98%,transparent 100%),radial-gradient(ellipse 30% 48% at 76% 50%,#E8473D 0 98%,transparent 100%);transition:opacity .2s}',
    '.ksp-box .glow{position:absolute;left:50%;top:40px;width:10px;height:10px;margin-left:-5px;border-radius:50%;background:#FFF2B8;box-shadow:0 0 0 0 rgba(255,236,150,.9);opacity:0}',
    '.ksp-box.idle{animation:kspWobble 2.4s ease-in-out infinite}',
    '@keyframes kspWobble{0%,72%,100%{transform:rotate(0)}78%{transform:rotate(-5deg)}86%{transform:rotate(4deg)}93%{transform:rotate(-2deg)}}',
    '.ksp-box.open .lid{transform:translate(-14px,-38px) rotate(-24deg)}',
    '.ksp-box.open .knot,.ksp-box.open .cord{opacity:0}',
    '.ksp-box.open .glow{animation:kspGlow .7s ease-out forwards}',
    '@keyframes kspGlow{0%{opacity:1;box-shadow:0 0 0 0 rgba(255,236,150,.95)}100%{opacity:0;box-shadow:0 0 0 120px rgba(255,236,150,0)}}',
    '.ksp-tap{margin:0 0 6px;font-size:1rem;color:#8A6A1F}',
    '.ksp-got{display:none}',
    '.ksp-card.shown .ksp-got{display:block;animation:kspPop .5s cubic-bezier(.2,1.5,.4,1)}',
    '.ksp-card.shown .ksp-box,.ksp-card.shown .ksp-tap,.ksp-card.shown .before{display:none}',
    '@keyframes kspPop{0%{transform:scale(.6);opacity:0}100%{transform:none;opacity:1}}',
    '.ksp-frame{position:relative;width:min(260px,78vw);aspect-ratio:1;margin:4px auto 10px;border-radius:18px;overflow:hidden;border:5px solid #fff;box-shadow:0 0 0 3px #E3B64A,0 6px 0 3px #B88A2E}',
    '.ksp-art{position:relative;display:block;width:100%;height:auto;aspect-ratio:1/1;overflow:hidden}',
    '.ksp-art img,.ksp-art svg{position:absolute;left:0;top:0;display:block;width:100%;height:100%;max-width:none;object-fit:cover}',
    '.ksp-no{display:inline-block;margin:0 0 2px;padding:1px 10px;border-radius:999px;background:#274F8E;color:#fff;font-size:.8rem;letter-spacing:.04em}',
    '.ksp-title{display:flex;flex-direction:column-reverse;align-items:center;margin:2px 0 2px}',
    '.ksp-title .ksp-nm{font-size:1.35rem;line-height:1.3}',
    '.ksp-title .ksp-yomi{font-size:.78rem;color:#5B6782}',
    '.ksp-from{margin:0 0 12px;color:#5B6782;font-size:.88rem}',
    '.ksp-btns{display:flex;flex-direction:column;gap:10px;margin-top:6px}',
    '.ksp-btn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:50px;padding:0 18px;border-radius:999px;border:0;background:#274F8E;color:#fff;font:inherit;font-size:1.05rem;text-decoration:none;cursor:pointer;box-shadow:0 4px 0 #183766}',
    '.ksp-btn.sub{background:#fff;color:#274F8E;border:2px solid #274F8E;box-shadow:none}',
    '.ksp-btn.gold{background:#F08A24;box-shadow:0 4px 0 #B5600F}',
    '.ksp-btn:active{transform:translateY(2px);box-shadow:0 2px 0 #183766}',
    '.ksp-btn:focus{outline:none}.ksp-btn:focus-visible{outline:3px solid #FFB020;outline-offset:3px}',
    '.ksp-count{margin:10px 0 0;color:#5B6782;font-size:.85rem}',
    '@media (prefers-reduced-motion:reduce){.ksp-toast{transition:none}.ksp-box.idle{animation:none}.ksp-card.shown .ksp-got{animation:none}.ksp-box .lid{transition:none}.ksp-bar i{transition:none}}'
  ].join('\n');
  function addCSS(){
    if(document.getElementById('ksp-css')) return;
    var st = document.createElement('style'); st.id = 'ksp-css'; st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------- +10pt のお知らせ ---------- */
  var toastEl = null, toastTimer = 0;
  function toast(before, after){
    addCSS();
    if(!toastEl){
      toastEl = document.createElement('div');
      toastEl.className = 'ksp-toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    var cur = after % NEED, full = after >= NEED;
    var msg = full ? 'イラストが もらえるよ！' : 'あと ' + (NEED - cur) + 'ptで イラスト';
    var from = Math.min(before, NEED), to = full ? NEED : cur;
    toastEl.innerHTML = '<span class="pt"><b>+' + PER + '</b><small>pt</small></span><span class="tx"><b>' + msg + '</b><span class="ksp-bar"><i style="width:' + from + '%"></i></span></span>';
    clearTimeout(toastTimer);
    requestAnimationFrame(function(){
      toastEl.classList.add('on');
      var bar = toastEl.querySelector('.ksp-bar i');
      requestAnimationFrame(function(){ if(bar) bar.style.width = to + '%'; });
    });
    toastTimer = setTimeout(function(){ toastEl.classList.remove('on'); }, 3200);
  }

  /* ---------- イラストを もらう ---------- */
  var modal = null;
  function pick(st){
    var have = {}; st.got.forEach(function(x){ have[x] = 1; });
    var rest = [];
    for(var i = 1; i <= TOTAL; i++) if(!have[i]) rest.push(i);
    if(!rest.length) return 0;
    return rest[Math.floor(Math.random() * rest.length)];
  }
  function closeGacha(){
    if(!modal) return;
    try{ if(modal.open && modal.close) modal.close(); }catch(e){}
    modal.remove(); modal = null;
    document.removeEventListener('keydown', onKey, true);
    if(lastFocus && lastFocus.focus) try{ lastFocus.focus({preventScroll:true}); }catch(e){}
    if(typeof window.KSPointsChanged === 'function') try{ window.KSPointsChanged(); }catch(e){}
  }
  function onKey(e){ if(e.key === 'Escape'){ e.preventDefault(); closeGacha(); } }
  var lastFocus = null;
  function openGacha(){
    var st = load();
    if(st.p < NEED || modal) return;
    addCSS();
    lastFocus = document.activeElement;
    modal = document.createElement('dialog');
    modal.className = 'ksp-modal';
    modal.setAttribute('aria-labelledby', 'kspTtl');
    var all = st.got.length >= TOTAL;
    modal.innerHTML =
      '<div class="ksp-card" tabindex="-1" autofocus>' +
        '<div class="before">' +
          '<h2 id="kspTtl">' + (all ? 'ぜんぶ あつめたよ！' : NEED + 'pt たまったよ！') + '</h2>' +
          '<p class="lead">' + (all ? TOTAL + 'まいの イラストを ぜんぶ あつめました。すごい！' : 'たまてばこを あけて イラストを もらおう') + '</p>' +
        '</div>' +
        (all ? '' :
        '<button class="ksp-box idle" type="button" aria-label="たまてばこを あける"><span class="body"></span><span class="lid"></span><span class="cord"></span><span class="knot"></span><span class="glow"></span></button>' +
        '<p class="ksp-tap">タッチして あけよう</p>') +
        '<div class="ksp-got" aria-live="polite"></div>' +
        (all ? '<div class="ksp-btns"><button class="ksp-btn" type="button" data-act="close">とじる</button></div>' : '') +
      '</div>';
    document.body.appendChild(modal);
    // ゲームの中の dialog（あそびかた など）より上に出すため showModal をつかう
    try{ if(modal.showModal) modal.showModal(); else modal.setAttribute('open', ''); }catch(e){ modal.setAttribute('open', ''); }
    modal.addEventListener('cancel', function(e){ e.preventDefault(); closeGacha(); });
    document.addEventListener('keydown', onKey, true);
    var box = modal.querySelector('.ksp-box');
    if(box){
      box.addEventListener('click', function once(){
        box.removeEventListener('click', once);
        reveal(box);
      });
    }else{
      var b = modal.querySelector('[data-act="close"]');
      if(b) b.focus();
    }
    modal.addEventListener('click', function(e){
      var t = e.target.closest && e.target.closest('[data-act]');
      if(!t) return;
      var a = t.getAttribute('data-act');
      if(a === 'close') closeGacha();
      else if(a === 'again'){ closeGacha(); openGacha(); }
    });
  }
  function reveal(box){
    var st = load();
    if(st.p < NEED){ closeGacha(); return; }
    var id = pick(st);
    if(!id){ closeGacha(); return; }
    st.p -= NEED; st.got.push(id); save(st);
    box.classList.remove('idle'); box.classList.add('open');
    var card = modal.querySelector('.ksp-card'), got = modal.querySelector('.ksp-got');
    var show = function(C){
      var it = C ? info(C, id) : { id:id, name:'イラスト', yomi:'', cat:0, catName:'', sub:'', subYomi:'' };
      var more = st.p >= NEED && st.got.length < TOTAL;
      var onZukan = /(^|\/)zukan\.html$/.test(location.pathname);
      got.innerHTML =
        '<h2>あたらしい イラスト！</h2>' +
        '<div class="ksp-frame"></div>' +
        '<span class="ksp-no">No.' + no4(id) + '</span>' +
        '<div class="ksp-title">' + nameHTML(it) + '</div>' +
        '<p class="ksp-from">' + esc(it.catName) + (it.subYomi ? '　' + esc(it.subYomi) : '') + '</p>' +
        '<div class="ksp-btns">' +
          (more ? '<button class="ksp-btn gold" type="button" data-act="again">もう 1まい あける</button>' : '') +
          (onZukan ? '' : '<a class="ksp-btn' + (more ? ' sub' : '') + '" href="zukan.html">ずかんを みる</a>') +
          '<button class="ksp-btn sub" type="button" data-act="close">とじる</button>' +
        '</div>' +
        '<p class="ksp-count">あつめた イラスト ' + st.got.length + ' / ' + TOTAL + '</p>';
      got.querySelector('.ksp-frame').appendChild(art(it));
      card.classList.add('shown');
    };
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var wait = new Promise(function(r){ setTimeout(r, reduce ? 0 : 650); });
    Promise.all([catalog().catch(function(){ return null; }), wait]).then(function(r){ show(r[0]); });
  }

  /* ---------- 10pt ふやす ---------- */
  function done(){
    var st = load(), now = Date.now();
    if(now - st.t < COOL && now >= st.t) return false;
    var before = st.p;
    st.p += PER; st.n += 1; st.t = now;
    save(st);
    var go = function(){
      toast(before, st.p);
      if(st.p >= NEED && st.got.length < TOTAL) setTimeout(openGacha, 1800);
    };
    if(document.body) go(); else document.addEventListener('DOMContentLoaded', go);
    if(typeof window.KSPointsChanged === 'function') try{ window.KSPointsChanged(); }catch(e){}
    return true;
  }

  /* ---------- 「結果」画面が出たら 10pt ---------- */
  var quitAt = 0;
  document.addEventListener('pointerdown', function(e){
    var t = e.target && e.target.closest && e.target.closest('#quit,.quit');
    if(t) quitAt = Date.now();
  }, true);
  document.addEventListener('click', function(e){
    var t = e.target && e.target.closest && e.target.closest('#quit,.quit');
    if(t) quitAt = Date.now();
  }, true);
  function watchResult(){
    ['result', 'resV'].forEach(function(id){
      var el = document.getElementById(id);
      if(!el || el.__kspWatch) return;
      el.__kspWatch = true;
      var was = el.hidden;
      new MutationObserver(function(){
        var now = el.hidden;
        if(was && !now && Date.now() - quitAt > 3000) done();
        was = now;
      }).observe(el, { attributes:true, attributeFilter:['hidden'] });
    });
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchResult); else watchResult();

  window.KSPoints = {
    done: done,
    state: load,
    openGacha: openGacha,
    catalog: catalog,
    info: info,
    art: art,
    nameHTML: nameHTML,
    no4: no4,
    markSeen: function(){ var st = load(); st.seen = st.got.length; save(st); },
    PER: PER, NEED: NEED, TOTAL: TOTAL
  };
})();
