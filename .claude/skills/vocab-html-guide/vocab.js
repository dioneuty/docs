/* ===== 단어장 스크립트 ===== */
(function(){
  /* 뜻 보기(.rvcb)는 세션 내 임시 상태, 외움(.memcb)은 localStorage 에 저장 */
  var KEY='vocab-mem:'+location.pathname;
  var words=[].slice.call(document.querySelectorAll('.vocab .w'));
  var saved={};try{saved=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}
  words.forEach(function(li,i){
    var rv=li.querySelector('.rvcb'),mc=li.querySelector('.memcb');
    if(saved[i]){mc.checked=true;li.classList.add('mem')}
    rv.addEventListener('change',function(){li.classList.toggle('on',rv.checked)});
    mc.addEventListener('change',function(){li.classList.toggle('mem',mc.checked);save();count()});
  });
  function reveal(li,on){li.querySelector('.rvcb').checked=on;li.classList.toggle('on',on)}
  function save(){var o={};words.forEach(function(li,i){if(li.classList.contains('mem'))o[i]=1});try{localStorage.setItem(KEY,JSON.stringify(o))}catch(e){}}
  function count(){var n=words.filter(function(l){return l.classList.contains('mem')}).length;
    [].forEach.call(document.querySelectorAll('.vcount'),function(e){e.textContent='외움 '+n+' / '+words.length})}
  document.addEventListener('click',function(e){
    var b=e.target.closest('[data-vact]');if(!b)return;var a=b.dataset.vact;
    if(a==='show')words.forEach(function(l){reveal(l,true)});
    if(a==='hide')words.forEach(function(l){reveal(l,false)});
    if(a==='read'){var p=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',p);[].forEach.call(document.querySelectorAll('.vocab'),function(u){u.classList.toggle('noread',p)})}
    if(a==='rev'){var r=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',r);document.body.classList.toggle('vrev',r)}
    if(a==='hidemem'){var h=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',h);document.body.classList.toggle('hidemem',h)}
    if(a==='shuffle'){[].forEach.call(document.querySelectorAll('.vocab'),function(u){var l=[].slice.call(u.children);for(var i=l.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=l[i];l[i]=l[j];l[j]=t}l.forEach(function(x){u.appendChild(x)})})}
  });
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
