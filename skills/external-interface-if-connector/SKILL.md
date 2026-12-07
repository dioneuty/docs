---
name: external-interface-if-connector
description: Core POS·인천DFS 등 외부 인터페이스(IF-xxx) 연동을 추가할 때 사용합니다. FeignClient, DTO, 예외, Partner/망번호 처리, 문서화까지 체크리스트대로 구현하여 일관성과 누락을 방지합니다.
---

# External Interface (IF-xxx) Connector

Core POS·인천DFS(경복궁) 등 **외부 인터페이스(IF-xxx)** 연동을 새로 추가하거나 수정할 때 이 스킬을 사용하세요. 체크리스트와 패턴을 따라 FeignClient, DTO, 예외, Partner/망번호 처리, 문서화를 일관되게 구현합니다.

## 사용 시점

- 새 IF-xxx 인터페이스(인천DFS API 호출) 추가
- Core POS → 인천DFS 호출 경로에 새 엔드포인트 추가
- 기존 IF 연동 수정 시 패턴·컨벤션 확인

## 레이어·모듈 위치

| 구분 | 모듈 | 패키지/파일 예시 |
|------|------|------------------|
| 호출 주체 | external-domain/core-pos | `CorePosOrderCommandService`, `CorePosOrderStatusChangeService` 등 |
| Feign 정의 | external-domain/incheon-dfs | `infrastructure/provider/feign/IncheonDfsFeignClient` |
| Client Port | external-domain/incheon-dfs | `domain/port/client/IncheonDfsClient` |
| Client 구현 | external-domain/incheon-dfs | `infrastructure/adaptor/client/IncheonDfsClientImpl` |
| Request/Response DTO | external-domain/incheon-dfs | `domain/data/dto/request/IncheonDfs*.java`, `.../response/` |
| 예외 | external-domain/incheon-dfs | `domain/exception/*FailedException.java` |
| Core POS 요청/응답 DTO | external-domain/core-pos | `order/application/data/dto/request/CorePos*.java`, `.../response/` |

도메인 경계는 **layered-architecture** 스킬을 따릅니다. external-domain은 common만 의존하고, core-pos가 incheon-dfs를 의존합니다.

---

## 추가 체크리스트 (새 IF 연동 시)

아래 순서대로 확인하며 구현하세요.

### 1. 인천DFS 측 (external-domain/incheon-dfs)

- [ ] **FeignClient** (`IncheonDfsFeignClient`)
  - 새 메서드 추가, `@PostMapping`/`@GetMapping`에 **상대 경로**만 지정 (베이스 URL은 설정에서).
  - 인천DFS 오프라인 API 베이스 경로: `/partners/incheon-dfs/private/api/offline/` 등.
- [ ] **Client 인터페이스** (`IncheonDfsClient`)
  - Feign을 호출하는 메서드 시그니처 추가.
- [ ] **Client 구현체** (`IncheonDfsClientImpl`)
  - `IncheonDfsClient` 메서드 구현, FeignClient 호출 및 예외 변환.
- [ ] **Request DTO** (`domain/data/dto/request/IncheonDfs*.java`)
  - `@Setter` 지양. `final` 필드 + `@RequiredArgsConstructor(onConstructor_ = {@JsonCreator})` 또는 정적 팩토리 `of(...)`로 역직렬화.
  - 필드명은 인천DFS 스펙(스네이크/약어) 유지. 금액은 `BigDecimal` 등 프로젝트 컨벤션 따름.
- [ ] **Response DTO** (`domain/data/dto/response/IncheonDfs*.java`)
  - 응답 스펙에 맞게 필드 정의. 내부 클래스명이 스펙과 다르면(예: `arst*`) 변환부에서 해당 타입 사용.
- [ ] **예외 클래스** (`domain/exception/*FailedException.java`)
  - 호출 실패 시 던질 전용 예외 생성 (예: `CancelDiscountBenefitFailedException`, `AirstarPaymentCompleteFailedException`).
  - 필요 시 `IncheonDfsClientResponseHandler` 등에서 Feign 예외 → 도메인 예외 변환.

### 2. Core POS 측 (external-domain/core-pos)

