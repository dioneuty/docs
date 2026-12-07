---
name: order-project-structure-navigator
description: Order 프로젝트의 구조를 빠르게 파악하고 탐색합니다. 주요 엔티티, 서비스, Repository, API 엔드포인트의 위치와 역할을 파악하여 코드 작성 및 분석을 효율적으로 수행합니다.
---

# Project Structure Navigator

Order 프로젝트의 구조를 빠르게 파악하고 효율적으로 탐색하는 가이드입니다.

## 프로젝트 개요

**프로젝트명**: Order Management System  
**목적**: POS 시스템과 연동하여 주문을 생성, 조회, 수정, 취소하고 주문의 전체 생명주기를 관리

## 주요 도메인 구조

### domain/order (주문 도메인)

#### 핵심 엔티티

**Order** (`domain/order/domain/data/entity/Order.java`)
- 주문의 핵심 엔티티
- 주요 필드:
  - `orderCode`: 주문 코드 (OrderKeyCode)
  - `member`: 회원 정보
  - `orderProducts`: 주문 상품 목록 (OrderProducts)
  - `paymentAmount`: 결제 금액
  - `exchangeRate`: 환율 정보
  - `orderPartner`: 제휴사 정보
- 주요 메서드:
  - `initialize()`: 주문 초기화
  - `create()`: 주문 생성
  - `update()`: 주문 수정

**OrderProduct** (`domain/order/domain/data/entity/OrderProduct.java`)
- 주문 상품 엔티티
- 주문과 상품의 연결
- 수량, 금액 정보 포함

**OrderProducts** (`domain/order/domain/data/entity/OrderProducts.java`)
- 주문 상품 목록을 관리하는 컬렉션
- 주요 메서드:
  - `assignOrder(Order)`: 주문 할당
  - `getAllDefaultProductAmounts()`: 상품 금액 리스트

**OrderAmount** (`domain/order/domain/data/entity/OrderAmount.java`)
- 주문 금액 정보
- 정가, 할인가, 최종 금액 등

**OrderPartner** (`domain/order/domain/data/entity/OrderPartner.java`)
- 주문-제휴사 연계 정보
- `partnerOrderCode`: 제휴사 주문 코드

**OrderStateLog** (`domain/order/domain/data/entity/OrderStateLog.java`)
- 주문 상태 변경 이력

**OrdererDepartureLog** (`domain/order/domain/data/entity/OrdererDepartureLog.java`)
- 출발자 출발 정보 로그

#### 주요 서비스

**OrderCommandService** (`application/service/OrderCommandService.java`)
- 주문 명령 처리
- 주요 메서드:
  - `schedulePicking()`: 피킹 예정
  - `completePicking()`: 피킹 완료
  - `completePickingPacking()`: 피킹/패킹 완료
  - `changeOrderState()`: 주문 상태 변경
  - `changeDepartureInformation()`: 출발 정보 변경

**OrderQueryService** (`application/service/OrderQueryService.java`)
- 주문 조회 처리
- 주요 메서드:
  - `getAllRealTimeOrders()`: 실시간 주문 현황 조회
  - `getOrderDetails()`: 주문 상세 조회
  - `getAllOrderProductDetails()`: 주문 상품 목록 조회
  - `getOrderProductDetails()`: 주문 상품 상세 조회

**OrderIntegrationService** (`application/integration/service/port/OrderIntegrationService.java`)
- 외부 도메인에서 주문 도메인 연동을 위한 인터페이스
- 주요 메서드:
  - `initializeOrder()`: 주문 초기화
  - `updateOrder()`: 주문 업데이트
  - `completePickingPacking()`: 피킹/패킹 완료

**OrderCommander** (`domain/service/OrderCommander.java`)
- 주문 도메인 서비스
- 주문 저장, 수정 등 도메인 로직 수행
- `OrderCommand` 인터페이스 구현

#### Repository 구조

**조회용 Repository** (`domain/port/repository/`)
- `OrderRepository`: 주문 조회
  - `findByOrderCode()`
  - `findByPartnerOrderCode()`
  - `findByDeliveryReceiptCode()`
