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
  count();
})();