- [ ] **Controller** (`CorePosInterfaceCommandController` 등)
  - 새 엔드포인트 또는 기존 엔드포인트에 메서드 추가. 경로는 `systemPatterns.md`·Memory Bank와 일치.
- [ ] **Command/Query Service** (`CorePosOrderCommandService` 등)
  - Use Case 구현: 망번호/주문키 조회 → Core POS Request DTO 생성 → IncheonDFS Request로 변환 → Client 호출 → Response를 Core POS Response로 변환.
- [ ] **Core POS Request DTO** (`application/data/dto/request/CorePos*.java`)
  - `@Valid` 검증 필드 정리. `@NotBlank` 등 메시지는 필요 시만 지정 (기본 메시지 사용 가능).
- [ ] **Core POS Response DTO** (`application/data/dto/response/CorePos*.java`)
  - 인천DFS 응답 → Core POS 응답 변환 메서드 `of(IncheonDfsXxxResponse)` 등.
  - **HTTP 응답 JSON 키는 아래 「Core POS HTTP 응답 JSON 키 정합」을 반드시 수행** (내부 IF DTO와 최종 API 응답 DTO가 다를 때 누락하기 쉬움).
- [ ] **변환 메서드**
  - Core POS Request → IncheonDFS Request: `CorePosXxxRequest.toIncheonDfsXxxRequest()` 또는 `IncheonDfsXxxRequest.of(...)` 호출.
  - IncheonDFS Response → Core POS Response: `CorePosXxxResponse.of(IncheonDfsXxxResponse)`.

#### Core POS HTTP 응답 JSON 키 정합 (IF와 1:1 대조)

Jackson은 `@JsonProperty`가 없으면 **Java 필드명**을 JSON 키로 쓴다. `IncheonDfs*Response`로 역직렬화할 때는 키가 맞아도, 그 위에 **`CorePos*Response`만 한 겹 더 두고 직렬화하면** 중첩 클래스에 어노테이션이 없거나 필드명 오타가 있으면 IF와 다른 키가 HTTP 응답으로 나간다.

- [ ] **기준표 만들기**: 해당 IF의 `IncheonDfs*Response`(및 중첩 타입)에서 `@JsonProperty("...")` 값을 목록으로 적는다. 스펙 문서가 있으면 그것과 교차 확인.
- [ ] **최종 응답 DTO 대조**: `CorePos*Response`의 루트·중첩 **모든** 필드에 대해, 직렬화 시 JSON 키가 기준표와 동일한지 확인한다.
  - Java 필드명이 IF JSON 키와 같으면(`dcevId`, `arstTotalSetlDsctGradCopn` 등) 추가 어노테이션 없이도 된다.
  - 다르면 `@JsonProperty("정확한 키")`를 붙이거나, 필드명을 IF 키와 동일하게 바꾼다.
- [ ] **자주 틀리는 패턴** (실제 사례):
  - `dcevId` / `copnId` vs 오타 `dcevld`, `copnld`
  - 정산(Settlement) 약어 **`Setl`** (소문자 **l**) vs 잘못 쓴 `SetID` → 예: `arstTotalSetlDsctGradCopn`, `arstTotalSetlDsctPprCopn`, `arstTotalSetlDsctCopn`
- [ ] **문서**: Restdocs `fieldWithPath("data....")` / OpenAPI 스니펫이 **실제 응답 키**와 일치하는지 확인한다.

**참고**: `discounts:apply`의 `CorePosApplyDiscountBenefitResponse`처럼 처음부터 IF-803 필드명과 맞춘 타입은 문제가 적다. `discounts:find`처럼 `CorePosProductBenefitResponse`(내부) 위에 `CorePosProductResponse`(외부)를 두는 경우 **외부 DTO를 반드시** 위 절차로 검증한다.

### 3. Partner·망번호·공통코드

- [ ] **partner_key**
  - **하드코딩 금지.** `com.entasdfs.common.common.generated.constant.Partner` enum 사용.
  - 예: `Partner.INCHEON_DFS.partnerKey()` (숫자 `2` 직접 사용 금지).
