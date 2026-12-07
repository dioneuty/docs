---
name: CorePos 주문 저장 검증 테스트 코드 작성
overview: CorePos 주문 생성/업데이트 후 DB에 정상적으로 저장되었는지 검증하는 통합 테스트 코드 작성 계획
todos:
  - id: test-1
    content: 테스트 클래스 기본 구조 생성 (CorePosOrderCommandServiceTest.java)
    status: pending
  - id: test-2
    content: 테스트 데이터 생성 헬퍼 메서드 구현 (createOfflineProductOnlyRequest, createOnlineProductOnlyRequest, createMixedProductRequest)
    status: pending
  - id: test-3
    content: Mock 설정 구현 (IncheonDfsClient, ProductIntegrationService)
    status: pending
  - id: test-4
    content: 오프라인 상품만 있는 경우 - 주문 생성 테스트 구현
    status: pending
  - id: test-5
    content: 온라인 상품만 있는 경우 - 주문 생성 테스트 구현
    status: pending
  - id: test-6
    content: 온라인/오프라인 혼합 - 주문 생성 테스트 구현
    status: pending
  - id: test-7
    content: 기존 주문 업데이트 테스트 구현
    status: pending
  - id: test-8
    content: 망취소(02) 상태 처리 테스트 구현
    status: pending
  - id: test-9
    content: 금액 계산 정확성 검증 메서드 구현 (validateOrderAmounts)
    status: pending
  - id: test-10
    content: DB 검증 헬퍼 메서드 구현 (validateOrderInDatabase, validateOrderProductSaved, validateOrderPartnerSaved)
    status: pending
  - id: test-11
    content: 예외 케이스 테스트 구현 (IF-803 응답 필드 누락, 매칭 실패, 환율 정보 조회 실패)
    status: pending
isProject: false
---

# CorePos 주문 저장 검증 테스트 코드 작성 계획

## 목적

CorePos의 `applyDiscountBenefit()` 메서드를 통해 주문이 생성/업데이트된 후, 다음 사항들을 검증:

1. 주문이 정상적으로 저장되었는지 확인
2. 주문상품이 정상적으로 저장되었는지 확인
3. 주문금액이 정상적으로 저장되었는지 확인
4. 오프라인 상품 처리가 정상적으로 이루어졌는지 확인
5. 금액 계산이 정확한지 확인

## 테스트 파일 위치

**파일 경로**: `external-domain/core-pos/src/test/java/com/entasdfs/externaldomain/corepos/order/application/service/CorePosOrderCommandServiceTest.java`

## 테스트 구조

### 1. 테스트 클래스 기본 구조

```java
package com.entasdfs.externaldomain.corepos.order.application.service;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.Transactional;

import com.entasdfs.common.commoncode.generated.core.CommonCodeInitializer;
import com.entasdfs.common.tester.AbstractIntegrationTest;
import com.entasdfs.common.tester.annotation.TesterEnabledIfTesterProfile;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import com.entasdfs.common.common.money.domain.data.CurrencyType;
import com.entasdfs.common.commoncode.core.CommonCode;
import com.entasdfs.domain.order.application.integration.service.port.OrderIntegrationService;
import com.entasdfs.domain.order.domain.data.entity.Order;
import com.entasdfs.domain.order.domain.data.entity.OrderPartner;
import com.entasdfs.domain.order.domain.data.entity.OrderProducts;
import com.entasdfs.domain.order.domain.data.entity.OrderAmount;
import com.entasdfs.domain.order.domain.data.type.OrderAmountType;
import com.entasdfs.domain.order.domain.data.type.StockAvailable;
import com.entasdfs.externaldomain.corepos.order.application.data.dto.request.CorePosApplyDiscountBenefitRequest;
import com.entasdfs.externaldomain.corepos.order.application.data.dto.response.CorePosApplyDiscountBenefitResponse;
import com.entasdfs.externaldomain.incheondfs.domain.data.dto.response.IncheonDfsResponse803;
import com.entasdfs.externaldomain.incheondfs.order.application.service.IncheonDfsPartnerService;

import static org.junit.jupiter.api.Assertions.*;

@TesterEnabledIfTesterProfile
class CorePosOrderCommandServiceTest extends AbstractIntegrationTest {

    @Autowired
    private CorePosOrderCommandService corePosOrderCommandService;
    
    @Autowired
    private OrderIntegrationService orderIntegrationService;
    
    @BeforeAll
    public static void setup() {
        CommonCodeInitializer.INSTANCE.initialize();
    }
    
    // 테스트 메서드들...
}
```

### 2. 테스트 시나리오

#### 시나리오 1: 오프라인 상품만 있는 경우 - 주문 생성

**목적**: 오프라인 상품만으로 주문이 정상적으로 생성되는지 검증

**테스트 데이터 준비**:

- `CorePosApplyDiscountBenefitRequest` 생성
  - `memberCode`: 테스트 회원 코드
  - `airlineCode`: "KE"
  - `flightNumber`: "1234"
  - `departureDatetime`: `LocalDateTime.now().plusDays(1)`
  - `orderStatus`: "01" (정상 주문)
  - `requestGoodsDiscountInfos`: 오프라인 상품 정보 (1개 이상)
    - `coreProductCode`: 오프라인 상품 코드
    - `quantity`: 수량
    - `oflnGdsYn`: "Y"

**검증 항목**:

1. `applyDiscountBenefit()` 메서드가 예외 없이 완료되는지
2. `tb_order` 테이블에 주문이 저장되었는지
3. `tb_order_partner` 테이블에 파트너 정보가 저장되었는지
4. `tb_order_product` 테이블에 오프라인 상품(`prod_key=0`)이 저장되었는지
5. `tb_order_amount` 테이블에 금액 정보가 저장되었는지
6. 오프라인 상품의 `StockAvailable`이 `IN_STOCK`으로 설정되었는지
7. 금액 계산이 정확한지 (IF-803 응답과 일치하는지)

**구현 예시**:

```java
@Transactional
@Test
void applyDiscountBenefit_오프라인상품만_주문생성_성공() {
    // Given
    CorePosApplyDiscountBenefitRequest request = createOfflineProductOnlyRequest();
    
    // When
    CorePosApplyDiscountBenefitResponse response = 
        corePosOrderCommandService.applyDiscountBenefit(request);
    
    // Then
    assertNotNull(response);
    assertNotNull(response.getPartnerOrderCode());
    
    // 주문 조회 및 검증
    int partnerKey = IncheonDfsPartnerService.getIncheonDfsPartnerKey();
    String partnerOrderCode = response.getPartnerOrderCode();
    
    OrderPartner orderPartner = orderIntegrationService
        .getOrderPartnerByPartner(partnerKey, partnerOrderCode)
        .orElseThrow(() -> new AssertionError("OrderPartner not found"));
    
    Order order = orderPartner.getOrder();
    assertNotNull(order);
    assertNotEquals(0, order.getOrderCode().getNumber());
    
    // 주문상품 검증
    OrderProducts orderProducts = order.getOrderProducts();
    assertFalse(orderProducts.isEmpty());
    
    // 오프라인 상품 검증
    orderProducts.forEach(orderProduct -> {
        assertEquals(0, orderProduct.getProductKey(), 
            "Offline product should have productKey=0");
        assertEquals(StockAvailable.IN_STOCK, orderProduct.getStockAvailable(),
            "Offline product should have IN_STOCK");
    });
    
    // 금액 검증 (IF-803 응답 데이터 필요)
    // Mock에서 반환된 responseData를 가져와서 검증
    // 실제로는 테스트 메서드에서 Mock 설정 시 responseData를 저장해두고 사용
    IncheonDfsResponse803 responseData = getMockedResponseData(request);
    validateOrderAmounts(order, request, responseData);
}

// Mock 설정 시 responseData를 저장하는 필드
private IncheonDfsResponse803 mockedResponseData;

private IncheonDfsResponse803 getMockedResponseData(CorePosApplyDiscountBenefitRequest request) {
    // Mock 설정에서 생성한 responseData 반환
    return mockedResponseData;
}
```

