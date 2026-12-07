---
name: billNumber oflnSetlId 구조 분석
overview: billNumber와 oflnSetlId의 저장 구조, 망번호만 다를 때 IF-803 호출 후 주문 생성/업데이트 여부, 오프라인 ID별 Order 신규 생성 조건을 정리합니다.
todos: []
isProject: false
---

# billNumber·oflnSetlId 데이터 구조 및 망번호 재요청 시 동작 분석

## 1. 요약

- **billNumber**: POS 요청에서 전달, IF-803 요청의 `tfbzBillNo`로 사용
- **oflnSetlId**: IF-803 응답의 오프라인 결제 ID → Order 조회/생성의 기준
- **Order 조회**: `partner_key=2`, `partner_order_cd=oflnSetlId`로 수행
- **IF-803 호출 시**: 망번호 동일/다름과 관계없이 **매 호출마다 신규 oflnSetlId** 반환 → 신규 주문 생성 → bill_no 중복 시 order_key 갱신 + receipt 재할당 필요

---

## 2. billNumber 저장 구조

### 2.1 billNumber 출처 및 사용처


| 구분         | 값         | 출처                                              | 사용처                                         |
| ---------- | --------- | ----------------------------------------------- | ------------------------------------------- |
| billNumber | POS에서 전달  | `CorePosApplyDiscountBenefitRequest.billNumber` | IF-803 요청 `tfbzBillNo`, 인도증 BILL_NO         |
| oflnSetlId | IF-803 응답 | `IncheonDfsCouponPointUseResponse.oflnSetlId`   | Order 조회 `partner_order_cd` (partner_key=2) |


### 2.2 billNumber가 저장되는 테이블

- **tb_order_delivery_receipt.BILL_NO**
  - [DeliveryIssueService.issueDeliveryReceiptForPos()](domain/delivery/src/main/java/com/entasdfs/domain/delivery/application/service/DeliveryIssueService.java)에서 `request.getBillNumber()`를 `BillNumber.ofRaw(billNoFromPos)`로 변환 후 저장
  - IF-803 성공 후 인도증 발급 시점에 INSERT
  - 형식: 16자리 (coreShopCode 2 + issueDate 6 + posNumber 4 + sequence 4), [BillNumber.ofRaw()](domain/delivery/src/main/java/com/entasdfs/domain/delivery/domain/data/entity/BillNumber.java) 규칙 적용
- **billNumber는 tb_order, tb_order_partner에 저장되지 않음**

### 2.3 관련 테이블 구조

```
tb_order_delivery_receipt
├── RECEIPT_KEY (PK)
├── ORDER_KEY
├── BILL_NO        ← billNumber 저장 (POS에서 받은 값)
├── ISSUE_DATE
├── SHOP_LKEY
├── STATE_LKEY
└── ...

tb_order_partner
├── ORDER_PARTNER_KEY (PK)
├── ORDER_KEY
├── PARTNER_KEY
├── PARTNER_ORDER_CD  ← partner_key=2: oflnSetlId, partner_key=3: 망번호
├── API_LINK_LKEY
└── ...
```

---

## 3. Order 조회·생성 기준 (oflnSetlId)

### 3.1 조회 로직

[CorePosApplyDiscountBenefitService.java](external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/service/CorePosApplyDiscountBenefitService.java) 234~241행:

```java
int partnerKey = IncheonDfsPartnerService.getIncheonDfsPartnerKey();  // 2
String partnerOrderCode = responseData.getOflnSetlId();  // IF-803 응답

Optional<OrderPartner> existingOrderPartner = orderIntegrationService.getOrderPartnerByPartnerForPos(
    partnerKey, partnerOrderCode);
```

- **조회 조건**: `partner_key=2` AND `partner_order_cd=oflnSetlId`
- **billNumber는 Order 조회에 사용되지 않음**

### 3.2 분기

- `existingOrderPartner.isPresent()` → **updateOrder** (기존 주문 업데이트)
- `!existingOrderPartner.isPresent()` → **신규 Order 생성** + partner_key=2(oflnSetlId), partner_key=3(망번호) OrderPartner INSERT

---