- [ ] **망번호 조회** (IF에서 망번호가 필요할 때)
  - `OrderIntegrationService.getNetworkNumberByPartnerOrderCodeForPos(partnerKey, partnerOrderCode, ...)` 사용.
  - 흐름: partner_key 2(INCHEON_DFS)의 `partner_order_cd`로 OrderPartner 조회 → 동일 `order_key`의 partner_key 3의 `partner_order_cd`(망번호) 반환.
- [ ] **취소일시 등 일시 필드**
  - 현재 시간을 `yyyy-MM-dd HH:mm:ss` 등 스펙 형식으로 생성하여 전달.

### 4. 예외·호출 정책

- [ ] Feign 호출 실패 시: 도메인 전용 예외 throw 후, Controller/Service에서 공통 응답 또는 로그 처리.
- [ ] “실패해도 흐름은 계속”하는 IF(예: 일부 알림): 예외 시 로그만 남기고 계속 진행 (IF-804, IF-811 등과 동일 패턴).

### 5. 문서화

- [ ] **Memory Bank / systemPatterns.md**
  - 새 엔드포인트 URL, 역할, Request/Response 요약, 예외, Partner/망번호 사용 여부를 API 엔드포인트 구조 섹션에 추가.
- [ ] **상세 스펙** (필요 시)
  - `.cursor/rules/if-xxx-*.md` 형태로 요청/응답 필드, 비즈니스 규칙(고정값, 조건부 필드 등) 정리.

---

## 알려진 IF 목록·엔드포인트 (참고)

| IF | 설명 | 인천DFS 경로 (상대) | 비고 |
|----|------|---------------------|------|
| IF-420 | 할인혜택가 적용 (FO) | FO: `/order/fo/partners/incheon-dfs/orders/{partnerOrderCode}/discounts:apply` | 경복궁 FE 호출 |
| IF-802 | 오프라인 쿠폰/포인트 조회 | `/partners/incheon-dfs/private/api/offline/airstar-coupon-point` | |
| IF-803 | 오프라인 쿠폰/포인트 사용 | `/partners/incheon-dfs/private/api/offline/airstar-coupon-point-use` | 할인 혜택 적용 |
| IF-804 | 오프라인 구매완료/반품 상태 알림 | `/partners/incheon-dfs/private/api/offline/airstar-payment-complete` | 예외 전파 (2026-03-09: DB 작업 미실행) |
| IF-805 | 오프라인 구매 쿠폰/포인트 승인 취소 | `/partners/incheon-dfs/private/api/offline/airstar-payment-cancel` | 망번호 조회 사용 |
| IF-809 | AIRSTAR 멤버십 등급 산정 | `/partners/incheon-dfs/private/api/offline/airstar-mbsh-grade-modify` | 일배치 sendAggregatedSalesJob |
| IF-811 | 할인 금액 (CSMS) | 기존 구현 참고 | saleVoidCause 미전달 등 |

Core POS 노출 경로는 `systemPatterns.md`의 “Core POS - IF (Interface)” 섹션을 따릅니다.

---

## 컨벤션 요약

- **Request DTO**: `@Setter` 지양, 정적 팩토리 `of(...)` 또는 `@JsonCreator` + `final` 필드.
- **Partner**: `Partner` enum 사용, partner_key 숫자 하드코딩 금지.
- **망번호**: POS에서 받거나 `OrderIntegrationService.getNetworkNumberByPartnerOrderCodeForPos(...)`로 조회.
- **금액**: 인천DFS 스펙에 맞게 `BigDecimal`, KRW는 `setScale(0, RoundingMode.DOWN)` 등 프로젝트 규칙 따름.
- **날짜/시간**: 스펙 형식(yyyy-MM-dd HH:mm:ss 등) 준수.

---

## 참고 문서

- **아키텍처·엔드포인트**: `.cursor/rules/systemPatterns.md` (API 엔드포인트 구조, Core POS - IF)
- **IF-420 상세**: `.cursor/rules/if-420-discounts-apply-endpoint.md`
- **IF-809/811 집계**: `.cursor/rules/if-809-if-811-csms-online-offline-aggregation.md`
- **레이어·패키지**: **layered-architecture** 스킬
- **프로젝트 구조·위치**: **order-project-structure-navigator** 스킬
