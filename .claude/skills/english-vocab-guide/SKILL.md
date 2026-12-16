---
name: english-vocab-guide
description: 영어 단어장·숙어장 HTML 페이지를 CEFR(A1·A2·B1·B2) 레벨별로 만든다. 영어 단어(en-cefr)와 숙어·구동사·관용구(en-idioms) 두 종류의 데이터 형식, 레벨 배정 기준, 병렬 에이전트 작성·중복 제거·검사·생성·index 카드 추가 절차를 담았다. 실제 HTML 생성은 vocab-html-guide 의 make_vocab.py·check_vocab.py 를 쓴다. 사용자가 영어 단어장, 영어 숙어/구동사 단어장, CEFR 레벨 단어장, C1 등 상위 레벨 확장, 기존 영어 단어장 보강을 요청할 때 사용.
---

# 영어 단어장 제작 스킬 (CEFR)

공통 엔진(카드 UI·뜻 가림·외움·밑줄·🔊·역방향·툴바)은 `../vocab-html-guide/` 를 그대로 쓴다. 이 스킬은 **영어 전용 데이터 규칙과 절차**만 다룬다. 동작 규칙·파일 구조는 `vocab-html-guide/SKILL.md` 참고.

## 현재 산출물
| 페이지 | 데이터 | 규모 |
|---|---|---|
| `english-cefr-words.html` 단어 | `vocab-html-guide/data/en-cefr.json` | 2062개(A1 460/A2 558/B1 520/B2 524), 109섹션 |
| `english-idioms-words.html` 숙어 | `vocab-html-guide/data/en-idioms.json` | 350개(A1 60/A2 93/B1 100/B2 97), 20섹션 |

## 데이터 형식 (공통)
`lang:"en-US"`. 필드: `w` 표제어, `r` 한글 유형, `m` 한글 뜻, `ex` [영어 예문, 한글 번역], `u` 예문 속 실제 형태.
- 🔊 은 `w` 를 읽는다(영어는 읽기 필드가 따로 없음). `r` 은 읽기가 아니라 **품사/유형 라벨**.
- `u` 는 예문의 연속된 부분 문자열이어야 한다. 문장 첫머리 대문자(`Get up`)·활용(`gets up`, `came up with`)을 정확히 적는다.
- 섹션: `id`(접두사로 담당 구분) / `grp`(레벨 라벨, 예 `A2 · 초급`) / `title`(`A2 · ○○`) / `words`. 섹션당 20~25개.
- `credit` 필수: 레벨은 AI 분류, 뜻·예문은 AI 작성·사전 미대조임을 밝힌다. 색은 단어 인디고(#4f46e5), 숙어 틸(#0d9488).

### 단어(en-cefr)
`r` = 명사/동사/형용사/부사/대명사… 대표 용법 하나. 주제별 섹션.

### 숙어(en-idioms)
`r` = 구동사 / 관용구 / 고정 표현. `w` 는 기본형(`look for`), 예문에서 숙어 **중간에 다른 말이 끼지 않게** 쓴다(`call back` 은 `call you back` 이 되어 밑줄이 어긋남 → 예문을 `call back` 이 붙도록 바꾼다). 문법 항목(be going to, used to)은 제외하고 어휘적 숙어만. 단어 하나로 충분한 건 제외, 2단어 이상만. 비속어·은어·사어 제외.

## 레벨 기준 (공식 목록 없음 → AI 분류)
- 참고: Oxford 3000/5000, English Vocabulary Profile, 일반 교재 순서. 출처마다 한 단계 다를 수 있다.
- A1 최기초·고빈도 / A2 일상 / B1 일상 관용구·중급 구동사 / B2 덜 흔하지만 널리 쓰이는 표현.
- 경계 항목은 **낮은 레벨에 남긴다**(중복 제거가 낮은 레벨 우선).

## 작업 순서
1. 레벨별 에이전트 병렬 작성(레벨당 1개). 임시 파일 `data/_xxx-a1.json` 등, 섹션 id 접두사를 레벨마다 다르게(`ia1-`, `ib2-`…). 프롬프트에 넣을 것: 형식 예시, `u` 규칙, 확실한 것만(지어내기 금지), 다른 레벨과 겹치지 않기, 한글 필드에 한자·타 문자 금지, 저장 후 `check_vocab.py` 자체 실행.
2. 레벨 순서(A1→B2)로 `sections` 를 이어 붙여 최종 JSON 작성.
3. `cd .claude/skills/vocab-html-guide && python -X utf8 check_vocab.py data/<파일>.json --fix data/<파일>.json` 로 레벨 간 중복 제거(낮은 레벨 우선) 후 다시 `check_vocab.py` 로 0건 확인. 숙어는 실제로 약 20%가 레벨 간 중복이었다(442→350). 목표 수는 중복 제거 뒤 줄어든다는 전제로 잡는다.
4. 생성: `python -X utf8 make_vocab.py data/<파일>.json ../../../<파일>-words.html` → "밑줄 못 찾은 단어: []".
5. `index.html` 의 영어 카드 바로 뒤에 카드 추가, `memory-bank/activeContext.md`·`progress.md` 갱신.
6. 임시 파일(`data/_*.json`) 삭제.

## 확장 아이디어
C1·C2 레벨, 구동사 전용 페이지(`r`=구동사만, 전치사별 섹션), 콜로케이션, Oxford 3000/EVP 와 대조해 레벨 보정.

## 보고할 한계
레벨 배정·뜻·예문·번역은 AI 작성이며 사전·원어민 검수 전. 헤드리스 검증으로 실제 음성 재생·체크 클릭 동작은 확인하지 못한다(영어 음성은 대부분 OS 기본 설치). 레벨 경계로 보고된 항목 목록을 함께 알린다.