- `OrderProductRepository`: 주문 상품 조회
- `OrderAmountRepository`: 주문 금액 조회

**변경용 Repository** (`domain/port/repository/command/`)
- `OrderCommandRepository`: 주문 저장/수정
- `OrderProductCommandRepository`: 주문 상품 저장/수정
- `OrderAmountCommandRepository`: 주문 금액 저장/수정
- `OrderStateLogCommandRepository`: 주문 상태 로그 저장

**화면 조회용 Repository** (`domain/port/repository/query/`)
- `OrderQueryRepository`: 화면 조회용 주문 조회
- `OrderProductQueryRepository`: 화면 조회용 주문 상품 조회
- `OrderStatisticsQueryRepository`: 통계 조회

**Assembler** (`domain/port/assembler/`)
- `OrderAssembler`: 1:N 매핑 지원 (주문 + 주문 상품)

#### API 엔드포인트

**BoOrderCommandController** (`presentation/api/BoOrderCommandController.java`)
- 경로: `/order/bo`
- 주요 엔드포인트:
  - `POST /orders/{orderCode}/products/{orderProductCode}/order-state:schedulePicking` - 피킹 예정
  - `POST /orders/{orderCode}/products/{orderProductCode}/order-state:completePicking` - 피킹 완료
  - `POST /orders/{orderCode}/products/{orderProductCode}/order-state:completePacking` - 패킹 완료

**BoOrderQueryController** (`presentation/api/BoOrderQueryController.java`)
- 경로: `/order/bo`
- 주요 엔드포인트:
  - `GET /orders` - 실시간 주문 현황 조회
  - `GET /orders/{orderCode}` - 주문 상세 조회
  - `GET /orders/products` - 주문 상품 목록 조회
  - `GET /orders/{orderCode}/products` - 주문 상품 상세 조회

### external-domain/core-pos (Core POS 연동)

**CorePosOrderCommandService** (`application/service/CorePosOrderCommandService.java`)
- Core POS 주문 처리
- 주요 메서드:
  - `applyDiscountBenefit()`: 할인 혜택 적용 (IF-803)
  - `completePickingPacking()`: 피킹/패킹 완료

**CorePosInterfaceCommandController** (`presentation/api/CorePosInterfaceCommandController.java`)
- 경로: `/order/partners/corepos`
- 주요 엔드포인트:
  - `POST /order/discounts:apply` - 할인 혜택 적용 (IF-803)

### external-domain/incheon-dfs (인천공항 DFS 연동)

**IncheonDfsOrderCommandService**
- 인천공항 DFS 주문 처리
- IF-401, IF-417, IF-421 등 API 연동

**PartnerIncheonDfsOrderCommandController**
- 경로: `/order/partners/incheon-dfs`
- 주요 엔드포인트:
  - `POST /orders` - 주문요청 등록 (IF-401)
  - `POST /orders/passport-information` - 여권정보 수정 (IF-417)
  - `POST /orders/departure-information` - 출국정보 수정 (IF-421)

**인터페이스(IF) 번호별 코드 위치**
- **IF-802** (할인 혜택 조회): `IncheonDfsClient.getDiscountBenefit()`, `IncheonDfsRequest802` / `IncheonDfsResponse802` (`domain/data/dto/`), `IncheonDfsDiscountBenefitService` (order/application/service). 호출 경로: Core POS → `ProductIntegrationService.getProductDiscounts()` → `RequestDiscountBenefitEvent` 발행 → `IncheonDfsOrderEventHandler` 구독 → IF-802 호출 → `ProductDiscountResultHolder`(ThreadLocal)로 결과 반환.
- **IF-803** (할인 혜택 적용): `IncheonDfsClient.useAirstarCouponPoint()`, Request/Response 803 DTO, `CorePosApplyDiscountBenefitService`에서 요청 변환 후 호출. IF-803 성공 후 `DeliveryIssueService.issueDeliveryReceiptForPos()` 로 BILL_NO 저장·인도증 발급.

