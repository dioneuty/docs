# 기술 맥락
- 순수 HTML/CSS/JS 단일 파일, 인라인 SVG. 빌드 도구 없음(파이썬 스크립트만).
- Windows: 파이썬은 `python -X utf8`. 내려받은 데이터는 별도 빈 폴더에 두고 `python -I` 로 읽는다.
- 데이터 출처: Kanjium accents.txt(악센트), JMdict_e(외래어 원어), KANJIDIC2(한국 한자음) — 모두 CC BY-SA 4.0, 파생 데이터도 동일 조건.
- 검증: 헤드리스 Chrome CDP 스크립트로 JS 오류, 가로 스크롤(1280/390px), `main` max-width 980px 확인. 음성 재생은 설치된 일본어 음성이 필요해 헤드리스에서 실제 소리는 검증 불가(speak 호출만 확인).
- 커밋: 한국어 메시지 + Co-Authored-By 줄, 요청 시에만.
- 성능: 대용량 단어장은 `content-visibility:auto`(카드)로 렌더링을 줄였다. 측정은 scratchpad의 CDP 스크립트(노드 수·모드 전환 시간). 가상 스크롤은 Ctrl+F 가 깨져 채택하지 않음.
- 일본어 예문 띄어쓰기: spacing.py(fugashi+unidic-lite)가 exw 필드를 생성, 단어 추가·수정 후 재실행. 원문 ex[0]은 불변(TTS·검증용).