## 4. 망번호만 다를 때 동작 (IF-803 기준)

### 4.1 IF-803 요청/응답

**요청** ([IncheonDfsCouponPointUseRequest](external-domain/incheon-dfs/src/main/java/com/entasdfs/externaldomain/incheondfs/domain/data/dto/request/IncheonDfsCouponPointUseRequest.java)):

- `tfbzBillNo` = request.billNumber
- `tfbzNtwkNo` = request.networkNumber

**응답** ([IncheonDfsCouponPointUseResponse](external-domain/incheon-dfs/src/main/java/com/entasdfs/externaldomain/incheondfs/domain/data/dto/response/IncheonDfsCouponPointUseResponse.java)):

- `oflnSetlId` = 오프라인 결제 ID
- `tfbzNtwkNo` = 망번호

### 4.2 동작 시나리오 (확정)

**IF-803 기준**: 망번호 동일/다름과 관계없이 **매 호출마다 신규 oflnSetlId** 반환.


| 조건                                    | oflnSetlId        | Order 처리     |
| ------------------------------------- | ----------------- | ------------ |
| billNumber 동일, networkNumber 동일 (재요청) | **신규 oflnSetlId** | **신규 주문 생성** |
| billNumber 동일, networkNumber 다름       | **신규 oflnSetlId** | **신규 주문 생성** |


→ 동일 billNumber로 재호출 시 **항상** bill_no 중복 → order_key 갱신 + receipt 재할당 로직 **필수**.

---

## 5. 오프라인 ID(oflnSetlId)가 다르면 Order 신규 생성 여부

### 5.1 결론: **예, 신규 Order가 생성됩니다.**

- Order 조회는 `partner_key=2`, `partner_order_cd=oflnSetlId`로만 수행
- `oflnSetlId`가 다르면 `getOrderPartnerByPartnerForPos()` 결과가 없음
- 246~363행의 신규 주문 생성 분기로 진입
- `IncheonDfsOrder.initializeOrderForPos()`로 새 Order 생성
- `partner_key=2`(oflnSetlId), `partner_key=3`(망번호) OrderPartner 각각 INSERT

### 5.2 정리


| 조건            | 결과                          |
| ------------- | --------------------------- |
| oflnSetlId 동일 | 기존 Order 업데이트 (updateOrder) |
| oflnSetlId 다름 | 신규 Order 생성                 |


---

## 6. 검증 체크리스트

1. **실제 호출 테스트**
  - billNumber 동일, networkNumber 다른 요청 2회 → oflnSetlId 상이 확인 (IF-803 기준)
  - DB `tb_order_partner`에서 해당 주문의 `partner_order_cd`(partner_key=2) 확인
2. **인도증(BILL_NO)**
  - 동일 billNumber로 재요청 시 `tb_order_delivery_receipt.BILL_NO` 중복 여부
  - `issueDeliveryReceiptForPos()`는 orderCode 기준으로 호출되므로, 같은 Order에 대해 동일 billNumber로 재호출 시 중복 INSERT 가능성 검토 필요

---

## 7. tb_order_delivery_receipt bill_no 중복 시 order_key 갱신 (DBHub 확인)

### 7.1 테이블 구조

- **bill_no**: UNIQUE 제약 (`tb_order_delivery_receipt_uk01`) → 중복 INSERT 불가
- **order_key**: 일반 컬럼, FK → tb_order

### 7.2 갱신 가능 여부

**가능.** 이미 해당 bill_no를 가진 row가 있으면, `WHERE bill_no = ?`로 찾아 **order_key만 갱신** 가능.

### 7.3 갱신 대상 컬럼


| 컬럼                       | 갱신     | 비고                     |
| ------------------------ | ------ | ---------------------- |
| order_key                | **필수** | 새 Order로 연결            |
| shop_lkey                | 불필요    | 동일 포스기 재요청이므로 매장 변경 없음 |
| issue_date, state_lkey 등 | 불필요    | 유지                     |


### 7.4 권장 UPDATE

```sql
UPDATE tb_order_delivery_receipt 
SET order_key = :newOrderKey, mod_id = :modId
WHERE bill_no = :billNo
```

