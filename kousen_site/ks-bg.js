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
  function opaqueBg(el){
    var cs=getComputedStyle(el);
    if(cs.backgroundImage&&cs.backgroundImage!=='none') return true;
    return alphaOf(cs.backgroundColor)>0.05;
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
  var pending=false;
  function scan(){
    pending=false;
    var all=document.body?document.body.getElementsByTagName('*'):[];
    for(var i=0;i<all.length;i++){
      var el=all[i];
      if(/^(SCRIPT|STYLE|SVG|PATH|RT|RP)$/i.test(el.tagName)) continue;
      if(hasOwnText(el)){
        if(onBackground(el)) el.classList.add('ks-onbg'); else el.classList.remove('ks-onbg');
      }
    }
  }
  function queue(){ if(!pending){ pending=true; requestAnimationFrame(scan); } }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',queue); else queue();
  window.addEventListener('load',queue);
  document.addEventListener('transitionend',queue,true);
  new MutationObserver(queue).observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden','open']});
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
