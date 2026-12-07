---
name: IF-803 BILL_NO 인도증 저장
overview: IF-803 정상 응답 시 POS에서 받은 BILL_NO를 tb_order_delivery_receipt에 저장하고, 인도증 발급 상태(RECEIPT_KEY 발급)를 반영하는 최소 수정 방안을 정리합니다. BILL 채번은 하지 않고 POS/IF-803으로부터 받은 bill 번호만 저장합니다.
todos: []
isProject: false
---

# IF-803 정상 응답 시 BILL_NO 저장 및 인도증 발급 계획

## 1. 기존 로직/데이터 분석 요약

### 1.1 tb_order_delivery_receipt INSERT 경로

- **일반 플로우**: `PickingScheduledEvent` → [DeliveryEventHandler](domain/delivery/src/main/java/com/entasdfs/domain/delivery/application/integration/event/handler/DeliveryEventHandler.java) → [DeliveryIssueService.issueDeliveryReceipt()](domain/delivery/src/main/java/com/entasdfs/domain/delivery/application/service/DeliveryIssueService.java) → [DeliveryCommandRepositoryImpl.persistAll()](domain/delivery/src/main/java/com/entasdfs/domain/delivery/infrastructure/adaptor/repository/command/DeliveryCommandRepositoryImpl.java).
- **INSERT 컬럼**: ORDER_KEY, BILL_NO, ISSUE_DATE, SHOP_LKEY, STATE_LKEY, REG_ID, MOD_ID. **RECEIPT_KEY**는 DB RETURNING으로 발급.
- **BILL_NO**: 기존에는 [BillNumberCacheRepository.findAllNextByShopCodeAndPosGroupList()](domain/delivery/src/main/java/com/entasdfs/domain/delivery/application/service/DeliveryIssueService.java)로 **채번** 후 [Delivery.initialize(billNumber, issueDatetime, firstOrderProduct)](domain/delivery/src/main/java/com/entasdfs/domain/delivery/domain/data/entity/Deliveries.java)로 Delivery 생성.

### 1.2 상태 연결

- **인도증 발급 상태**: [Delivery.initialize()](domain/delivery/src/main/java/com/entasdfs/domain/delivery/domain/data/entity/Delivery.java) 시 `lastState = OrderStateLog.ofDeliveryReceiptIssued(...)` 로 설정되며, [persistAll](domain/delivery/src/main/java/com/entasdfs/domain/delivery/infrastructure/adaptor/repository/command/DeliveryCommandRepositoryImpl.java)에서 STATE_LKEY로 저장됨.
- **OrderProduct ↔ RECEIPT_KEY**: 인도증 발급 후 [StateSyncEventHandler](domain/order/src/main/java/com/entasdfs/domain/order/application/integration/event/handler/StateSyncEventHandler.java)가 `DeliveryReceiptIssuedEvent`를 받아 [OrderAssignmentService.assignDeliveryReceiptsToOrderProductsByBrandKey()](domain/order/src/main/java/com/entasdfs/domain/order/application/service/OrderAssignmentService.java) 호출 → [OrderProductCommandRepositoryImpl.updateQuery()](domain/order/src/main/java/com/entasdfs/domain/order/infrastructure/adaptor/repository/command/OrderProductCommandRepositoryImpl.java)로 **tb_order_product.RECEIPT_KEY** 업데이트.

### 1.3 POS 주문(IF-803) 현재 동작

- [CorePosOrderCommandService.applyDiscountBenefit()](external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/service/CorePosOrderCommandService.java): IF-803 호출 후 Order 생성/업데이트만 수행 (`initializeAllByDefaultForPos(order)` 또는 `updateOrder()`).
- **PickingScheduledEvent를 발행하지 않음** → **tb_order_delivery_receipt 미생성**, OrderProduct는 **RECEIPT_KEY=0**으로 저장됨.
- [CorePosApplyDiscountBenefitRequest](external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/data/dto/request/CorePosApplyDiscountBenefitRequest.java)에 이미 **billNumber**(포스기로부터 받은 빌번호) 필드가 있고, IF-803 요청 시 [toIf803ApplyDiscountBenefitRequest](external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/service/CorePosOrderCommandService.java)에서 `setTfbzBillNo(request.getBillNumber())`로 전달 중.

