---
name: handover-document-plan
description: 인수인계서 계획을 생성합니다. 로컬 git 기록과 소스 차이를 분석하여 변경사항을 정리하고, Claude Desktop 등에서 docx 파일을 만들 때 필요한 지침을 출력합니다. Use when creating handover documents, 인수인계서, or documenting code changes for transfer.
---

# Handover Document Plan (인수인계서 계획)

인수인계서를 작성하기 위해 git 기록과 소스 차이를 분석하고, **Claude Desktop 등에서 docx를 만들 때 사용할 지침**을 생성합니다. docx 파일을 직접 만들지 않고, docx 생성에 필요한 구조화된 지침을 출력합니다.

## 사용 시점

- 인수인계서 작성 전 변경사항 정리
- 특정 기간/브랜치의 개발 이력 문서화
- 신규·수정 로직에 대한 설명 초안 작성
- Claude Desktop 등에 붙여넣어 docx 생성할 지침 준비

---

## 워크플로우

### 1. 분석 범위 확인

사용자에게 확인할 항목:
- [ ] **기간**: 언제부터 언제까지? (예: 최근 1개월, 특정 날짜 범위)
- [ ] **브랜치**: main? develop? 특정 feature 브랜치?
- [ ] **비교 기준**: 특정 커밋/태그와 비교? (예: `main` vs `HEAD`)

기본값: `main`(또는 `master`)과 현재 `HEAD` 비교, 또는 `git log`로 최근 N개 커밋

### 2. Git 기록 분석

다음 명령으로 변경 이력 수집:

```bash
# 최근 커밋 목록 (기간 지정 시 --since 사용)
git log --oneline -50
git log --since="2025-01-01" --until="2025-03-12" --oneline

# 브랜치 간 차이
git log main..HEAD --oneline
git diff main..HEAD --stat
```

### 3. 소스 차이 분석

```bash
# 변경된 파일 목록
git diff main..HEAD --name-status

# 파일별 상세 diff (핵심 파일만)
git diff main..HEAD -- path/to/file.java
```

**name-status 해석**:
- `A`: Added (신규)
- `M`: Modified (수정)
- `D`: Deleted (삭제)
- `R`: Renamed (이름 변경)

### 4. 변경사항 분류

| 분류 | 설명 | 문서화 포인트 |
|------|------|---------------|
| **신규 추가** | 새 파일, 새 클래스/메서드 | 목적, 입력/출력, 호출 경로 |
| **수정** | 기존 로직 변경 | 변경 전/후, 변경 이유 |
| **삭제** | 제거된 코드 | 삭제 이유, 대체 방식 |

### 5. 도메인/모듈별 그룹핑

Order 프로젝트 구조에 맞춰 그룹핑:
- `domain/order`: 주문 도메인
- `domain/claim`: 클레임 도메인
- `domain/payment`: 결제 도메인
- `domain/settlement`: 정산 도메인
- `external-domain/core-system`: Core System 연동
- `external-domain/core-pos`: Core POS 연동
- `external-domain/incheon-dfs`: 인천 DFS 연동

---

## 출력 형식: docx 생성 지침

다음 구조로 **지침 문서**를 생성합니다. 이 지침을 Claude Desktop 등에 붙여넣어 "이 내용으로 docx 인수인계서를 만들어줘"라고 요청할 수 있습니다.

```markdown
# [인수인계서] docx 생성 지침

## 문서 메타정보
- 프로젝트: Order System (주문 관리 시스템)
- 분석 기간: YYYY-MM-DD ~ YYYY-MM-DD
- 분석 범위: main..HEAD (또는 지정 범위)

## docx에 포함할 섹션 및 내용

### 1. 개요
[프로젝트 개요, 분석 기간 요약 2~3문장]

### 2. 변경사항 요약
| 구분 | 건수 | 주요 내용 |
|------|------|----------|
| 신규 | N건 | ... |
| 수정 | N건 | ... |
| 삭제 | N건 | ... |

### 3. 도메인별 상세 변경사항

#### 3.1 [도메인명] (예: external-domain/core-system)
**신규 추가**
- **[파일/클래스명]**: [한 줄 설명]
  - 목적: [왜 추가했는지]
  - 위치: [패키지/경로]
  - 주요 로직: [핵심 동작 2~3문장]

**수정**
- **[파일/클래스명]**: [한 줄 설명]
  - 변경 전: [기존 동작]
  - 변경 후: [새 동작]
  - 변경 이유: [왜 수정했는지]

#### 3.2 [다음 도메인]
...

### 4. API/엔드포인트 변경 (해당 시)
- `POST /path`: [변경 내용]
- `GET /path`: [변경 내용]

### 5. 설정/환경 변경 (해당 시)
- application-*.yaml, 환경 변수 등

### 6. 주의사항 및 인수인 시 확인 사항
- [테스트 시 확인할 점]
- [배포 시 주의점]
- [관련 문서/플랜 링크]
```

---

## 체크리스트

분석 시 확인:
- [ ] `git status`로 uncommitted 변경 여부 확인 (포함할지 사용자에게 확인)
- [ ] `.cursor/plans/` 내 관련 plan 파일 참조 (변경 배경 파악)
- [ ] `docs/` 내 분석 문서 참조 (금액, IF 연동 등)
- [ ] order-project-structure-navigator로 파일 역할 파악

---

## docx 생성 시 활용

생성된 지침을 **Claude Desktop** 등에 붙여넣을 때:

1. 지침 전체를 복사
2. "위 지침대로 MS Word docx 형식 인수인계서를 작성해줘. 제목은 'Order 시스템 인수인계서', 본문은 한글, 표는 포함해줘" 등으로 요청
3. Claude Desktop은 docx를 직접 생성할 수 있으므로, 지침이 구조화되어 있으면 일관된 docx 생성 가능

---

## 참고

- **프로젝트 구조**: [order-project-structure-navigator](order-project-structure-navigator/SKILL.md)
- **docx 생성 상세 지침**: [reference.md](reference.md)
- **출력 예시**: [examples.md](examples.md)
