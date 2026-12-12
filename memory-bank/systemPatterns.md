# 시스템 패턴
- 스킬: `.claude/skills/visual-html-guide`(템플릿·SVG 패턴), `.claude/skills/vocab-html-guide`(단어장).
- 단어장 파이프라인: 병렬 에이전트가 JSON 작성 → `check_vocab.py` 검증(중복·밑줄·이상 문자) → `enrich_vocab.py`(악센트 a, 어종 k, 어원 et) → `make_vocab.py`로 HTML 생성.
- 원본 데이터: `.claude/skills/vocab-html-guide/data/ja-*.json`. HTML을 직접 고치지 말고 JSON 수정 후 재생성.
- 새 페이지는 `index.html`에 카드 추가(분류 '🎌 외국어 학습').
- 외부 데이터(Kanjium, JMdict, KANJIDIC2)는 CC BY-SA 4.0 — 페이지 끝 출처 표기 필수.