### domain/payment (결제 도메인)

**BoPaymentQueryController**
- 경로: `/order/bo`
- 결제 조회 API

### domain/claim (클레임 도메인)

**BoClaimCommandController**
- 경로: `/order/bo`
- 주요 엔드포인트:
  - `POST /claims:cancelSale` - 직권 판매 취소
  - `POST /claims:cancelOrder` - 인도완료 후 주문 취소
  - `POST /claims:completeReturn` - 전일 반품

**BoClaimQueryController**
- 클레임 조회 API

### domain/delivery (배송 도메인)

**DeliveryIssueService** (`application/service/DeliveryIssueService.java`)
- `issueDeliveryReceipt()`: 일반 플로우 — PickingScheduledEvent 후 BILL_NO 채번, tb_order_delivery_receipt INSERT, RECEIPT_KEY 발급, OrderProduct에 RECEIPT_KEY 반영.
- `issueDeliveryReceiptForPos()`: POS 전용 — BILL_NO를 외부에서 전달(채번 없음), 1주문 1인도증, `BillNumber`는 16자 형식이면 `ofRaw()`, 아니면 POS 전용 팩토리 필요.

**BillNumber** (`domain/data/entity/BillNumber.java`)
- `of(String)`: 정규식 패턴, `ofRaw(String)`: 16자 고정. POS BILL_NO가 16자가 아니면 별도 팩토리(fromPosBillNo 등) 필요.

**BoDeliveryCommandController**
- 배송 명령 API

### domain/settlement (정산 도메인)

**SalesQueryController**
- 매출 조회 API

**SalesStatisticsQueryController**
- 매출 통계 조회 API

## 주요 패턴 및 규칙

### 주문 생성/수정 플로우

**초기화 (initializeOrder)**
```
OrderIntegrationService.initializeOrder()
  ↓
IncheonDfsOrder.initializeOrder()
  ├─ selectExchangeRate() - 환율 선택
  ├─ initializeOrderProducts() - 주문상품 초기화
  └─ Order.initialize() - Order 엔티티 생성
  ↓
OrderIntegrationService.initializeAllByDefault()
  ↓
OrderCommandService.initialize()
  ↓
OrderCommander
  ├─ initializeOrder() → OrderCommandRepository.save()
  ├─ initializeOrderPartner() → OrderPartnerCommandRepository.save()
  └─ initializeOrderProducts()
      ├─ saveOrderProducts() → OrderProductCommandRepository.saveAll()
      └─ saveOrderAmounts() → OrderAmountCommandRepository.mergeAll()
```

**업데이트 (updateOrder)**
```
OrderIntegrationService.updateOrder()
  ↓
기존 주문 조회
  ↓
ORDER_PRODUCT_ DELETE (기존)
ORDER_AMOUNT_ DELETE (기존 상품 관련)
  ↓
ORDER_PRODUCT_ INSERT (새로운)
ORDER_AMOUNT_ MERGE (새로운)
ORDER_ UPDATE (환율)
```

### 주문 상태 관리

**State Machine 패턴**
- 위치: `domain/order/statemachine/order/`
- `OrderTransitionManager`: 상태 전이 관리
- Guard: 상태 전이 조건 검증
- Action: 상태 전이 시 실행할 액션

**주문 상태**
- ORDER_READY: 주문 준비
- PICKING_SCHEDULED: 피킹 예정
- PICKING_COMPLETED: 피킹 완료
- PACKING_COMPLETED: 패킹 완료
- TRANSACTION_COMPLETED: 거래 완료

### 값 객체 (Value Objects)

**금액 관련**
- `PaymentAmount`: 결제 금액
- `OrderAmount`: 주문 금액
- `ProductAmount`: 상품 금액
- `MultiCurrencyAmounts`: 다중 통화 금액

**할인 관련**
- `DiscountBenefits`: 할인 혜택

**번호 코드**
- `OrderKeyCode`: 주문 코드
- `OrderProductKeyCode`: 주문 상품 코드
- `DeliveryKeyCode`: 배송 코드
- `FoMemberKeyCode`: 회원 코드

