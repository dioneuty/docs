"""단어장 HTML 생성기.
사용: python make_vocab.py data.json out.html
data.json 형식은 SKILL.md 참고. visual-html-guide/template.html 에 vocab.css/js 를 끼워 넣는다."""
import json,re,sys,html,os
H=os.path.dirname(os.path.abspath(__file__))
T=os.path.join(H,'..','visual-html-guide','template.html')
E=lambda s:html.escape(s,quote=False)
A=lambda s:html.escape(s,quote=True)
MISS=[]
def ul(w,sent):
    """예문에서 단어(u→w→r)에 밑줄. 띄어쓰기(exw)로 단어 안에 공백이 들어간 경우도 공백을 무시하고 찾는다."""
    for key in (w.get('u'),w['w'],w.get('r','')):
        if not key: continue
        if key in sent:
            a,b=sent.split(key,1)
            return E(a)+'<u>'+E(key)+'</u>'+E(b)
        idx=[i for i,c in enumerate(sent) if c!=' '];flat=''.join(sent[i] for i in idx);k=key.replace(' ','')
        p=flat.find(k)
        if p>=0 and k:
            s0,e0=idx[p],idx[p+len(k)-1]+1
            return E(sent[:s0])+'<u>'+E(sent[s0:e0])+'</u>'+E(sent[e0:])
    MISS.append(w['w']);return E(sent)
SMALL=set('ゃゅょぁぃぅぇぉゎ')
def mixed(m,wd=None):
    """혼합 예문(mx): 한국어 문장 속 [[외국어 단어]] 를 밑줄 친다. [[食べた|たべた]] 는 읽기를 위에 단다."""
    def word(x):
        w,_,r=x.partition('|')
        if not r and wd and w==wd['w']: return '<u>'+(rubyw(wd) or E(w))+'</u>'
        return '<u>'+(f'<ruby>{E(w)}<rt>{E(r)}</rt></ruby>' if r else E(w))+'</u>'
    return ''.join(word(x) if i%2 else E(x) for i,x in enumerate(re.split(r'\[\[(.*?)\]\]',m)))
TONE={'\u0304':'―','\u0301':'/','\u030c':'∨','\u0300':'\\'}
def tone_sym(y):
    """병음 음절의 성조 기호로 성조 부호를 고른다: 1성 ―, 2성 /, 3성 ∨, 4성 \\, 경성 ·"""
    import unicodedata
    for c in unicodedata.normalize('NFD',y):
        if c in TONE: return TONE[c]
    return '·'
def rubyw(w):
    """중국어 단어: 한자 글자 위에 성조 기호(rt)를 단다. 글자 수와 음절 수가 다르면 rb(글자별 병음 목록)를 쓰고, 그래도 안 맞으면 None."""
    syl=w.get('rb') or w.get('r','').split();ch=list(w['w'])
    if len(syl)!=len(ch): return None
    return ''.join(f'<ruby>{E(c)}<rt class="tn">{E(tone_sym(y))}</rt></ruby>' for c,y in zip(ch,syl))
def morae(r):
    m=[]
    for c in r:
        if m and c in SMALL: m[-1]+=c
        else: m.append(c)
    return m
def pitch(r,acc):
    """읽기를 모라로 나눠 높은 모라 위에 선을 긋는다. acc=[번호...] (첫 번호 기준으로 그림, 전부 [ ] 로 표기)"""
    if not acc or not r: return E(r)
    ms=morae(r);n=acc[0]
    out=''
    for i,x in enumerate(ms,1):
        hi=(i>=2 and (n==0 or i<=n)) if n!=1 else (i==1)
        if n>1 and i==1: hi=False
        out+=f'<span class="{"hi" if hi else "lo"}">{E(x)}</span>'
    return out+'<span class="acc" title="악센트 핵 위치(0=평판형)">['+','.join(map(str,acc))+']</span>'
def regroup(secs,least=20):
    """같은 급수의 작은 섹션을 순서대로 합친다(품사 분할 뒤 섹션이 잘게 쪼개지는 것 방지). 단어 순서는 유지."""
    out=[]
    for s in secs:
        last=out[-1] if out else None
        if last and last.get('grp')==s.get('grp') and len(last['words'])<least:
            last['words']+=s['words'];last['n']+=1
        else: out.append(dict(s,words=list(s['words']),n=1))
    for s in out:
        if s['n']>1: s['title']+=f" 외 {s['n']-1}개 주제";s.pop('intro',None)
    return out
