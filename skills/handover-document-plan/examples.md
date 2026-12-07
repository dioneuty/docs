# 인수인계서 계획 출력 예시

handover-document-plan 스킬 실행 시 출력되는 **docx 생성 지침** 예시입니다.

---

## 예시 1: Core System 정산 연동 변경

```markdown
# [인수인계서] docx 생성 지침

## 문서 메타정보
- 프로젝트: Order System (주문 관리 시스템)
- 분석 기간: 2025-02-01 ~ 2025-03-12
- 분석 범위: main..HEAD

## docx에 포함할 섹션 및 내용

### 1. 개요
Order 시스템의 Core System 정산 연동 모듈에서 본부 DB 연결 구조를 분리하고, CoreSalesLinkService 오류를 해결하기 위한 변경이 수행되었습니다. external-domain/core-system 모듈의 DataSource 설정 및 Repository 구현체가 수정되었습니다.

### 2. 변경사항 요약
| 구분 | 건수 | 주요 내용 |
|------|------|----------|
| 신규 | 2건 | CoreDataSourceConfig, HeadquartersCoreSalesLinkService |
| 수정 | 4건 | CoreSalesLinkService, CoreSalesHeaderCommandRepositoryImpl 등 |
| 삭제 | 0건 | - |

### 3. 도메인별 상세 변경사항

#### 3.1 external-domain/core-system

**신규 추가**
- **CoreDataSourceConfig**: 본부 DB 전용 DataSource 설정
  - 목적: Core System 본부 DB와 기존 DB 분리
  - 위치: `external-domain/core-system/.../common/datasource/CoreDataSourceConfig.java`
  - 주요 로직: `@Configuration`으로 coreDataSource 빈 정의, application-core-system.yaml의 `core.datasource` 설정 사용

- **HeadquartersCoreSalesLinkService**: 본부 전용 매출 연동 서비스
  - 목적: 본부 DB를 사용하는 매출 연동 처리 분리
  - 위치: `.../settlement/application/service/core/HeadquartersCoreSalesLinkService.java`
  - 주요 로직: CoreSalesHeaderCommandRepository 등 본부 Repository 주입, 매출 헤더/디테일/결제이력 저장

**수정**
- **CoreSalesLinkService**: DataSource 분리 대응
  - 변경 전: 단일 DataSource로 본부/일반 혼용
  - 변경 후: HeadquartersCoreSalesLinkService로 본부 처리 위임
  - 변경 이유: 본부 DB 연결 오류(CoreSalesLinkService) 해결

- **CoreSalesHeaderCommandRepositoryImpl**: 본부 DataSource 사용
  - 변경 전: 기본 DataSource 사용
  - 변경 후: @Qualifier("coreDataSource") JdbcTemplate 주입
  - 변경 이유: 본부 tb_sales_header 등 테이블에 정확히 저장

### 4. API/엔드포인트 변경
- 해당 없음 (배치/내부 호출)

### 5. 설정/환경 변경
- `application-core-system.yaml`: `core.datasource` URL, username, password 추가
- 본부 DB 접속 정보 별도 설정 필요

### 6. 주의사항 및 인수인 시 확인 사항
- 본부 DB 접속 권한 및 URL 확인
- CoreSalesLinkService 호출 시 본부/일반 구분 로직 검증
- 관련 플랜: .cursor/plans/coresaleslinkservice_오류_분석_e53e200c.plan.md
```

---

## 예시 2: 최소 출력 (변경 적음)

```markdown
# [인수인계서] docx 생성 지침

## 문서 메타정보
- 프로젝트: Order System
- 분석 기간: 2025-03-01 ~ 2025-03-10
- 분석 범위: main..HEAD (커밋 5건)

## docx에 포함할 섹션 및 내용

### 1. 개요
최근 10일간 주로 버그 수정 및 로그 개선이 수행되었습니다.

### 2. 변경사항 요약
| 구분 | 건수 | 주요 내용 |
|------|------|----------|
| 신규 | 0건 | - |
| 수정 | 3건 | 예외 메시지 개선, 로그 레벨 조정 |
| 삭제 | 0건 | - |

### 3. 도메인별 상세 변경사항

#### 3.1 domain/claim
**수정**
- **ClaimProcessService**: 예외 메시지에 에러 코드 포함
  - 변경 이유: 인수인 담당자가 로그에서 원인 파악 용이하도록

### 6. 주의사항
- 특별한 배포 절차 없음
```

---

## 사용 흐름

1. Cursor에서: "인수인계서 계획 생성해줘. main과 HEAD 비교해서"
2. 스킬이 git 분석 후 위와 같은 지침 출력
3. 지침 전체 복사 → Claude Desktop에 붙여넣기
4. "위 지침대로 docx 인수인계서 만들어줘" 요청
5. Claude Desktop이 docx 생성
