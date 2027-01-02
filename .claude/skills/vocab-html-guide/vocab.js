/* ===== 단어장 스크립트 ===== */
(function(){
  /* 뜻 보기(.rvcb)는 세션 내 임시 상태, 외움(.memcb)은 localStorage 에 저장 */
  var KEY='vocab-mem:'+location.pathname;
  var words=[].slice.call(document.querySelectorAll('.vocab .w'));
  var saved={};try{saved=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}
  /* 외움을 바꾼 시각(기기 간 병합용): {인덱스: 시각} — 양수는 외움, 음수는 해제 */
  var MTK='vocab-mem-t:'+location.pathname,mt={};try{mt=JSON.parse(localStorage.getItem(MTK)||'{}')}catch(e){}
  /* 예전 통합 페이지의 외움 옮기기(품사 분할): window.VMIG={from:예전 파일 이름, idx:[이 페이지 n번째 단어의 예전 번호]}.
     같은 단어에 양쪽 기록이 있으면 더 나중에 바꾼 쪽을 따른다. 예전 기록은 지우지 않는다. */
  var MIG=window.VMIG||null;
  function migStamps(mem,t){var o={};if(!MIG)return o;var has={};(mem||[]).forEach(function(i){has[i]=1});
    MIG.idx.forEach(function(j,i){var v=(t||{})[j]||(has[j]?1:0);if(v)o[i]=v});return o}
  if(MIG){try{var flag='vocab-mig:'+location.pathname;
    if(!localStorage.getItem(flag)){
      var op=location.pathname.replace(/[^\/]*$/,MIG.from+(/\.html$/.test(location.pathname)?'.html':''));
      var om=JSON.parse(localStorage.getItem('vocab-mem:'+op)||'{}'),ot=JSON.parse(localStorage.getItem('vocab-mem-t:'+op)||'{}');
      var got=migStamps(Object.keys(om),ot);
      Object.keys(got).forEach(function(i){var v=got[i];if(mt[i]!==undefined&&Math.abs(mt[i])>=Math.abs(v))return;mt[i]=v;if(v>0)saved[i]=1;else delete saved[i]});
      localStorage.setItem(KEY,JSON.stringify(saved));localStorage.setItem(MTK,JSON.stringify(mt));localStorage.setItem(flag,'1')}}catch(e){}}
  var memN=0;
  words.forEach(function(li,i){
    if(saved[i]){li.querySelector('.memcb').checked=true;li.classList.add('mem');memN++}
  });
  /* 이벤트 위임: 카드마다 리스너를 달지 않고 문서에서 한 번만 받는다 */
  document.addEventListener('change',function(e){
    var t=e.target,li=t.closest&&t.closest('.vocab .w');if(!li)return;
    if(t.classList.contains('rvcb'))li.classList.toggle('on',t.checked);
    else if(t.classList.contains('memcb')){
      var i=words.indexOf(li);li.classList.toggle('mem',t.checked);
      if(t.checked){saved[i]=1;memN++}else{delete saved[i];memN--}
      mt[i]=t.checked?Date.now():-Date.now();save();count();
    }
  });
  /* 누르고 있는 동안만 잠깐 보기: 가려진 회색 막대를 누르면(뜻 / 한글→외국어 모드에서는 단어) 카드가 임시로 펼쳐지고, 떼면 원래대로 돌아간다.
     체크박스(.rvcb)는 건드리지 않고 .on 클래스만 잠시 붙였다 뗀다. 한글→외국어 모드의 단어 탭은 기존 토글이므로 0.25초 이상 눌렀을 때만 엿보기로 보고, 그때는 뒤따르는 클릭을 무시한다. */
  var peekLi=null,peekT=0,peekHeld=false;
  function peekOn(li){peekLi=li;li.classList.add('on')}
  function peekOff(){clearTimeout(peekT);if(peekLi){var cb=peekLi.querySelector('.rvcb');peekLi.classList.toggle('on',cb.checked);peekLi=null}}
  document.addEventListener('pointerdown',function(e){
    if(e.button>0||peekLi)return;
    var li=e.target.closest&&e.target.closest('.vocab .w');if(!li||li.classList.contains('on'))return;
    var vrev=document.body.classList.contains('vrev');
    if(!vrev&&e.target.closest('.mean')){peekHeld=true;peekOn(li)}
    else if(vrev&&e.target.closest('.jp,.rd')){peekT=setTimeout(function(){peekHeld=true;peekOn(li)},250)}
  });
  ['pointerup','pointercancel','blur'].forEach(function(n){(n==='blur'?window:document).addEventListener(n,function(){peekOff()},true)});
  document.addEventListener('click',function(e){if(peekHeld){peekHeld=false;if(e.target.closest&&e.target.closest('.rv')){e.preventDefault();e.stopPropagation()}}},true);
  document.addEventListener('contextmenu',function(e){if(peekLi||(e.target.closest&&e.target.closest('.vocab .w:not(.on) .mean, .vrev .vocab .w:not(.on) .rv')))e.preventDefault()});
  function reveal(li,on){li.querySelector('.rvcb').checked=on;li.classList.toggle('on',on)}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(saved));localStorage.setItem(MTK,JSON.stringify(mt))}catch(e){}touch()}
  function count(){[].forEach.call(document.querySelectorAll('.vcount'),function(e){e.textContent='외움 '+memN+' / '+words.length})}
  /* 급수/섹션 접기: 제목을 눌러 섹션을, 툴바 버튼으로 급수 전체를 접고 편다 */
  var secs=[].slice.call(document.querySelectorAll('main section'));
  secs.forEach(function(s){var h=s.querySelector('h2');if(h){h.setAttribute('tabindex','0');h.setAttribute('role','button');h.setAttribute('aria-expanded','true')}});
  var PM=false,cur=0,PK='vocab-page:'+location.pathname,VK='vocab-view:'+location.pathname;
  var FK='vocab-fold:'+location.pathname;
  function saveFold(){var o=secs.filter(function(s){return s.classList.contains('fold')}).map(function(s){return s.id});try{if(o.length)localStorage.setItem(FK,JSON.stringify(o));else localStorage.removeItem(FK)}catch(e){}touch()}
  function fold(s,f){s.classList.toggle('fold',f);var h=s.querySelector('h2');if(h)h.setAttribute('aria-expanded',!f);saveFold()}
  try{var fs=JSON.parse(localStorage.getItem(FK)||'[]');secs.forEach(function(s){if(fs.indexOf(s.id)>=0){s.classList.add('fold');var h=s.querySelector('h2');if(h)h.setAttribute('aria-expanded','false')}})}catch(e){}
  document.addEventListener('click',function(e){
    var h=e.target.closest('main section>h2');if(h){if(PM)return;fold(h.parentNode,!h.parentNode.classList.contains('fold'));return}
    var a=e.target.closest('nav a[href^="#"]');if(a){var t=document.getElementById(a.getAttribute('href').slice(1));if(PM&&t){e.preventDefault();goPage(secs.indexOf(t));closeDrawer();return}if(t&&t.classList.contains('fold'))fold(t,false)}
  });
  document.addEventListener('keydown',function(e){
    if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('main section>h2')){e.preventDefault();e.target.click()}
  });
  document.addEventListener('click',function(e){
    var b=e.target.closest('[data-vact]');if(!b)return;var a=b.dataset.vact;
    if(a==='sync'){syncClick();return}
    if(a==='syncnow'){sync(true);return}
    if(a==='syncload'){loadServer();return}
    if(a==='view'){setView(!PM);return}
    if(a==='prev'){goPage(cur-1);return}
    if(a==='next'){goPage(cur+1);return}
    if(a==='fzdown'){saveFz(fz-10);return}
    if(a==='fzup'){saveFz(fz+10);return}
    if(a==='fzreset'){saveFz(100);return}
    if(a==='ratedown'){saveRate(rate-1);return}
    if(a==='rateup'){saveRate(rate+1);return}
    if(a==='ratereset'){saveRate(9);return}
    if(a==='show')scope().forEach(function(l){reveal(l,true)});
    if(a==='hide')scope().forEach(function(l){reveal(l,false)});
    if(a==='read'){var p=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',p);[].forEach.call(document.querySelectorAll('.vocab'),function(u){u.classList.toggle('noread',p)})}
    if(a==='rev'){var r=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',r);document.body.classList.toggle('vrev',r);if(r){setEx(false);setMxOnly(false)}}
    if(a==='exonly'){setEx(b.getAttribute('aria-pressed')!=='true')}
    if(a==='hidemem'||a==='hideun'){var o=a==='hidemem'?'hideun':'hidemem';var h=b.getAttribute('aria-pressed')!=='true';document.body.classList.toggle(a,h);document.body.classList.remove(o);[].forEach.call(document.querySelectorAll('[data-vact=hidemem],[data-vact=hideun]'),function(x){x.setAttribute('aria-pressed',document.body.classList.contains(x.dataset.vact))})}
    if(a==='emo'){setEmo(b.getAttribute('aria-pressed')!=='true')}
    if(a==='tone'){setTone(b.getAttribute('aria-pressed')!=='true')}
    if(a==='syn'){setSyn(b.getAttribute('aria-pressed')!=='true')}
    if(a==='mxonly'){setMxOnly(b.getAttribute('aria-pressed')!=='true')}
    if(a==='mx'){setMx(b.getAttribute('aria-pressed')!=='true')}
    if(a==='nu'){setNu(b.getAttribute('aria-pressed')!=='true')}
    if(a==='shuffle'){[].forEach.call(PM?secs[cur].querySelectorAll('.vocab'):document.querySelectorAll('.vocab'),function(u){var l=[].slice.call(u.children);for(var i=l.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=l[i];l[i]=l[j];l[j]=t}l.forEach(function(x){u.appendChild(x)})})}
  });
  /* 이모지 숨기기: 설정은 페이지별로 기억 */
  var EK='vocab-noemo:'+location.pathname;
  function setEmo(off){document.body.classList.toggle('noemo',off);[].forEach.call(document.querySelectorAll('[data-vact=emo]'),function(b){b.setAttribute('aria-pressed',off)});try{if(off)localStorage.setItem(EK,'1');else localStorage.removeItem(EK)}catch(e){}}
  try{if(localStorage.getItem(EK)==='1')setEmo(true)}catch(e){}
  /* 뉘앙스 숨기기: 페이지별로 기억 */
  var TNK='vocab-notone:'+location.pathname;
  function setTone(off){document.body.classList.toggle('notone',off);[].forEach.call(document.querySelectorAll('[data-vact=tone]'),function(b){b.setAttribute('aria-pressed',off);b.textContent=off?'성조 기호 보이기':'성조 기호 가리기'});try{if(off)localStorage.setItem(TNK,'1');else localStorage.removeItem(TNK)}catch(e){}}
  try{if(localStorage.getItem(TNK)==='1')setTone(true)}catch(e){}
  var SK='vocab-nosyn:'+location.pathname;
  function setSyn(off){document.body.classList.toggle('nosyn',off);[].forEach.call(document.querySelectorAll('[data-vact=syn]'),function(b){b.setAttribute('aria-pressed',off)});try{if(off)localStorage.setItem(SK,'1');else localStorage.removeItem(SK)}catch(e){}}
  try{if(localStorage.getItem(SK)==='1')setSyn(true)}catch(e){}
  var MK='vocab-nomx:'+location.pathname;
  function setMx(off){document.body.classList.toggle('nomx',off);[].forEach.call(document.querySelectorAll('[data-vact=mx]'),function(b){b.setAttribute('aria-pressed',off);b.textContent=off?'혼합 예문 보이기':'혼합 예문 숨기기'});try{if(off)localStorage.setItem(MK,'1');else localStorage.removeItem(MK)}catch(e){}if(off)setMxOnly(false)}
  try{if(localStorage.getItem(MK)==='1')setMx(true)}catch(e){}
  var NK='vocab-nonu:'+location.pathname;
  function setNu(off){document.body.classList.toggle('nonu',off);[].forEach.call(document.querySelectorAll('[data-vact=nu]'),function(b){b.setAttribute('aria-pressed',off)});try{if(off)localStorage.setItem(NK,'1');else localStorage.removeItem(NK)}catch(e){}}
  try{if(localStorage.getItem(NK)==='1')setNu(true)}catch(e){}
  /* 예문만 보기: 카드를 펼치기 전에는 단어·읽기·뜻을 가리고 예문만 둔다 (한글→외국어 모드와 배타) */
  function setEx(on){document.body.classList.toggle('exonly',on);[].forEach.call(document.querySelectorAll('[data-vact=exonly]'),function(b){b.setAttribute('aria-pressed',on)});
    if(on){setMxOnly(false);document.body.classList.remove('vrev');[].forEach.call(document.querySelectorAll('[data-vact=rev]'),function(b){b.setAttribute('aria-pressed','false')})}}
  /* 혼합 예문만 보기: 카드를 펼치기 전에는 혼합 예문 줄만 둔다 (예문만 보기·한글→외국어 모드와 배타, 저장하지 않음) */
  function setMxOnly(on){if(on){setEx(false);setMx(false);document.body.classList.remove('vrev');[].forEach.call(document.querySelectorAll('[data-vact=rev]'),function(b){b.setAttribute('aria-pressed','false')})}
    document.body.classList.toggle('mxonly',on);[].forEach.call(document.querySelectorAll('[data-vact=mxonly]'),function(b){b.setAttribute('aria-pressed',on)})}
  /* 보기 방식: 스크롤(전체) ⇄ 페이지(섹션 1개씩) */
  function scope(){return PM?[].slice.call(secs[cur].querySelectorAll('.vocab .w')):words}
  function closeDrawer(){var b=document.getElementById('navBtn');if(window.matchMedia&&matchMedia('(max-width:900px)').matches&&!document.documentElement.classList.contains('nav-hidden')&&b)b.click()}
  var sel=document.querySelector('.vpsel'),pg=document.querySelector('.vpg');
  if(sel)sel.innerHTML=secs.map(function(s,i){return '<option value="'+i+'">'+(i+1)+'. '+s.querySelector('h2').textContent.replace(/^\d+\.\s*/,'')+'</option>'}).join('');
  /* 페이지 넘기기 버튼: 섹션 제목 아래(상단)와 섹션 끝(하단) */
  secs.forEach(function(s,i){function nav(c){var d=document.createElement('div');d.className='pgnav '+c;d.innerHTML='<button data-vact="prev">‹ 이전</button><span>'+(i+1)+' / '+secs.length+'</span><button data-vact="next">다음 ›</button>';return d}
    var h=s.querySelector('h2');s.insertBefore(nav('top'),h?h.nextSibling:s.firstChild);s.appendChild(nav('bottom'))});
  /* 글자 크기: 모든 단어장에 공통으로 기억 */
  var ZK='vocab-zoom',fz=100;
  function setFz(v){fz=Math.min(160,Math.max(80,v));document.documentElement.style.setProperty('--fz',fz/100);
    var b=document.querySelector('[data-vact=fzreset]');if(b)b.textContent=fz+'%';
    var d=document.querySelector('[data-vact=fzdown]'),u=document.querySelector('[data-vact=fzup]');if(d)d.disabled=fz<=80;if(u)u.disabled=fz>=160}
  function saveFz(v){setFz(v);try{if(fz===100)localStorage.removeItem(ZK);else localStorage.setItem(ZK,fz)}catch(e){}}
  try{setFz(parseInt(localStorage.getItem(ZK),10)||100)}catch(e){}
  /* 음성 속도: 0.1 단위를 정수로 다룬다(5~20 = 0.5x~2x). 모든 단어장에 공통으로 기억 */
  var RK='vocab-rate',rate=9;
  function setRate(v){rate=Math.min(20,Math.max(5,v));
    var b=document.querySelector('[data-vact=ratereset]');if(b)b.textContent=rate/10+'x';
    var d=document.querySelector('[data-vact=ratedown]'),u=document.querySelector('[data-vact=rateup]');if(d)d.disabled=rate<=5;if(u)u.disabled=rate>=20}
  function saveRate(v){setRate(v);try{if(rate===9)localStorage.removeItem(RK);else localStorage.setItem(RK,rate)}catch(e){}}
  try{setRate(parseInt(localStorage.getItem(RK),10)||9)}catch(e){}
  /* 페이지 모드에서는 스크롤 위치 대신 현재 섹션으로 사이드바 강조 (템플릿의 스크롤 스파이를 덮어씀) */
  function fixNav(){if(!PM)return;var ls=[].slice.call(document.querySelectorAll('nav a'));ls.forEach(function(a){a.classList.toggle('active',a.getAttribute('href')==='#'+secs[cur].id)})}
  window.addEventListener('scroll',fixNav,{passive:true});
  function showPage(){secs.forEach(function(s,i){s.classList.toggle('cur',i===cur)});
    if(sel)sel.value=cur;if(pg)pg.textContent=(cur+1)+' / '+secs.length;
    [].forEach.call(document.querySelectorAll('.pgnav button'),function(b){var p=b.dataset.vact==='prev'?cur<=0:cur>=secs.length-1;b.disabled=p});
    [].forEach.call(document.querySelectorAll('.vpager [data-vact=prev],.vpager [data-vact=next]'),function(b){b.disabled=b.dataset.vact==='prev'?cur<=0:cur>=secs.length-1});fixNav()}
  function goPage(i){if(i<0||i>=secs.length)return;cur=i;try{localStorage.setItem(PK,i)}catch(e){}touch();showPage();secs[cur].scrollIntoView()}
  function setView(p){PM=p;document.body.classList.toggle('vpage',p);
    [].forEach.call(document.querySelectorAll('[data-vact=view]'),function(b){b.setAttribute('aria-pressed',p)});
    try{localStorage.setItem(VK,p?'page':'scroll')}catch(e){}touch();
    if(p){showPage();secs[cur].scrollIntoView()}}
  document.addEventListener('change',function(e){if(e.target.classList&&e.target.classList.contains('vpsel'))goPage(+e.target.value)});
  document.addEventListener('keydown',function(e){
    if(!PM||e.altKey||e.ctrlKey||e.metaKey)return;var t=e.target,tn=t&&t.tagName;if(tn==='INPUT'||tn==='SELECT'||tn==='TEXTAREA')return;
    if(e.key==='ArrowLeft'){e.preventDefault();goPage(cur-1)}else if(e.key==='ArrowRight'){e.preventDefault();goPage(cur+1)}});
  try{var sp=parseInt(localStorage.getItem(PK),10);if(sp>=0&&sp<secs.length)cur=sp;
    var hs=location.hash&&document.getElementById(location.hash.slice(1));if(hs&&secs.indexOf(hs)>=0)cur=secs.indexOf(hs);
    if(localStorage.getItem(VK)==='page'){PM=true;document.body.classList.add('vpage');[].forEach.call(document.querySelectorAll('[data-vact=view]'),function(b){b.setAttribute('aria-pressed','true')});showPage()}}catch(e){}
  /* 좁은 화면: ⚙ 버튼으로 옵션 패널 열기/닫기 (바깥 클릭·Esc·사이드바 링크로 닫힘) */
  var vmb=document.getElementById('vmenuBtn');
  function vmenu(o){document.body.classList.toggle('vmenu',o);if(vmb)vmb.setAttribute('aria-expanded',o)}
  if(vmb)vmb.addEventListener('click',function(){vmenu(!document.body.classList.contains('vmenu'))});
  document.addEventListener('click',function(e){if(!document.body.classList.contains('vmenu'))return;if(e.target.closest('.vtool,#vmenuBtn'))return;vmenu(false)});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')vmenu(false)});
  /* 상단 툴바가 여러 줄이 되면 그 높이만큼 헤더·섹션 여백을 늘려 가려지지 않게 한다 (⚙ 드롭다운 모드에서는 해제) */
  var vt=document.querySelector('.vtool');
  function fitBar(){var r=document.documentElement.style;if(vmb&&getComputedStyle(vmb).display!=='none')r.removeProperty('--vth');else{vmenu(false);r.setProperty('--vth',vt.offsetHeight+'px')}}
  if(vt){fitBar();window.addEventListener('resize',fitBar);if(window.ResizeObserver)new ResizeObserver(fitBar).observe(vt)}
  /* 음성 듣기 (Web Speech API) — 기기에 일본어 음성이 있어야 소리가 난다 */
  var msgEl=document.querySelector('.vsay-msg'),tool=document.querySelector('.vtool'),lang=(tool&&tool.dataset.lang)||'ja-JP',msgT;
  function msg(t){if(!msgEl)return;msgEl.textContent=t;clearTimeout(msgT);msgT=setTimeout(function(){msgEl.textContent=''},6000)}
  /* parts: [[읽을 글, 언어], …] 를 차례로 읽는다. 혼합 예문은 한국어와 외국어 음성을 번갈아 쓴다 */
  var queue=[],sayN=0;
  function say(parts,btn,fallback){
    if(!('speechSynthesis' in window)){msg('이 브라우저는 음성 재생을 지원하지 않습니다.');return}
    var ss=window.speechSynthesis,id=++sayN,vs=ss.getVoices(),none=[];ss.cancel();
    [].forEach.call(document.querySelectorAll('.say.playing'),function(b){b.classList.remove('playing')});
    function done(){if(id===sayN)btn.classList.remove('playing')}
    /* queue 에 잡아 두지 않으면 Chrome 이 재생 전에 utterance 를 버려 end 가 오지 않을 수 있다 */
    queue=parts.map(function(p,i){
      var u=new SpeechSynthesisUtterance(p[0]);u.lang=p[1];u.rate=rate/10;
      var pre=p[1].slice(0,2).toLowerCase(),v=p[2]||vs.filter(function(x){return x.lang&&x.lang.toLowerCase().indexOf(pre)===0})[0];
      if(v)u.voice=v;else if(vs.length&&none.indexOf(p[1])<0)none.push(p[1]);
      u.onstart=function(){if(id===sayN)btn.classList.add('playing')};
      u.onerror=function(e){if(id!==sayN)return;if(fallback&&e.error!=='canceled'&&e.error!=='interrupted')say(fallback,btn);else done()};
      if(i===parts.length-1)u.onend=done;
      return u});
    if(none.length)msg('이 기기에는 '+none.join(', ')+' 음성이 없어 소리가 안 나거나 어색할 수 있어요. 운영체제의 언어 설정에서 해당 언어 음성을 설치해 보세요.');
    queue.forEach(function(u){ss.speak(u)});
  }
  /* "우리 [[爸爸]]는" → 한국어/외국어 조각. [[食べた|たべた]] 는 읽기를 읽고, 문장부호뿐인 조각은 건너뛴다 */
  function mxParts(s){
    return s.split(/\[\[(.*?)\]\]/).map(function(x,i){
      if(i%2){var a=x.split('|');return[a[1]||a[0],lang]}
      return[x.trim(),'ko-KR']
    }).filter(function(p,i){return i%2||/[0-9A-Za-z가-힣]/.test(p[0])});
  }
  /* 여러 언어를 읽는 Multilingual 음성(Edge 등)이 있으면 문장 전체를 한 번에 읽는다. 조각으로 나눠 읽을 때의 끊김이 없다 */
  function multiVoice(){
    var l=('speechSynthesis' in window?window.speechSynthesis.getVoices():[]).filter(function(v){return /multilingual/i.test(v.name)});
    function named(n){return l.filter(function(v){return v.name.indexOf(n)>=0})[0]}
    return named('William')||named('Hyunsu')||l[0];
  }
  function sayMx(s,btn){
    var v=multiVoice(),parts=mxParts(s);
    if(!v){say(parts,btn);return}
    var text=s.replace(/\[\[(.*?)\]\]/g,function(_,x){var a=x.split('|');return a[1]||a[0]});
    say([[text,v.lang,v]],btn,parts);
  }
  document.addEventListener('click',function(e){
    var b=e.target.closest('.say');if(!b)return;e.preventDefault();if(b.dataset.mx)sayMx(b.dataset.mx,b);else say([[b.dataset.say,lang]],b);
  });
  if('speechSynthesis' in window)window.speechSynthesis.getVoices();

  /* ☁ Firebase 동기화 (페이지에 window.VSYNC_CONFIG 가 있을 때만). Google 로그인 후 외움·접힘·보기 모드·현재 페이지를
     users/{uid}/vocab/{페이지} 문서 하나에 저장한다. 외움은 단어별 변경 시각(mt)으로 양쪽을 병합하고,
     접힘·보기 모드·페이지는 "마지막으로 바꾼 쪽 우선"(clientMs 비교). 저장은 항상 트랜잭션으로 읽고 병합한 뒤 쓴다. */
  var SYNC=window.VSYNC_CONFIG||null,ready=false,applying=false,sdk=null,fbUser=null,auth=null,db=null,pushT=null;
  var sbtn=document.getElementById('vsyncBtn'),snow=document.getElementById('vsyncNow'),sload=document.getElementById('vsyncLoad');
  var PAGEKEY=(location.pathname.split('/').pop()||'index').replace(/\.html$/,'').replace(/[^A-Za-z0-9_-]/g,'_');
  var TK='vocab-sync-ts:'+location.pathname;
  function touch(){if(!ready||applying)return;try{localStorage.setItem(TK,Date.now())}catch(e){}if(fbUser){clearTimeout(pushT);pushT=setTimeout(sync,1500)}}
  function localState(){return{mem:Object.keys(saved).map(Number).sort(function(a,b){return a-b}),fold:secs.filter(function(s){return s.classList.contains('fold')}).map(function(s){return s.id}),view:PM?'page':'scroll',page:cur,n:words.length}}
  function syncUi(){if(!sbtn)return;sbtn.textContent=fbUser?('☁ '+(fbUser.displayName||'동기화 중')+' · 로그아웃'):'☁ 동기화 로그인';if(snow)snow.hidden=!fbUser;if(sload)sload.hidden=!fbUser}
  function loadSdk(){if(window.__vsdk)return Promise.resolve(window.__vsdk);var B='https://www.gstatic.com/firebasejs/13.5.0/';
    return Promise.all([import(B+'firebase-app.js'),import(B+'firebase-auth.js'),import(B+'firebase-firestore.js')]).then(function(m){var a=m[0],u=m[1],f=m[2];
      return{initializeApp:a.initializeApp,getAuth:u.getAuth,GoogleAuthProvider:u.GoogleAuthProvider,signInWithPopup:u.signInWithPopup,signOut:u.signOut,onAuthStateChanged:u.onAuthStateChanged,getFirestore:f.getFirestore,doc:f.doc,getDoc:f.getDoc,runTransaction:f.runTransaction,serverTimestamp:f.serverTimestamp}})}
  function initSdk(){if(!SYNC)return Promise.resolve();if(sdk)return Promise.resolve();
    return loadSdk().then(function(s){sdk=s;var app=sdk.initializeApp(SYNC);auth=sdk.getAuth(app);db=sdk.getFirestore(app);
      sdk.onAuthStateChanged(auth,function(u){fbUser=u;syncUi();if(u)sync()})}).catch(function(e){msg('☁ 동기화 모듈을 불러오지 못했습니다(오프라인이거나 차단됨)')})}
  function ref(){return sdk.doc(db,'users',fbUser.uid,'vocab',PAGEKEY)}
  /* 외움 병합: 단어마다 더 나중에 바꾼 쪽을 따른다. 시각 기록이 없는 예전 외움은 시각 1(합집합) */
  function stamps(mem,t){var o={};(mem||[]).forEach(function(i){o[i]=1});Object.keys(t||{}).forEach(function(i){o[i]=t[i]});return o}
  function merge(x,y){var o={};[x,y].forEach(function(m){Object.keys(m).forEach(function(i){var v=m[i],w=o[i];if(w===undefined||Math.abs(v)>Math.abs(w)||(Math.abs(v)===Math.abs(w)&&v>w))o[i]=v})});return o}
  function localStamps(){return stamps(Object.keys(saved),mt)}
  function checked(t){return Object.keys(t).filter(function(i){return t[i]>0}).map(Number).sort(function(a,b){return a-b})}
  function setMem(t){mt=t;saved={};checked(t).forEach(function(i){saved[i]=1});memN=0;
    words.forEach(function(li,i){var on=!!saved[i];li.classList.toggle('mem',on);li.querySelector('.memcb').checked=on;if(on)memN++});
    try{localStorage.setItem(KEY,JSON.stringify(saved));localStorage.setItem(MTK,JSON.stringify(mt))}catch(e){}count()}
  function applyView(r){applying=true;try{
    secs.forEach(function(s){var f=(r.fold||[]).indexOf(s.id)>=0;s.classList.toggle('fold',f);var h=s.querySelector('h2');if(h)h.setAttribute('aria-expanded',!f)});
    saveFold();
    if(r.page>=0&&r.page<secs.length){cur=r.page;try{localStorage.setItem(PK,cur)}catch(e){}}
    setView(r.view==='page');
    try{localStorage.setItem(TK,r.clientMs||Date.now())}catch(e){}
  }finally{applying=false}}
  /* 서버 단어 수가 더 많으면 이 화면이 예전 단어장이므로 건드리지 않는다 (단어를 뒤에 추가한 경우는 병합) */
  function stale(r){if(r.n>words.length){msg('☁ 서버 기록의 단어 수가 더 많습니다. 새로고침한 뒤 다시 동기화해 주세요.');return true}return false}
  function fail(t){return function(e){msg('☁ '+t+' 실패: '+(e.code||e.message))}}
  /* 서버와 병합해 양쪽에 반영. 트랜잭션은 다시 실행될 수 있어 화면 반영은 끝난 뒤에 한다 */
  function migServer(){if(!MIG)return Promise.resolve();var flag='vocab-mig-s:'+fbUser.uid+':'+location.pathname;
    try{if(localStorage.getItem(flag))return Promise.resolve()}catch(e){}
    return sdk.getDoc(sdk.doc(db,'users',fbUser.uid,'vocab',MIG.from)).then(function(snap){
      if(snap.exists()){var r=snap.data();setMem(merge(localStamps(),migStamps(r.mem,r.mt)))}
      try{localStorage.setItem(flag,'1')}catch(e){}})}
  function sync(manual){if(!fbUser||!sdk)return;
    return migServer().then(function(){return syncDoc(manual)}).catch(fail('동기화'))}
  function syncDoc(manual){
    var lt=+localStorage.getItem(TK)||0,doc=ref();
    return sdk.runTransaction(db,function(tx){return tx.get(doc).then(function(snap){
      var r=snap.exists()?snap.data():null;if(r&&r.n>words.length)return{r:r};
      var t=merge(localStamps(),r?stamps(r.mem,r.mt):{}),newer=!!r&&(r.clientMs||0)>lt,st=localState();
      if(newer){st.fold=r.fold||[];st.view=r.view;st.page=r.page}
      st.mem=checked(t);st.mt=t;st.clientMs=newer?r.clientMs:(lt||Date.now());st.updatedAt=sdk.serverTimestamp();
      tx.set(doc,st);return{r:r,t:t,newer:newer}})}).then(function(x){
      if(x.r&&stale(x.r))return;
      setMem(merge(localStamps(),x.t));
      if(x.newer&&(+localStorage.getItem(TK)||0)===lt)applyView(x.r);
      msg(manual?'☁ 동기화했습니다':'☁ 저장됨')}).catch(fail('동기화'))}
  /* 서버에서 불러오기: 병합하지 않고 이 기기의 기록을 서버 기록으로 바꾼다 */
  function loadServer(){if(!fbUser||!sdk)return;
    if(!confirm('이 기기의 외움·접힘·보기 모드를 서버 기록으로 바꿀까요? 서버에 없는 이 기기의 기록은 사라집니다.'))return;
    clearTimeout(pushT);
    return sdk.getDoc(ref()).then(function(snap){
      if(!snap.exists()){msg('☁ 서버에 저장된 기록이 없습니다');return}
      var r=snap.data();if(stale(r))return;
      setMem(stamps(r.mem,r.mt));applyView(r);msg('☁ 서버 기록을 불러왔습니다')}).catch(fail('불러오기'))}
  function syncClick(){
    if(!sdk){msg('☁ 동기화 모듈을 불러오는 중입니다. 잠시 뒤 다시 눌러 주세요.');initSdk();return}
    if(fbUser){if(confirm('로그아웃하고 이 기기의 동기화를 끌까요? (기기에 저장된 기록은 그대로 남습니다)'))sdk.signOut(auth);return}
    sdk.signInWithPopup(auth,new sdk.GoogleAuthProvider()).catch(function(e){msg('☁ 로그인 실패: '+(e.code||e.message))})}
  if(SYNC){syncUi();if(sbtn)sbtn.hidden=false;(window.requestIdleCallback||function(f){setTimeout(f,300)})(initSdk)}
  /* 쿼리 스트링 옵션: ?view=page&sec=h1-3&ex=1&mx=0&nu=0&emo=0&read=0&rev=1&open=1&hide=mem
     저장된 설정(localStorage)을 바꾸지 않고 이번 열기에만 적용한다 (적용 후 저장값 복원).
     view=page|scroll, sec=섹션id 또는 page=번호(1부터), ex=1 예문만 보기, mxo=1 혼합 예문만 보기, rev=1 한글→외국어,
     mx/nu/syn/emo/read/tone=0 숨기기·1 보이기, open=1 모두 보이기·0 모두 가리기, hide=mem|un 외운/안 외운 단어 숨기기 */
  try{
    var qs=new URLSearchParams(location.search);
    if(location.search.length>1){
      var KS=[EK,MK,NK,SK,TNK,VK,PK],snap={};KS.forEach(function(k){snap[k]=localStorage.getItem(k)});
      var qv=qs.get('view');if(qv==='page'||qv==='scroll')setView(qv==='page');
      var qsec=qs.get('sec'),qpg=parseInt(qs.get('page'),10),qi=-1;
      if(qsec&&document.getElementById(qsec))qi=secs.indexOf(document.getElementById(qsec));else if(qpg>=1&&qpg<=secs.length)qi=qpg-1;
      if(qi>=0){if(PM)goPage(qi);else{cur=qi;secs[qi].classList.remove('fold');secs[qi].scrollIntoView()}}
      if(qs.get('tone')==='0'||qs.get('tone')==='1')setTone(qs.get('tone')==='0');
      if(qs.get('mx')==='0'||qs.get('mx')==='1')setMx(qs.get('mx')==='0');
      if(qs.get('syn')==='0'||qs.get('syn')==='1')setSyn(qs.get('syn')==='0');
      if(qs.get('nu')==='0'||qs.get('nu')==='1')setNu(qs.get('nu')==='0');
      if(qs.get('emo')==='0'||qs.get('emo')==='1')setEmo(qs.get('emo')==='0');
      if(qs.get('read')==='0'||qs.get('read')==='1'){var qr=qs.get('read')==='0';[].forEach.call(document.querySelectorAll('.vocab'),function(u){u.classList.toggle('noread',qr)});[].forEach.call(document.querySelectorAll('[data-vact=read]'),function(b){b.setAttribute('aria-pressed',qr)})}
      if(qs.get('rev')==='1'){document.body.classList.add('vrev');[].forEach.call(document.querySelectorAll('[data-vact=rev]'),function(b){b.setAttribute('aria-pressed','true')});setEx(false)}
      if(qs.get('ex')==='1'&&qs.get('rev')!=='1')setEx(true);
      if(qs.get('mxo')==='1'&&qs.get('rev')!=='1'&&document.querySelector('[data-vact=mxonly]'))setMxOnly(true);
      if(qs.get('open')==='1'||qs.get('open')==='0')words.forEach(function(l){reveal(l,qs.get('open')==='1')});
      var qh=qs.get('hide');if(qh==='mem'||qh==='un'){var hb=document.querySelector('[data-vact=hide'+qh+']');if(hb)hb.click()}
      KS.forEach(function(k){if(snap[k]===null)localStorage.removeItem(k);else localStorage.setItem(k,snap[k])});
    }
  }catch(e){}
  /* 버튼을 누를 때마다 현재 옵션을 쿼리 스트링에 반영(history.replaceState). 기본값(보임·스크롤·일반 모드)은 생략하고,
     view=page, page=번호(페이지 모드일 때), ex=1, mxo=1, rev=1, mx|nu|emo|read=0 만 남긴다. sec·open·hide 는 일회성이라 지운다. */
  var URLK=['view','page','sec','ex','mxo','rev','tone','mx','nu','syn','emo','read','open','hide'],urlT=0;
  function syncUrl(){try{
    var q=new URLSearchParams(location.search),b=document.body;URLK.forEach(function(k){q.delete(k)});
    if(PM){q.set('view','page');q.set('page',cur+1)}
    if(b.classList.contains('exonly'))q.set('ex','1');
    if(b.classList.contains('mxonly'))q.set('mxo','1');
    if(b.classList.contains('vrev'))q.set('rev','1');
    if(b.classList.contains('notone'))q.set('tone','0');
    if(b.classList.contains('nomx'))q.set('mx','0');
    if(b.classList.contains('nonu'))q.set('nu','0');
    if(b.classList.contains('nosyn'))q.set('syn','0');
    if(b.classList.contains('noemo'))q.set('emo','0');
    if(document.querySelector('.vocab.noread'))q.set('read','0');
    var qs=q.toString();history.replaceState(null,'',location.pathname+(qs?'?'+qs:'')+location.hash)}catch(e){}}
  function schedUrl(){clearTimeout(urlT);urlT=setTimeout(syncUrl,0)}
  document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('[data-vact],nav a[href^="#"]'))schedUrl()});
  document.addEventListener('change',function(e){if(e.target.classList&&e.target.classList.contains('vpsel'))schedUrl()});
  document.addEventListener('keydown',function(e){if(e.key==='ArrowLeft'||e.key==='ArrowRight')schedUrl()});
  ready=true;
  count();
})();