#### 시나리오 2: 온라인 상품만 있는 경우 - 주문 생성

**목적**: 온라인 상품만으로 주문이 정상적으로 생성되는지 검증

**테스트 데이터 준비**:

- `CorePosApplyDiscountBenefitRequest` 생성
  - `requestGoodsDiscountInfos`: 온라인 상품 정보 (1개 이상)
    - `coreProductCode`: 온라인 상품 코드 (실제 `productKey` 조회 가능)
    - `quantity`: 수량
    - `oflnGdsYn`: "N"

**검증 항목**:

1. `applyDiscountBenefit()` 메서드가 예외 없이 완료되는지
2. `tb_order_product` 테이블에 온라인 상품(`prod_key > 0`)이 저장되었는지
3. `tb_order_amount` 테이블에 금액 정보가 저장되었는지
4. 금액 계산이 정확한지

#### 시나리오 3: 온라인/오프라인 혼합 - 주문 생성

**목적**: 온라인과 오프라인 상품이 혼합된 경우 주문이 정상적으로 생성되는지 검증

**검증 항목**:

1. 온라인 상품과 오프라인 상품이 모두 저장되었는지
2. 오프라인 상품은 `prod_key=0`, 온라인 상품은 `prod_key > 0`인지
3. 오프라인 상품은 `StockAvailable.IN_STOCK`인지
4. 금액 계산이 정확한지 (온라인 + 오프라인 합계)

#### 시나리오 4: 기존 주문 업데이트

**목적**: 기존 주문이 있는 경우 업데이트가 정상적으로 이루어지는지 검증

**테스트 데이터 준비**:

1. 먼저 주문 생성 (시나리오 1, 2, 3 중 하나)
2. 동일한 `partnerOrderCode`로 다시 `applyDiscountBenefit()` 호출

**검증 항목**:

1. 기존 주문이 업데이트되었는지 (새로운 주문이 생성되지 않았는지)
2. 기존 주문상품이 삭제되고 새로운 주문상품이 저장되었는지
3. 금액 정보가 업데이트되었는지

#### 시나리오 5: 망취소(02) 상태 처리

**목적**: 망취소 상태인 경우 주문이 생성되지 않는지 검증

**테스트 데이터 준비**:

- `orderStatus`: "02" (망취소)
- 나머지 필드는 정상 주문과 동일

**검증 항목**:

1. `applyDiscountBenefit()` 메서드가 예외 없이 완료되는지
2. 주문이 생성되지 않았는지 (`tb_order`에 저장되지 않음)

   - `orderIntegrationService.getOrderPartnerByPartner()`로 조회 시 `Optional.empty()` 반환

3. 로그에 경고 메시지가 기록되었는지
4. `CorePosApplyDiscountBenefitResponse`가 정상적으로 반환되는지 (IF-803 응답 포함)

**구현 예시**:

```java
@Transactional
@Test
void applyDiscountBenefit_망취소상태_주문생성안함() {
    // Given
    CorePosApplyDiscountBenefitRequest request = createOfflineProductOnlyRequest();
    request = new CorePosApplyDiscountBenefitRequest(
        request.getMemberCode(),
        request.getAirlineCode(),
        request.getFlightNumber(),
        request.getDepartureDatetime(),
        request.getBillNumber(),
        request.getPosNumber(),
        "02", // orderStatus: 망취소
        request.getAirstarAdditionalBenefitCouponId(),
        request.getAirstarMembershipCouponId(),
        request.getAirstarEventCouponId(),
        request.getAirstarUsePoint(),
        request.getRequestGoodsDiscountInfos()
    );
    
    // When
    CorePosApplyDiscountBenefitResponse response = 
        corePosOrderCommandService.applyDiscountBenefit(request);
    
    // Then
    assertNotNull(response);
    assertNotNull(response.getPartnerOrderCode());
    
    // 주문이 생성되지 않았는지 확인
    int partnerKey = IncheonDfsPartnerService.getIncheonDfsPartnerKey();
    String partnerOrderCode = response.getPartnerOrderCode();
    
    Optional<OrderPartner> orderPartner = orderIntegrationService
        .getOrderPartnerByPartner(partnerKey, partnerOrderCode);
    
    assertTrue(orderPartner.isEmpty(), 
        "Order should not be created for network cancellation status (02)");
    
    // 로그 확인 (선택사항, 실제로는 로그 파일 또는 로그 어설터 사용)
    // log.warn()이 호출되었는지 확인
}
```

**참고**: 구현 계획에 따르면 망취소(02) 상태인 경우:

- `applyDiscountBenefit()` 메서드 내부에서 조기 리턴 (`return CorePosApplyDiscountBenefitResponse.of(responseData);`)
- 주문 생성 로직(`initializeOrder()` 또는 `updateOrder()`)이 호출되지 않음
- 로그에 경고 메시지 기록: `log.warn("Network cancellation status (02) detected. Skipping order creation. partnerOrderCode: {}", responseData.getOflnSetlId());`

#### 시나리오 6: 금액 계산 정확성 검증

**목적**: IF-803 응답의 금액과 DB에 저장된 금액이 일치하는지 검증

**검증 항목**:

1. 주문상품 레벨 금액 (`target_ckey=544`)

   - `REGULAR_PRICE` (amt_ckey=868): `gdsNrmlPc` × 수량
   - `PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE` (amt_ckey=872): `gdsTfbzGradSelPc` × 수량
   - `PRODUCT_PARTNER_DISCOUNTED_PRICE` (amt_ckey=874): `gdsArcpDcevPc` 또는 `gdsLastSetlPc` × 수량
   - `ORDER_AMOUNT` (amt_ckey=875): `gdsLastSetlPc` × 수량

2. 주문 레벨 금액 (`target_ckey=543`)

   - `ORDER_TOTAL` (amt_ckey=885): 모든 상품의 `ORDER_AMOUNT` 합계
   - `PAYMENT_TOTAL` (amt_ckey=892): 최종 결제 금액

**구현 예시**:

