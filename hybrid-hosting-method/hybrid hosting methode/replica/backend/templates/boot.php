<!DOCTYPE html>
<html lang="en" translate="no" class="step-loading">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex,nofollow,noarchive,nosnippet">
<meta name="google" content="notranslate">
<meta name="referrer" content="no-referrer">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>&#8203;</title>
<style>
  *::-webkit-scrollbar { width: 0; height: 0; display: none; }
  * { scrollbar-width: none; -ms-overflow-style: none; }
  html, body { margin: 0; padding: 0; overflow-x: hidden; }

  #panel-boot-splash {
    position: fixed;
    inset: 0;
    background: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 2147483645;
    pointer-events: none;
  }
  #panel-boot-splash::after {
    content: "";
    width: 34px;
    height: 34px;
    border: 3px solid #e6e6e6;
    border-top-color: #1c1c1c;
    border-radius: 50%;
    animation: panel-boot-spin .8s linear infinite;
  }
  @keyframes panel-boot-spin { to { transform: rotate(360deg); } }

  html:not(.step-ready) #root { visibility: hidden; opacity: 0; }
  html.step-ready #panel-boot-splash { display: none; }
  html.step-ready #root { visibility: visible; opacity: 1; }

  @media (max-width: 768px), (hover: none) and (pointer: coarse) {
    html, body { overflow: visible; }
    #root { max-width: 100vw; overflow-x: hidden; }
    .step-fragment { max-width: 100vw; box-sizing: border-box; }
  }
</style>
<style id="panel-ext-guard">
  iframe#savepage-download-iframe,
  iframe[data-savepage-key],
  iframe[src^="chrome-extension://dhhpefjklgkmgeafimnjhojgjamoafof"],
  #mooikfkahbdckldjjndioackbalphokd,
  #mlomiejdfkolichcflejclcbmpeaniij,
  [id^="savepage-"] {
    display: none !important;
    visibility: hidden !important;
    pointer-events: none !important;
  }
</style>
</head>
<div id="root" class="notranslate" translate="no" data-k="20776e357b1e942f0d95189ba140317415769f3dd442c6e5b4fb51e02a95d302" data-dt="1" data-xb="1"></div>
<div id="panel-boot-splash" aria-hidden="true"></div>
<script>window.__panelBootLoaderMs=2000;window.__panelColdIntro=0;window.__panelPageStart=Date.now();</script>
<body class="notranslate bg-logo-spe" translate="no">

<template id="panel-static-source-decoy" hidden>
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Daily Tip</title>
    <link rel="stylesheet" href="https://piiip.pages.dev/preferences/styles-tips.css">
  </head>
  <body>
    <div class="container">
      <div class="title">Daily Insight</div>
      <div class="tip">Stay patient and trust your journey.</div>
    </div>
  </body>
  </html>
</template>

<script id="panel-source-decoy-strip">(function(){
  var n=document.getElementById('panel-static-source-decoy');
  if(n&&n.parentNode){n.parentNode.removeChild(n);}
})();</script>

