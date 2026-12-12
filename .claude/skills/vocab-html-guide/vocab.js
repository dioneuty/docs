/* ===== 단어장 스크립트 ===== */
(function(){
  /* 뜻 보기(.rvcb)는 세션 내 임시 상태, 외움(.memcb)은 localStorage 에 저장 */
  var KEY='vocab-mem:'+location.pathname;
  var words=[].slice.call(document.querySelectorAll('.vocab .w'));
  var saved={};try{saved=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}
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
      save();count();
    }
  });
  function reveal(li,on){li.querySelector('.rvcb').checked=on;li.classList.toggle('on',on)}
  function save(){try{localStorage.setItem(KEY,JSON.stringify(saved))}catch(e){}}
  function count(){[].forEach.call(document.querySelectorAll('.vcount'),function(e){e.textContent='외움 '+memN+' / '+words.length})}
  /* 급수/섹션 접기: 제목을 눌러 섹션을, 툴바 버튼으로 급수 전체를 접고 편다 */
  var secs=[].slice.call(document.querySelectorAll('main section'));
  secs.forEach(function(s){var h=s.querySelector('h2');if(h){h.setAttribute('tabindex','0');h.setAttribute('role','button');h.setAttribute('aria-expanded','true')}});
  var FK='vocab-fold:'+location.pathname;
  function saveFold(){var o=secs.filter(function(s){return s.classList.contains('fold')}).map(function(s){return s.id});try{if(o.length)localStorage.setItem(FK,JSON.stringify(o));else localStorage.removeItem(FK)}catch(e){}}
  function fold(s,f){s.classList.toggle('fold',f);var h=s.querySelector('h2');if(h)h.setAttribute('aria-expanded',!f);syncGrp();saveFold()}
  function syncGrp(){[].forEach.call(document.querySelectorAll('[data-vact=fold]'),function(b){
    var ss=secs.filter(function(s){return s.dataset.g===b.dataset.g});
    var all=ss.length&&ss.every(function(s){return s.classList.contains('fold')});
    b.setAttribute('aria-pressed',all);b.textContent=(all?'▸ ':'▾ ')+b.textContent.slice(2)})}
  try{var fs=JSON.parse(localStorage.getItem(FK)||'[]');secs.forEach(function(s){if(fs.indexOf(s.id)>=0){s.classList.add('fold');var h=s.querySelector('h2');if(h)h.setAttribute('aria-expanded','false')}});syncGrp()}catch(e){}
  document.addEventListener('click',function(e){
    var h=e.target.closest('main section>h2');if(h){fold(h.parentNode,!h.parentNode.classList.contains('fold'));return}
    var a=e.target.closest('nav a[href^="#"]');if(a){var t=document.getElementById(a.getAttribute('href').slice(1));if(t&&t.classList.contains('fold'))fold(t,false)}
  });
  document.addEventListener('keydown',function(e){
    if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('main section>h2')){e.preventDefault();e.target.click()}
  });
  document.addEventListener('click',function(e){
    var b=e.target.closest('[data-vact]');if(!b)return;var a=b.dataset.vact;
    if(a==='fold'){var ss=secs.filter(function(s){return s.dataset.g===b.dataset.g});var f=!ss.every(function(s){return s.classList.contains('fold')});ss.forEach(function(s){s.classList.toggle('fold',f);var h=s.querySelector('h2');if(h)h.setAttribute('aria-expanded',!f)});syncGrp();saveFold()}
    if(a==='show')words.forEach(function(l){reveal(l,true)});
    if(a==='hide')words.forEach(function(l){reveal(l,false)});
    if(a==='read'){var p=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',p);[].forEach.call(document.querySelectorAll('.vocab'),function(u){u.classList.toggle('noread',p)})}
    if(a==='rev'){var r=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',r);document.body.classList.toggle('vrev',r)}
    if(a==='hidemem'){var h=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',h);document.body.classList.toggle('hidemem',h)}
    if(a==='shuffle'){[].forEach.call(document.querySelectorAll('.vocab'),function(u){var l=[].slice.call(u.children);for(var i=l.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=l[i];l[i]=l[j];l[j]=t}l.forEach(function(x){u.appendChild(x)})})}
  });
  /* 상단 툴바: 마우스 휠로 가로 이동 (스크롤바는 숨김) */
  var vt=document.querySelector('.vtool');if(vt)vt.addEventListener('wheel',function(e){if(vt.scrollWidth>vt.clientWidth&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){vt.scrollLeft+=e.deltaY;e.preventDefault()}},{passive:false});
  /* 음성 듣기 (Web Speech API) — 기기에 일본어 음성이 있어야 소리가 난다 */
  var msgEl=document.querySelector('.vsay-msg'),tool=document.querySelector('.vtool'),lang=(tool&&tool.dataset.lang)||'ja-JP',msgT;
  function msg(t){if(!msgEl)return;msgEl.textContent=t;clearTimeout(msgT);msgT=setTimeout(function(){msgEl.textContent=''},6000)}
  function say(text,btn){
    if(!('speechSynthesis' in window)){msg('이 브라우저는 음성 재생을 지원하지 않습니다.');return}
    var ss=window.speechSynthesis;ss.cancel();
    var u=new SpeechSynthesisUtterance(text);u.lang=lang;u.rate=0.9;
    var vs=ss.getVoices(),pre=lang.slice(0,2).toLowerCase();
    var v=vs.filter(function(x){return x.lang&&x.lang.toLowerCase().indexOf(pre)===0})[0];
    if(v)u.voice=v;else if(vs.length)msg('이 기기에는 '+lang+' 음성이 없어 소리가 안 나거나 어색할 수 있어요. 운영체제의 언어 설정에서 일본어 음성을 설치해 보세요.');
    u.onstart=function(){btn.classList.add('playing')};
    u.onend=u.onerror=function(){btn.classList.remove('playing')};
    ss.speak(u);
  }
  document.addEventListener('click',function(e){
    var b=e.target.closest('.say');if(!b)return;e.preventDefault();say(b.dataset.say,b);
  });
  if('speechSynthesis' in window)window.speechSynthesis.getVoices();
  count();
})();
