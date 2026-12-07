---
name: memory-bank-manager
description: Memory Bank 파일 구조를 이해하고 체계적으로 관리합니다. update memory bank 명령 시 모든 파일을 리뷰하고 업데이트하며, 프로젝트 컨텍스트를 지속적으로 유지합니다.
---

# Memory Bank Manager

Memory Bank는 AI 어시스턴트가 프로젝트를 이해하고 지속적으로 작업할 수 있도록 하는 핵심 지식 저장소입니다.

## Memory Bank 구조

Memory Bank는 `.cursor/rules/` 디렉토리에 Markdown 파일로 저장됩니다.

### 필수 파일 (Core Files)

```
.cursor/rules/
├── projectbrief.md          # 프로젝트의 기초 문서
├── productContext.md        # 프로젝트가 존재하는 이유
├── activeContext.md         # 현재 작업 포커스
├── systemPatterns.md        # 시스템 아키텍처
├── techContext.md           # 사용 기술
└── progress.md              # 현재 상태
```

### 파일 간 관계

```
projectbrief.md (기초)
    ↓
    ├─→ productContext.md (왜 존재하는가)
    ├─→ systemPatterns.md (어떻게 구성되는가)
    └─→ techContext.md (무엇으로 만들어졌는가)
            ↓
    activeContext.md (현재 무엇을 하는가)
            ↓
    progress.md (어디까지 했는가)
```

## 각 파일의 역할

### 1. projectbrief.md

**역할**: 프로젝트의 기초 문서, 모든 다른 파일의 근거

**포함 내용:**
- 프로젝트 목적과 목표
- 핵심 요구사항
- 프로젝트 범위
- 비즈니스 가치

**작성 예시:**
```markdown
# Project Brief

## 목적
주문 관리 시스템으로, POS 시스템과 연동하여 주문을 처리하고 관리합니다.

## 핵심 목표
1. POS 시스템과의 실시간 주문 연동
2. 주문 생성, 조회, 수정, 취소 기능
3. 결제, 배송, 클레임 등 주문 생명주기 관리

## 범위
- 주문 도메인 (order)
- 결제 도메인 (payment)
- 클레임 도메인 (claim)
- 배송 도메인 (delivery)
- 정산 도메인 (settlement)
```

### 2. productContext.md

**역할**: 프로젝트가 존재하는 이유, 해결하는 문제

**포함 내용:**
- 해결하려는 문제
- 사용자 경험 목표
- 비즈니스 가치
- 주요 기능

**작성 예시:**
```markdown
# Product Context

## 해결하는 문제
- POS 시스템과 주문 시스템 간 데이터 동기화
- 오프라인 상품 주문 처리
- 주문 상태 추적 및 관리

## 사용자 경험
- 실시간 주문 처리
- 간편한 주문 조회 및 관리
- 안정적인 주문 상태 관리
```

### 3. systemPatterns.md

**역할**: 시스템 아키텍처와 설계 패턴

**포함 내용:**
- 아키텍처 패턴 (Hexagonal Architecture, DDD)
- 모듈 구조 (domain, external-domain, internal-domain)
- 레이어 구조 (presentation, application, domain, infrastructure)
- 주요 설계 패턴
- 컴포넌트 관계

**작성 예시:**
```markdown
# System Patterns

## 아키텍처
- Hexagonal Architecture 기반
- DDD (Domain-Driven Design) 적용

## 모듈 구조
- domain: 핵심 비즈니스 도메인 (order, payment, claim, delivery, settlement)
- external-domain: 외부 시스템 연동 (core-pos, incheon-dfs)
- internal-domain: 내부 도메인 (product, member, operation)

## 레이어 구조
- presentation: API 엔드포인트
- application: Use Case 구현 (service, integration)
- domain: 비즈니스 로직 (data, port, service)
- infrastructure: 기술 구현체 (adaptor)
```

### 4. techContext.md

**역할**: 사용 기술과 개발 환경

**포함 내용:**
- 기술 스택
- 프레임워크
- 데이터베이스
- 개발 도구
- 의존성 관리

**작성 예시:**
```markdown
# Tech Context

## 기술 스택
- Java (Spring Boot)
- JOOQ (SQL 빌더)
- Gradle (빌드 도구)
- MySQL (데이터베이스)

## 주요 라이브러리
- Spring Framework
- JOOQ
- Lombok
- MapStruct (매핑)

## 개발 환경
- JDK 17+
- Gradle 8.x
- IntelliJ IDEA
```

