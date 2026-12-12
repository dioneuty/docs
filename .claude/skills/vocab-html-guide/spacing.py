"""일본어 예문에 한국어식 띄어쓰기(문절 단위, 반각 공백)를 넣어 `exw` 필드로 저장한다.
사용: python -X utf8 spacing.py data.json [out.json]      (out 생략 시 data.json 덮어씀)
필요: pip install fugashi unidic-lite   (형태소 분석기. 별도 venv 권장)
 - `ex[0]` 은 원문(공백 없음) 그대로 두고, 표시용 `exw` 만 추가한다. 음성(🔊)·검증은 `ex[0]` 을 쓴다.
 - 규칙: 조사·조동사·접미사·문장부호는 앞말에 붙이고, て/で 뒤 보조동사(いる·しまう 등)·サ변 する 도 앞말에 붙인다.
   명사 뒤 명사, 부사·접속사·연체사는 새 문절로 띄운다. お/ご 같은 접두사는 뒷말에 붙인다."""
import json,sys
import fugashi
T=fugashi.Tagger()
import re
KANJI=lambda c: bool(re.match(r'[一-鿿]',c))
ATTACH_POS={'助詞','助動詞','接尾辞','補助記号'}
def bunsetsu(text):
    toks=[(w.surface,w.feature) for w in T(text)]
    out=[];cur='';prev=None;open_attach=False
    for i,(s,f) in enumerate(toks):
        p1,p2=f.pos1,f.pos2
        attach=False
        if cur=='' : attach=False
        elif open_attach: attach=True                       # 접두사·여는 괄호 뒤
        elif p1 in ATTACH_POS and not (p1=='補助記号' and p2=='括弧開'): attach=True
        elif p1=='動詞' and prev.pos1=='助詞' and prev_s in('に','と') and f.lForm in('スル','ヨル','ツク','タイスル','カンスル'): attach=True   # として・によって・について・に対して
        elif p1 in('動詞','形容詞') and p2=='非自立可能':
            pp1,pp2=prev.pos1,prev.pos2
            if pp1=='助詞' and prev_s in('て','で'): attach=True            # 食べ-て-いる
            elif pp1=='名詞' and f.lForm in('スル','デキル'): attach=True    # 勉強-する
        elif p1=='名詞' and p2=='助数詞' : attach=True                      # 数詞+助数詞
        elif p1=='名詞' and prev.pos1 in('名詞','代名詞') and len(s)==1 and KANJI(s): attach=True   # 新聞+社, 展覧+会, 九+時
        elif p1=='名詞' and prev.pos1=='名詞' and prev.pos2=='数詞' and p2=='数詞': attach=True
        if attach: cur+=s
        else:
            if cur: out.append(cur)
            cur=s
        open_attach=(p1=='接頭辞') or (p1=='補助記号' and p2=='括弧開')
        prev=f;prev_s=s
    if cur: out.append(cur)
    return ' '.join(out)
def glue_headword(sp,ex,key):
    """표제어(u 또는 w)가 예문 안에서 두 문절에 걸쳐 쪼개지지 않도록 그 구간 안의 공백을 없앤다(電話 番号 → 電話番号)."""
    p=ex.find(key)
    if p<0: return sp
    out='';pos=0;lo,hi=p,p+len(key)
    for c in sp:
        if c==' ':
            if lo<pos<hi: continue
            out+=c
        else:
            out+=c;pos+=1
    return out
def main(a):
    src=a[0];dst=a[1] if len(a)>1 else a[0]
    d=json.load(open(src,encoding='utf-8'));n=0
    for s in d['sections']:
        for w in s['words']:
            if w.get('ex'):
                sp=bunsetsu(w['ex'][0])
                sp=glue_headword(sp,w['ex'][0],w.get('u') or w['w'])
                assert sp.replace(' ','')==w['ex'][0].replace(' ',''),(w['w'],sp)
                w['exw']=sp;n+=1
    json.dump(d,open(dst,'w',encoding='utf-8'),ensure_ascii=False,indent=1)
    print('exw',n)
if __name__=='__main__': main(sys.argv[1:])