```java
private void validateOrderAmounts(
    Order order, 
    CorePosApplyDiscountBenefitRequest request,
    IncheonDfsResponse803 responseData
) {
    // IF-803 응답의 상품 정보를 Map으로 변환 (tfbzSku를 키로 사용)
    Map<String, IncheonDfsResponse803.ProductDiscountUseInfo> productInfoMap = 
        responseData.getGdsDsctUseInfos().stream()
            .collect(Collectors.toMap(
                IncheonDfsResponse803.ProductDiscountUseInfo::getTfbzSku,
                Function.identity()
            ));
    
    // 주문상품 레벨 금액 검증
    order.getOrderProducts().forEach(orderProduct -> {
        String coreProductCode = orderProduct.getProduct().getCoreProductCode();
        IncheonDfsResponse803.ProductDiscountUseInfo productInfo = productInfoMap.get(coreProductCode);
        
        assertNotNull(productInfo, 
            String.format("Product info not found for coreProductCode: %s", coreProductCode));
        
        List<OrderAmount> productAmounts = orderIntegrationService
            .getOrderAmountsByOrderProductCode(orderProduct.getOrderProductCode());
        
        int quantity = orderProduct.getSameProductQuantity();
        
        // REGULAR_PRICE 검증 (gdsNrmlPc × 수량)
        OrderAmount regularPrice = findOrderAmount(productAmounts, OrderAmountType.REGULAR_PRICE, CurrencyType.USD);
        assertNotNull(regularPrice, "REGULAR_PRICE (USD) should be saved");
        assertEquals(
            productInfo.getGdsNrmlPc().multiply(BigDecimal.valueOf(quantity)),
            regularPrice.getCurrencyAmount().getAmount(),
            "REGULAR_PRICE (USD) should equal gdsNrmlPc × quantity"
        );
        
        // PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE 검증 (gdsTfbzGradSelPc × 수량)
        OrderAmount membershipPrice = findOrderAmount(productAmounts, 
            OrderAmountType.PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE, CurrencyType.USD);
        assertNotNull(membershipPrice, "PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE (USD) should be saved");
        assertEquals(
            productInfo.getGdsTfbzGradSelPc().multiply(BigDecimal.valueOf(quantity)),
            membershipPrice.getCurrencyAmount().getAmount(),
            "PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE (USD) should equal gdsTfbzGradSelPc × quantity"
        );
        
        // PRODUCT_PARTNER_DISCOUNTED_PRICE 검증
        // gdsArcpDcevPc가 null이면 gdsLastSetlPc를 사용
        BigDecimal expectedPartnerPrice = (productInfo.getGdsArcpDcevPc() != null)
            ? productInfo.getGdsArcpDcevPc()
            : productInfo.getGdsLastSetlPc();
        
        OrderAmount partnerPrice = findOrderAmount(productAmounts, 
            OrderAmountType.PRODUCT_PARTNER_DISCOUNTED_PRICE, CurrencyType.USD);
        assertNotNull(partnerPrice, "PRODUCT_PARTNER_DISCOUNTED_PRICE (USD) should be saved");
        assertEquals(
            expectedPartnerPrice.multiply(BigDecimal.valueOf(quantity)),
            partnerPrice.getCurrencyAmount().getAmount(),
            "PRODUCT_PARTNER_DISCOUNTED_PRICE (USD) should equal (gdsArcpDcevPc or gdsLastSetlPc) × quantity"
        );
        
        // ORDER_AMOUNT 검증 (gdsLastSetlPc × 수량, PRODUCT_PARTNER_DISCOUNTED_PRICE와 같아야 함)
        OrderAmount orderAmount = findOrderAmount(productAmounts, 
            OrderAmountType.ORDER_AMOUNT, CurrencyType.USD);
        assertNotNull(orderAmount, "ORDER_AMOUNT (USD) should be saved");
        assertEquals(
            productInfo.getGdsLastSetlPc().multiply(BigDecimal.valueOf(quantity)),
            orderAmount.getCurrencyAmount().getAmount(),
            "ORDER_AMOUNT (USD) should equal gdsLastSetlPc × quantity"
        );
        assertEquals(
            partnerPrice.getCurrencyAmount().getAmount(),
            orderAmount.getCurrencyAmount().getAmount(),
            "ORDER_AMOUNT should equal PRODUCT_PARTNER_DISCOUNTED_PRICE"
        );
        
        // KRW 금액도 검증 (환율 적용된 값)
        OrderAmount regularPriceKrw = findOrderAmount(productAmounts, OrderAmountType.REGULAR_PRICE, CurrencyType.KRW);
        assertNotNull(regularPriceKrw, "REGULAR_PRICE (KRW) should be saved");
        // KRW 금액은 환율을 적용한 값이므로 근사치로 검증 (소수점 오차 허용)
    });
    
    // 주문 레벨 금액 검증
    List<OrderAmount> orderAmounts = orderIntegrationService
        .getOrderAmountsByOrderCode(order.getOrderCode());
    
    // ORDER_TOTAL 검증 (모든 상품의 ORDER_AMOUNT 합계 = gdsLastSetlPc 합계)
    BigDecimal expectedOrderTotal = responseData.getGdsDsctUseInfos().stream()
        .map(info -> info.getGdsLastSetlPc().multiply(BigDecimal.valueOf(info.getGdsBuyQy())))
        .reduce(BigDecimal.ZERO, BigDecimal::add);
    
    OrderAmount orderTotal = findOrderAmount(orderAmounts, OrderAmountType.ORDER_TOTAL, CurrencyType.USD);
    assertNotNull(orderTotal, "ORDER_TOTAL (USD) should be saved");
    assertEquals(
        expectedOrderTotal,
        orderTotal.getCurrencyAmount().getAmount(),
        "ORDER_TOTAL (USD) should equal sum of (gdsLastSetlPc × quantity) for all products"
    );
    
    // PAYMENT_TOTAL 검증 (주문 레벨 gdsLastSetlPc와 일치해야 함)
    OrderAmount paymentTotal = findOrderAmount(orderAmounts, OrderAmountType.PAYMENT_TOTAL, CurrencyType.USD);
    assertNotNull(paymentTotal, "PAYMENT_TOTAL (USD) should be saved");
    assertEquals(
        responseData.getGdsLastSetlPc(),
        paymentTotal.getCurrencyAmount().getAmount(),
        "PAYMENT_TOTAL (USD) should equal gdsLastSetlPc from response"
    );
}

private OrderAmount findOrderAmount(List<OrderAmount> orderAmounts, CommonCode amountType, CurrencyType currencyType) {
    return orderAmounts.stream()
        .filter(amount -> amount.getAmountType().equals(amountType))
        .filter(amount -> amount.getCurrencyType().equals(currencyType))
        .findFirst()
        .orElse(null);
}
```

### 3. 테스트 헬퍼 메서드

#### 3.1 테스트 데이터 생성 메서드

```java
private CorePosApplyDiscountBenefitRequest createOfflineProductOnlyRequest() {
    // 실제 IF-803 응답 예시를 참고하여 테스트 데이터 생성
    return new CorePosApplyDiscountBenefitRequest(
        "TEST_MEMBER_001", // memberCode
        "KE", // airlineCode
        "1234", // flightNumber
        LocalDateTime.now().plusDays(1).toString(), // departureDatetime
        "BILL001", // billNumber
        "POS001", // posNumber
        "01", // orderStatus
        null, // airstarAdditionalBenefitCouponId
        null, // airstarMembershipCouponId
        null, // airstarEventCouponId
        0, // airstarUsePoint
        List.of(
            createOfflineProductInfo("2600000995573", 3, "Y", "SHOP001") // 실제 응답 예시의 tfbzSku 사용
        ) // requestGoodsDiscountInfos
    );
}

private CorePosApplyDiscountBenefitRequest.RequestGoodsDiscountInfo createOfflineProductInfo(
    String coreProductCode, int quantity, String offlineProductYn, String shopCode) {
    return new CorePosApplyDiscountBenefitRequest.RequestGoodsDiscountInfo(
        offlineProductYn, // offlineProductYn ("Y": 오프라인, "N": 온라인)
        coreProductCode, // coreProductCode
        quantity, // quantity
        shopCode // shopCode
    );
}

private CorePosApplyDiscountBenefitRequest createOnlineProductOnlyRequest() {
    // 온라인 상품만 있는 요청 생성
    return new CorePosApplyDiscountBenefitRequest(
        "TEST_MEMBER_001",
        "KE",
        "1234",
        LocalDateTime.now().plusDays(1).toString(),
        "BILL002",
        "POS001",
        "01",
        null,
        null,
        null,
        0,
        List.of(
            createOfflineProductInfo("2660000340216", 1, "N", "SHOP001") // 온라인 상품 (offlineProductYn="N")
        )
    );
}

private CorePosApplyDiscountBenefitRequest createMixedProductRequest() {
    // 온라인/오프라인 혼합 요청 생성 (실제 응답 예시 참고)
    return new CorePosApplyDiscountBenefitRequest(
        "TEST_MEMBER_001",
        "KE",
        "1234",
        LocalDateTime.now().plusDays(1).toString(),
        "BILL003",
        "POS001",
        "01",
        null,
        null,
        null,
        0,
        List.of(
            createOfflineProductInfo("2600000995573", 3, "Y", "SHOP001"), // 오프라인 상품
            createOfflineProductInfo("2660000340216", 1, "N", "SHOP001")  // 온라인 상품
        )
    );
}
```

