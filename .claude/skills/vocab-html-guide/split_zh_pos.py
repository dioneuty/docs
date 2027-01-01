"""중국어 HSK 데이터(zh-hsk1234.json)를 대표 품사(pos[0])별 단어장 5장으로 생성한다.
사용(저장소 루트에서): python -X utf8 .claude/skills/vocab-html-guide/split_zh_pos.py
원본 데이터는 하나만 두고, 단어를 고치면 이 스크립트와 make_vocab.py 를 다시 돌린다."""
import json,os,tempfile,make_vocab
H=os.path.dirname(os.path.abspath(__file__))
PAGES=[ # 파일 접미사, 이름, 대표 품사, 이모지, 색(main, main_d, grad, hover, active)
 ('nouns','명사',('명사',),'📦',('#e11d48','#be123c','#fda4af','#fff1f2','#ffe4e6')),
 ('verbs','동사',('동사','조동사'),'🏃',('#0d9488','#0f766e','#5eead4','#f0fdfa','#ccfbf1')),
 ('adjectives','형용사',('형용사',),'🎨',('#7c3aed','#6d28d9','#c4b5fd','#f5f3ff','#ede9fe')),
 ('adverbs','부사',('부사',),'⚡',('#2563eb','#1d4ed8','#93c5fd','#eff6ff','#dbeafe')),
 ('others','기타 품사',('대명사','수사','양사','전치사','접속사','조사','감탄사','표현'),'🧩',('#b45309','#92400e','#fcd34d','#fffbeb','#fef3c7')),
]
OLD={'nouns':543,'verbs':326,'adjectives':120,'adverbs':77,'others':190} # 이름을 바꾸기 전(hsk12) 페이지의 단어 수
SMALL=8 # 이보다 작은 주제 섹션은 급수별 '그 밖의 주제'로 합친다
def sections(d,key,labels):
    out=[]
    for lv in ('1','2','3','4'):
        src=[(s,[w for w in s['words'] if w['pos'][0] in labels]) for s in d['sections'] if s['id'].startswith(f'h{lv}-')]
        if key=='others':
            secs=[{'id':f'h{lv}-p{i}','title':f'HSK{lv} · {p}','words':[w for _,ws in src for w in ws if w['pos'][0]==p]} for i,p in enumerate(labels)]
        else:
            secs=[{'id':s['id'],'title':s['title'],'words':ws} for s,ws in src if len(ws)>=SMALL]
            rest=[w for _,ws in src if len(ws)<SMALL for w in ws]
            if rest: secs.append({'id':f'h{lv}-etc','title':f'HSK{lv} · 그 밖의 주제','words':rest})
        secs=[s for s in secs if s['words']]
        if secs: secs[0]['grp']=f'HSK {lv}급'
        out+=secs
    return out
def main():
    d=json.load(open(os.path.join(H,'data','zh-hsk1234.json'),encoding='utf-8'))
    known={p for x in PAGES for p in x[2]}
    bad=[w['w'] for s in d['sections'] for w in s['words'] if not w.get('pos') or w['pos'][0] not in known]
    if bad: raise SystemExit('pos 없음/알 수 없는 품사: %s'%bad)
    for key,name,labels,emo,c in PAGES:
        secs=sections(d,key,labels);n=sum(len(s['words']) for s in secs)
        page=dict(d,migfrom={'from':f'chinese-hsk12-{key}-words','n':OLD[key]},title=f'HSK 1~4급 {name}',emoji=emo,sections=secs,
            sub=f'중국어 HSK 3.0 1~4급 중 대표 품사가 {name}인 단어 {n}개 — 체크하면 뜻·예문·유의어가 보입니다',
            color=dict(zip(('main','main_d','grad','hover','active'),c)))
        with tempfile.TemporaryDirectory() as t:
            p=os.path.join(t,'d.json');json.dump(page,open(p,'w',encoding='utf-8'),ensure_ascii=False)
            make_vocab.MISS.clear();make_vocab.main(p,f'chinese-hsk1234-{key}-words.html')
if __name__=='__main__': main()