### 5. activeContext.md

**역할**: 현재 작업 포커스와 최근 변경사항

**포함 내용:**
- 현재 작업 중인 기능
- 최근 변경사항
- 다음 단계
- 활성 결정사항

**작성 예시:**
```markdown
# Active Context

## 현재 작업
- Core POS 주문 생성/업데이트 기능 구현
- 오프라인 상품 처리 로직 개발
- 망취소 처리 기능 추가

## 최근 변경사항
- MyBatis → JOOQ 마이그레이션 완료
- ProductIntegrationService 구현
- 주문 저장 검증 테스트 코드 작성

## 다음 단계
- 주문 생성 API 테스트
- 오프라인 상품 처리 검증
```

### 6. progress.md

**역할**: 현재 상태와 진행 상황

**포함 내용:**
- 완료된 작업
- 진행 중인 작업
- 남은 작업
- 알려진 이슈

**작성 예시:**
```markdown
# Progress

## 완료된 작업
- [x] 주문 도메인 기본 구조 구현
- [x] JOOQ Repository 패턴 적용
- [x] 레이어드 아키텍처 구조 정립

## 진행 중
- [ ] Core POS 주문 생성 기능
- [ ] 오프라인 상품 처리

## 남은 작업
- [ ] 클레임 처리 기능
- [ ] 배송 추적 기능

## 알려진 이슈
- JOOQ 테이블 클래스 자동 생성 이슈 (해결 중)
```

## Memory Bank 업데이트 프로세스

### 언제 업데이트해야 하는가?

1. **새로운 프로젝트 패턴 발견 시**
   - 새로운 아키텍처 패턴 적용
   - 설계 결정 변경

2. **중요한 변경사항 발생 시**
   - 주요 기능 구현 완료
   - 기술 스택 변경
   - 모듈 구조 변경

3. **사용자가 "update memory bank" 요청 시**
   - **중요**: 이 경우 모든 파일을 리뷰해야 함

4. **컨텍스트가 불명확해질 때**
   - 프로젝트 이해도가 낮아질 때
   - 오래된 정보가 누적될 때

### 업데이트 체크리스트

**"update memory bank" 명령 시 필수 작업:**

- [ ] **모든 파일 리뷰**
  - projectbrief.md
  - productContext.md
  - activeContext.md
  - systemPatterns.md
  - techContext.md
  - progress.md

- [ ] **각 파일 내용 검증**
  - 최신 정보 반영 여부 확인
  - 누락된 정보 추가
  - 오래된 정보 제거

- [ ] **activeContext.md 우선 업데이트**
  - 현재 작업 상태 반영
  - 최근 변경사항 기록
  - 다음 단계 명시

- [ ] **progress.md 업데이트**
  - 완료된 작업 체크
  - 진행 중 작업 상태 업데이트
  - 새로운 이슈 추가

- [ ] **systemPatterns.md 검토**
  - 새로운 패턴 추가
  - 변경된 아키텍처 반영

## 파일 작성 가이드

### projectbrief.md 작성

**템플릿:**
```markdown
# Project Brief

## 프로젝트 개요
[프로젝트가 무엇인지 간단히 설명]

## 목적
[프로젝트의 목적]

## 핵심 목표
1. [목표 1]
2. [목표 2]
3. [목표 3]

## 범위
- [포함 범위]
- [제외 범위]

## 비즈니스 가치
[프로젝트가 제공하는 가치]
```

### activeContext.md 작성

**템플릿:**
```markdown
# Active Context

## 현재 작업 포커스
[현재 집중하고 있는 작업]

## 최근 변경사항
- [날짜] [변경 내용]
- [날짜] [변경 내용]

## 활성 결정사항
- [결정 1] - [이유]
- [결정 2] - [이유]

## 다음 단계
1. [다음 작업 1]
2. [다음 작업 2]

## 주의사항
[현재 작업 시 주의할 점]
```

### progress.md 작성