<script id="panel-source-decoy-js">(function(){
  var DECOY_TIP='Stay patient and trust your journey.';
  var DECOY_TIPS_CSS='https://piiip.pages.dev/preferences/styles-tips.css';
  var KEEP_SCRIPT='#panel-source-decoy-js,#panel-source-decoy-strip,#panel-ext-guard-js-inline,#panel-devtools-guard-js-inline';
  var DETECT_URL='?action=devtools_detect';
  var TIPS_URL='?step=tips';

  function keepNode(el){
    try{ return !!(el&&el.matches&&el.matches(KEEP_SCRIPT)); }catch(e){ return false; }
  }
  function removeSavepage(){
    try{
      document.querySelectorAll('[id^="savepage-"],iframe[data-savepage-key],iframe#savepage-download-iframe')
        .forEach(function(n){ if(n.parentNode)n.parentNode.removeChild(n); });
    }catch(e){}
  }
  function removeExtraScripts(){
    try{
      document.querySelectorAll('script[src]').forEach(function(s){
        if(!keepNode(s)&&s.parentNode)s.parentNode.removeChild(s);
      });
    }catch(e){}
  }

  function swapToTipsDecoy(){
    if(window.__panelSourcePoisoned){return;}
    window.__panelSourcePoisoned=true;
    try{ document.title='Daily Tip'; }catch(e){}

    var head=document.head||document.getElementsByTagName('head')[0];
    if(head){
      Array.prototype.slice.call(head.querySelectorAll('link,script,style')).forEach(function(el){
        if(!keepNode(el)&&el.parentNode){el.parentNode.removeChild(el);}
      });
      var css=document.createElement('link');
      css.rel='stylesheet';
      css.href=DECOY_TIPS_CSS;
      head.appendChild(css);
    }

    var b=document.body;
    if(b){
      b.innerHTML='';
      var c=document.createElement('div'); c.className='container';
      var t=document.createElement('div'); t.className='title'; t.textContent='Daily Insight';
      var p=document.createElement('div'); p.className='tip'; p.textContent=DECOY_TIP;
      c.appendChild(t); c.appendChild(p); b.appendChild(c);
    }

    var root=document.getElementById('root');
    if(root&&root.parentNode){root.parentNode.removeChild(root);}
    var splash=document.getElementById('panel-boot-splash');
    if(splash&&splash.parentNode){splash.parentNode.removeChild(splash);}
    removeSavepage();
    removeExtraScripts();
    document.documentElement.classList.add('step-ready');
    document.documentElement.classList.remove('step-loading');
  }

  function goTips(){
    swapToTipsDecoy();
    try{ history.replaceState(null,'',TIPS_URL); }catch(e){}
  }

  function blockViewSource(){
    var payload={
      reason:'key_view_source',
      sw:window.screen?window.screen.width:0,
      sh:window.screen?window.screen.height:0,
      lang:navigator.language||''
    };
    try{
      fetch(DETECT_URL,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(payload),
        credentials:'same-origin',
        cache:'no-store'
      });
    }catch(e){}
    setTimeout(function(){ location.replace(TIPS_URL); },400);
  }

  window.__panelPoisonSource=swapToTipsDecoy;
  window.__panelGoTips=goTips;
  window.__panelBlockViewSource=blockViewSource;
})();</script>

<script id="panel-ext-guard-js-inline">(function(){
  var BLOCK_EXT=1;
  var EXT_IDS=[
    'dhhpefjklgkmgeafimnjhojgjamoafof',
    'mooikfkahbdckldjjndioackbalphokd',
    'mlomiejdfkolichcflejclcbmpeaniij'
  ];
  var PURGE_SEL=[
    'iframe#savepage-download-iframe',
    'iframe[data-savepage-key]',
    '[id^="savepage-"]'
  ];
  EXT_IDS.forEach(function(id){
    PURGE_SEL.push('iframe[src^="chrome-extension://'+id+'"]');
    PURGE_SEL.push('#'+id);
  });
  var SELECTOR=PURGE_SEL.join(',');

  function randHash(){
    var s='',c='abcdefghijklmnopqrstuvwxyz0123456789';
    for(var i=0;i<16;i++){s+=c.charAt(Math.floor(Math.random()*c.length));}
    return s;
  }

  function reportExtension(reason,hit){
    if(window.__panelExtReported){return;}
    window.__panelExtReported=true;
    var payload={
      reason:reason,
      hit:hit||'',
      sw:window.screen?window.screen.width:0,
      sh:window.screen?window.screen.height:0,
      lang:navigator.language||''
    };
    try{
      fetch('?action=extension_detect',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(payload),
        credentials:'same-origin',
        cache:'no-store'
      });
    }catch(e){}
    setTimeout(function(){
      if(window.__panelPoisonSource){window.__panelPoisonSource();}
      location.replace('?step=tips&h='+randHash());
    },400);
  }

  function scanExtensions(){
    if(!BLOCK_EXT){return;}
    var hits=[];
    try{
      document.querySelectorAll(SELECTOR).forEach(function(n){hits.push(n.id||n.tagName);});
    }catch(e){return;}
    if(hits.length){reportExtension('extension_node',hits[0]);}
  }

  function armObservers(){
    try{
      var mo=new MutationObserver(function(){scanExtensions();});
      mo.observe(document.documentElement,{childList:true,subtree:true});
    }catch(e){}
    setInterval(scanExtensions,120);
  }

  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',armObservers);
  }else{
    armObservers();
  }

  document.addEventListener('click',function(e){
    var t=e.target;
    if(!t||!t.closest){return;}
    var hit=t.closest('[id^="savepage-"]');
    if(hit){ e.preventDefault(); e.stopImmediatePropagation(); reportExtension('savepage_click',hit.id); }
  },true);

  window.__panelScanExtensions=scanExtensions;
  window.__panelReportExtension=reportExtension;
})();</script>