### 1.4 재사용 가능한 기존 로직


| 목적                               | 재사용 대상                                                                                                    |
| -------------------------------- | --------------------------------------------------------------------------------------------------------- |
| tb_order_delivery_receipt INSERT | `DeliveryCommandRepositoryImpl.persistAll()` (BILL_NO만 외부 값으로 전달하면 됨)                                     |
| 인도증 발급 상태 로그                     | `OrderStateLog.ofDeliveryReceiptIssued()`, Delivery.initialize(billNumber, ...)                           |
| RECEIPT_KEY → OrderProduct 반영    | `OrderAssignmentService.assignDeliveryReceiptsToOrderProductsByBrandKey()` + `DeliveryReceiptIssuedEvent` |
| BILL_NO 업데이트                     | `DeliveryCommandRepositoryImpl.update()` (이미 BILL_NO set 지원)                                              |


---

## 2. BILL_NO 출처 정리

- **요청**: `request.getBillNumber()` — 이미 “포스기로부터 받은 빌번호”로 사용 중.
- **응답**: [IncheonDfsResponse803](external-domain/incheon-dfs/src/main/java/com/entasdfs/externaldomain/incheondfs/domain/data/dto/response/IncheonDfsResponse803.java)의 `oflnSetlId`(오프라인 결제 아이디).
- **저장할 값**: “pos기로부터 받은 bill 번호”이므로 **요청의 `request.getBillNumber()`**를 사용하는 것이 자연스럽고, 필요 시 응답 `responseData.getOflnSetlId()`를 사용하도록 옵션만 남겨 두면 됨.

---

## 3. 제약 사항 — BillNumber 도메인

- [BillNumber](domain/delivery/src/main/java/com/entasdfs/domain/delivery/domain/data/entity/BillNumber.java): `of(String)`은 정규식 패턴, `ofRaw(String)`은 **16자** 고정(coreShopCode 2 + issueDate 6 + posNumber 4 + sequence 4).
- POS에서 오는 BILL_NO가 **16자 형식이 아니면** `BillNumber.ofRaw()` 사용 불가. 이 경우:
  - **옵션 A**: BILL_NO 컬럼에 그대로 저장 가능하다면, BillNumber에 “POS 외부 번호 전용” 팩토리 추가 (예: `BillNumber.fromPosBillNo(String)` → getValue()만 해당 문자열 반환).
  - **옵션 B**: POS BILL_NO가 항상 16자 형식이면 `BillNumber.ofRaw(request.getBillNumber())` 사용.

구현 전에 **POS BILL_NO 실제 길이/형식** 확인 필요.

---

## 4. 구현 방향 (최소 수정)

### 4.1 흐름 개요

```mermaid
sequenceDiagram
  participant CP as CorePosOrderCommandService
  participant DIS as DeliveryIssueService
  participant DCR as DeliveryCommandRepositoryImpl
  participant OAS as OrderAssignmentService

  CP->>CP: applyDiscountBenefit() - IF-803 성공, Order 생성/업데이트
  CP->>DIS: issueDeliveryReceiptForPos(orderCode, issueDatetime, billNoFromPos)
  DIS->>DIS: Order 조회, Delivery 1건 생성 (1주문 1인도증, BILL_NO = billNoFromPos)
  DIS->>DCR: saveAll(deliveries) → tb_order_delivery_receipt INSERT, RECEIPT_KEY 반환
  DIS->>DIS: brandKeyDeliveryKeyMap 생성 (주문의 모든 brandKey → 동일 RECEIPT_KEY)
  DIS->>OAS: assignDeliveryReceiptsToOrderProductsByBrandKey(...)
  OAS->>OAS: tb_order_product RECEIPT_KEY 업데이트 (모든 OrderProduct에 동일 RECEIPT_KEY)
  DIS->>DIS: publishDeliveryReceiptAssignedByBrandKey (기존 이벤트 재사용)
```



### 4.2 수정 포인트