#### 3.2 검증 헬퍼 메서드

```java
private OrderAmount findOrderAmount(List<OrderAmount> orderAmounts, CommonCode amountType, CurrencyType currencyType) {
    return orderAmounts.stream()
        .filter(amount -> amount.getAmountType().equals(amountType))
        .filter(amount -> amount.getCurrencyType().equals(currencyType))
        .findFirst()
        .orElse(null);
}

private void validateOrderProductSaved(OrderProduct orderProduct, int expectedProductKey) {
    assertNotNull(orderProduct);
    assertNotEquals(0, orderProduct.getOrderProductCode().getNumber());
    assertEquals(expectedProductKey, orderProduct.getProductKey());
    assertNotNull(orderProduct.getOrderProductAmount());
}

private void validateOrderPartnerSaved(OrderPartner orderPartner, String expectedPartnerOrderCode) {
    assertNotNull(orderPartner);
    assertNotEquals(0, orderPartner.getOrderPartnerKey());
    assertEquals(expectedPartnerOrderCode, orderPartner.getPartnerOrderCode());
    assertEquals(IncheonDfsPartnerService.getIncheonDfsPartnerKey(), 
        orderPartner.getPartner().getPartnerKey());
}
```

### 4. Mock 설정

#### 4.1 IncheonDfsClient Mock (필수)

**이유**: IF-803 API는 외부 API이므로 테스트 환경에서 실제 호출 불가

IF-803 API 호출을 Mock으로 처리:

**실제 IF-803 응답 형태**:

```json
{
    "code": "0000",
    "message": "성공",
    "data": {
        "tfbzMberYn": "Y",
        "flightValidateYn": "Y",
        "arcpDcevLimitYn": "N",
        "oflnSetlId": "DF0002202601240000000000005489",
        "tfbzNtwkNo": "3901260124301772977541425",
        "gdsLastSetlPc": 188.85,
        "gdsLastSetlEhgtPc": 277307,
        "gdsDsctUseInfos": [...]
    }
}
```

**주의사항**:

- `ordrEhgtPc` 필드가 응답에 없음 (환율 정보는 별도 조회 필요)
- `gdsArcpDcevPc`가 null일 수 있음 (제휴사 할인이 없는 경우)
- `arstOflnPromotionInfo`, `arstTotalSetlDsctCopn`, `arstMbshUsePontInfo`는 null 필드를 가진 객체로 내려옴
```java
@MockBean
private IncheonDfsClient incheonDfsClient;

private void setupIncheonDfsClientMock(CorePosApplyDiscountBenefitRequest request) {
    IncheonDfsResponse803 mockResponse = createMockIncheonDfsResponse803(request);
    IncheonDfsCommonResponse<IncheonDfsResponse803> commonResponse = 
        new IncheonDfsCommonResponse<>();
    commonResponse.setCode("0000");
    commonResponse.setMessage("성공");
    commonResponse.setData(mockResponse);
    
    when(incheonDfsClient.useAirstarCouponPoint(any(IncheonDfsRequest803.class)))
        .thenReturn(commonResponse);
}

private IncheonDfsResponse803 createMockIncheonDfsResponse803(
    CorePosApplyDiscountBenefitRequest request) {
    // 실제 응답 형태에 맞춰 생성
    // ordrEhgtPc 필드는 없음 (환율 정보는 별도 조회)
    IncheonDfsResponse803 response = new IncheonDfsResponse803(
        "Y", // tfbzMberYn
        "Y", // flightValidateYn
        "N", // arcpDcevLimitYn
        null, // ordrEhgtPc (응답에 없음, null 처리)
        "DF0002202601240000000000005489", // oflnSetlId (partnerOrderCode)
        "3901260124301772977541425", // tfbzNtwkNo
        BigDecimal.valueOf(188.85), // gdsLastSetlPc (주문 레벨 최종 결제 가격)
        BigDecimal.valueOf(277307), // gdsLastSetlEhgtPc
        createMockProductDiscountUseInfos(request) // gdsDsctUseInfos
    );
    return response;
}

private List<IncheonDfsResponse803.ProductDiscountUseInfo> createMockProductDiscountUseInfos(
    CorePosApplyDiscountBenefitRequest request) {
    return request.getRequestGoodsDiscountInfos().stream()
        .map(info -> {
            // 실제 응답 예시를 참고하여 생성
            // gdsArcpDcevPc가 null일 수 있음 (제휴사 할인이 없는 경우)
            IncheonDfsResponse803.ProductDiscountUseInfo productInfo = 
                new IncheonDfsResponse803.ProductDiscountUseInfo(
                    info.getCoreProductCode(), // tfbzSku
                    1, // tfbzSkuNum
                    info.getQuantity(), // gdsBuyQy
                    BigDecimal.valueOf(15.0), // gdsNrmlPc
                    BigDecimal.valueOf(22026), // gdsNrmlEhgtPc
                    BigDecimal.valueOf(14.85), // gdsTfbzGradSelPc
                    BigDecimal.valueOf(21805), // gdsTfbzGradSelEhgtPc
                    null, // dcevId (이벤트가 없는 경우)
                    null, // dcevNm
                    "N", // dcevStatus (이벤트 미적용)
                    null, // gdsArcpDcevPc (제휴사 할인이 없는 경우 null)
                    null, // gdsArcpDcevEhgtPc
                    null, // gdsArcpDcevAmt
                    null, // gdsArcpDcevEhgtAmt
                    BigDecimal.valueOf(14.85), // gdsLastSetlPc (상품별 최종 결제 가격)
                    BigDecimal.valueOf(21805), // gdsLastSetlEhgtPc
                    createMockArstOflnPromotionInfo(), // arstOflnPromotionInfo (null 필드 포함)
                    createMockArstTotalSetlDsctCopn(), // arstTotalSetlDsctCopn (null 필드 포함)
                    createMockArstMbshUsePontInfo() // arstMbshUsePontInfo
                );
            return productInfo;
        })
        .toList();
}

private IncheonDfsResponse803.ProductDiscountUseInfo.arstOflnPromotionInfo createMockArstOflnPromotionInfo() {
    return new IncheonDfsResponse803.ProductDiscountUseInfo.arstOflnPromotionInfo(
        null, // gdsCopnId
        null, // gdsCopnNm
        null, // gdsCopnDsctPc
        null, // gdsCopnDsctEhgtPc
        null, // gdsCopnDsctAmt
        null // gdsCopnDsctEhgtAmt
    );
}

private IncheonDfsResponse803.ProductDiscountUseInfo.arstTotalSetlDsctCopn createMockArstTotalSetlDsctCopn() {
    return new IncheonDfsResponse803.ProductDiscountUseInfo.arstTotalSetlDsctCopn(
        null, // gdsCopnId
        null, // gdsCopnNm
        null, // gdsCopnDsctPc
        null, // gdsCopnDsctEhgtPc
        null, // gdsCopnDsctAmt
        null // gdsCopnDsctEhgtAmt
    );
}

private IncheonDfsResponse803.ProductDiscountUseInfo.arstMbshUsePontInfo createMockArstMbshUsePontInfo() {
    return new IncheonDfsResponse803.ProductDiscountUseInfo.arstMbshUsePontInfo(
        BigDecimal.ZERO, // gdsPayPontDsctPc (유료 포인트 할인 가격)
        BigDecimal.ZERO, // gdsPayPontDsctEhgtPc
        BigDecimal.valueOf(1.0), // gdsFreePontDsctPc (무료 포인트 할인 가격, 예시)
        BigDecimal.valueOf(1468) // gdsFreePontDsctEhgtPc
    );
}
```