def parts(data,d,outdir):
    """d['split']: 품사(r)별로 페이지를 나눈다. 예전 통합 페이지의 외움 번호를 옮길 대응표도 만든다."""
    sp=d['split'];order=json.load(open(os.path.join(os.path.dirname(data),sp['oldorder']),encoding='utf-8'))
    old={w:i for i,w in enumerate(order)};named=[r for p in sp['parts'] for r in p.get('r',[])]
    for p in sp['parts']:
        match=lambda w:w['r'] in p['r'] if p.get('r') else w['r'] not in named
        secs=[dict(s,words=[w for w in s['words'] if match(w)]) for s in d['sections']]
        secs=regroup([s for s in secs if s['words']])
        mig={'from':sp['from'],'idx':[old.get(w['w'],-1) for s in secs for w in s['words']]}
        ex=p.get('extra');credit=d.get('credit')
        if ex:
            # 다른 데이터의 단어(예: 숙어의 구동사)를 뒤에 붙인다. 외움은 순서 번호라 앞에 끼워 넣지 않는다
            x=json.load(open(os.path.join(os.path.dirname(data),ex['data']),encoding='utf-8'))
            more=[dict(s,grp=f"{ex['label']} · {s['grp']}" if s.get('grp') else None,words=[w for w in s['words'] if w['r'] in ex['r']]) for s in x['sections']]
            grp=None
            for s in more:  # 급수 라벨은 원래 첫 섹션에만 있을 수 있어 이어받는다
                if s['grp']: grp=s['grp']
                else: s['grp']=grp
            more=regroup([s for s in more if s['words']])
            mig['idx']+=[-1]*sum(len(s['words']) for s in more);secs+=more
        build(dict(d,title=p['title'],sub=p['sub'],sections=secs,credit=credit),os.path.join(outdir,p['file']),mig)
def main(data,out):
    """split 이 있으면 out 은 출력 폴더."""
    d=json.load(open(data,encoding='utf-8'))
    if d.get('split'): parts(data,d,out)
    else: build(d,out)
