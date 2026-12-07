# Test Scenario Writer - 예시

Order 프로젝트 실제 테스트를 기반으로 한 시나리오 예시입니다.

---

## 예시 1: API 단위 테스트 (BoClaimCommandController)

**대상**: `POST /order/bo/claims:cancelSale` (판매 취소)

### 시나리오 1-1: 정상 - 판매 취소 성공

- **Given**: `ClaimProcessService.cancelSale(any())` → `ClaimMinimalResponse(claimCode)` 반환 (Mock)
- **When**: POST /order/bo/claims:cancelSale  
  Body: `{ deliveryReceiptCode, claimReason, operatorKey }`  
  Headers: `Documentation.commonHttpHeaders("manager_1", "ROLE_BO")`
- **Then**: status 200, `data.claimCode` 존재, REST Docs 문서화

### 시나리오 1-2: 예외 - Service 예외 시 (추가 가능)

- **Given**: `ClaimProcessService.cancelSale()` → 예외 throw (Mock)
- **When**: 동일 요청
- **Then**: status 4xx/5xx, 에러 응답 검증

---

## 예시 2: API 통합 테스트 (BoOrderCommandController)

**대상**: `POST /order/bo/orders/{orderCode}/products/{orderProductCode}/order-state:completePicking` (피킹 완료)

### 시나리오 2-1: 정상 - 피킹 완료 성공

- **Given**: DB에 order_key=1, order_product_key=1, 상태=PICKING_SCHEDULED
- **When**: POST .../order-state:completePicking, body: `{ operatorKey: 1 }`
- **Then**: status 200, `order_product` 상태=PICKING_COMPLETED (DB 검증)

### 시나리오 2-2: 정상 - 패킹 완료 (피킹 완료 후)

- **Given**: 시나리오 2-1 완료 후, 상태=PICKING_COMPLETED
- **When**: POST .../order-state:completePacking
- **Then**: status 200, 상태=PACKING_COMPLETED

### 시나리오 2-3: 예외 - 잘못된 상태에서 전이 (추가 가능)

- **Given**: 상태=PACKING_COMPLETED (이미 완료됨)
- **When**: POST .../order-state:completePicking
- **Then**: status 4xx 또는 비즈니스 예외

---

## 예시 3: Service 통합 테스트 (OrderCommandService)

**대상**: `OrderCommandService.completePicking()`

### 시나리오 3-1: 정상 - 피킹 완료

- **Given**: orderProduct 상태=PICKING_SCHEDULED, operatorKey=1
- **When**: completePicking(orderKeyCode, orderProductKeyCode, operatorKeyCode)
- **Then**: OrderStateLog 저장, OrderProduct.lastOrderState=PICKING_COMPLETED

---

## 예시 4: 외부 연동 API (PartnerIncheonDfsPaymentCommandController)

**대상**: `POST /order/partners/incheon-dfs/payments/immediate` (즉시 결제 요청)

### 시나리오 4-1: 정상 - 즉시 결제 성공 (통합)

- **Given**: partnerOrderCode="20241203000000019171", billingId="TEST344" 존재
- **When**: POST .../payments/immediate, body: IncheonDfsBillingIdRequest
- **Then**: status 200

### 시나리오 4-2: 예외 - 존재하지 않는 주문 (추가 가능)

- **Given**: partnerOrderCode가 DB에 없음
- **When**: 동일 요청
- **Then**: status 404 또는 적절한 에러

---

## 예시 5: 배치 (ProcessUndeliveryJob)

**대상**: ProcessUndeliveryJob (미배송 처리)

### 시나리오 5-1: 정상 - 미배송 N건 처리

- **Given**: 미배송 대상 주문 3건 (DB fixture)
- **When**: Job 실행
- **Then**: 3건 처리, 주문 상태 변경, (필요 시) CSMS 등 알림 발송

---

## 시나리오 → 테스트 코드 매핑

| 시나리오 | 테스트 클래스 | 테스트 메서드 |
|---------|--------------|--------------|
| 1-1 | BoClaimCommandControllerTest | cancelSale() |
| 2-1, 2-2, 2-3 | BoOrderCommandControllerIntegrationTest | 피킹_완료_성공(), 패킹_완료_성공() 등 |
| 4-1 | PartnerIncheonDfsPaymentCommandControllerIntegrationTest | requestImmediatePayment() |