## 코드 탐색 가이드

### 특정 기능 찾기

**인터페이스(IF) 번호로 찾기**
- IF-802: `external-domain/incheon-dfs` (IncheonDfsClient, IncheonDfsDiscountBenefitService, Request/Response802), `internal-domain/product` (ProductIntegrationServiceImpl — 이벤트 발행, ProductDiscountResultHolder), 이벤트 핸들러 `IncheonDfsOrderEventHandler`.
- IF-803: `external-domain/core-pos` (CorePosApplyDiscountBenefitService — toIf803ApplyDiscountBenefitRequest, applyDiscountBenefit), `external-domain/incheon-dfs` (useAirstarCouponPoint, Request/Response803). 금액 필드는 **합계 기준**이므로 `multiply(quantity)` 하지 말 것.

**주문 생성 로직 찾기**
1. `OrderIntegrationService.initializeOrder()` 확인
2. `Order.initialize()` 확인
3. `OrderCommander.initializeOrder()` 확인

**주문 조회 로직 찾기**
1. `OrderQueryService` 확인
2. `OrderQueryRepository` 확인
3. `OrderQueryAssembler` 확인 (1:N 매핑)

**주문 상태 변경 로직 찾기**
1. `OrderCommandService.changeOrderState()` 확인
2. `OrderStateTransitionService` 확인
3. `OrderTransitionManager` 확인 (State Machine)

### API 엔드포인트 찾기

**BO (Back Office) API**
- 경로: `/order/bo`
- Controller: `Bo*Controller`
- 위치: `domain/*/presentation/api/Bo*Controller.java`

**Partner API (외부 연동)**
- 경로: `/order/partners/{partner-name}`
- Controller: `*Partner*Controller` 또는 `CorePos*Controller`
- 위치: `external-domain/*/presentation/api/`

### Repository 찾기

**조회용**
- `domain/*/domain/port/repository/*Repository.java`
- 구현체: `domain/*/infrastructure/adaptor/repository/*RepositoryImpl.java`

**변경용**
- `domain/*/domain/port/repository/command/*CommandRepository.java`
- 구현체: `domain/*/infrastructure/adaptor/repository/command/*CommandRepositoryImpl.java`

**화면 조회용**
- `domain/*/domain/port/repository/query/*QueryRepository.java`
- 구현체: `domain/*/infrastructure/adaptor/repository/query/*QueryRepositoryImpl.java`

## 프로젝트 특정 규칙

### 주문 도메인 로직 보호
- **절대 수정 금지**: `OrderCreationValidator`, `Order.initialize()` 등
- 외부 도메인에서 주문 도메인 로직을 변경하지 않음
- `OrderIntegrationService`를 통해서만 접근

### Integration Service 패턴
- 외부 도메인 연동은 `application.integration.service.port`에 인터페이스 정의
- 구현체는 `application.integration.service.adaptor`에
- 다른 모듈은 port 인터페이스만 의존

### 주문 생성 시 테이블 변경
- **ORDER_**: INSERT (초기화) / UPDATE (업데이트)
- **ORDER_PARTNER_**: INSERT (초기화 시에만)
- **ORDER_PRODUCT_**: INSERT (초기화) / DELETE → INSERT (업데이트)
- **ORDER_AMOUNT_**: MERGE (초기화) / DELETE → MERGE (업데이트)

### 오프라인 상품 처리
- `productKey=0`으로 설정
- `ProductPriceMemberships` 검증 시 제외
- `Product.initialize(0, coreProductCode)` 사용

### IF-803 금액 규칙 (POS 할인 적용)
- **IF-803 응답 금액 필드**(gdsNrmlPc, gdsTfbzGradSelPc, gdsLastSetlPc, gdsArcpDcevPc)는 **이미 합계**(단가×수량)임. 코드에서 `multiply(quantity)` 하지 말 것.
- **DB 저장**: `OrderProductAmount.initialize()`에서 합계를 수량으로 나눠 **단가**로 저장. ORDER_AMOUNT에는 단가가 들어가야 함.

