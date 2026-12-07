---
name: test-scenario-writer
description: 단위 테스트·통합 테스트 시나리오를 작성할 때 사용합니다. API·서비스·배치 대상으로 Given-When-Then 형식의 시나리오를 생성하고, 정상/예외/경계 케이스를 체크리스트로 정리하여 누락을 방지합니다.
---

# Test Scenario Writer

단위 테스트와 통합 테스트 시나리오를 작성할 때 이 스킬을 사용하세요. Order 프로젝트의 테스트 구조(Documentation, AbstractIntegrationTest, MockMvc)에 맞춰 Given-When-Then 형식으로 시나리오를 생성합니다.

## 사용 시점

- 새 API·서비스·배치에 대한 테스트 시나리오 작성
- 기존 테스트의 시나리오 보완·검토
- 정상/예외/경계 케이스 누락 확인
- 단위 vs 통합 테스트 구분이 필요할 때

---

## 프로젝트 테스트 구조 (참고)

| 구분 | 상속/어노테이션 | Mock | 검증 대상 |
|------|----------------|------|----------|
| **단위** | `Documentation` → `@WebMvcTest` | Service `@MockitoBean` | 요청→응답 (status, body) |
| **통합** | `AbstractIntegrationTest` → `@SpringBootTest` | 없음 (실제 DB·서비스) | 요청→응답 + DB 상태 |

- **Controller 단위**: `*ControllerTest` (예: `BoClaimCommandControllerTest`)
- **Controller 통합**: `*ControllerIntegrationTest` (예: `BoOrderCommandControllerIntegrationTest`)
- **Service 단위/통합**: `*ServiceTest` (예: `OrderCommandServiceTest`)

---

## 시나리오 작성 워크플로우

### 1. 대상 식별

- [ ] **대상 유형**: API(Controller) / Service / Batch
- [ ] **엔드포인트 또는 메서드**: 경로, HTTP 메서드, 메서드명
- [ ] **도메인/모듈**: domain/order, external-domain/incheon-dfs 등

### 2. 시나리오 유형별 체크리스트

각 시나리오는 **Given-When-Then** 형식으로 작성합니다.

#### 정상 케이스 (Happy Path)

- [ ] **Given**: 유효한 요청 데이터, 필요한 DB/상태
- [ ] **When**: API 호출 또는 메서드 실행
- [ ] **Then**: 200 OK, 응답 body 검증 (필드값, 구조)

#### 예외 케이스 (Error Path)

- [ ] **Given**: 잘못된/누락된 요청, 권한 없음, 존재하지 않는 리소스
- [ ] **When**: API 호출 또는 메서드 실행
- [ ] **Then**: 4xx/5xx, 에러 메시지·코드 검증

#### 경계 케이스 (Boundary)

- [ ] **Given**: 최소/최대 값, 빈 리스트, null 허용 필드
- [ ] **When**: API 호출 또는 메서드 실행
- [ ] **Then**: 기대 동작 (성공 또는 특정 에러)

#### 권한·인증

- [ ] **Given**: 미인증, 다른 역할(ROLE_BO, ROLE_FO 등)
- [ ] **When**: API 호출
- [ ] **Then**: 401/403 또는 허용 여부

### 3. 단위 vs 통합 구분

| 시나리오 특성 | 단위 테스트 | 통합 테스트 |
|--------------|------------|------------|
| 요청/응답 검증만 | ✅ | ✅ |
| DB 상태 변경 검증 | ❌ | ✅ |
| 외부 API·Feign 호출 검증 | Mock | 실제 또는 TestContainer |
| 상태 전이(OrderState 등) 검증 | Mock | ✅ |
| 배치 Job 전체 흐름 | ❌ | ✅ |

---

## 시나리오 템플릿

### API (Controller) 시나리오

```markdown
## [API명] - [시나리오명]

**대상**: `POST /order/bo/claims:cancelSale` (BoClaimCommandController#cancelSale)

### 단위 테스트
- **Given**: ClaimProcessService.cancelSale() → ClaimMinimalResponse 반환 (Mock)
- **When**: POST /order/bo/claims:cancelSale, body: { deliveryReceiptCode, claimReason, operatorKey }
- **Then**: status 200, data.claimCode 존재

### 통합 테스트 (선택)
- **Given**: DB에 delivery_receipt_code="XXX"인 주문 존재, 상태=인도완료
- **When**: 동일 요청
- **Then**: status 200, DB에 claim 생성됨
```

### Service 시나리오

```markdown
## [Service명] - [시나리오명]

**대상**: OrderCommandService#completePicking

### 단위/통합
- **Given**: orderProduct 상태=PICKING_SCHEDULED, operatorKey=1
- **When**: completePicking(orderCode, orderProductCode, operatorKey)
- **Then**: orderProduct 상태=PICKING_COMPLETED, OrderStateLog 저장됨
```

### 배치 시나리오

```markdown
## [Job명] - [시나리오명]

**대상**: ProcessUndeliveryJob

### 통합 테스트
- **Given**: 미배송 대상 주문 N건 존재 (DB fixture)
- **When**: Job 실행
- **Then**: N건 처리됨, 주문 상태 변경, 로그/알림 발송 확인
```

---

## Order 프로젝트 특화 체크리스트

### 도메인별 주요 시나리오

- **주문(Order)**: 상태 전이(피킹→패킹→인도), 출발정보 변경, 주문 취소
- **클레임(Claim)**: 판매취소, 반품완료, 인도후취소
- **결제(Payment)**: 결제완료, Billing 결제 확인
- **배송(Delivery)**: 배송 이슈 처리
- **정산(Settlement)**: 매출 집계, 통계 조회
- **외부 연동(IF)**: 인천DFS/Core POS API 호출, Feign 실패, 망번호 조회

### 공통 검증 포인트

- [ ] `Documentation.commonHttpHeaders("manager_1", "ROLE_BO")` 등 인증 헤더
- [ ] `@Transactional` (통합 테스트 시 롤백)
- [ ] `objectMapper.writeValueAsString(request)` 요청 직렬화
- [ ] `status().isOk()`, `jsonPath("$.data.xxx")` 응답 검증

---

## 출력 형식

시나리오 작성 시 다음 구조로 출력합니다:

1. **대상 요약**: API/Service/Job, 경로·메서드
2. **시나리오 목록**: 각 시나리오를 Given-When-Then으로 정리
3. **단위/통합 구분**: 각 시나리오가 단위·통합 중 어디에 해당하는지 표시
4. **누락 체크**: 정상/예외/경계/권한 중 빠진 유형이 있는지 확인

---

## 참고

- **프로젝트 구조·API 위치**: order-project-structure-navigator 스킬
- **외부 IF 연동 테스트**: external-interface-if-connector, spring-batch-incheon-dfs 스킬
- **구체 예시**: [examples.md](examples.md)