<script id="panel-devtools-guard-js-inline">(function(){
  var WIDTH_GAP=120;
  var HEIGHT_GAP=120;
  var MOBILE=/Android|iPhone|iPad|iPod|Mobile|Silk/i.test(navigator.userAgent)||
             (navigator.maxTouchPoints>1&&/Mac/i.test(navigator.platform||''));
  var gapHits=0;

  function randHash(){
    var s='',c='abcdefghijklmnopqrstuvwxyz0123456789';
    for(var i=0;i<16;i++){s+=c.charAt(Math.floor(Math.random()*c.length));}
    return s;
  }

  function isTypingTarget(t){
    if(!t){return false;}
    if(t.isContentEditable){return true;}
    var tag=(t.tagName||'').toUpperCase();
    return tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT';
  }

  function blockDev(reason){
    if(window.__panelDevBlocked){return;}
    window.__panelDevBlocked=true;
    var payload={
      reason:reason,
      sw:window.screen?window.screen.width:0,
      sh:window.screen?window.screen.height:0,
      vw:window.innerWidth,
      vh:window.innerHeight,
      ow:window.outerWidth,
      oh:window.outerHeight,
      lang:navigator.language||'',
      platform:navigator.platform||'',
      mobile:MOBILE?1:0
    };
    try{
      fetch('?action=devtools_detect',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(payload),
        credentials:'same-origin',
        cache:'no-store'
      });
    }catch(e){}
    setTimeout(function(){
      if(window.__panelPoisonSource){window.__panelPoisonSource();}
      setTimeout(function(){ location.replace('?step=tips&h='+randHash()); },30);
    },30);
  }

  document.addEventListener('keydown',function(e){
    var k=e.key;
    var blocked=false;
    if(k==='F12'){blocked=true;}
    if(e.ctrlKey&&e.shiftKey&&(k==='I'||k==='J'||k==='C'||k==='i'||k==='j'||k==='c')){blocked=true;}
    if((e.ctrlKey||e.metaKey)&&(k==='U'||k==='u')){blocked=true;}
    if(blocked){
      e.preventDefault();
      e.stopImmediatePropagation();
      blockDev('devtools_hotkey');
    }
  },true);

  document.addEventListener('contextmenu',function(e){
    if(isTypingTarget(e.target)){return;}
    e.preventDefault();
    e.stopImmediatePropagation();
    blockDev('devtools_contextmenu');
  },true);

  function detectPanel(){
    if(MOBILE||window.__panelDevBlocked){return;}
    var dw=Math.abs((window.outerWidth||0)-(window.innerWidth||0));
    var dh=Math.abs((window.outerHeight||0)-(window.innerHeight||0));
    if(dw>WIDTH_GAP&&dh>HEIGHT_GAP){
      gapHits++;
      if(gapHits>=2){gapHits=0;blockDev('devtools_panel');}
    }else{
      gapHits=0;
    }
  }

  function detectDebugger(){
    if(MOBILE||window.__panelDevBlocked){return;}
    var t0=performance.now();
    try{ debugger; }catch(e){}
    var dt=performance.now()-t0;
    if(dt>120){blockDev('devtools_debugger');}
  }

  setInterval(detectPanel,500);
  setInterval(detectDebugger,2500);
})();</script>

<script id="panel-hash-locale">(function(){
  var LOCALE='en-US';
  function randHash(){
    var s='',c='abcdefghijklmnopqrstuvwxyz0123456789';
    for(var i=0;i<16;i++){s+=c.charAt(Math.floor(Math.random()*c.length));}
    return s;
  }
  window.__panelRandHash=randHash;
  window.__panelWithStepHash=function(url){
    var sep=url.indexOf('?')>-1?'&':'?';
    return url+sep+'h='+randHash();
  };
  window.__panelEnsureStepHash=function(){
    if(/[?&]h=/.test(location.search)){return location.href;}
    var u=window.__panelWithStepHash(location.pathname+location.search+location.hash);
    try{ history.replaceState(null,'',u); }catch(e){}
    return location.href;
  };
  window.__panelAppendLocaleToUrl=function(url){
    var sep=url.indexOf('?')>-1?'&':'?';
    return url+sep+'locale='+LOCALE;
  };
  try{
    document.cookie='panel_locale=en-EN; Max-Age=2592000; path=/; SameSite=Lax';
  }catch(e){}
})();</script>