#### 4.2 ProductIntegrationService Mock (필수)

**이유**: 상품 가격 정보 계산은 외부 의존성이므로 테스트 환경에서 실제 호출 시 복잡도 증가

상품 가격 정보 계산을 Mock으로 처리:

```java
@MockBean
private ProductIntegrationService productIntegrationService;

private void setupProductIntegrationServiceMock(CorePosApplyDiscountBenefitRequest request) {
    List<Map<String, Object>> mockProductPriceInfos = createMockProductPriceInfos(request);
    when(productIntegrationService.calculateProductPriceInfos(any()))
        .thenReturn(mockProductPriceInfos);
}

private List<Map<String, Object>> createMockProductPriceInfos(
    CorePosApplyDiscountBenefitRequest request) {
    return request.getRequestGoodsDiscountInfos().stream()
        .map(info -> {
            Map<String, Object> priceInfo = new HashMap<>();
            priceInfo.put("tfbzSku", info.getCoreProductCode());
            priceInfo.put("gdsBuyQy", info.getQuantity());
            priceInfo.put("oflnGdsYn", info.getOflnGdsYn());
            priceInfo.put("gdsNrmlPc", BigDecimal.valueOf(50.0));
            priceInfo.put("gdsNrmlEhgtPc", BigDecimal.valueOf(67500.0));
            priceInfo.put("gdsTfbzMbshPc", BigDecimal.valueOf(45.0));
            priceInfo.put("gdsTfbzMbshEhgtPc", BigDecimal.valueOf(60750.0));
            priceInfo.put("gdsLastBenfPc", BigDecimal.valueOf(40.0));
            priceInfo.put("gdsLastBenfEhgtPc", BigDecimal.valueOf(54000.0));
            return priceInfo;
        })
        .toList();
}
```

### 5. DB 검증 방법

#### 5.1 직접 DB 조회를 통한 검증

```java
@Autowired
private OrderQueryRepository orderQueryRepository;

@Autowired
private OrderProductQueryRepository orderProductQueryRepository;

@Autowired
private OrderAmountQueryRepository orderAmountQueryRepository;

private void validateOrderInDatabase(OrderKeyCode orderCode) {
    // tb_order 검증
    Order savedOrder = orderQueryRepository.findByOrderCode(orderCode)
        .orElseThrow(() -> new AssertionError("Order not found in database"));
    assertNotNull(savedOrder);
    
    // tb_order_product 검증
    OrderProducts savedOrderProducts = orderProductQueryRepository
        .findAllByOrderCode(orderCode);
    assertFalse(savedOrderProducts.isEmpty());
    
    // tb_order_amount 검증
    List<OrderAmount> savedOrderAmounts = orderAmountQueryRepository
        .findAllByOrderCode(orderCode);
    assertFalse(savedOrderAmounts.isEmpty());
    
    // 주문 레벨 금액 검증
    List<OrderAmount> orderLevelAmounts = savedOrderAmounts.stream()
        .filter(amount -> amount.getTargetType().equals(OrderAmountType.ORDER_TARGET_TYPE))
        .toList();
    assertFalse(orderLevelAmounts.isEmpty());
    
    // 주문상품 레벨 금액 검증
    List<OrderAmount> productLevelAmounts = savedOrderAmounts.stream()
        .filter(amount -> amount.getTargetType().equals(OrderAmountType.ORDER_PRODUCT_TARGET_TYPE))
        .toList();
    assertFalse(productLevelAmounts.isEmpty());
}
```

#### 5.2 DBHub MCP를 통한 검증 (선택사항)

테스트 후 실제 DB 데이터를 조회하여 검증:

```java
private void validateOrderInDatabaseUsingMCP(String partnerOrderCode) {
    // DBHub MCP를 사용하여 직접 SQL 조회
    // (테스트 환경에서만 사용 가능)
}
```

### 6. 테스트 실행 전제조건

#### 6.1 필수 설정

- 테스트 프로파일 활성화 (`@TesterEnabledIfTesterProfile`)
- 공통코드 초기화 (`CommonCodeInitializer.INSTANCE.initialize()`)
- 트랜잭션 설정 (`@Transactional` - 롤백을 위해)

#### 6.2 테스트 데이터 준비

- 테스트 회원 정보 (Member)
- 테스트 상품 정보 (온라인 상품의 경우 실제 `productKey` 조회 가능해야 함)
- 환율 정보 (`tb_exchange_rate`에 당일자 환율 데이터 존재)

#### 6.3 Mock 설정

- `IncheonDfsClient` Mock (IF-803 API 응답)
- `ProductIntegrationService` Mock (상품 가격 정보)

### 7. 테스트 실행 순서

1. **BeforeAll**: 공통코드 초기화
2. **BeforeEach**: Mock 설정 초기화
3. **Test**: 각 시나리오별 테스트 실행
4. **AfterEach**: 테스트 데이터 정리 (트랜잭션 롤백)

### 8. 검증 포인트 체크리스트

#### 8.1 주문 생성 검증

- [ ] `tb_order`에 주문이 저장되었는지
- [ ] `order_key`가 자동 생성되었는지
- [ ] `member_key`가 올바르게 저장되었는지
- [ ] `partner_key`가 IncheonDfs(2)로 저장되었는지
- [ ] `exchange_rate_key`가 올바르게 저장되었는지

#### 8.2 주문 파트너 검증

- [ ] `tb_order_partner`에 파트너 정보가 저장되었는지
- [ ] `partner_order_cd`가 IF-803 응답의 `oflnSetlId`와 일치하는지
- [ ] `partner_key`가 IncheonDfs(2)로 저장되었는지

#### 8.3 주문상품 검증

- [ ] `tb_order_product`에 주문상품이 저장되었는지
- [ ] 오프라인 상품은 `prod_key=0`으로 저장되었는지
- [ ] 온라인 상품은 `prod_key > 0`으로 저장되었는지
- [ ] `same_prod_qty`와 `same_prod_seq`가 올바르게 저장되었는지
- [ ] `exchange_rate_key`가 올바르게 저장되었는지

#### 8.4 주문금액 검증

