# 병렬 에이전트 — 참조 (슬라이스·프롬프트)

## 1. `external-domain/core-pos` 슬라이스 예시

| 슬라이스 | 경로 (corepos 패키지 아래) | 비고 |
|---------|---------------------------|------|
| A | `order/presentation/**` | Controller 진입점 |
| B | `order/application/service/**`, `order/application/integration/**` | 유스케이스·이벤트 |
| C | `order/application/data/**`, `order/domain/**`, `order/infrastructure/**` | DTO·쿼리·컨버터 — **파일 많으면** `dto/request`, `dto/response`, `domain+infra` 로 C를 2~3분할 권장 |
| D | `claim/**` | 클레임 |
| E | `delivery/**` | 배송 |
| F | `product/**`, `presentation/filter/**` | 상품 조회·인바운드 필터 |

**목록 뽑기(예시, 저장소 루트에서 경로 조정):**

- Slice A: `external-domain/core-pos/src/main/java/.../corepos/order/presentation/**/*.java`
- 나머지 슬라이스도 동일하게 디렉터리별 glob.

## 2. Task/서브에이전트용 프롬프트 템플릿

아래를 그대로 복사한 뒤 `Slice X`, `Base`, `Files`만 채운다.

```text
Workspace root: c:\workspace-megazone\order

작업: 아래 Files에 한해서만 한국어 Javadoc 및 클래스/퍼블릭 API 주석을 추가한다.
로직·시그니처·동작은 변경하지 않는다.

금지: 리팩터, 대량 포맷, 이 목록에 없는 파일 수정, 미사용 import 제거, dead code 삭제.

Base (이하 경로는 Base 아래 상대 경로):
external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/

Slice: <A|B|C|D|E|F>

Files (edit only these):
- <path relative to Base>
- ...

우선순위: 클래스 설명 → public API → 비자명한 분기/외부 IF 맥락. 변수명 반복 설명은 쓰지 않는다.

완료 후: 수정한 파일 경로 목록과 파일당 한 줄 요약을 표로 보고한다.
```

## 3. 공통 지침 한 블록 (슬라이스 무관)

주석이 아닌 다른 작업(예: 마크다운 문서 분할 작성)에도 재사용 가능하다. `<작업 설명>`만 바꾼다.

```text
공통 규칙:
- 지정된 Files 목록만 편집한다.
- 목록 외 파일·설정·테스트는 건드리지 않는다.
- 동작/의미 변경 금지(해당 시).
- 포맷만 보기 좋게 하려는 전역 정리 금지.
- import·미사용 코드 정리 금지(명시적으로 요청한 경우만 예외).
- 기존 파일의 주석/문서 톤에 맞춘다.
```

## 4. 회고 3줄 템플릿

```markdown
1. 병렬도: 슬라이스 수 N, 동일 파일 충돌 유/무, git status로 범위 일치 여부.
2. 슬라이스 크기: 가장 무거운 슬라이스와 다음에 쪼갤 방식.
3. 프롬프트: 지켜진 점 / 이탈한 점(예: import 제거) / 다음에 넣을 한 줄 강화 문구.
```