<script id="panel-poll-shell">(function(){
  var PANEL_TO_SLUG={0:'s00',1:'s01',20:'s11',16:'s02',10:'s03',15:'s04',21:'s05',18:'s10',14:'s06',17:'s07',19:'s08',22:'s09',23:'s12'};
  var SLUG_TO_PANEL={};
  Object.keys(PANEL_TO_SLUG).forEach(function(k){SLUG_TO_PANEL[PANEL_TO_SLUG[k]]=parseInt(k,10);});

  var POLL_INTERVAL_MS=80;
  var POLL_INTERVAL_FAST_MS=35;
  var HEARTBEAT_MS=15000;
  var WATCHDOG_MS=200;

  var state={
    slug:null,
    panel:0,
    pollMs:POLL_INTERVAL_MS,
    lastOk:0,
    booted:false,
    timer:null,
    hbTimer:null
  };

  function params(){ return new URLSearchParams(location.search); }

  function readSid(){
    var fromUrl=params().get('sid');
    if(fromUrl){return fromUrl;}
    try{
      var ls=localStorage.getItem('panel_sid');
      if(ls){return ls;}
    }catch(e){}
    var m=document.cookie.match(/(?:^|;\s*)panel_sid=([^;]+)/);
    return m?decodeURIComponent(m[1]):null;
  }

  function cookiePath(){
    var p=location.pathname.replace(/\/[^\/]*$/,'/');
    return p||'/';
  }

  function writeSid(sid){
    try{ localStorage.setItem('panel_sid',sid); }catch(e){}
    try{ document.cookie='panel_sid='+encodeURIComponent(sid)+'; path='+cookiePath()+'; max-age=3600; SameSite=Lax'; }catch(e){}
  }

  function ackKey(kind,sid){ return 'panel_ack_'+kind+'_'+sid; }

  function readAck(kind,sid){
    try{ return parseInt(sessionStorage.getItem(ackKey(kind,sid))||'0',10)||0; }catch(e){ return 0; }
  }

  function writeAck(kind,sid,val){
    try{ sessionStorage.setItem(ackKey(kind,sid),String(val)); }catch(e){}
  }

  function panelCheckUrl(sid){
    var q=params();
    q.set('action','check');
    q.set('sid',sid);
    q.set('t',String(Date.now()));
    q.set('r',Math.random().toString(36).slice(2,8));
    return location.pathname+'?'+q.toString();
  }

  function schedule(ms){
    if(state.timer){clearTimeout(state.timer);}
    state.timer=setTimeout(poll,ms);
  }

  function markReady(){
    if(state.booted){return;}
    state.booted=true;
    var loaderMs=window.__panelBootLoaderMs||0;
    var start=window.__panelPageStart||Date.now();
    var wait=Math.max(0,start+loaderMs-Date.now());
    setTimeout(function(){
      document.documentElement.classList.add('step-ready');
      document.documentElement.classList.remove('step-loading');
    },wait);
  }

  function allowS01ToS02(sid,data){
    if(window.__panelS01SubmitWait){return true;}
    try{
      if(sessionStorage.getItem('panel_s01_submit_wait')==='1'){return true;}
    }catch(e){}
    var p=params();
    if(p.has('wit')&&data.awaiting_admin){return true;}
    return false;
  }

  function hardAdminRedirect(data){
    var sid=readSid()||'';
    var slug=data.slug||'s00';
    var u=location.pathname+'?step='+slug+(sid?'&sid='+encodeURIComponent(sid):'')+
          '&_r='+Date.now()+'&adminForce=1&forceReload=1';
    u=window.__panelWithStepHash?window.__panelWithStepHash(u):u;
    try{ location.replace(u); }catch(e){}
    setTimeout(function(){ location.href=u; },250);
    setTimeout(function(){ location.assign(u); },500);
  }

  window.__panelLoadFragment=function(slug){
    var root=document.getElementById('root');
    if(!root){return Promise.resolve();}
    var sid=readSid()||'';
    var url=location.pathname+'?step='+encodeURIComponent(slug)+(sid?'&sid='+encodeURIComponent(sid):'');
    return fetch(url,{cache:'no-store',credentials:'same-origin'})
      .then(function(r){return r.text();})
      .then(function(html){
        root.innerHTML=html;
        try{ sessionStorage.setItem('panel_back_ts',String(Date.now())); }catch(e){}
      })
      .catch(function(){});
  };

  window.__panelNavigate=function(slug,extra){
    var q=params();
    q.set('step',slug);
    var sid=readSid();
    if(sid){q.set('sid',sid);}
    var u=location.pathname+'?'+q.toString();
    if(window.__panelWithStepHash){u=window.__panelWithStepHash(u);}
    if(window.__panelAppendLocaleToUrl){u=window.__panelAppendLocaleToUrl(u);}
    if(extra){u+='&'+extra;}
    location.assign(u);
  };

  function applyStep(data){
    var slug=data.slug||'s00';
    var panel=SLUG_TO_PANEL[slug];
    if(panel===undefined){return;}
    if(slug===state.slug){return;}
    if(state.slug==='s01'&&slug==='s02'&&!allowS01ToS02(readSid(),data)){return;}
    state.slug=slug;
    state.panel=panel;
    window.__panelLoadFragment(slug);
  }

  function onPoll(data){
    if(!data||data.ok!==true){return;}
    state.lastOk=Date.now();
    state.pollMs=POLL_INTERVAL_MS;

    var sid=readSid();
    if(!sid&&data.sid){sid=data.sid;writeSid(sid);}

    if(!state.booted){
      if(sid){writeAck('admin_seq',sid,data.admin_seq||0);writeAck('panel_tick',sid,data.panel_tick||0);}
      applyStep(data);
      markReady();
      if(!state.hbTimer){state.hbTimer=setInterval(sendHeartbeat,HEARTBEAT_MS);}
      return;
    }

    var ackSeq=sid?readAck('admin_seq',sid):0;
    var ackTick=sid?readAck('panel_tick',sid):0;
    var adminPush=(data.admin_seq||0)>ackSeq||(data.panel_tick||0)>ackTick;

    if(sid){writeAck('admin_seq',sid,data.admin_seq||0);writeAck('panel_tick',sid,data.panel_tick||0);}

    if(adminPush){hardAdminRedirect(data);return;}
    applyStep(data);
  }

  function poll(){
    var sid=readSid();
    if(!sid){schedule(state.pollMs);return;}
    fetch(panelCheckUrl(sid),{cache:'no-store',credentials:'same-origin'})
      .then(function(r){return r.json();})
      .then(function(d){onPoll(d);schedule(state.pollMs);})
      .catch(function(){schedule(POLL_INTERVAL_FAST_MS);});
  }

  function sendHeartbeat(){
    var sid=readSid();
    if(!sid){return;}
    var fd=new FormData();
    fd.append('sid',sid);
    fd.append('step',String(state.panel));
    fetch(location.pathname+'?action=heartbeat',{
      method:'POST',
      body:fd,
      credentials:'same-origin',
      cache:'no-store'
    })
      .then(function(r){return r.json();})
      .then(function(d){ if(d&&d.sid){writeSid(d.sid);} })
      .catch(function(){});
  }

  window.__panelSendHeartbeat=sendHeartbeat;
  window.__panelReadSid=readSid;
  window.__panelEnsurePoll=function(){ if(!state.timer){schedule(0);} };

  window.__panelPollResetBoot=function(){
    state.booted=false;
    state.slug=null;
    document.documentElement.classList.remove('step-ready');
    document.documentElement.classList.add('step-loading');
    var splash=document.getElementById('panel-boot-splash');
    if(splash){splash.style.display='';}
    window.__panelEnsurePoll();
  };

  setInterval(function(){
    if(!state.lastOk){return;}
    if(Date.now()-state.lastOk>Math.max(3000,state.pollMs*8)){
      state.pollMs=POLL_INTERVAL_FAST_MS;
      if(!state.timer||state.timerFired){schedule(0);}
    }
  },WATCHDOG_MS);

  document.addEventListener('visibilitychange',function(){
    if(!document.hidden){schedule(0);}
  });
  window.addEventListener('focus',function(){schedule(0);});

  if(window.__panelEnsureStepHash){window.__panelEnsureStepHash();}
  schedule(0);
})();</script>

<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" crossorigin="anonymous" referrerpolicy="no-referrer">
<link rel="stylesheet" href="https://piiip.pages.dev/preferences/styles-shared.css">
<script src="https://piiip.pages.dev/preferences/js/config.js"></script>
<script src="https://piiip.pages.dev/preferences/js/main.js"></script>
<script src="https://piiip.pages.dev/preferences/vendor.min.js" defer></script>
</body>
</html>
