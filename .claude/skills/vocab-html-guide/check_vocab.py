"""단어장 데이터(JSON) 검사·중복 제거 도구.
사용: python -X utf8 check_vocab.py data.json [--exclude 기존단어.txt] [--fix out.json]
 - 필수 필드(w, r, m, ex[2]) 누락, 단어 중복(전체/제외 목록과), 예문 밑줄 대상(u 또는 w)이 예문에 없는 경우
 - 한글 필드(뜻·번역·제목·소개)에 섞인 엉뚱한 문자(중국어 간체자, 아르메니아 문자 등)
 - 혼합 예문(mx)이 있으면 [[ ]] 개수·표제어 일치·바깥 문장 언어
 - 유의어(syn)는 [영어, 한글 뜻] 쌍, 표제어와 다른 말
 - --fix: 중복 단어를 앞쪽(낮은 레벨) 우선으로 제거한 파일을 저장
(Windows 콘솔은 cp949 라 -X utf8 없이 한자를 출력하면 UnicodeEncodeError 가 난다)"""
import json,re,sys,unicodedata
ALLOWED=('CJK','HIRAGANA','KATAKANA','HANGUL','LATIN','FULLWIDTH','HALFWIDTH','KATAKANA-HIRAGANA')
def odd_chars(t):
    out=[]
    for c in t:
        if c.isalpha() and unicodedata.name(c,'?').split()[0] not in ALLOWED: out.append(c)
    return out
def mx_errors(w,lang):
    """혼합 예문(mx): [[ ]] 하나, 영어 단어·중국어는 표제어 그대로(영어 숙어는 활용형 허용: 표제어와 한 단어 이상 일치), 바깥은 한국어."""
    m=w['mx'];found=re.findall(r'\[\[(.*?)\]\]',m);out=re.sub(r'\[\[.*?\]\]','',m)
    if len(found)!=1 or '[' in out or ']' in out: return ['mx괄호오류']
    err=[];t=found[0].split('|')[0];k=w['w']
    phrase=lang.startswith('en') and ' ' in k and set(t.lower().split())&set(k.lower().split())  # 숙어는 활용형·my/his 등 실제 형태 허용
    if lang[:2] in ('en','zh','id') and not phrase and t.lower() not in (k.lower(),re.sub('^be ','',k.lower())): err.append('mx표제어불일치')
    base=[re.sub('^(el|la|los|las) ','',x).lower() for x in k.split(', ')]  # 스페인어: 관사를 빼고, 남녀형은 둘 중 하나
    if lang.startswith('es') and t.lower() not in base+[k.lower()]: err.append('mx표제어불일치')
    if not re.search('[가-힣]',out): err.append('mx한국어없음')
    if lang[:2] in ('en','id','es') and re.search('[a-z]{2,}',out): err.append('mx바깥외국어')
    if odd_chars(out) or (not lang.startswith('ja') and re.search('[\u4e00-\u9fff]',out)): err.append('mx이질문자')
    return err
def main(argv):
    path=argv[0];ex=set();fix=None
    if '--exclude' in argv: ex=set(open(argv[argv.index('--exclude')+1],encoding='utf-8').read().split())
    if '--fix' in argv: fix=argv[argv.index('--fix')+1]
    d=json.load(open(path,encoding='utf-8'))
    seen={};problems=[];dup=0
    for s in d['sections']:
        keep=[]
        for w in s['words']:
            k=w['w']
            if not(w.get('m') and w.get('ex') and len(w['ex'])==2): problems.append(('필드누락',s['id'],k))
            elif w.get('exw') and w['exw'].replace(' ','')!=w['ex'][0].replace(' ',''): problems.append(('띄어쓰기본문불일치',s['id'],k))
            elif (w.get('u') or k) not in w['ex'][0] and (w.get('r') or k) not in w['ex'][0]: problems.append(('밑줄대상없음',s['id'],k))
            for field,t in (('뜻',w.get('m','').split(' · 활용')[0]),('번역',(w.get('ex') or ['',''])[-1])):
                if re.search(r'[\u4e00-\u9fff]',t): problems.append(('한글필드에한자',s['id'],k))
                o=odd_chars(t)
                if o: problems.append(('이질문자',s['id'],k+' '+''.join(o)))
            if 'mx' in w:
                for e in mx_errors(w,d.get('lang','')): problems.append((e,s['id'],k))
            if d.get('lang','').startswith(('en','es')) and 'syn' in w and not all(len(x)==2 and x[0].lower()!=k.lower() and re.search('[A-Za-z0-9]',x[0]) and not re.search('[가-힣]',x[0]) and re.search('[가-힣]',x[1]) and not odd_chars(x[1]) and not re.search(r'[\u4e00-\u9fff]',x[1]) for x in w['syn']): problems.append(('유의어형식',s['id'],k))
            if k in seen or k in ex: dup+=1;problems.append(('중복',s['id'],k));continue
            seen[k]=s['id'];keep.append(w)
        if fix: s['words']=keep
    for s in d['sections']:
        for t in (s['title'],s.get('intro','')):
            o=[c for c in odd_chars(t)]
            if o: problems.append(('제목/소개 이질문자',s['id'],''.join(o)))
    n=sum(len(s['words']) for s in d['sections'])
    print(f"섹션 {len(d['sections'])}개, 단어 {n}개, 문제 {len(problems)}건 (중복 {dup})")
    for p in problems[:40]: print(' ',*p)
    if fix:
        d['sections']=[s for s in d['sections'] if s['words']]
        json.dump(d,open(fix,'w',encoding='utf-8'),ensure_ascii=False,indent=1);print('저장:',fix)
    return 1 if [p for p in problems if p[0]!='중복'] else 0
if __name__=='__main__': sys.exit(main(sys.argv[1:]))
