/* アプリ（KouSen式アプリの WebView）の中で開いているときは <html class="ks-inapp"> を付ける。
 * ブックマークのススメなど、ブラウザ向けの案内を隠すため（ks-bg.css）。
 * アプリ側でも同じものを隠しているが、読み込みのタイミングで漏れたときのための二重の対策 */
(function(){
  try{
    if(window.ReactNativeWebView||window.KOUSEN_APP||/KouSenApp/.test(navigator.userAgent))
      document.documentElement.classList.add('ks-inapp');
  }catch(e){}
})();

/* 背景イラストの上に直接のっている文字に class="ks-onbg" を付ける（白い文字にするため） */
(function(){
  function alphaOf(c){
    if(!c||c==='transparent') return 0;
    var m=/\/\s*([\d.]+%?)\s*\)$/.exec(c);              // color(srgb r g b / a) など
    if(m) return m[1].slice(-1)==='%'?parseFloat(m[1])/100:parseFloat(m[1]);
    m=/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)$/.exec(c);  // rgba(r, g, b, a)
    if(m) return parseFloat(m[1]);
    return 1;
  }
  var cache=null;  // 1回のしらべ直しの中だけで使う（同じ親を何度も調べない）
  function opaqueBg(el){
    if(cache&&cache.has(el)) return cache.get(el);
    var cs=getComputedStyle(el),r;
    if(cs.backgroundImage&&cs.backgroundImage!=='none') r=true;
    else r=alphaOf(cs.backgroundColor)>0.05;
    if(cache) cache.set(el,r);
    return r;
  }
  function onBackground(el){
    // 表の見出し（caption）は表の外側に描かれるので、表の背景は見ない
    if(el.closest&&el.closest('caption')){ var t=el.closest('table'); el=t&&t.parentElement||el; }
    for(var e=el;e&&e!==document.body&&e!==document.documentElement;e=e.parentElement){
      if(e.tagName==='DIALOG') return false;
      if(opaqueBg(e)) return false;
    }
    return true;
  }
  function hasOwnText(el){
    for(var n=el.firstChild;n;n=n.nextSibling){ if(n.nodeType===3&&n.nodeValue.trim()) return true; }
    return false;
  }
  var SKIP=/^(SCRIPT|STYLE|SVG|PATH|RT|RP|G|RECT|CIRCLE|LINE|POLYGON|TEXT|TSPAN)$/i;
  var timer=0, checked=typeof WeakSet==='function'?new WeakSet():null;
  function setOne(el){
    var on=onBackground(el), has=el.classList.contains('ks-onbg');
    if(on&&!has) el.classList.add('ks-onbg'); else if(!on&&has) el.classList.remove('ks-onbg');
    if(checked) checked.add(el);
  }
  function scan(){
    timer=0;
    if(!document.body) return;
    cache=typeof Map==='function'?new Map():null;
    var all=document.body.getElementsByTagName('*');
    for(var i=0;i<all.length;i++){
      var el=all[i];
      if(SKIP.test(el.tagName)||!hasOwnText(el)) continue;
      // 変わるときだけ書きかえる（書きかえると また しらべ直しが はしり、重くなるため）
      setOne(el);
    }
    cache=null;
  }
  // 画面の切りかえが おちついてから まとめて しらべ直す（ゲーム中の 数字や タイマーの変化では しらべない）
  function queue(){ if(!timer) timer=setTimeout(scan,180); }
  function onlyMine(r){
    if(r.type!=='attributes'||r.attributeName!=='class') return false;
    var a=(r.oldValue||'').replace(/\bks-onbg\b/g,'').trim().split(/\s+/).sort().join(' ');
    var b=(r.target.getAttribute('class')||'').replace(/\bks-onbg\b/g,'').trim().split(/\s+/).sort().join(' ');
    return a===b;
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',queue); else queue();
  window.addEventListener('load',queue);
  document.addEventListener('transitionend',function(e){ if(e.target===document.body||(e.target.children&&e.target.children.length)) queue(); },true);
  new MutationObserver(function(rs){
    for(var i=0;i<rs.length;i++){ var r=rs[i];
      if(r.type==='childList'){ if(r.target.nodeType===1&&!SKIP.test(r.target.tagName)&&(r.addedNodes.length||r.removedNodes.length)){
        // 文字だけの入れかえ（スコアやタイマー）は しらべない
        var el=false; for(var j=0;j<r.addedNodes.length;j++) if(r.addedNodes[j].nodeType===1){el=true;break}
        for(var k=0;!el&&k<r.removedNodes.length;k++) if(r.removedNodes[k].nodeType===1){el=true;break}
        if(el){ queue(); return; }
        // はじめて文字が入った要素だけ、その場で調べる
        if(checked&&!checked.has(r.target)&&hasOwnText(r.target)) setOne(r.target); } }
      else if(!onlyMine(r)){ queue(); return; }
    }
  }).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['class','hidden','open']});
})();

/* トップの「きょうのおすすめ」から来たとき（?go=1）は、そのままゲームを始める。
   はじめての ゲームで「あそびかた」が出ているときは、それを とじたあとに始める。 */
(function(){
  var u;try{u=new URLSearchParams(location.search)}catch(e){return}
  if(u.get('go')!=='1')return;
  // もどる・再読み込みで もう一度 自動スタートしないように、URL から go を消しておく
  try{u.delete('go');var q=u.toString();history.replaceState(history.state,'',location.pathname+(q?'?'+q:'')+location.hash)}catch(e){}
  function vis(e){return !!e&&!!(e.offsetWidth||e.offsetHeight||e.getClientRects().length)}
  function startBtn(){var b=document.getElementById('start')||document.getElementById('go');return vis(b)&&!b.disabled?b:null}
  function go(){var b=startBtn();if(b)b.click()}
  window.addEventListener('load',function(){
    // カテゴリ用の むずかしさ選び（pick）が おわってから
    setTimeout(function(){
      var t=document.getElementById('tuto');
      if(t&&t.open){
        var done=false,fire=function(){if(done)return;done=true;setTimeout(go,120)};
        t.addEventListener('close',fire);
        new MutationObserver(function(){if(!t.open)fire()}).observe(t,{attributes:true,attributeFilter:['open']});
      }else go();
    },350);
  });
})();