**템플릿:**
```markdown
# Progress

## 완료된 작업
- [x] [작업 1]
- [x] [작업 2]

## 진행 중
- [ ] [작업 1] - [상태]
- [ ] [작업 2] - [상태]

## 남은 작업
- [ ] [작업 1]
- [ ] [작업 2]

## 알려진 이슈
- [이슈 1] - [상태/해결 방법]
- [이슈 2] - [상태/해결 방법]

## 기술 부채
- [부채 1]
- [부채 2]
```

## 프로젝트 특정 가이드

### 이 프로젝트의 Memory Bank 구조

**시스템 패턴 반영:**
- Hexagonal Architecture
- DDD (Domain-Driven Design)
- 레이어드 아키텍처 (presentation, application, domain, infrastructure)

**모듈 구조 반영:**
- domain: order, payment, claim, delivery, settlement
- external-domain: core-pos, incheon-dfs, core-system
- internal-domain: product, member, operation

**기술 스택 반영:**
- Java + Spring Boot
- JOOQ (SQL 빌더)
- Gradle (빌드)
- MySQL (데이터베이스)

### activeContext.md 업데이트 예시

```markdown
# Active Context

## 현재 작업 포커스
Core POS 주문 생성/업데이트 기능 구현
- 오프라인 상품 처리
- 망취소 처리
- 주문 저장 검증

## 최근 변경사항
- 2025-01-24: MyBatis → JOOQ 마이그레이션 완료
- 2025-01-24: ProductIntegrationService 구현
- 2025-01-24: 주문 저장 검증 테스트 코드 작성

## 활성 결정사항
- Integration Service 패턴 사용 (외부 도메인 연동)
- Port-Adapter 패턴 적용 (의존성 격리)
- JOOQ SelectFields 인터페이스 패턴 사용

## 다음 단계
1. 주문 생성 API 통합 테스트
2. 오프라인 상품 처리 검증
3. 망취소 시나리오 테스트

## 주의사항
- domain은 internal-domain의 port만 의존 가능
- application.service는 application.integration을 의존하지 않음
- 같은 테이블을 여러 번 조인할 때는 .as() 별칭 필수
```

## Memory Bank 활용

### 새 세션 시작 시

1. **모든 Memory Bank 파일 읽기**
   - 프로젝트 전체 컨텍스트 파악
   - 현재 상태 이해

2. **activeContext.md 우선 확인**
   - 현재 작업 포커스 파악
   - 최근 변경사항 확인

3. **progress.md 확인**
   - 완료된 작업 확인
   - 진행 중 작업 파악

### 작업 중

1. **시스템 패턴 확인**
   - systemPatterns.md 참조
   - 아키텍처 규칙 준수

2. **기술 컨텍스트 확인**
   - techContext.md 참조
   - 올바른 기술 사용

### 작업 완료 후

1. **activeContext.md 업데이트**
   - 완료된 작업 기록
   - 다음 단계 명시

2. **progress.md 업데이트**
   - 완료 체크
   - 새로운 이슈 추가

## 주의사항

1. **모든 파일 리뷰 필수**
   - "update memory bank" 명령 시 모든 파일을 리뷰
   - 일부 파일만 업데이트하지 않음

2. **일관성 유지**
   - 파일 간 정보 일관성 유지
   - 충돌하는 정보 제거

3. **간결성**
   - 핵심 정보만 포함
   - 불필요한 상세 정보 제거

4. **최신성**
   - 오래된 정보 제거
   - 최신 상태 반영

5. **프로젝트 특정 정보**
   - 일반적인 정보보다 프로젝트 특정 정보 우선
   - 실제 코드와 일치하는 정보만 포함

## 예시: Memory Bank 업데이트 시나리오

**시나리오: 새로운 기능 구현 완료**

1. **activeContext.md 업데이트**
   ```markdown
   ## 최근 변경사항
   - 2025-01-24: 주문 생성 기능 구현 완료
   - 2025-01-24: ProductIntegrationService 연동 완료
   
   ## 다음 단계
   1. 주문 생성 API 테스트
   2. 오프라인 상품 처리 검증
   ```

2. **progress.md 업데이트**
   ```markdown
   ## 완료된 작업
   - [x] 주문 생성 기능 구현
   - [x] ProductIntegrationService 연동
   ```

3. **systemPatterns.md 검토**
   - 새로운 패턴이 추가되었는지 확인
   - 기존 패턴과 일관성 확인

4. **techContext.md 검토**
   - 새로운 기술이 사용되었는지 확인
   - 의존성 변경 확인
