# 진행 기록
- 가이드 10개: AWS AI, Claude Code, Claude Code 팁, Docker, Git, GitHub Actions, Kubernetes, Linux, Terraform, 일본어 어휘 가이드. 예제 버전 최신화 완료.
- 단어장: 명사 1764(N5 351/N4 300/N3 1113), 동사 756(N5 98/N4 144/N3 514), 5단 예외동사 74.
- 스킬: vocab-html-guide(외움·밑줄·음성·역방향·대규모 절차·악센트/어원), visual-html-guide(단어장 예외 규칙 반영).
- 미완: activeContext 의 '다음 후보'.
- 완료: 일본어 형용사 단어장(japanese-adjectives-words.html, 231개: N5 70·N4 58·N3 103, 15섹션, 데이터 data/ja-adjectives.json). 급수는 공식 목록이 없어 추정, 악센트·어원(a/k/et)·이모지 미적용.
- 완료: 중국어 HSK 3.0 1~2급 단어장(chinese-hsk12-words.html, 1256개, 데이터 data/zh-hsk12.json). 공식 기준(1급 500·2급 772)과 수가 다름.
- 완료: 일본어 부사 단어장(japanese-adverbs-words.html, 9섹션 183개, 데이터 data/ja-adverbs.json). 뜻·예문 AI 작성(사전 미대조, credit 에 명시), 악센트·어원 없음, exw 적용. 검증: check_vocab 0건, 밑줄 누락 0, 헤드리스 Chrome 에서 카드 183개·콘솔 오류 없음(체크 동작·모바일·음성은 미검증).
- 완료: 영어 CEFR A1~B2 단어장(english-cefr-words.html, 2062개: A1 460/A2 558/B1 520/B2 524, 109섹션, 데이터 data/en-cefr.json). 공식 목록이 없어 레벨은 AI 분류(Oxford 3000 등 참고, 미대조). r=품사(한글), 🔊은 w(영어)를 읽음(make_vocab.py 가 lang en/zh 로 분기), 대문자·활용형은 u 에 정확히 기입.
- 완료: 단어장 툴바에 '이모지 숨기기' 토글(`data-vact=emo`, body.noemo, localStorage `vocab-noemo:경로`) 추가, 일본어 3종·중국어 단어장 재생성. 브라우저 실제 클릭 동작은 미검증.