- [ ] `tb_order_amount`에 금액 정보가 저장되었는지
- [ ] 주문상품 레벨 금액 (`target_ckey=544`)이 저장되었는지
  - [ ] `REGULAR_PRICE` (amt_ckey=868)
  - [ ] `PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE` (amt_ckey=872)
  - [ ] `PRODUCT_PARTNER_DISCOUNTED_PRICE` (amt_ckey=874)
  - [ ] `ORDER_AMOUNT` (amt_ckey=875)
- [ ] 주문 레벨 금액 (`target_ckey=543`)이 저장되었는지
  - [ ] `ORDER_TOTAL` (amt_ckey=885)
  - [ ] `PAYMENT_TOTAL` (amt_ckey=892)
- [ ] 각 금액 타입마다 USD와 KRW 두 가지 통화로 저장되었는지
- [ ] 금액 값이 IF-803 응답과 일치하는지

#### 8.5 오프라인 상품 특수 검증

- [ ] 오프라인 상품의 `StockAvailable`이 `IN_STOCK`으로 설정되었는지
- [ ] 더미 `ProductPriceMembership`이 정상적으로 추가되었는지
- [ ] `OrderCreationValidator` 검증이 통과했는지

### 9. 예외 케이스 테스트

#### 9.1 IF-803 응답 필드 누락

- `gdsNrmlPc`가 null인 경우
- `gdsTfbzGradSelPc`가 null인 경우
- 예외가 발생하고 주문이 생성되지 않는지 확인

#### 9.2 IF-803 응답 매칭 실패

- `tfbzSku`가 일치하지 않는 경우
- 예외가 발생하고 주문이 생성되지 않는지 확인

#### 9.3 환율 정보 조회 실패

- 환율 정보가 없는 경우 (캐시, partnerKey=2, partnerKey=1 모두 없음)
- 예외가 발생하는지 확인

### 10. 통합 테스트 vs 단위 테스트

#### 10.1 통합 테스트 (권장)

- **장점**: 실제 DB 저장까지 검증 가능
- **단점**: 테스트 실행 시간이 길고, 테스트 데이터 정리 필요
- **사용 시점**: 주문 저장 검증이 주요 목적이므로 통합 테스트 권장

#### 10.2 단위 테스트

- **장점**: 빠른 실행, 독립적 실행
- **단점**: 실제 DB 저장 검증 불가
- **사용 시점**: 비즈니스 로직 검증에 사용

### 11. 테스트 환경 설정

#### 11.1 필수 환경 변수 설정

**테스트 실행 전 반드시 설정해야 하는 환경 변수**:

```bash
# Windows (PowerShell)
$env:SPRING_PROFILES_ACTIVE="tester"
$env:JASYPT_ENCRYPTOR_PASSWORD="your-jasypt-password"

# Windows (CMD)
set SPRING_PROFILES_ACTIVE=tester
set JASYPT_ENCRYPTOR_PASSWORD=your-jasypt-password

# Linux/Mac
export SPRING_PROFILES_ACTIVE=tester
export JASYPT_ENCRYPTOR_PASSWORD=your-jasypt-password
```

**설명**:

- `SPRING_PROFILES_ACTIVE=tester`: `@TesterEnabledIfTesterProfile` 어노테이션이 이 환경 변수를 확인하여 테스트 활성화 여부를 결정
- `JASYPT_ENCRYPTOR_PASSWORD`: `application-tester.yaml`의 암호화된 데이터베이스 username/password를 복호화하기 위한 키

#### 11.2 테스트 디렉토리 구조 생성

**CorePos 테스트 디렉토리가 없으므로 생성 필요**:

```
external-domain/core-pos/src/test/
  └── java/
      └── com/
          └── entasdfs/
              └── externaldomain/
                  └── corepos/
                      └── order/
                          └── application/
                              └── service/
                                  └── CorePosOrderCommandServiceTest.java
```

#### 11.3 데이터베이스 연결 확인

**테스트 실행 전 확인 사항**:

1. **데이터베이스 접근 가능 여부**: 

   - `application-tester.yaml`에 설정된 DB 서버에 접근 가능해야 함
   - URL: `jdbc:mysql://db-2vgo28-kr1.vpc-cdb.gov-ntruss.com:3306/entasdfsdb`

2. **환율 정보 존재 여부**:

   - `tb_exchange_rate` 테이블에 당일자 환율 데이터가 존재해야 함
   - `partner_key=2` 또는 `partner_key=1`, `currency_cd='USD'`, `base_date=당일자`

3. **공통코드 데이터 존재 여부**:

   - `tb_common_code` 테이블에 필요한 공통코드가 존재해야 함
   - `CommonCodeInitializer.INSTANCE.initialize()`가 정상 동작해야 함

4. **테스트 데이터 준비** (온라인 상품 테스트의 경우):

   - 실제 존재하는 `productKey`를 가진 상품이 필요
   - 실제 존재하는 `memberCode`가 필요

#### 11.4 Redis 연결 확인 (선택사항)

**Redis는 테스트에서 필수는 아니지만, 캐시 관련 기능 테스트 시 필요**:

- URL: `redisc-315jqc-kr.vpc-cdb.gov-ntruss.com:6379`
- `application-tester.yaml`에 설정된 Redis 접근 가능 여부 확인

#### 11.5 테스트 실행 방법

**환경 변수 설정 후 테스트 실행**:

```bash
# 1. 환경 변수 설정 (Windows PowerShell)
$env:SPRING_PROFILES_ACTIVE="tester"
$env:JASYPT_ENCRYPTOR_PASSWORD="your-jasypt-password"

# 2. 전체 테스트 클래스 실행
./gradlew test --tests CorePosOrderCommandServiceTest

# 3. 특정 테스트 메서드만 실행
./gradlew test --tests CorePosOrderCommandServiceTest.applyDiscountBenefit_오프라인상품만_주문생성_성공

# 4. IntelliJ IDEA에서 실행
# - Run Configuration에서 Environment variables 설정:
#   SPRING_PROFILES_ACTIVE=tester
#   JASYPT_ENCRYPTOR_PASSWORD=your-jasypt-password
```

**Gradle 실행 시 프로파일 전달** (대안):

```bash
# -Pprofile 옵션 사용 (환경 변수 대신)
./gradlew test --tests CorePosOrderCommandServiceTest -Pprofile=tester
```

#### 11.6 테스트 실행 전 체크리스트

- [ ] 환경 변수 `SPRING_PROFILES_ACTIVE=tester` 설정
- [ ] 환경 변수 `JASYPT_ENCRYPTOR_PASSWORD` 설정 (암호화 키)
- [ ] 데이터베이스 연결 가능 여부 확인
- [ ] `tb_exchange_rate`에 당일자 환율 데이터 존재 확인
- [ ] `tb_common_code`에 필요한 공통코드 존재 확인
- [ ] 테스트 디렉토리 구조 생성 (`external-domain/core-pos/src/test/...`)
- [ ] 테스트 클래스 파일 생성 (`CorePosOrderCommandServiceTest.java`)
- [ ] Mock 설정 준비 (`IncheonDfsClient`, `ProductIntegrationService`)

#### 11.7 테스트 실행 시 주의사항

1. **트랜잭션 롤백**: `@Transactional` 사용 시 테스트 후 자동 롤백되므로 실제 DB에 데이터가 남지 않음
2. **Flyway 비활성화**: 테스트 환경에서는 `flyway.enabled=false`로 설정되어 있어 마이그레이션 스크립트가 실행되지 않음
3. **외부 API Mock**: `IncheonDfsClient`와 `ProductIntegrationService`는 Mock으로 처리하므로 실제 API 호출 없음
4. **테스트 격리**: 각 테스트는 독립적으로 실행되며, `@Transactional`로 인해 서로 영향을 주지 않음

