# CLAUDE.md

작업을 시작하기 전에 `memory-bank/` 의 6개 파일(projectbrief → productContext → systemPatterns → techContext → activeContext → progress)을 읽는다.

## 규칙
- 의미 있는 작업을 마치면 `memory-bank/activeContext.md` 와 `progress.md` 를 갱신한다. 구조·절차가 바뀌면 `systemPatterns.md`/`techContext.md` 도 갱신한다.
- 가이드 HTML 은 `.claude/skills/visual-html-guide`, 단어장은 `.claude/skills/vocab-html-guide` 스킬을 따른다.
- 단어장은 HTML 이 아니라 `.claude/skills/vocab-html-guide/data/*.json` 을 수정한 뒤 `make_vocab.py` 로 재생성한다.
- 새 페이지는 `index.html` 카드에 추가한다.
- Windows 에서 파이썬은 `python -X utf8` 로 실행한다.
- 커밋·푸시는 사용자가 요청할 때만. 메시지는 한국어, 끝에 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- 보고할 때 검증한 것과 못 한 것을 구분한다. 근거 없는 데이터를 지어내지 않는다.
