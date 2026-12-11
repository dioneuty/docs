"""단어장 HTML 생성기.
사용: python make_vocab.py data.json out.html
data.json 형식은 SKILL.md 참고. visual-html-guide/template.html 에 vocab.css/js 를 끼워 넣는다."""
import json,re,sys,html,os
H=os.path.dirname(os.path.abspath(__file__))
T=os.path.join(H,'..','visual-html-guide','template.html')
E=lambda s:html.escape(s,quote=False)
MISS=[]
def ul(w,sent):
    for key in (w['w'],w.get('r','')):
        if key and key in sent:
            a,b=sent.split(key,1)
            return E(a)+'<u>'+E(key)+'</u>'+E(b)
    MISS.append(w['w']);return E(sent)
def main(data,out):
    d=json.load(open(data,encoding='utf-8'));t=open(T,encoding='utf-8').read()
    c=d.get('color',{})
    t=t.replace('--main:#2563eb;','--main:%s;'%c.get('main','#e11d48')).replace('--main-d:#1e4db7;','--main-d:%s;'%c.get('main_d','#be123c'))
    t=t.replace('#60a5fa',c.get('grad','#fda4af')).replace('#eef3fd',c.get('hover','#fff1f2')).replace('#e1ebfc',c.get('active','#ffe4e6'))
    t=t.replace('🌳 {{주제}} 가이드',f"{d['emoji']} {d['title']} 단어장").replace('그림으로 배우는 {{주제}}',d['title'])
    nav='<nav>\n'+'\n'.join((('  <div class="grp">'+E(s['grp'])+'</div>\n') if s.get('grp') else '')+f'  <a href="#{s["id"]}">{n}. {E(s["title"])}</a>' for n,s in enumerate(d['sections'],1))+'\n</nav>'
    t=re.sub(r'<nav>.*?</nav>',lambda x:nav,t,count=1,flags=re.S)
    hdr=f"<header>\n  <h1>{d['emoji']} {E(d['title'])} 단어장</h1>\n  <p>{E(d['sub'])}</p>\n</header>"
    t=re.sub(r'<header>.*?</header>',lambda x:hdr,t,count=1,flags=re.S)
    tool='''  <div class="vtool">
    <button data-vact="show">모두 보이기</button><button data-vact="hide">모두 가리기</button>
    <button data-vact="read" aria-pressed="false">읽기 가리기</button><button data-vact="rev" aria-pressed="false">한글→외국어</button><button data-vact="shuffle">섞기</button><button data-vact="hidemem" aria-pressed="false">외운 단어 숨기기</button>
    <span class="vcount"></span>
  </div>
'''
    body=''
    for k,s in enumerate(d['sections']):
        lis=''
        for w in s['words']:
            ex=''
            if w.get('ex'):
                ex=f'<div class="ex"><span class="ja">{ul(w,w["ex"][0])}</span><span class="ko">{E(w["ex"][1])}</span></div>'
            lis+=f'      <li class="w"><label class="rv"><input type="checkbox" class="rvcb" aria-label="뜻 보기"><span class="jp">{E(w["w"])}</span><span class="rd">{E(w.get("r",""))}</span></label><div class="mr"><span class="mean">{E(w["m"])}</span><label class="mem"><input type="checkbox" class="memcb" aria-label="외움"> 외움</label></div>{ex}</li>\n'
        body+=f'<section id="{s["id"]}">\n  <h2>{k+1}. {E(s["title"])}</h2>\n'+(f'  <p>{E(s["intro"])}</p>\n' if s.get('intro') else '')+(tool if k==0 else '')+f'  <ul class="vocab">\n{lis}  </ul>\n</section>\n\n'
    t=re.sub(r'<main>.*?</main>',lambda x:'<main>\n\n'+body+'</main>',t,count=1,flags=re.S)
    css=open(os.path.join(H,'vocab.css'),encoding='utf-8').read();js=open(os.path.join(H,'vocab.js'),encoding='utf-8').read()
    t=t.replace('</style>',css+'</style>',1).replace('</body>','<script>\n'+js+'</script>\n</body>',1)
    open(out,'w',encoding='utf-8').write(t)
    n=sum(len(s['words']) for s in d['sections']);print('밑줄 못 찾은 단어:',MISS);print(out,len(d['sections']),'sections',n,'words')
if __name__=='__main__':main(sys.argv[1],sys.argv[2])
