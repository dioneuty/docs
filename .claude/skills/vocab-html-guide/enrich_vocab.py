"""단어장 데이터에 악센트·어원 정보를 공개 사전 데이터로 채운다 (추측으로 쓰지 않는다).

사용:
  python -X utf8 enrich_vocab.py data.json out.json --accents accents.txt --jmdict JMdict_e.gz --kanjidic kanjidic2.xml.gz

채우는 필드(없으면 비워 둠):
  a   악센트 번호 리스트 (Kanjium accents.txt, (단어, 읽기) 일치 항목만)
  k   어종: 漢語 / 和語 / 混種語 / 외래어 / 和製英語
  et  어원 설명: 외래어 원어(JMdict lsource), 한자 구성의 한국 한자음(KANJIDIC2)

데이터 출처·라이선스 (페이지에 출처 표기가 필요하다)
  - Kanjium (Uros O.) accents.txt — CC BY-SA 4.0. 원본 README 가 요구하는 문구:
    "The pitch accent notation ... were provided by Uros O. through his free database."
  - JMdict / KANJIDIC2 (EDRDG, https://www.edrdg.org/edrdg/licence.html) — CC BY-SA 4.0
  내려받은 데이터 파일은 신뢰할 수 없는 외부 파일이므로 별도의 빈 폴더에 두고 경로만 넘긴다.
"""
import gzip,json,re,sys,collections
import xml.etree.ElementTree as ET

def hira(s): return ''.join(chr(ord(c)-0x60) if 'ァ'<=c<='ヶ' else c for c in s)
KATA=re.compile(r'^[゠-ヿー・]+$')
KANJI=re.compile(r'[一-鿿々]')
LANG={'eng':'영어','ger':'독일어','fre':'프랑스어','por':'포르투갈어','dut':'네덜란드어','ita':'이탈리아어','spa':'스페인어','rus':'러시아어','chi':'중국어','kor':'한국어','ara':'아랍어','lat':'라틴어','gre':'그리스어','hun':'헝가리어','swe':'스웨덴어','nor':'노르웨이어','dan':'덴마크어','fin':'핀란드어','ain':'아이누어','hin':'힌디어','tur':'튀르키예어','heb':'히브리어','pol':'폴란드어','cze':'체코어','ind':'인도네시아어','may':'말레이어','tha':'태국어','vie':'베트남어','geo':'조지아어','per':'페르시아어','san':'산스크리트어','tgl':'타갈로그어'}

def load_accents(p):
    d=collections.defaultdict(list)
    for l in open(p,encoding='utf-8'):
        t=l.rstrip('\n').split('\t')
        if len(t)==3: d[t[0]].append((hira(t[1]),[int(x) for x in t[2].split(',') if x.strip().isdigit()]))
    return d

def load_jmdict(p):
    """단어/읽기 -> [(읽기집합, lsource 리스트)] (lsource 있는 항목만)"""
    idx=collections.defaultdict(list)
    with gzip.open(p,'rb') as f:
        for ev,el in ET.iterparse(f):
            if el.tag!='entry': continue
            ls=[]
            for s in el.iter('sense'):
                for l in s.iter('lsource'):
                    ls.append((l.get('{http://www.w3.org/XML/1998/namespace}lang','eng'),(l.text or '').strip(),l.get('ls_wasei')=='y',l.get('ls_type')))
            if ls:
                kebs=[k.text for k in el.iter('keb')];rebs=[hira(r.text) for r in el.iter('reb')]
                for key in set(hira(k) for k in kebs)|set(rebs): idx[key].append((set(rebs),ls))
            el.clear()
    return idx

def load_kanjidic(p):
    d={}
    with gzip.open(p,'rb') as f:
        for ev,el in ET.iterparse(f):
            if el.tag!='character': continue
            lit=el.findtext('literal')
            on=[hira(r.text) for r in el.iter('reading') if r.get('r_type')=='ja_on']
            kun=[r.text for r in el.iter('reading') if r.get('r_type')=='ja_kun']
            ko=[r.text for r in el.iter('reading') if r.get('r_type')=='korean_h']
            d[lit]={'on':on,'kun':kun,'ko':ko}
            el.clear()
    return d

KO_FIX={'芸':'예','台':'대','予':'예','万':'만','担':'담'}  # KANJIDIC2 의 첫 한국 음이 신자체 때문에 어긋나는 글자 보정
VOICE=dict(zip('かきくけこさしすせそたちつてとはひふへほ','がぎぐげござじずぜぞだぢづでどばびぶべぼ'))
def variants_on(o,first,last):
    v={o}
    if not first and o[0] in VOICE: v.add(VOICE[o[0]]+o[1:])
    if not last and o[-1] in 'くきつち': v.add(o[:-1]+'っ')
    if not first and not last: pass
    return v