### 7.5 현재 코드

[DeliveryCommandRepositoryImpl](domain/delivery/src/main/java/com/entasdfs/domain/delivery/infrastructure/adaptor/repository/command/DeliveryCommandRepositoryImpl.java)에는 `bill_no`로 찾아 `order_key`만 갱신하는 메서드 없음. 구현 시 **forPos 접미사**로 `updateOrderKeyByBillNoForPos` 추가.

---

## 8. status:change, payment:partial-return 등 이후 플로우 이행 가능 여부

### 8.1 의존 관계


| API                             | Order 조회                                    | Delivery 조회                   | 핵심 조건                                     |
| ------------------------------- | ------------------------------------------- | ----------------------------- | ----------------------------------------- |
| status:change (IF-804)          | oflnSetlId → getOrderByPartnerOrderCode     | order_key → getAllByOrderCode | order_key로 delivery_receipt 조인            |
| payment:partial-return (IF-807) | oflnSetlId → getOrderPartnerByPartnerForPos | order_key → getAllByOrderCode | deliveryReceiptCode로 completeReturnForPos |
| discounts:cancel (IF-805)       | oflnSetlId                                  | -                             | Order 조회 후 취소 처리                          |


### 8.2 order_key 갱신 후 동작

**order_key만 UPDATE하고, 신규 Order의 OrderProduct에 receipt_key를 할당하면** 이후 플로우는 정상 동작함.

- **status:change**: oflnSetlId(B) → Order B 조회 → getAllByOrderCode(B) → `tb_order_delivery_receipt.order_key=B`인 row 반환 → Delivery 조회 성공 → completeTransactionForPos, aggregateSalesByForPos 등 정상
- **payment:partial-return**: 동일. oflnSetlId(B) → Order B → getAllByOrderCode(B) → deliveryReceiptCode 획득 → completeReturnForPos 정상

### 8.3 필수 선행 작업 (receipt_key 재할당)

**주의**: order_key만 UPDATE하면 부족함. `tb_order_product.receipt_key`도 정리해야 함.

- **구 Order(A)**: OrderProduct들이 receipt_key=R 보유
- **신규 Order(B)**: OrderProduct들이 receipt_key=0

**필수 처리**:

1. `tb_order_delivery_receipt`: `order_key=B` WHERE `bill_no=X`
2. **구 Order A의 OrderProduct**: `receipt_key=0`으로 해제 (기존 receipt와 분리)
3. **신규 Order B의 OrderProduct**: `receipt_key=R` 할당 (`assignDeliveryReceiptsToOrderProductsByBrandKeyForPos` 호출)

이렇게 처리해야 `getAllByOrderCode(B)` → `assignOrderProductsForPos` → `findByDeliveryReceiptCodeForPos(R)` 시 **Order B의 OrderProduct**가 반환됨.

---

## 9. 수정 범위

### 9.0 코딩 규칙 (forPos 접두사/분기)

**기존 온라인 로직과 다르게 동작하는 경우** 다음 규칙을 따른다.

- **신규 메서드**: `forPos` 접미사 사용 (예: `updateOrderKeyByBillNoForPos`, `reassignDeliveryReceiptToOrderForPos`)
- **기존 메서드 수정**: 온라인/오프라인 분기 시 `forPos` 전용 분기로 처리 (예: `issueDeliveryReceiptForPos` vs `issueDeliveryReceipt`)
- **Repository/Service**: 온라인 플로우에 영향 없도록 POS 전용 메서드 추가


| 구분         | 예시                                                                  |
| ---------- | ------------------------------------------------------------------- |
| 신규 메서드     | `updateOrderKeyByBillNoForPos`, `clearReceiptKeyByOrderCodeForPos`  |
| 분기         | `issueDeliveryReceiptForPos` 내부에서 bill_no 존재 시 `reassignForPos` 분기  |
| 기존 메서드 재사용 | `assignDeliveryReceiptsToOrderProductsByBrandKeyForPos` (이미 forPos) |


### 9.1 수정 대상 파일