1. **[CorePosOrderCommandService](external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/service/CorePosOrderCommandService.java)**
  - IF-803 성공 후, 망취소(02)가 아닐 때, **주문 생성/업데이트 직후**에 “POS 인도증 발급” 호출 추가.  
  - 저장할 BILL_NO: `request.getBillNumber()` (또는 정책에 따라 `responseData.getOflnSetlId()`).  
  - 호출 예: `deliveryIssueService.issueDeliveryReceiptForPos(order.getOrderCode(), order.getDepartureDatetime(), request.getBillNumber())`.
2. **[DeliveryIssueService](domain/delivery/src/main/java/com/entasdfs/domain/delivery/application/service/DeliveryIssueService.java)**
  - **POS 전용 메서드 추가**: `issueDeliveryReceiptForPos(OrderKeyCode orderCode, LocalDateTime issueDatetime, String billNoFromPos)`.  
  - 내부 동작:  
    - `orderAssembler.findByOrderCode(orderCode)` 로 Order 조회.  
    - **1주문 1인도증 정책**: Order의 첫 번째 OrderProduct를 기준으로 **Delivery 1건만** 생성 (POS GROUP별 분리 없음).  
    - BILL_NO는 **채번 대신** `billNoFromPos` 1개만 사용 (BillNumber로 변환 가능한 경우에만).  
    - `brandKeyDeliveryKeyMap` 생성: 해당 주문의 **모든 brandKey → 동일 DeliveryKeyCode** 로 매핑 (OrderProducts의 모든 brandKey를 순회하여 동일한 DeliveryKeyCode 할당).  
    - `deliveryCommandService.saveAllDeliveryReceipts()` → `saveAllDeliveryReceiptStates()` → `updateAllDeliveryReceiptStates()`.  
    - `orderAssignmentService.assignDeliveryReceiptsToOrderProductsByBrandKey(orderCode, brandKeyDeliveryKeyMap)` 호출 및 `publishDeliveryReceiptAssignedByBrandKey()` 호출로 기존 이벤트 플로우 재사용.
3. **BillNumber (도메인)**
  - POS BILL_NO가 16자 형식이면: `BillNumber.ofRaw(billNoFromPos)` 사용.  
  - 그렇지 않으면: “외부 번호만 저장”용 팩토리(예: `fromPosBillNo(String)`) 및 getValue() 동작 정의 후, Delivery 생성 시 해당 타입 사용.
4. **의존성**
  - `CorePosOrderCommandService`에 `DeliveryIssueService`(또는 POS 인도증 발급만 담당하는 퍼사드) 주입.  
  - `DeliveryIssueService`는 이미 `OrderAssembler`, `DeliveryCommandService` 보유; `OrderAssignmentService`만 추가 주입하면 `assignDeliveryReceiptsToOrderProductsByBrandKey` 재사용 가능.

### 4.3 상태값 저장 (인도/결제/주문)

요구: **인도상태 = 인도증발급**, **결제상태 = 결제대기**, **주문상태 = 주문접수** 로 DB에 저장되어야 함.


| 구분   | 한글명   | 공통코드/상수                                 | 저장 위치                                                                                            | 설정 시점                                     |
| ---- | ----- | --------------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| 주문상태 | 주문접수  | `OrderState.ORDER_RECEIVED`             | tb_order_state_log → tb_order_product.ORDER_STATE_LKEY                                           | POS 주문 생성 시                               |
| 결제상태 | 결제대기  | `PaymentState.PAYMENT_READY`            | tb_order_state_log → tb_order_product.PAY_STATE_LKEY                                             | POS 주문 생성 시                               |
| 인도상태 | 인도증발급 | `DeliveryState.DELIVERY_RECEIPT_ISSUED` | tb_order_state_log + tb_order_delivery_receipt.STATE_LKEY → tb_order_product.DELIVERY_STATE_LKEY | 인도증 발급 시(assignDeliveryReceiptByBrandKey) |