### 망취소 처리
- `orderStatus=02`일 때 주문 생성하지 않음
- 조기 리턴 또는 예외 처리

### 동기 이벤트(IF-802) 패턴
- `internal-domain/product`: `ProductIntegrationService.getProductDiscounts()` 에서 가격 계산 후 `RequestDiscountBenefitEvent` 발행 → `IncheonDfsOrderEventHandler`가 IF-802 호출 후 `ProductDiscountResultHolder.set()` → 호출부에서 `ProductDiscountResultHolder.get()` 후 `remove()` 필수(메모리 누수 방지).

## 빠른 참조

### 주요 파일 위치

**주문 엔티티**
- `domain/order/domain/data/entity/Order.java`
- `domain/order/domain/data/entity/OrderProduct.java`
- `domain/order/domain/data/entity/OrderProducts.java`

**주문 서비스**
- `domain/order/application/service/OrderCommandService.java`
- `domain/order/application/service/OrderQueryService.java`
- `domain/order/application/integration/service/port/OrderIntegrationService.java`

**주문 Repository**
- `domain/order/domain/port/repository/OrderRepository.java`
- `domain/order/domain/port/repository/command/OrderCommandRepository.java`
- `domain/order/infrastructure/adaptor/repository/OrderRepositoryImpl.java`

**주문 API**
- `domain/order/presentation/api/BoOrderCommandController.java`
- `domain/order/presentation/api/BoOrderQueryController.java`

**Core POS 연동**
- `external-domain/core-pos/application/service/CorePosOrderCommandService.java`
- `external-domain/core-pos/presentation/api/CorePosInterfaceCommandController.java`

### 주요 패키지 경로

```
com.entasdfs.domain.order
├── application
│   ├── service (Use Case)
│   ├── integration (외부 연동)
│   └── data.dto (DTO)
├── domain
│   ├── data.entity (엔티티)
│   ├── data.vo (값 객체)
│   ├── port.repository (Repository 인터페이스)
│   └── service (도메인 서비스)
└── infrastructure
    └── adaptor.repository (Repository 구현체)
```

## 코드 작성 시 체크리스트

### 새 기능 추가 시

1. **도메인 모듈 확인**
   - 주문 관련? → `domain/order`
   - 외부 연동? → `external-domain/*`
   - 내부 도메인? → `internal-domain/*`

2. **레이어 확인**
   - API 엔드포인트? → `presentation/api`
   - Use Case? → `application/service`
   - 도메인 로직? → `domain/data.entity` 또는 `domain/service`
   - Repository? → `domain/port/repository` + `infrastructure/adaptor/repository`

3. **기존 패턴 확인**
   - 비슷한 기능이 있는지 확인
   - 기존 패턴을 따를 것

4. **의존성 확인**
   - 모듈 간 의존성 규칙 준수
   - 레이어 간 의존성 규칙 준수

### 코드 분석 시

1. **엔티티부터 확인**
   - 도메인 엔티티 구조 파악
   - 값 객체 구조 파악

2. **서비스 흐름 확인**
   - Controller → Service → Repository 흐름 추적
   - Integration Service 사용 여부 확인

3. **Repository 패턴 확인**
   - 조회/변경/쿼리 분리 여부 확인
   - Assembler 사용 여부 확인

4. **상태 관리 확인**
   - State Machine 사용 여부
   - 상태 전이 로직 확인

## 주의사항

1. **주문 도메인 로직 보호**
   - `Order.initialize()`, `OrderCreationValidator` 등은 절대 수정하지 않음
   - 외부 도메인에서 직접 호출하지 않음

2. **Integration Service 사용**
   - 외부 도메인 연동은 Integration Service 패턴 사용
   - Port 인터페이스만 의존

3. **Repository 분리**
   - 조회/변경/쿼리는 분리된 Repository 사용
   - 구현체는 infrastructure에

4. **상태 전이 검증**
   - State Machine Guard로 상태 전이 검증
   - 잘못된 상태 전이 방지