### 12. 주의사항

1. **트랜잭션 롤백**: `@Transactional` 사용 시 테스트 후 자동 롤백되므로 실제 DB에 데이터가 남지 않음
2. **Mock 설정**: IF-803 API(`IncheonDfsClient`)와 상품 가격 정보 계산(`ProductIntegrationService`)만 Mock으로 처리
3. **실제 구현 로직 사용**: `IncheonDfsOrderCommandService`, `OrderIntegrationService`는 Mock하지 않고 실제 서비스 사용
4. **테스트 데이터**: 실제 존재하는 회원 코드, 상품 코드 사용 필요 (온라인 상품의 경우)
5. **환율 정보**: 테스트 실행 전 `tb_exchange_rate`에 당일자 환율 데이터가 존재해야 함
6. **공통코드**: `CommonCodeInitializer.INSTANCE.initialize()`로 공통코드 초기화 필요
7. **망취소(02) 처리**: 망취소 상태인 경우 주문이 생성되지 않으므로, `orderIntegrationService.getOrderPartnerByPartner()`로 조회 시 `Optional.empty()` 반환 확인

### 13. 테스트 코드가 실제 구현 로직을 사용해야 하는 이유

#### 13.1 핵심 원칙

**테스트 코드는 실제 구현 로직(`CorePosOrderCommandService.applyDiscountBenefit()`)을 사용해야 함**

**이유**:

1. **주문 저장 검증이 목적**: 테스트의 핵심 목적이 "주문이 DB에 정상적으로 저장되었는지" 검증하는 것이므로, 실제 저장 로직을 사용해야 함

2. **기존 로직 재사용 검증**: 

   - `IncheonDfsOrderCommandService.initializeOrder()`: 기존 검증된 주문 생성 로직
   - `IncheonDfsOrderCommandService.updateOrder()`: 기존 검증된 주문 업데이트 로직
   - 이 로직들이 CorePos에서도 정상 동작하는지 확인 필요

3. **오프라인 상품 처리 검증**:

   - 더미 `ProductPriceMembership` 추가 로직이 실제로 동작하는지
   - `StockAvailable.IN_STOCK` 설정이 실제로 적용되는지
   - `OrderCreationValidator` 검증이 실제로 통과하는지

4. **금액 계산 검증**:

   - 실제 도메인 로직(`IncheonDfsOrderProduct`, `ProductAmount`, `PaymentAmount`)을 통해 계산된 금액이 DB에 정확히 저장되는지
   - IF-803 응답의 금액과 DB 저장 금액이 일치하는지

5. **망취소(02) 처리 검증**:

   - 망취소 상태인 경우 실제로 주문이 생성되지 않는지
   - 조기 리턴 로직이 정상 동작하는지

#### 13.2 Mock으로 대체 불가능한 부분

**반드시 실제 서비스를 사용해야 하는 부분**:

1. **`CorePosOrderCommandService`**: 테스트 대상이므로 실제 서비스 사용
2. **`IncheonDfsOrderCommandService`**: 

   - `initializeOrder()`: 실제 주문 생성 로직 (Mock 불가)
   - `updateOrder()`: 실제 주문 업데이트 로직 (Mock 불가)

3. **`OrderIntegrationService`**:

   - `initializeAllByDefault()`: 실제 DB 저장 로직 (Mock 불가)
   - `initializeOrderProductsByDefault()`: 실제 DB 저장 로직 (Mock 불가)
   - `getOrderPartnerByPartner()`: 실제 DB 조회 로직 (Mock 불가)
   - `updateOrderOnly()`: 실제 DB 업데이트 로직 (Mock 불가)

4. **도메인 로직**:

   - `IncheonDfsOrder.initializeOrder()`: 실제 도메인 로직 (Mock 불가)
   - `Order.initialize()`: 실제 도메인 로직 (Mock 불가)
   - `OrderCreationValidator`: 실제 검증 로직 (Mock 불가)

**Mock으로 대체 가능한 부분**:

1. **`IncheonDfsClient`**: IF-803 API 호출 (외부 API이므로 Mock 필요)
2. **`ProductIntegrationService`**: 상품 가격 정보 계산 (외부 의존성이므로 Mock 가능)

#### 13.3 테스트 구조

```java
@TesterEnabledIfTesterProfile
class CorePosOrderCommandServiceTest extends AbstractIntegrationTest {

    // 실제 서비스 사용 (Mock하지 않음)
    @Autowired
    private CorePosOrderCommandService corePosOrderCommandService;
    
    @Autowired
    private OrderIntegrationService orderIntegrationService; // 실제 사용
    
    // IncheonDfsOrderCommandService는 @Autowired로 주입 (실제 사용)
    // OrderIntegrationService도 @Autowired로 주입 (실제 사용)
    
    // 외부 의존성만 Mock
    @MockBean
    private IncheonDfsClient incheonDfsClient; // IF-803 API Mock
    
    @MockBean
    private ProductIntegrationService productIntegrationService; // 상품 가격 정보 Mock
    
    @BeforeEach
    void setUp() {
        // Mock 설정
        setupIncheonDfsClientMock();
        setupProductIntegrationServiceMock();
    }
    
    @Test
    void applyDiscountBenefit_오프라인상품만_주문생성_성공() {
        // Given
        CorePosApplyDiscountBenefitRequest request = createOfflineProductOnlyRequest();
        
        // When - 실제 구현 로직 호출
        CorePosApplyDiscountBenefitResponse response = 
            corePosOrderCommandService.applyDiscountBenefit(request);
        
        // Then - 실제 DB에서 조회하여 검증
        // ...
    }
}
```

#### 13.4 망취소(02) 처리 검증

**구현 계획에 따른 처리**:

```java
// Step 6: 망취소 상태 체크
if ("02".equals(request.getOrderStatus())) {
    log.warn("Network cancellation status (02) detected. Skipping order creation. partnerOrderCode: {}", 
        responseData.getOflnSetlId());
    return CorePosApplyDiscountBenefitResponse.of(responseData);
}
```

**테스트 검증**:

- `applyDiscountBenefit()` 메서드가 예외 없이 완료되는지
- `orderIntegrationService.getOrderPartnerByPartner()`로 조회 시 `Optional.empty()` 반환
- 주문 생성 로직(`initializeOrder()` 또는 `updateOrder()`)이 호출되지 않았는지 확인

### 13. IF-803 응답 처리 주의사항

#### 13.1 환율 정보

- **응답에 `ordrEhgtPc` 필드 없음**: 환율 정보는 별도로 조회해야 함
- 테스트에서는 `getExchangeRate()` 메서드가 정상 동작하도록 Mock 또는 실제 환율 데이터 준비 필요

#### 13.2 제휴사 할인 가격

- **`gdsArcpDcevPc`가 null인 경우**: `gdsLastSetlPc`를 `productPartnerDiscountedPrice`로 사용
- 검증 시: `productPartnerDiscountedPrice = gdsArcpDcevPc != null ? gdsArcpDcevPc : gdsLastSetlPc`
- `ORDER_AMOUNT`는 항상 `gdsLastSetlPc`와 같아야 함

#### 13.3 금액 계산 검증