def kun_forms(k):
    k=k.lstrip('-');stem=k.split('.')[0];full=k.replace('.','').replace('-','')
    v={stem,full}
    return {x for x in v if x}
def variants_kun(k,first):
    out=set()
    for f in k:
        out.add(f)
        if not first and f[0] in VOICE: out.add(VOICE[f[0]]+f[1:])
    return out

def align(chars,reading,kd,mode):
    """모든 한자를 mode('on'|'kun'|'any') 읽기로 reading 에 정렬할 수 있는지. 'any' 는 사용된 종류 집합을 반환"""
    n=len(chars)
    def rec(i,pos):
        if i==n: return {frozenset()} if pos==len(reading) else set()
        info=kd.get(chars[i])
        if not info: return set()
        res=set()
        first=(i==0);last=(i==n-1)
        cands=[]
        if mode in('on','any'):
            for o in info['on']:
                for v in variants_on(o,first,last): cands.append((v,'on'))
        if mode in('kun','any'):
            ks=set()
            for k in info['kun']: ks|=kun_forms(k)
            for v in variants_kun(ks,first): cands.append((v,'kun'))
        for s,kind in cands:
            if reading.startswith(s,pos):
                for r in rec(i+1,pos+len(s)): res.add(r|{kind})
        return res
    return rec(0,0)

def classify(w,r,kd):
    """(어종 태그, 한자 구성 문자열 or '') 를 돌려준다. 확실하지 않으면 태그는 ''."""
    stem=w[:-2] if w.endswith('する') and len(w)>2 else w
    kj=[c for c in stem if KANJI.match(c)]
    ko=''
    def ko1(c):
        if c in KO_FIX: return KO_FIX[c]
        k=kd.get(c,{}).get('ko',[])
        return k[0] if len(set(k))==1 else None   # 음이 여러 개인 글자는 어느 것이 맞는지 알 수 없으므로 생략
    if kj and all(ko1(c) for c in kj):
        ko=''.join(f"{c}({ko1(c)})" for c in kj)
    tag=''
    if KATA.match(w): return '외래어',''
    if kj and any(KATA.match(c) for c in stem if not KANJI.match(c)) and re.search(r'[゠-ヿ]',stem): return '混種語',ko
    rd=hira(r)
    if w.endswith('する') and len(w)>2:
        rd=rd[:-2] if rd.endswith('する') else rd
    if kj and all(KANJI.match(c) for c in stem) and '々' not in stem:
        kinds=align(list(stem),rd,kd,'any')
        if kinds:
            sets=[set(k) for k in kinds]
            if any(s=={'on'} for s in sets): tag='漢語'
            elif any(s=={'kun'} for s in sets): tag='和語'
            else: tag='混種語'
    elif kj and re.search(r'[぀-ゟ]',stem) and not stem.startswith(('お','ご')):
        tag='和語'
    return tag,ko

def main(a):
    src,out=a[0],a[1]
    P=lambda k:a[a.index(k)+1]
    extra=json.load(open(a[a.index('--extra')+1],encoding='utf-8')) if '--extra' in a else {}
    acc=load_accents(P('--accents'));jm=load_jmdict(P('--jmdict'));kd=load_kanjidic(P('--kanjidic'))
    d=json.load(open(src,encoding='utf-8'))
    st=collections.Counter()
    for s in d['sections']:
        for w in s['words']:
            W,R=w['w'],hira(w.get('r',''))
            # 악센트
            for rr,nums in acc.get(W,[]):
                if (rr==R or rr=='') and nums:
                    if rr=='' and not KATA.match(W) and not re.fullmatch(r'[぀-ゟー]+',W): continue
                    w['a']=nums;st['accent']+=1;break
            # 어종·어원
            tag,ko=classify(W,w.get('r',''),kd)
            et=''
            if tag=='외래어':
                for rebs,ls in jm.get(hira(W),[]):
                    if R in rebs or not rebs:
                        parts=[]
                        wasei=any(x[2] for x in ls)
                        for lang,text,ws,lt in ls:
                            nm=LANG.get(lang,lang)
                            parts.append(f"{nm} {text}".strip() if text else nm)
                        if wasei: tag='和製英語'
                        et=(' + '.join(parts))
                        if wasei: et='일본에서 만든 영어식 표현 ('+et+')'
                        st['loan-origin']+=1;break
            elif ko: et='한국 한자음: '+ko
            if tag=='외래어' and not et and W in extra:
                et=extra[W]+' (참고용·사전 미대조)';st['loan-extra']+=1
            if tag: w['k']=tag;st['tag']+=1
            if et: w['et']=et;st['et']+=1
            st['words']+=1
    json.dump(d,open(out,'w',encoding='utf-8'),ensure_ascii=False,indent=1)
    print(dict(st))
if __name__=='__main__': main(sys.argv[1:])
