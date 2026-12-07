---
name: corepos-incheondfs-if-map
description: Core POS·Incheon DFS 인터페이스(IF) 번호별 코드 위치를 빠르게 찾습니다. IF-401, IF-417, IF-421, IF-802, IF-803, IF-804, IF-811 등 수정·추가 시 참고합니다.
---

# Core POS / Incheon DFS 인터페이스(IF) 맵

인터페이스 번호별로 **진입점(Controller/API)·서비스·Client 메서드·Request/Response DTO** 위치를 정리합니다. 새 IF 추가 시 동일 패턴으로 문서에 추가합니다.

## IF 번호 체계

- **IF 4xx**: 온라인 거래 관련 인터페이스 (예: IF-401 주문요청, IF-417 여권정보, IF-421 출국정보)
- **IF 8xx**: 오프라인 거래 관련 인터페이스 (예: IF-802 할인 혜택 조회, IF-803 할인 적용, IF-804 구매 상태 변경)
- **IF-811**: 예외 — 온라인/오프라인 **통합** 매출 정보 전송(CSMS 정보 수신). 거래 구분 없이 매출 정보를 한 경로로 전송

## Incheon DFS 파트너 API (external-domain/incheon-dfs)

| IF   | 설명               | 진입점 | 서비스 | Request DTO | 비고 |
|------|--------------------|--------|--------|------------|------|
| IF-401 | 주문요청 등록 (온라인) | `PartnerIncheonDfsOrderCommandController` `POST /order/partners/incheon-dfs/orders` | `IncheonDfsOrderRequestService.requestOrder()` | `IncheonDfsCreateOrderRequest` (order.application.data.dto.request.wrapper) | type 10/20/30 |
| IF-417 | 스마트면세 여권정보 수정 (온라인) | `PartnerIncheonDfsOrderCommandController` `POST /orders/passport-information` | `IncheonDfsOrderCommandService.changeIncheonDfsOrdererPassportInformation()` | `IncheonDfsChangePassportInformationRequest` | |
| IF-421 | 스마트면세 출국정보 수정 (온라인) | `PartnerIncheonDfsOrderCommandController` `POST /orders/departure-information` | `IncheonDfsOrderCommandService.changeIncheonDfsOrdererDepartureInformation()` | `IncheonDfsChangeDepartureInformationRequest` | |

## Incheon DFS Client (IF-802, IF-803, IF-811)

| IF   | 설명               | Client 메서드 | Request DTO | Response DTO | 호출 경로 |
|------|--------------------|---------------|-------------|--------------|-----------|
| IF-802 | 할인 혜택 조회 (오프라인) | `IncheonDfsClient.getBenefitInfo(request)` | `IncheonDfsRequest802` (domain/data/dto/request) | `IncheonDfsResponse802` (domain/data/dto/response) | Core POS → `ProductIntegrationService.getProductDiscounts()` → `RequestDiscountBenefitEvent` 발행 → `IncheonDfsOrderEventHandler` 구독 → IF-802 호출 → `ProductDiscountResultHolder`(ThreadLocal)로 결과 반환 |
| IF-803 | AIRSTAR 쿠폰·포인트 사용·할인 적용 (오프라인) | `IncheonDfsClient.useAirstarCouponPoint(request)` | `IncheonDfsRequest803` | `IncheonDfsResponse803` | `CorePosApplyDiscountBenefitService`에서 toIf803ApplyDiscountBenefitRequest 후 호출. 성공 시 `DeliveryIssueService.issueDeliveryReceiptForPos()` 로 BILL_NO·인도증 발급 |
| IF-811 | **온라인/오프라인 통합** 매출 정보 전송(CSMS 정보 수신) | `IncheonDfsClient.sendCsmsInfo(request)` | `SendCsmsInfoRequest` (domain/data/dto/request/wrapper) | `IncheonDfsCommonResponse<Void>` | 온·오프라인 모두 매출 정보를 이 인터페이스로 전송. IF804 구매완료/전체반품 이후 오프라인에서 호출. Feign: `POST /partners/incheon-dfs/private/api/csms/csms-info-reception` |

## Core POS API (external-domain/core-pos)

| IF   | 설명               | 진입점 | 서비스 | Request DTO | 비고 |
|------|--------------------|--------|--------|------------|------|
| IF-804 | 오프라인 구매 상태 변경 (오프라인) | `CorePosInterfaceCommandController` `POST /order/partners/corepos/order/status:change` | `CorePosOrderCommandService.changeOrderStatus()` | `CorePosOrderStatusChangeRequest` | 미구현(TODO). 구매완료/전체반품 시 IF-811(통합 매출 전송) 호출 연동 |

## DTO 위치 규칙 (incheon-dfs)

- **Request**: `external-domain/incheon-dfs/.../domain/data/dto/request/` (802, 803 단일), `.../request/wrapper/` (ApplyDiscountBenefitRequest, SendCsmsInfoRequest 등)
- **Response**: `external-domain/incheon-dfs/.../domain/data/dto/response/`
- **Feign 엔드포인트**: `IncheonDfsFeignClient` (infrastructure/provider/feign), 구현체 `IncheonDfsClientImpl` (infrastructure/adaptor/client)

## IF-803 금액 주의사항

- 응답의 금액 필드(gdsNrmlPc, gdsTfbzGradSelPc, gdsLastSetlPc, gdsArcpDcevPc)는 **이미 합계**(단가×수량). `multiply(quantity)` 사용 금지. DB에는 단가로 저장(합계÷수량).

## 새 IF 추가 시 체크

1. **온라인(4xx) vs 오프라인(8xx)** 구분 확인. 통합(예: IF-811)이면 비고에 명시
2. IncheonDfsClient에 메서드 추가 → IncheonDfsFeignClient·IncheonDfsClientImpl 매핑
3. Request/Response DTO를 domain/data/dto/request|response 에 추가
4. Core POS 경유 시 external-domain/core-pos 서비스에서 변환 후 Client 호출
5. 이 스킬의 표에 IF 번호·진입점·Client·DTO 한 줄 추가