| 파일                                                                                                         | 수정 내용                                                                                 |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| [DeliveryCommandRepository](domain/delivery/.../DeliveryCommandRepository.java)                            | `updateOrderKeyByBillNoForPos(billNo, newOrderKey)` 시그니처 추가 (forPos)                  |
| [DeliveryCommandRepositoryImpl](domain/delivery/.../DeliveryCommandRepositoryImpl.java)                    | `updateOrderKeyByBillNoForPos` 구현 (UPDATE ... WHERE bill_no)                          |
| [DeliveryIntegrationService](domain/delivery/.../DeliveryIntegrationService.java)                          | `updateOrderKeyByBillNoForPos` 또는 `reassignDeliveryReceiptToOrderForPos` 퍼사드 (forPos) |
| [CorePosApplyDiscountBenefitService](external-domain/core-pos/.../CorePosApplyDiscountBenefitService.java) | 신규 Order 생성 분기에서 bill_no 존재 시: forPos 분기로 UPDATE + receipt 재할당 + 구 Order receipt 해제   |
| [OrderProductCommandRepository](domain/order/.../OrderProductCommandRepository.java)                       | `clearReceiptKeyByOrderCodeForPos(orderCode)` (선택, forPos) 또는 기존 update 활용            |
| [DeliveryIssueService](domain/delivery/.../DeliveryIssueService.java)                                      | `issueDeliveryReceiptForPos` 내부에서 bill_no 존재 시 forPos 분기 (`reassignForPos` 등)         |


### 9.2 수정 흐름 (CorePosApplyDiscountBenefitService)

**분기 보장**: billNumber 동일 → UPDATE 로직 / billNumber 다름 → 기존 INSERT 로직.

```
신규 Order 생성 분기에서 (forPos 분기):
1. bill_no로 이미 tb_order_delivery_receipt에 row 존재하는지 조회
2. 존재하면 (billNumber 동일, forPos: bill_no 중복 시 재할당):
   a. updateOrderKeyByBillNoForPos(billNo, newOrderKey) 호출
   b. clearReceiptKeyByOrderCodeForPos(기존 orderKey) 호출 (구 Order receipt 해제)
   c. assignDeliveryReceiptsToOrderProductsByBrandKeyForPos(newOrderCode, receiptKey) 호출
3. 존재하지 않으면 (billNumber 다름, 신규):
   - 기존 issueDeliveryReceiptForPos 호출 (INSERT) → 기존 로직 유지
```

### 9.3 영향 범위 (수정 없음)

- **status:change**: oflnSetlId → Order 조회 → order_key 기반 Delivery 조회. 수정 불필요.
- **payment:partial-return**: 동일. 수정 불필요.
- **discounts:cancel**: oflnSetlId 기반. 수정 불필요.
- **payment:convert**: 별도 플로우. 수정 불필요.

---

## 10. 관련 파일

- [CorePosApplyDiscountBenefitService.java](external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/service/CorePosApplyDiscountBenefitService.java): IF-803 호출, Order 조회/생성/업데이트
- [IncheonDfsCouponPointUseRequest.java](external-domain/incheon-dfs/src/main/java/com/entasdfs/externaldomain/incheondfs/domain/data/dto/request/IncheonDfsCouponPointUseRequest.java): tfbzBillNo, tfbzNtwkNo
- [IncheonDfsCouponPointUseResponse.java](external-domain/incheon-dfs/src/main/java/com/entasdfs/externaldomain/incheondfs/domain/data/dto/response/IncheonDfsCouponPointUseResponse.java): oflnSetlId
- [OrderRepositoryImpl.java](domain/order/src/main/java/com/entasdfs/domain/order/infrastructure/adaptor/repository/OrderRepositoryImpl.java): partner_key, partner_order_cd 조회
- [DeliveryIssueService.java](domain/delivery/src/main/java/com/entasdfs/domain/delivery/application/service/DeliveryIssueService.java): BILL_NO 저장 (issueDeliveryReceiptForPos)
- [DeliveryCommandRepositoryImpl.java](domain/delivery/src/main/java/com/entasdfs/domain/delivery/infrastructure/adaptor/repository/command/DeliveryCommandRepositoryImpl.java): order_key 갱신 메서드 추가 예정