def build(d,out,mig=None):
    if mig is None and d.get('migfrom'):  # 파일 이름을 바꾼 페이지: 앞 n개 단어의 외움을 옛 경로에서 옮긴다
        mig={'from':d['migfrom']['from'],'idx':list(range(d['migfrom']['n']))}
    t=open(T,encoding='utf-8').read()
    c=d.get('color',{})
    t=t.replace('--main:#2563eb;','--main:%s;'%c.get('main','#e11d48')).replace('--main-d:#1e4db7;','--main-d:%s;'%c.get('main_d','#be123c'))
    t=t.replace('#60a5fa',c.get('grad','#fda4af')).replace('#eef3fd',c.get('hover','#fff1f2')).replace('#e1ebfc',c.get('active','#ffe4e6'))
    t=t.replace('🌳 {{주제}} 가이드',f"{d['emoji']} {d['title']} 단어장").replace('그림으로 배우는 {{주제}}',d['title'])
    nav='<nav>\n'+'\n'.join((('  <div class="grp">'+E(s['grp'])+'</div>\n') if s.get('grp') else '')+f'  <a href="#{s["id"]}">{n}. {E(s["title"])}</a>' for n,s in enumerate(d['sections'],1))+'\n</nav>'
    t=re.sub(r'<nav>.*?</nav>',lambda x:nav,t,count=1,flags=re.S)
    hdr=f"<header>\n  <h1>{d['emoji']} {E(d['title'])} 단어장</h1>\n  <p>{E(d['sub'])}</p>\n</header>"
    t=re.sub(r'<header>.*?</header>',lambda x:hdr,t,count=1,flags=re.S)
    lang=d.get('lang','ja-JP')
    if lang.startswith('ja'):
        # 일본어 글자는 Meiryo·Noto Sans JP·Yu Gothic 순으로 우선(한글·영문은 일본어 글꼴 앞뒤의 글꼴이 그대로 맡는다)
        t=t.replace('"Segoe UI","Malgun Gothic"','"Segoe UI",Meiryo,"Noto Sans JP","Yu Gothic","Malgun Gothic"')
        t=t.replace('"Noto Sans KR",','Meiryo,"Noto Sans JP","Yu Gothic","Noto Sans KR",')  # dg-theme 글꼴
    cfgp=os.path.join(H,'firebase-config.json')
    fb=json.load(open(cfgp,encoding='utf-8')) if os.path.exists(cfgp) and not d.get('nosync') else None
    tool=f'''  <div class="vtool" data-lang="{lang}">
    <button data-vact="view" aria-pressed="false" title="섹션을 한 장씩 넘겨 보기">📄 페이지 모드</button><span class="vpager"><button data-vact="prev" aria-label="이전 페이지">‹</button><select class="vpsel" aria-label="섹션 이동"></select><span class="vpg"></span><button data-vact="next" aria-label="다음 페이지">›</button></span>
    <span class="vfz"><button data-vact="fzdown" aria-label="글자 작게" title="글자 작게">가−</button><button data-vact="fzreset" title="기본 크기로">100%</button><button data-vact="fzup" aria-label="글자 크게" title="글자 크게">가＋</button></span>
    <span class="vfz"><button data-vact="ratedown" aria-label="음성 느리게" title="음성 느리게">🔊−</button><button data-vact="ratereset" title="기본 속도(0.9x)로">0.9x</button><button data-vact="rateup" aria-label="음성 빠르게" title="음성 빠르게">🔊＋</button></span>
    <button data-vact="show">모두 보이기</button><button data-vact="hide">모두 가리기</button>
    <button data-vact="read" aria-pressed="false">읽기 가리기</button><button data-vact="rev" aria-pressed="false">한글→외국어</button><button data-vact="exonly" aria-pressed="false">예문만 보기</button><button data-vact="emo" aria-pressed="false" title="단어 앞 연상 이모지 숨기기/보이기">이모지 숨기기</button><button data-vact="shuffle">섞기</button><button data-vact="hidemem" aria-pressed="false">외운 단어 숨기기</button><button data-vact="hideun" aria-pressed="false">안 외운 단어 숨기기</button>
    <span class="vsay-msg" role="status"></span><span class="vcount"></span>
  </div>
'''
    body='';n=0
    for k,s in enumerate(d['sections']):
        lis=''
        for w in s['words']:
            ex=''
            if w.get('ex'):
                mxh=f'<span class="mx"><span class="mxl">혼합</span>{mixed(w["mx"],w if lang.startswith("zh") else None)}<button class="say" data-mx="{A(w["mx"])}" aria-label="혼합 예문 듣기">🔊</button></span>' if w.get('mx') else ''
                ex=f'<div class="ex"><span class="ja">{ul(w,w.get("exw") or w["ex"][0])}</span><button class="say" data-say="{A(w["ex"][0])}" aria-label="예문 듣기">🔊</button><span class="ko">{E(w["ex"][1])}</span>{mxh}</div>'
            et=''
            emo=f'<span class="emo" aria-hidden="true">{w["emo"]}</span>' if w.get('emo') else ''
            pos=''.join(f'<span class="kind">{E(p)}</span>' for p in w.get('pos',[]))
            if pos or w.get('k') or w.get('et'):
                et='<div class="et">'+pos+(f'<span class="kind">{E(w["k"])}</span>' if w.get('k') else '')+(E(w['et']) if w.get('et') else '')+'</div>'
            nu=f'<div class="nu"><span class="nul">뉘앙스</span>{E(w["nu"])}</div>' if w.get('nu') else ''
            et+=nu
            if w.get('syn'):
                # 항목: 영어 [단어, 뜻] · 중국어 [단어, 병음, 뜻]
                zl=' lang="zh-CN"' if lang.startswith('zh') else ''
                et+='<div class="syn"><span class="syl">유의어</span>'+''.join(f'<span class="syi"><b{zl}>{E(x[0])}</b> '+(f'<span class="py">{E(x[1])}</span> ' if len(x)>2 else '')+f'{E(x[-1])}</span>' for x in w['syn'])+'</div>'
            n+=1
            ipa=f'<span class="ipa">/{E(w["ipa"])}/</span> ' if w.get('ipa') else ''
            cb=f'<input type="checkbox" class="rvcb" id="r{n}" aria-label="뜻 보기">'
            rb=rubyw(w) if lang.startswith('zh') else None
            if rb is None and lang.startswith('zh'): MISS.append('ruby:'+w['w'])
            jp=rb or E(w["w"]);rdh=f'<span class="rd">{ipa}{pitch(w.get("r",""),w.get("a"))}</span>'
            lis+=f'      <li class="w"><div class="wh"><label class="rv" for="r{n}">{emo}<span class="jp">{jp}</span>{rdh}</label><button class="say" data-say="{A(w["w"] if lang.startswith(("zh","en","id","es")) else (w.get("r") or w["w"]))}" aria-label="단어 듣기">🔊</button></div><div class="mr"><span class="mean">{E(w["m"])}</span></div>{et}<div class="exr">{cb}{ex}<label class="mem" title="외움"><input type="checkbox" class="memcb" aria-label="외움"></label></div></li>\n'
        body+=f'<section id="{s["id"]}">\n  <h2>{k+1}. {E(s["title"])}</h2>\n'+(f'  <p>{E(s["intro"])}</p>\n' if s.get('intro') else '')+f'  <ul class="vocab">\n{lis}  </ul>\n</section>\n\n'
    if d.get('credit'):
        body+='<p class="credit">'+E(d['credit'])+'</p>\n'
    elif any(w.get('a') or w.get('k') for s in d['sections'] for w in s['words']):
        body+='<p class="credit">악센트: Kanjium (Uros O.) 데이터, CC BY-SA 4.0 · 어종·한자음·외래어 원어: JMdict / KANJIDIC2 (EDRDG), CC BY-SA 4.0. 일부 외래어 원어는 사전에 없어 참고용으로 따로 적었습니다. 악센트는 표준어(도쿄) 기준이며 사전·화자에 따라 다를 수 있습니다.</p>\n'
    if lang.startswith('zh'):
        tool=tool.replace('<button data-vact="shuffle">','<button data-vact="tone" aria-pressed="false" title="한자 위 성조 기호 가리기/보이기">성조 기호 가리기</button><button data-vact="shuffle">',1)
    if any(w.get('mx') for s in d['sections'] for w in s['words']):
        tool=tool.replace('<button data-vact="shuffle">','<button data-vact="mx" aria-pressed="false" title="혼합 예문 숨기기/보이기">혼합 예문 숨기기</button><button data-vact="mxonly" aria-pressed="false" title="펼치기 전에는 혼합 예문만 보기">혼합 예문만 보기</button><button data-vact="shuffle">',1)
    if any(w.get('syn') for s in d['sections'] for w in s['words']):
        tool=tool.replace('<button data-vact="shuffle">','<button data-vact="syn" aria-pressed="false" title="유의어 줄 숨기기/보이기">유의어 숨기기</button><button data-vact="shuffle">',1)
    if any(w.get('nu') for s in d['sections'] for w in s['words']):
        tool=tool.replace('<button data-vact="shuffle">','<button data-vact="nu" aria-pressed="false" title="뉘앙스 줄 숨기기/보이기">뉘앙스 숨기기</button><button data-vact="shuffle">',1)
        body+='<p class="credit">뉘앙스 설명은 AI 가 작성한 참고용이며 사전·원어민 검수를 거치지 않았습니다. 실제 쓰임은 사전과 예문으로 함께 확인하세요.</p>\n'
    if any(w.get('syn') for s in d['sections'] for w in s['words']):
        body+='<p class="credit">유의어는 AI 가 작성한 참고용이며 사전·원어민 검수를 거치지 않았습니다. 뜻과 쓰임이 완전히 같지는 않을 수 있습니다.</p>\n'
    t=re.sub(r'<main>.*?</main>',lambda x:'<main>\n\n'+body+'</main>',t,count=1,flags=re.S)
    if fb:
        tool=tool.replace('    <span class="vsay-msg"','    <button id="vsyncBtn" data-vact="sync" hidden>☁ 동기화 로그인</button><button id="vsyncNow" data-vact="syncnow" hidden>↻ 지금 동기화</button><button id="vsyncLoad" data-vact="syncload" hidden>⬇ 서버에서 불러오기</button>\n    <span class="vsay-msg"',1)
    t=t.replace('<header>','<button id="vmenuBtn" type="button" aria-label="단어 옵션 메뉴" aria-expanded="false" title="옵션">⚙</button>\n'+tool+'<header>',1)
    css=open(os.path.join(H,'vocab.css'),encoding='utf-8').read();js=open(os.path.join(H,'vocab.js'),encoding='utf-8').read()
    t=t.replace('</style>',css+'</style>',1).replace('</body>',('<script>window.VMIG='+json.dumps(mig,separators=(',',':'))+';</script>\n' if mig else '')+('<script>window.VSYNC_CONFIG='+json.dumps(fb,ensure_ascii=False)+';</script>\n' if fb else '')+'<script>\n'+js+'</script>\n</body>',1)
    open(out,'w',encoding='utf-8').write(t)
    n=sum(len(s['words']) for s in d['sections']);print('밑줄 못 찾은 단어:',MISS);print(out,len(d['sections']),'sections',n,'words')
if __name__=='__main__':main(sys.argv[1],sys.argv[2])
