# 프로젝트 개요
초보자용 "그림으로 배우는 ○○" 단일 HTML 가이드 모음. 외부 의존성 없음(CDN·이미지·외부 CSS/JS 금지).
- 저장소: github.com/dioneuty/docs, 배포: https://dioneuty.github.io/docs/
- 기본 독자: 해당 주제를 처음 보는 초보자, 언어는 한국어

## 저장소 구성 (루트)
| 경로 | 내용 |
|---|---|
| `index.html` | 목차 페이지(카드 추가 시 갱신, 분류별) |
| 가이드 13개 | aws-ai, claude-code, claude-code-tips, docker, git, github-actions, kubernetes, linux, terraform, japanese-vocab-guide, orca-editor-guide, chinese-grammar-guide, mixed-sentence-guide `*.html` |
| 단어장 | japanese-nouns-words(86섹션), japanese-verbs-words(46), japanese-godan-exceptions(4), japanese-adjectives-words(15), japanese-adverbs-words(9), chinese-hsk1234-words |
| 스페인어 단어장 | spanish-nouns·verbs·adjectives·adverbs·others-words |
| `.claude/skills/` | 이 저장소 작업용 스킬: visual-html-guide, vocab-html-guide |
| `skills/`, `agents/` | 별개의 참고 자료: Java/Spring 프로젝트용 스킬·에이전트 정의 모음(layered-architecture, jooq-helper, playwright-e2e-api 등 + memory-bank-manager). 다른 프로젝트 현장에서 쓰려고 보관한 것. 이 저장소의 HTML 작업과 무관하며 수정·삭제하지 않는다 |
| `프롬프트.md` | 가이드 생성용 프롬프트 메모 |
| `memory-bank/`, `CLAUDE.md` | 에이전트 컨텍스트 문서 |
