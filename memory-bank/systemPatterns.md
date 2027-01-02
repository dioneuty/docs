# 시스템 패턴

## 스킬 (.claude/skills)
- `visual-html-guide`: SKILL.md, template.html(CSS·JS·사이드바·다크모드 고정), svg-patterns.md(SVG 조합), ai-prompt-patterns.md(섹션 끝 `.ai` 박스). 가이드 = 섹션마다 그림 1개 이상 + AI 프롬프트 박스, 파일명 `<주제>-guide.html`.
- `vocab-html-guide`: SKILL.md, make_vocab.py(JSON→HTML), check_vocab.py(검증), enrich_vocab.py(악센트·어원), vocab.css/js, loan_origin_extra.json(외래어 원어 수동 매핑), data/(원본 JSON 3종). 단어장은 visual 템플릿 위에 얹되 AI 박스는 없음.

- `english-vocab-guide`: 영어(CEFR 단어·숙어) 전용 데이터 규칙·절차. 생성은 vocab-html-guide 스크립트 사용.

## 단어장 파이프라인
병렬 에이전트가 JSON 작성(중복 방지: 제외 목록·가나 행 분할) → `check_vocab.py` → `enrich_vocab.py`(a 악센트, k 어종, et 어원) → `make_vocab.py` → 헤드리스 Chrome 검증.
JSON 필드: w(표기) r(읽기) m(뜻) ex([원문, 번역]) u(예문 속 활용형, 밑줄용) a k et. 섹션: id/title/grp/intro/words.

## 단어장 동작
- 뜻 가림(`li.w` 에 `.on` 없으면 회색 막대), '뜻 보기'(비저장)와 '외움'(localStorage `vocab-mem:<경로>`)은 독립.
- 한글→외국어 모드(`body.vrev`): 외국어 가리고 예문 번역만 표시. 어원 줄(`.et`)은 펼친 카드만.
- 🔊: Web Speech API, 단어는 읽기(r), 예문은 원문 재생.

## 공통
- 새 페이지는 index.html 카드 추가(외국어는 언어별 '○○어 학습' 분류). 외부 데이터는 CC BY-SA 출처를 페이지 끝에 표기.
- 중국어 품사별 페이지는 zh-hsk1234.json 하나에서 `split_zh_pos.py` 로 생성(별도 데이터 파일 없음).
- 영어 품사별 페이지는 en-cefr.json 의 `split` 설정으로 make_vocab.py 가 생성(출력은 폴더). 예전 외움은 `data/en-cefr-oldorder.json` 대응표로 이전.
- 스페인어 품사별 페이지는 품사별 데이터 `data/es-<품사>.json` 에서 각각 `spanish-<품사>-words.html` 생성(통합 페이지 없음).
- `lang` 이 ja 인 단어장은 make_vocab.py 가 글꼴 목록에 Meiryo·Noto Sans JP·Yu Gothic 을 Malgun Gothic 앞에 넣는다(japanese-vocab-guide.html 은 직접 수정).

## 최근 본 페이지
- 각 문서(template.html 스크립트)가 `docs-recent` 에 기록, `index.html` 에서만 표시. 세부 페이지에는 방문 기록 UI 를 두지 않는다.

## 디자인 테마 (DevGuide Editorial, Stitch 시안)
- 원본은 `.claude/skills/visual-html-guide/theme.css`·`theme.js`(메인 전용 `index.css`). HTML 의 `dg-theme` 블록은 직접 고치지 않고 `python -X utf8 .claude/skills/visual-html-guide/apply_theme.py` 로 교체한다.
- template.html 에도 들어 있어 단어장 재생성에도 유지된다. 새 가이드를 만든 뒤에도 apply_theme.py 실행.
- 페이지별 액센트 색 대신 코발트 하나를 쓴다. 외부 글꼴·CDN 은 쓰지 않는다(Mona Sans·Noto Sans KR·Red Hat Mono 는 설치된 경우만).
