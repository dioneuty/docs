# Firebase 동기화 설정 (외움·접힘·보기 모드)

`make_vocab.py` 는 이 폴더에 `firebase-config.json` 이 있을 때만 동기화 버튼(☁)과 SDK 로더를 페이지에 넣는다. 없으면 기존처럼 `localStorage` 만 쓴다.

1. Firebase 콘솔에서 프로젝트 생성 → **빌드 > Firestore Database** 만들기(프로덕션 모드) → **빌드 > Authentication > Sign-in method** 에서 Google 사용 설정.
2. **Authentication > Settings > 승인된 도메인** 에 `dioneuty.github.io` 추가(로컬 테스트는 `localhost`).
3. **프로젝트 설정 > 내 앱 > 웹 앱 추가** 후 나오는 `firebaseConfig` 를 `firebase-config.example.json` 형식으로 `firebase-config.json` 에 저장.
4. **Firestore 규칙**(본인 문서만 읽고 쓰기):
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/vocab/{page} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```
5. 단어장 페이지를 다시 생성한다: `python -X utf8 make_vocab.py data/xxx.json ../../../xxx.html`.

## 동작
- 저장 위치: `users/{uid}/vocab/{페이지 이름}` 문서 1개 (mem 인덱스 배열, mt={인덱스: 변경 시각, 음수는 해제}, fold 섹션 id, view, page, n=단어 수, clientMs, updatedAt).
- 충돌: 외움은 단어마다 더 나중에 바꾼 쪽을 따라 병합한다(트랜잭션). 접힘·보기 모드·페이지는 마지막 변경 시각(`clientMs`)이 더 큰 쪽이 이긴다. 서버의 단어 수(n)가 화면보다 많으면 동기화를 건너뛴다(새로고침 필요).
- `⬇ 서버에서 불러오기`: 확인 후 이 기기의 기록을 병합 없이 서버 기록으로 바꾼다. 외움은 단어 순서(인덱스)로 저장하므로 **단어 순서를 바꾸면 기록이 어긋난다.**
- 쓰기는 변경 1.5초 뒤 한 번(디바운스, 읽기 1회 포함). 무료 한도(하루 쓰기 2만)에 충분하다.
- `apiKey` 는 공개되어도 되는 식별자이며 보안은 규칙과 승인된 도메인이 담당한다. 서비스 계정 키·비밀 값은 절대 넣지 않는다.
- 파일(`file://`)로 열면 Google 로그인이 안 된다(승인된 도메인 아님).
