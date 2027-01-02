// 추천 학습 순서에 있는 가이드: 경로·단계 배지·다음 단계 버튼
(function(){
  var road=[['linux-guide','Linux·터미널','기초 도구'],['git-guide','Git','기초 도구'],['docker-guide','Docker','컨테이너·배포 자동화'],['kubernetes-guide','Kubernetes','컨테이너·배포 자동화'],['github-actions-guide','GitHub Actions','컨테이너·배포 자동화'],['terraform-guide','Terraform','클라우드·인프라'],['aws-ai-guide','AWS + AI','클라우드·인프라']];
  var f=location.pathname.split('/').pop().replace(/\.html$/,''),i=road.map(function(r){return r[0]}).indexOf(f);
  var head=document.querySelector('header'),main=document.querySelector('main');
  if(i<0||!head||!main)return;
  function el(tag,cls,text){var e=document.createElement(tag);e.className=cls;e.textContent=text;return e}
  document.body.appendChild(el('div','dg-crumb','› '+road[i][2]+' › '+road[i][1]));
  head.insertBefore(el('span','dg-step','STEP 0'+(i+1)+' · '+road[i][2]),head.firstChild);
  var p=el('div','dg-pager',''),back=el('a','','← 메인으로 돌아가기');back.href='index.html';p.appendChild(back);
  if(road[i+1]){var n=el('a','next','다음: '+road[i+1][1]+' →');n.href=road[i+1][0]+'.html';p.appendChild(n)}
  main.appendChild(p);
})();
