# 현재 상태
- 최근 커밋: 2b907d5(memory-bank), 5f0eb6b(동사·5단 예외동사 단어장·악센트·어원).
- 이번 작업: 일본어 부사 단어장 추가(index 카드 포함).
- 알려진 한계: 한국 한자음은 다음자 단어에서 생략, 외래어 원어 150개는 AI 작성(참고용), 어종 태그 일부 미판정, 악센트 없는 단어(명사 39·동사 139) 비움, 실제 음성 재생 미검증.
- 다음 후보: N3 단어 보충, 한자음·원어 사전 대조, 다른 언어 단어장, 가이드 내용 최신화 점검.
- 결정: 기기 간 동기화 백엔드는 Firebase(Spark, Firestore+Google 로그인). Supabase 무료 플랜은 1주일 비활성 시 일시정지돼 제외. 코드는 구현됨, 프로젝트 생성·firebase-config.json 은 사용자 몫(.claude/skills/vocab-html-guide/FIREBASE_SETUP.md).
- 최근 작업: 일본어 형용사 단어장 추가(い/な 구분, `m` 끝에 (い형용사)/(な형용사)). 악센트(enrich_vocab)·어원·이모지는 아직 안 채움 — 다음 후보.
- 영어 CEFR 단어장 추가(index 카드 포함). 한계: 레벨 배정·예문·번역 사전 미검수, 실제 음성 재생 미검증. 다음 후보: Oxford 3000/EVP 대조, C1 이상, 구동사·숙어.
- 최근 작업: 단어장 이모지 숨기기/보이기 버튼 추가(vocab.js·css·make_vocab.py, 페이지별 설정 기억). Firebase 동기화 대상은 아님.
- 최근 작업: Orca 에디터 사용법 가이드 추가(orca-editor-guide.html, 10섹션, index 'AI 코딩 도구' 카드). 근거는 orca.dev/docs 의 editing/·model/quick-open·settings 원문(2026-12-17 확인). Windows 단축키 중 문서 미명시 항목은 표에 '문서 미명시'로 표기. 헤드리스 Edge 로 렌더링만 확인(클릭·복사·모바일 미검증).
