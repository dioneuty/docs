# 현재 상태
- 최근 커밋: 2b907d5(memory-bank), 5f0eb6b(동사·5단 예외동사 단어장·악센트·어원).
- 이번 작업: CLAUDE.md 추가, memory-bank 를 실제 저장소·스킬 구조에 맞게 갱신.
- 알려진 한계: 한국 한자음은 다음자 단어에서 생략, 외래어 원어 150개는 AI 작성(참고용), 어종 태그 일부 미판정, 악센트 없는 단어(명사 39·동사 139) 비움, 실제 음성 재생 미검증.
- 다음 후보: N3 단어 보충, 한자음·원어 사전 대조, 다른 언어 단어장, 가이드 내용 최신화 점검.
- 결정: 기기 간 동기화 백엔드는 Firebase(Spark, Firestore+Google 로그인). Supabase 무료 플랜은 1주일 비활성 시 일시정지돼 제외. 코드는 구현됨, 프로젝트 생성·firebase-config.json 은 사용자 몫(.claude/skills/vocab-html-guide/FIREBASE_SETUP.md).
- 영어 CEFR 단어장 추가(index 카드 포함). 한계: 레벨 배정·예문·번역 사전 미검수, 실제 음성 재생 미검증. 다음 후보: Oxford 3000/EVP 대조, C1 이상, 구동사·숙어.