- **인도증발급**: [OrderProducts.assignDeliveryReceiptByBrandKey()](domain/order/src/main/java/com/entasdfs/domain/order/domain/data/entity/OrderProducts.java) 내부에서 이미 `OrderStateLog.ofDeliveryReceiptIssued(...)` 로 lastDeliveryState 설정 후 `saveAllOrderStateLog` → **추가 로직 불필요**.
- **주문접수 / 결제대기**: 현재 POS는 [OrderProduct.initializeForPos()](domain/order/src/main/java/com/entasdfs/domain/order/domain/data/entity/OrderProduct.java)에서 lastOrderState, lastPaymentState를 **OrderStateLog.empty()** 로 두고 있어, 해당 상태가 tb_order_state_log에 저장되지 않음.  
→ **주문 생성(저장) 시점에** 각 OrderProduct에 대해  
  - `OrderStateLog.ofOrderReceived(orderProductCode, 0, OrderOperator.ofSystem())`  
  - `OrderStateLog.ofPaymentReady(orderProductCode, OrderOperator.ofSystem(), 0)`  
  을 생성·저장하고, 생성된 로그를 OrderProduct에 세팅한 뒤 OrderProducts 저장 시 ORDER_STATE_LKEY, PAY_STATE_LKEY에 반영해야 함.

**구현 위치 제안**: [CorePosOrderCommandService.applyDiscountBenefit()](external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/service/CorePosOrderCommandService.java)에서 **신규 주문 생성 분기** 안, `orderCommander.saveOrderProductsForPos()` 호출 **이전**에  

1. OrderProducts 기준으로 주문접수/결제대기용 OrderStateLog 리스트 생성,
2. `orderCommander.saveAllOrderStateLog(...)` 로 먼저 저장,
3. 각 OrderProduct에 반환된 로그 세팅 후 OrderProducts 저장.

(기존 “allOrderStateLogs 수집 후 저장”하는 부분과 동일한 패턴으로, **주문접수·결제대기** 로그만 추가하여 확장.)

---

## 5. 관련 파일 및 영향도


| 구분  | 파일                                                                                                                                                                       | 변경 내용                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| 핵심  | [CorePosOrderCommandService.java](external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/service/CorePosOrderCommandService.java)  | IF-803 성공 후 `issueDeliveryReceiptForPos(...)` 호출, BILL_NO 인자로 전달                                  |
| 핵심  | [DeliveryIssueService.java](domain/delivery/src/main/java/com/entasdfs/domain/delivery/application/service/DeliveryIssueService.java)                                    | `issueDeliveryReceiptForPos()` 추가, BILL_NO 외부 값 사용, 기존 save/assign/이벤트 재사용                        |
| 조건부 | [BillNumber.java](domain/delivery/src/main/java/com/entasdfs/domain/delivery/domain/data/entity/BillNumber.java)                                                         | POS BILL_NO 형식에 따라 ofRaw 사용 또는 fromPosBillNo 등 확장                                                 |
| 재사용 | [DeliveryCommandRepositoryImpl](domain/delivery/src/main/java/com/entasdfs/domain/delivery/infrastructure/adaptor/repository/command/DeliveryCommandRepositoryImpl.java) | 수정 없음 (BILL_NO만 Delivery 값으로 전달)                                                                  |
| 재사용 | [OrderAssignmentService](domain/order/src/main/java/com/entasdfs/domain/order/application/service/OrderAssignmentService.java)                                           | 수정 없음 (assignDeliveryReceiptsToOrderProductsByBrandKey 재사용)                                       |
| 상태값 | [CorePosOrderCommandService.java](external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/service/CorePosOrderCommandService.java)  | 신규 주문 생성 시 주문접수/결제대기 OrderStateLog 생성·저장 후 OrderProduct에 세팅 (ORDER_STATE_LKEY, PAY_STATE_LKEY 반영) |


- **domain/order** (OrderProduct 저장/조회): RECEIPT_KEY 갱신 + 주문/결제 상태 로그 저장으로 **상태값 저장** 반영.
- **external-domain/core-pos**: applyDiscountBenefit() 내 한 군데 호출 추가로 **최소 수정**.

---

## 6. 확인이 필요한 사항

1. **BILL_NO 저장 값**:
  - `request.getBillNumber()`만 사용할지,  
  - `responseData.getOflnSetlId()`만 사용할지,  
  - 또는 둘 중 하나를 우선하고 실패 시 다른 쪽 사용할지.
2. **POS BILL_NO 형식**:
  - 16자 고정인지 (그렇다면 `BillNumber.ofRaw()` 그대로 사용 가능).

**확정 사항**: **1주문 1인도증** 정책 (현장결제 특성상 POS GROUP별 분리 없이 주문 단위로 1개 delivery receipt만 생성).