- **상품 레벨**: `gdsNrmlPc`, `gdsTfbzGradSelPc`, `gdsLastSetlPc`는 단가이므로 수량을 곱해야 함
- **주문 레벨**: `gdsLastSetlPc`는 모든 상품의 `gdsLastSetlPc × 수량` 합계와 일치해야 함
- **USD와 KRW**: 각 금액 타입마다 USD와 KRW 두 가지 통화로 저장됨

#### 13.4 null 필드 처리

- `arstOflnPromotionInfo`, `arstTotalSetlDsctCopn`, `arstMbshUsePontInfo`는 null 필드를 가진 객체로 내려옴
- 모든 필드가 null인 경우도 정상적으로 처리되어야 함

### 14. 테스트 코드가 실제 구현 로직을 사용해야 하는 이유 (핵심 원칙)

#### 14.1 테스트 목적

**테스트의 핵심 목적**: "주문이 DB에 정상적으로 저장되었는지" 검증

이 목적을 달성하려면:

- 실제 DB 저장 로직을 사용해야 함
- 실제 도메인 로직을 통해 계산된 금액이 DB에 저장되는지 확인해야 함
- 오프라인 상품 처리 로직이 실제로 동작하는지 확인해야 함

#### 14.2 구현 계획 분석

**CorePosOrderCommandService.applyDiscountBenefit() 내부 흐름**:

```java
// Step 12: 주문 생성 또는 업데이트
int partnerKey = IncheonDfsPartnerService.getIncheonDfsPartnerKey();
String partnerOrderCode = responseData.getOflnSetlId();

Optional<OrderPartner> existingOrderPartner = orderIntegrationService.getOrderPartnerByPartner(
    partnerKey, partnerOrderCode);

if (existingOrderPartner.isPresent()) {
    // 실제 주문 업데이트 로직 호출
    incheonDfsOrderCommandService.updateOrder(existingOrderPartner.get(), incheonDfsOrder, enrichedMemberships);
} else {
    // 실제 주문 생성 로직 호출
    incheonDfsOrderCommandService.initializeOrder(incheonDfsOrder, enrichedMemberships);
}
```

**이 로직들을 Mock하면**:

- 실제 DB 저장이 이루어지지 않음
- 주문 저장 검증 불가능
- 테스트 목적 달성 불가

#### 14.3 기존 테스트 코드 패턴 분석

**IncheonDfsDiscountBenefitServiceTest 패턴**:

```java
@Autowired // 실제 서비스 사용
IncheonDfsDiscountBenefitService incheonDfsDiscountBenefitService;

@Autowired // SpyBean (일부 메서드만 Mock)
IncheonDfsClient incheonDfsClient;

@Autowired // SpyBean (일부 메서드만 Mock)
ProductPriceMemberShipRepository productPriceMemberShipRepository;

@Test
void 최초_혜택_적용() {
    // Mock 설정 (외부 의존성만)
    mockIncheonDfsClient(incheonDfsOrderResponse);
    mockProductPriceMemberships(...);
    
    // 실제 서비스 호출 (주문이 실제로 생성됨)
    incheonDfsDiscountBenefitService.applyDiscountBenefit(PARTNER_ORDER_CODE);
    
    // 실제 DB에서 조회하여 검증
    // ...
}
```

**핵심**: 외부 의존성만 Mock하고, 실제 서비스는 사용하여 실제 DB 저장까지 검증

#### 14.4 CorePos 테스트 코드 적용

**올바른 구조**:

```java
@TesterEnabledIfTesterProfile
class CorePosOrderCommandServiceTest extends AbstractIntegrationTest {

    // 실제 서비스 사용 (Mock하지 않음)
    @Autowired
    private CorePosOrderCommandService corePosOrderCommandService; // 테스트 대상
    
    @Autowired
    private OrderIntegrationService orderIntegrationService; // 실제 DB 저장 로직
    
    // IncheonDfsOrderCommandService는 Spring이 자동 주입 (실제 사용)
    // - initializeOrder(): 실제 주문 생성 로직
    // - updateOrder(): 실제 주문 업데이트 로직
    
    // 외부 의존성만 Mock
    @MockBean
    private IncheonDfsClient incheonDfsClient; // IF-803 API (외부 API)
    
    @MockBean
    private ProductIntegrationService productIntegrationService; // 상품 가격 정보 (외부 의존성)
}
```

**Mock하지 않는 이유**:

- `IncheonDfsOrderCommandService`: 실제 주문 생성/업데이트 로직이므로 실제 사용 필요
- `OrderIntegrationService`: 실제 DB 저장 로직이므로 실제 사용 필요
- 도메인 로직(`IncheonDfsOrder`, `Order`, `OrderProduct` 등): 실제 계산 로직이므로 실제 사용 필요

#### 14.5 망취소(02) 처리 검증

**구현 계획에 따른 처리**:

```java
// Step 6: 망취소 상태 체크
if ("02".equals(request.getOrderStatus())) {
    log.warn("Network cancellation status (02) detected. Skipping order creation. partnerOrderCode: {}", 
        responseData.getOflnSetlId());
    return CorePosApplyDiscountBenefitResponse.of(responseData);
}
```

**테스트 검증**:

- `applyDiscountBenefit()` 메서드가 예외 없이 완료되는지
- 주문 생성 로직(`initializeOrder()` 또는 `updateOrder()`)이 호출되지 않았는지
- `orderIntegrationService.getOrderPartnerByPartner()`로 조회 시 `Optional.empty()` 반환 확인

**검증 방법**:

```java
@Test
void applyDiscountBenefit_망취소상태_주문생성안함() {
    // Given
    CorePosApplyDiscountBenefitRequest request = createRequestWithOrderStatus("02");
    
    // When
    CorePosApplyDiscountBenefitResponse response = 
        corePosOrderCommandService.applyDiscountBenefit(request);
    
    // Then
    assertNotNull(response);
    
    // 주문이 생성되지 않았는지 확인 (실제 DB 조회)
    int partnerKey = IncheonDfsPartnerService.getIncheonDfsPartnerKey();
    String partnerOrderCode = response.getPartnerOrderCode();
    
    Optional<OrderPartner> orderPartner = orderIntegrationService
        .getOrderPartnerByPartner(partnerKey, partnerOrderCode);
    
    assertTrue(orderPartner.isEmpty(), 
        "Order should not be created for network cancellation status (02)");
}
```

### 15. 참고 파일

- `external-domain/incheon-dfs/src/test/java/com/entasdfs/externaldomain/incheondfs/order/application/service/IncheonDfsDiscountBenefitServiceTest.java`: 기존 IncheonDfs 테스트 참고 (실제 서비스 사용 패턴)
- `external-domain/incheon-dfs/src/test/java/com/entasdfs/externaldomain/incheondfs/settlement/applicaiton/service/IncheonDfsOrderCustomCreateTest.java`: 주문 생성 테스트 참고 (실제 DB 저장 검증)
- `domain/order/src/test/java/com/entasdfs/domain/order/infrastructure/adaptor/repository/OrderAmountCommandRepositoryImplTest.java`: Repository 테스트 참고
- `external-domain/incheon-dfs/src/main/java/com/entasdfs/externaldomain/incheondfs/domain/data/dto/response/IncheonDfsResponse803.java`: IF-803 응답 DTO 구조
- `.cursor/plans/corepos_주문_생성_업데이트_구현_-_오프라인_상품_및_망취소_처리_85ac099e.plan.md`: 구현 계획 문서 (망취소 처리, 오프라인 상품 처리 등)