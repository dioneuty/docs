---
name: log-error-analyzer
description: 로그 메시지와 오류 메시지를 분석하여 원인을 빠르게 파악합니다. 로그 파일 분석, 스택 트레이스 해석, 예외 계층 구조 이해, 에러 코드 매핑이 필요할 때 사용합니다.
---

# 로그/에러 분석 스킬

## 빠른 원인 파악 워크플로우

로그나 에러 메시지를 받으면 다음 순서로 분석:

### 1단계: 예외 타입 식별

프로젝트의 예외 계층 구조:
```
RuntimeException
  └── CommonException (CustomErrorCode 포함 가능)
      └── DomainException (스택 트레이스 비활성화)
          └── 도메인별 예외 (OrderException, PaymentException 등)
```

**확인 사항:**
- 예외 클래스명으로 도메인 파악
- `CustomErrorCode` 포함 여부 확인
- `DomainException`인 경우 스택 트레이스가 비어있을 수 있음

### 2단계: 에러 코드 추출

에러 메시지 형식:
- `에러 메시지 (에러코드)` - CustomErrorCode만 사용
- `메시지 (에러코드, 에러메시지)` - 메시지 + CustomErrorCode

**에러 코드 위치:**
- `common/common/src/main/java/com/entasdfs/common/common/exception/CustomErrorCode.java` - 인터페이스
- 각 도메인/외부 도메인의 `*ErrorCode.java` 파일들
- 예: `MemberErrorCode`, `DeliveryErrorCode`, `IncheonDfsErrorCode`

### 3단계: 로그 레벨 확인

프로젝트 로그 레벨 패턴:
- `ERROR`: 치명적 오류, 즉시 조치 필요
- `WARN`: 경고, 재시도 가능한 실패, 허용된 응답
- `INFO`: 주요 비즈니스 로직 진행 상황
- `DEBUG`: 상세 디버깅 정보

**LogUtils 사용 패턴:**
```java
LogUtils.logException(log, e, message);  // CommonException의 logLevel 사용
log.error("메시지", e);                   // 일반 예외
log.warn("재시도 가능: {}", code);        // 재시도 가능한 실패
```

### 4단계: 스택 트레이스 분석

**중요 포인트:**
1. **최상위 예외** 확인 (원인)
2. **Caused by** 체인 추적
3. **프로젝트 코드 라인** 찾기 (com.entasdfs 패키지)
4. **외부 라이브러리 예외** 구분 (Spring, JOOQ, DB 드라이버 등)

**DomainException 특수성:**
- `fillInStackTrace()`가 비활성화되어 스택 트레이스가 없을 수 있음
- 메시지와 에러 코드로만 분석해야 함

### 5단계: 컨텍스트 정보 추출

로그 메시지에서 확인할 정보:
- `memberCode`, `partnerOrderCode`, `orderId` 등 비즈니스 키
- API 호출 정보 (`IF-803`, `IF-420` 등)
- 외부 시스템 응답 코드 (`IncheonDfsResponseCode` 등)
- 데이터 상태 (`stockAvailable`, `orderStatus` 등)

## 일반적인 오류 패턴

### 도메인 검증 오류
- **패턴**: `DomainException` + 검증 실패 메시지
- **위치**: `domain/*/domain/service/*Validator.java`
- **대응**: 입력 데이터 검증 로직 확인

### 외부 시스템 통신 오류
- **패턴**: `*ClientException`, `*RetryableException`
- **위치**: `external-domain/*/infrastructure/adaptor/client/`
- **대응**: 외부 API 응답 코드 확인, 재시도 가능 여부 확인

### 데이터베이스 오류
- **패턴**: `DataAccessException`, `SQLException`, JOOQ 예외
- **위치**: Repository, Query 클래스
- **대응**: 쿼리 로직, 데이터 무결성 확인

### 결제 시스템 오류
- **패턴**: `PgErrorCode`, `TossErrorCode` 등
- **위치**: `domain/payment/pg/`
- **대응**: PG사 에러 코드 문서 참조

## 분석 체크리스트

로그/에러 분석 시 다음을 확인:

```
[ ] 예외 타입과 계층 구조 파악
[ ] CustomErrorCode 추출 및 정의 위치 찾기
[ ] 로그 레벨 확인 (ERROR/WARN/INFO)
[ ] 스택 트레이스에서 프로젝트 코드 라인 식별
[ ] Caused by 체인 전체 추적
[ ] 비즈니스 키 추출 (주문번호, 회원코드 등)
[ ] 외부 시스템 응답 코드 확인
[ ] 관련 도메인/서비스 코드 위치 파악
[ ] 재시도 가능 여부 판단
[ ] 데이터 상태 확인 필요 여부
```

## 분석 결과 보고 형식

분석 결과는 다음 형식으로 제공:

```markdown
## 오류 분석 결과

### 기본 정보
- **예외 타입**: [예외 클래스명]
- **에러 코드**: [에러 코드 또는 없음]
- **로그 레벨**: [ERROR/WARN/INFO/DEBUG]
- **발생 위치**: [패키지.클래스.메서드:라인]

### 원인 분석
- **직접 원인**: [스택 트레이스 최상위 예외]
- **근본 원인**: [Caused by 체인 최하위 예외]
- **트리거**: [어떤 조건/데이터에서 발생]

### 컨텍스트
- **비즈니스 키**: [주문번호, 회원코드 등]
- **관련 도메인**: [order, payment 등]
- **외부 시스템**: [Core-POS, Incheon-DFS 등]

### 해결 방안
1. [구체적인 해결 방법]
2. [확인해야 할 데이터/상태]
3. [재시도 가능 여부]
```

## 빠른 참조

### 에러 코드 찾기
```bash
# 프로젝트 전체에서 에러 코드 검색
grep -r "ErrorCode" --include="*.java" | grep -i "[에러코드명]"
```

### 예외 클래스 찾기
```bash
# 예외 클래스 정의 찾기
find . -name "*Exception.java" | xargs grep -l "[예외클래스명]"
```

### 로그 파일 분석
- `logs/` 디렉토리의 `.txt` 파일들 확인
- 스택 트레이스에서 `com.entasdfs` 패키지 필터링
- 시간 순서로 로그 흐름 추적
