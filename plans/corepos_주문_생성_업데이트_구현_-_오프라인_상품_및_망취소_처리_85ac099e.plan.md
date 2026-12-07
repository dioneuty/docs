---
name: CorePos 주문 생성/업데이트 구현 - 오프라인 상품 및 망취소 처리
overview: CorePosOrderCommandService에서 IF-803 응답을 기반으로 주문 생성/업데이트를 구현합니다. 오프라인 상품(productKey=0) 처리와 망취소(02) 상태 처리를 포함합니다.
todos:
  - id: "1"
    content: CorePosOrderCommandService에 주문 상태 변환 메서드 추가 (01→ORDER_READY, 02→예외)
    status: pending
  - id: "2"
    content: 오프라인 상품 productKey=0 처리 로직 구현 (oflnGdsYn="Y" 체크)
    status: pending
  - id: "3"
    content: IncheonDfsOrder 생성 메서드 구현 (createIncheonDfsOrder)
    status: pending
  - id: "4"
    content: ProductPriceMemberships에 오프라인 상품(productKey=0) 더미 데이터 추가 로직 구현
    status: pending
  - id: "5"
    content: ProductPriceMemberships 조회 시 오프라인 상품 제외 로직 추가
    status: pending
  - id: "6"
    content: applyDiscountBenefit 메서드에 주문 생성/업데이트 로직 추가
    status: pending
  - id: "7"
    content: 망취소(02) 상태 처리 로직 추가 (조기 리턴)
    status: pending
  - id: "9"
    content: StockAvailable 처리 로직 추가 (오프라인 상품은 StockAvailable.IN_STOCK 설정)
    status: pending
  - id: "10"
    content: 환율 정보 조회 로직 구현 (캐시 → partnerKey=2 → partnerKey=1 순서로 조회)
    status: pending
isProject: false
---

# CorePos 주문 생성/업데이트 구현 계획

## 주요 변경사항

### 1. 오프라인 상품 처리

- 오프라인 상품은 `productKey=0`으로 설정
- `ProductPriceMemberships` 검증 시 `productKey=0`인 경우 건너뛰기
- `Product.initialize(0, coreProductCode)` 사용

### 2. 주문 상태 매핑

- `01` (정상주문) → `IncheonDfsOrderState.ORDER_READY`
- `02` (망취소) → 주문 생성하지 않음 (조기 리턴 또는 예외 처리)

### 3. 구현 파일

- `CorePosOrderCommandService.java`: 주문 생성/업데이트 로직 추가
- **주의**: 기존 주문 도메인 로직(`OrderCreationValidator`, `Order.initialize` 등)은 절대 수정하지 않음

## 기존 주문 생성/업데이트 소스의 금액 계산 로직 분석

### IncheonDfsOrderProduct 생성 시 금액 계산

#### 1. `ofIncheonDfsOrderProductResponse()` 메서드 (기존 IncheonDfs 응답 처리)

```java
// IncheonDfsOrderProduct.java:91-117
public static IncheonDfsOrderProduct ofIncheonDfsOrderProductResponse(...) {
    // 정상가 소계
    MultiCurrencyAmounts regularPriceSubtotal = MultiCurrencyAmounts.of(
        exchangeRate,
        CurrencyAmount.of(CurrencyType.USD, incheonProductDiscount.getUsdRegularPriceSubtotal()),
        CurrencyAmount.of(CurrencyType.KRW, exchangeRate.apply(...))
    );
    
    // 멤버십 할인가 소계
    MultiCurrencyAmounts productMembershipDiscountedPriceSubtotal = MultiCurrencyAmounts.of(
        exchangeRate,
        CurrencyAmount.of(CurrencyType.USD, incheonProductDiscount.getUsdProductMembershipDiscountedPriceSubtotal()),
        CurrencyAmount.of(CurrencyType.KRW, exchangeRate.apply(...))
    );
    
    // 제휴사 할인가 소계
    MultiCurrencyAmounts productPartnerDiscountedPrice = MultiCurrencyAmounts.of(
        exchangeRate,
        CurrencyAmount.of(CurrencyType.USD, incheonProductDiscount.getUsdProductPartnerDiscountedPriceSubtotal()),
        CurrencyAmount.of(CurrencyType.KRW, exchangeRate.apply(...))
    );
    
    // ProductAmount 생성
    new ProductAmount(
        productKey,
        sameProductQuantity,
        regularPriceSubtotal,                    // 정상가 소계
        MultiCurrencyAmounts.empty(),            // 행사 할인 금액 (없음)
        MultiCurrencyAmounts.empty(),            // 행사 할인가 (없음)
        MultiCurrencyAmounts.empty(),            // 멤버십 할인 금액 (없음)
        productMembershipDiscountedPriceSubtotal, // 멤버십 할인가 소계
        productMembershipDiscountedPriceSubtotal.subtract(productPartnerDiscountedPrice), // 제휴사 할인 금액 = 멤버십 할인가 - 제휴사 할인가
        productPartnerDiscountedPrice,           // 제휴사 할인가 소계
        productPartnerDiscountedPrice             // 최종 주문 금액 = 제휴사 할인가
    );
}
```

**핵심 발견**:

- `productPartnerDiscountAmountSubtotal` = `productMembershipDiscountedPriceSubtotal.subtract(productPartnerDiscountedPrice)` (할인 금액 계산)
- `orderAmountSubtotal` = `productPartnerDiscountedPrice` (최종 주문 금액 = 제휴사 할인가)

#### 2. `ofCreateIncheonDfsOrderProductRequest()` 메서드 (주문 생성 요청 처리)

```java
// IncheonDfsOrderProduct.java:119-167
public static IncheonDfsOrderProduct ofCreateIncheonDfsOrderProductRequest(...) {
    new ProductAmount(
        productKey,
        sameProductQuantity,
        regularPriceSubtotal,                    // 정상가 소계
        MultiCurrencyAmounts.empty(),            // 행사 할인 금액 (없음)
        MultiCurrencyAmounts.empty(),            // 행사 할인가 (없음)
        MultiCurrencyAmounts.empty(),            // 멤버십 할인 금액 (없음)
        productMembershipDiscountedPriceSubtotal, // 멤버십 할인가 소계
        productMembershipDiscountedPriceSubtotal.subtract(productPartnerDiscountedPriceSubtotal), // 제휴사 할인 금액 = 멤버십 할인가 - 제휴사 할인가
        productPartnerDiscountedPriceSubtotal,   // 제휴사 할인가 소계
        productPartnerDiscountedPriceSubtotal    // 최종 주문 금액 = 제휴사 할인가
    );
    
    new ProductPaymentAmount(
        productKey,
        sameProductQuantity,
        orderTotalSubtotal,                      // 주문 총액 (상품별 ORDER_AMOUNT 합계)
        paymentPartnerDiscountSubtotal,          // 제휴사 추가혜택 결제 할인
        paymentPartnerCouponDiscountSubtotal,     // 제휴사 쿠폰 결제 할인
        paymentPartnerPointAmountSubtotal,       // 제휴사 포인트 결제 할인
        paymentTotalSubtotal,                    // 최종 결제 금액
        MultiCurrencyAmounts.empty()             // PG 결제 금액 (나중에 계산)
    );
}
```

**핵심 발견**:

- `orderAmountSubtotal` = `productPartnerDiscountedPriceSubtotal` (최종 주문 금액 = 제휴사 할인가)
- `ProductPaymentAmount`는 주문 레벨 결제 금액 정보 포함

### PaymentAmount 생성 시 금액 계산

#### `OrderProducts.createPaymentAmount()` 메서드

```java
// IncheonDfsOrderProducts.java:86-94
public PaymentAmount generatePaymentAmount(CustomExchangeRate exchangeRate) {
    return new PaymentAmount(
        getOrderTotal(exchangeRate),             // ORDER_TOTAL = 모든 상품의 ORDER_AMOUNT 합계
        PaymentPartnerDiscount.empty(),          // 제휴사 추가혜택 결제 할인 (초기에는 empty)
        PaymentPartnerCouponDiscount.empty(),   // 제휴사 쿠폰 결제 할인 (초기에는 empty)
        MultiCurrencyAmounts.empty(),           // 제휴사 포인트 결제 할인 (초기에는 empty)
        MultiCurrencyAmounts.empty(),           // 최종 결제 금액 (초기에는 empty)
        MultiCurrencyAmounts.empty()             // 포인트 결제 금액 (초기에는 empty)
    );
}
```

**핵심 발견**:

- `PaymentAmount`는 초기 생성 시 대부분의 결제 할인 정보가 empty로 생성됨
- 실제 결제 할인 정보는 나중에 할당됨

#### `PaymentAmount.toOrderAmounts()` 메서드 (최종 결제 금액 계산)

```java
// PaymentAmount.java:161-177
public List<OrderAmount> toOrderAmounts(long orderCode) {
    // 할인가 계산 (순차적으로 할인 금액을 빼서 계산)
    MultiCurrencyAmounts paymentPartnerDiscountedPrice = this.orderTotal.subtract(getPaymentPartnerDiscountAmount());
    MultiCurrencyAmounts paymentPartnerCouponDiscountedPrice = paymentPartnerDiscountedPrice.subtract(getPaymentPartnerCouponDiscountAmount());
    MultiCurrencyAmounts paymentPartnerPointDiscountedPrice = paymentPartnerCouponDiscountedPrice.subtract(this.paymentPartnerPointAmount);
    
    return Stream.of(
        OrderAmount.initializeToOrder(OrderAmountType.ORDER_TOTAL, orderCode, this.orderTotal),
        OrderAmount.initializeToOrder(OrderAmountType.PAYMENT_PARTNER_DISCOUNT_AMOUNT, orderCode, getPaymentPartnerDiscountAmount()),
        OrderAmount.initializeToOrder(OrderAmountType.PAYMENT_PARTNER_DISCOUNTED_PRICE, orderCode, paymentPartnerDiscountedPrice),
        OrderAmount.initializeToOrder(OrderAmountType.PAYMENT_PARTNER_COUPON_DISCOUNT_AMOUNT, orderCode, getPaymentPartnerCouponDiscountAmount()),
        OrderAmount.initializeToOrder(OrderAmountType.PAYMENT_PARTNER_COUPON_DISCOUNTED_PRICE, orderCode, paymentPartnerCouponDiscountedPrice),
        OrderAmount.initializeToOrder(OrderAmountType.PAYMENT_PARTNER_POINT_DISCOUNT_AMOUNT, orderCode, this.paymentPartnerPointAmount),
        OrderAmount.initializeToOrder(OrderAmountType.PAYMENT_PARTNER_POINT_DISCOUNTED_PRICE, orderCode, paymentPartnerPointDiscountedPrice),
        OrderAmount.initializeToOrder(OrderAmountType.PAYMENT_TOTAL, orderCode, paymentPartnerPointDiscountedPrice), // 최종 결제 금액 = 제휴사 포인트 할인가
        ...
    );
}
```

**핵심 발견**:

- `PAYMENT_TOTAL` = `paymentPartnerPointDiscountedPrice` (최종 결제 금액 = 제휴사 포인트 할인가)
- 할인가 계산: `ORDER_TOTAL` → `PAYMENT_PARTNER_DISCOUNTED_PRICE` → `PAYMENT_PARTNER_COUPON_DISCOUNTED_PRICE` → `PAYMENT_PARTNER_POINT_DISCOUNTED_PRICE` → `PAYMENT_TOTAL`

### ProductAmount 검증 로직

#### `ProductAmount.validateOrderAmount()` 메서드

```java
// ProductAmount.java:105-118
private void validateOrderAmount(MultiCurrencyAmounts productPartnerDiscountedPriceSubtotal, MultiCurrencyAmounts orderAmountSubtotal) {
    if (!isValidOrderAmount(productPartnerDiscountedPriceSubtotal, orderAmountSubtotal)) {
        throw new OrderAmountMisMatchException(...);
    }
}

private boolean isValidOrderAmount(MultiCurrencyAmounts productPartnerDiscountedPriceSubtotal, MultiCurrencyAmounts orderAmountSubtotal) {
    if (productPartnerDiscountedPriceSubtotal.isGreaterThanZero() && orderAmountSubtotal.isGreaterThanZero()) {
        return orderAmountSubtotal.equals(productPartnerDiscountedPriceSubtotal); // 최종 주문 금액 = 제휴사 할인가
    }
    return true;
}
```

**핵심 발견**:

- `orderAmountSubtotal`는 반드시 `productPartnerDiscountedPriceSubtotal`와 같아야 함
- 즉, `ORDER_AMOUNT` = `PRODUCT_PARTNER_DISCOUNTED_PRICE`

### IF-803 응답과 기존 로직의 매핑

| IF-803 필드 | 기존 로직 필드 | 계산 방식 |

|------------|--------------|----------|

| `gdsNrmlPc` | `regularPriceSubtotal` | 직접 매핑 |

| `gdsTfbzGradSelPc` | `productMembershipDiscountedPriceSubtotal` | 직접 매핑 |

| `gdsArcpDcevPc` | `productPartnerDiscountedPriceSubtotal` | 직접 매핑 또는 `gdsLastSetlPc` 사용 |

| `gdsLastSetlPc` | `orderAmountSubtotal` | 직접 매핑 (제휴사 할인가와 같아야 함) |

| `gdsArcpDcevAmt` | `productPartnerDiscountAmountSubtotal` | 계산: `productMembershipDiscountedPriceSubtotal.subtract(productPartnerDiscountedPriceSubtotal)` |

**주의사항**:

- `gdsLastSetlPc` (최종 결제 가격)는 `gdsArcpDcevPc` (제휴사 할인가)와 같아야 함
- `gdsArcpDcevAmt` (제휴사 할인 금액)는 직접 제공되지만, 기존 로직에서는 계산하여 사용

### 실제 DB 데이터 분석 (tb_order_amount)

#### 주문상품 레벨 금액 (target_ckey=544, ORDER_PRODUCT)

**실제 데이터 예시** (order_prod_key=42814, prod_key=973):

- `amt_ckey=868` (REGULAR_PRICE): USD=19.00, KRW=27899.00
- `amt_ckey=872` (PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE): USD=18.81, KRW=27620.00
- `amt_ckey=874` (PRODUCT_PARTNER_DISCOUNTED_PRICE): USD=18.81, KRW=27620.00
- `amt_ckey=875` (ORDER_AMOUNT): USD=18.81, KRW=27620.00

**핵심 발견**:

- `ORDER_AMOUNT` (875) = `PRODUCT_PARTNER_DISCOUNTED_PRICE` (874) = `PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE` (872) (제휴사 할인이 없는 경우)
- 각 금액 타입마다 USD와 KRW 두 가지 통화로 저장됨
- `PRODUCT_PARTNER_DISCOUNT_AMOUNT` (873)는 계산되어 저장됨 (멤버십 할인가 - 제휴사 할인가)

#### 주문 레벨 금액 (target_ckey=543, ORDER)

**실제 데이터 예시** (order_key=7580):

- `amt_ckey=885` (ORDER_TOTAL): USD=18.81, KRW=27620.00 (모든 상품의 ORDER_AMOUNT 합계)
- `amt_ckey=886` (PAYMENT_PARTNER_DISCOUNT_AMOUNT): USD=0.00, KRW=0.00
- `amt_ckey=887` (PAYMENT_PARTNER_DISCOUNTED_PRICE): USD=18.81, KRW=27620.00 (ORDER_TOTAL - PAYMENT_PARTNER_DISCOUNT_AMOUNT)
- `amt_ckey=888` (PAYMENT_PARTNER_COUPON_DISCOUNT_AMOUNT): USD=0.00, KRW=0.00
- `amt_ckey=889` (PAYMENT_PARTNER_COUPON_DISCOUNTED_PRICE): USD=18.81, KRW=27620.00
- `amt_ckey=890` (PAYMENT_PARTNER_POINT_DISCOUNT_AMOUNT): USD=0.00, KRW=0.00
- `amt_ckey=891` (PAYMENT_PARTNER_POINT_DISCOUNTED_PRICE): USD=18.81, KRW=27620.00
- `amt_ckey=892` (PAYMENT_TOTAL): USD=18.81, KRW=27620.00 (최종 결제 금액 = 제휴사 포인트 할인가)
- `amt_ckey=902` (PG_PAYMENT_AMOUNT): USD=18.81, KRW=27620.00
- `amt_ckey=903` (POINT_PAYMENT_AMOUNT): USD=0.00, KRW=0.00

**핵심 발견**:

- `PAYMENT_TOTAL` (892) = `PAYMENT_PARTNER_POINT_DISCOUNTED_PRICE` (891) (결제 할인이 없는 경우)
- 할인가 계산: `ORDER_TOTAL` → `PAYMENT_PARTNER_DISCOUNTED_PRICE` → `PAYMENT_PARTNER_COUPON_DISCOUNTED_PRICE` → `PAYMENT_PARTNER_POINT_DISCOUNTED_PRICE` → `PAYMENT_TOTAL`
- 각 금액 타입마다 USD와 KRW 두 가지 통화로 저장됨

#### 공통코드 매핑 (tb_common_code)

**target_ckey (대상 타입)**:

- `543`: ORDER (주문)
- `544`: ORDER_PRODUCT (주문상품)

**amt_ckey (금액 타입)**:

- `868`: REGULAR_PRICE (정상가)
- `872`: PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE (멤버십 할인가)
- `873`: PRODUCT_PARTNER_DISCOUNT_AMOUNT (제휴사 할인 금액)
- `874`: PRODUCT_PARTNER_DISCOUNTED_PRICE (제휴사 할인가)
- `875`: ORDER_AMOUNT (최종 상품 주문 금액)
- `885`: ORDER_TOTAL (최종 주문 금액)
- `886`: PAYMENT_PARTNER_DISCOUNT_AMOUNT (제휴사 추가혜택 결제 할인)
- `887`: PAYMENT_PARTNER_DISCOUNTED_PRICE (제휴사 추가혜택 할인가)
- `888`: PAYMENT_PARTNER_COUPON_DISCOUNT_AMOUNT (제휴사 쿠폰 결제 할인)
- `889`: PAYMENT_PARTNER_COUPON_DISCOUNTED_PRICE (제휴사 쿠폰 할인가)
- `890`: PAYMENT_PARTNER_POINT_DISCOUNT_AMOUNT (제휴사 포인트 결제 할인)
- `891`: PAYMENT_PARTNER_POINT_DISCOUNTED_PRICE (제휴사 포인트 할인가)
- `892`: PAYMENT_TOTAL (최종 결제 금액)
- `902`: PG_PAYMENT_AMOUNT (PG 결제 금액)
- `903`: POINT_PAYMENT_AMOUNT (포인트 결제 금액)

**금액 저장 구조**:

- `OrderAmount.initializeToOrderProduct()`: `target_ckey=544` (ORDER_PRODUCT), `target_key=order_prod_key`
- `OrderAmount.initializeToOrder()`: `target_ckey=543` (ORDER), `target_key=order_key`
- 각 금액 타입마다 USD와 KRW 두 가지 통화로 저장됨 (`currency_cd` 필드)

## 금액 공식 및 IF-803 필드 매핑

### 금액 계산 공식 (금액 공식 문서 참고)

#### 상품 레벨 금액 계산

1. **정상가**: `REGULAR_PRICE` = `gdsNrmlPc` (IF-803 응답)
2. **행사 할인가**: `PRODUCT_EVENT_DISCOUNTED_PRICE` = `REGULAR_PRICE` - `PRODUCT_EVENT_DISCOUNT_AMOUNT`
3. **멤버십 할인가**: `PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE` = `PRODUCT_EVENT_DISCOUNTED_PRICE` - `PRODUCT_MEMBERSHIP_DISCOUNT_AMOUNT`

- IF-803 응답: `gdsTfbzGradSelPc` (등급별 셀프 할인 가격)

4. **제휴사 할인가**: `PRODUCT_PARTNER_DISCOUNTED_PRICE` = `PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE` - `PRODUCT_PARTNER_DISCOUNT_AMOUNT`

- IF-803 응답: `gdsArcpDcevDsctPc` (AIRSTAR 이벤트 할인 가격)

5. **최종 상품 주문 금액**: `ORDER_AMOUNT` = `PRODUCT_PARTNER_DISCOUNTED_PRICE`

- IF-803 응답: `gdsLastSetlPc` (상품 최종 결제 가격)

#### 주문 레벨 금액 계산

1. **최종 주문 금액**: `ORDER_TOTAL` = 모든 상품의 `ORDER_AMOUNT` 합계
2. **제휴사 추가혜택 할인가**: `PAYMENT_PARTNER_DISCOUNTED_PRICE` = `ORDER_TOTAL` - `PAYMENT_PARTNER_DISCOUNT_AMOUNT`

- IF-803 응답: `arstOflnPromotionInfo.gdsCopnDsctAmt` (AIRSTAR 추가혜택 할인 금액)

3. **제휴사 쿠폰 할인가**: `PAYMENT_PARTNER_COUPON_DISCOUNTED_PRICE` = `PAYMENT_PARTNER_DISCOUNTED_PRICE` - `PAYMENT_PARTNER_COUPON_DISCOUNT_AMOUNT`

- IF-803 응답: `arstTotalSetlDsctCopn.gdsCopnDsctAmt` (AIRSTAR 쿠폰 할인 금액)

4. **제휴사 포인트 할인가**: `PAYMENT_PARTNER_POINT_DISCOUNTED_PRICE` = `PAYMENT_PARTNER_COUPON_DISCOUNTED_PRICE` - `PAYMENT_PARTNER_POINT_DISCOUNT_AMOUNT`

- IF-803 응답: `arstMbshUsePontInfo.gdsCopnDsctAmt` (AIRSTAR 포인트 할인 금액)

5. **최종 결제 금액**: `PAYMENT_TOTAL` = `PAYMENT_PARTNER_POINT_DISCOUNTED_PRICE`

### IF-803 응답 필드 매핑

| IF-803 필드 | 금액 구분 | 공통 코드 | 비고 |

|------------|----------|----------|------|

| `gdsNrmlPc` | 정상가 | `REGULAR_PRICE` | 상품 정상 가격 |

| `gdsTfbzGradSelPc` | 멤버십 할인가 | `PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE` | 등급별 셀프 할인 가격 (혜택 적용 시점에는 멤버십할인가 = 제휴사 상품할인가 = 최종상품주문금액) |

| `gdsArcpDcevDsctPc` | 제휴사 할인가 | `PRODUCT_PARTNER_DISCOUNTED_PRICE` | AIRSTAR 이벤트 할인 가격 |

| `gdsLastSetlPc` | 최종 상품 주문 금액 | `ORDER_AMOUNT` | 상품 최종 결제 가격 |

| `arstOflnPromotionInfo.gdsCopnDsctAmt` | 제휴사 추가혜택 결제 할인 | `PAYMENT_PARTNER_DISCOUNT_AMOUNT` | AIRSTAR 추가혜택 할인 금액 |

| `arstTotalSetlDsctCopn.gdsCopnDsctAmt` | 제휴사 쿠폰 결제 할인 | `PAYMENT_PARTNER_COUPON_DISCOUNT_AMOUNT` | AIRSTAR 쿠폰 할인 금액 |

| `arstMbshUsePontInfo.gdsCopnDsctAmt` | 제휴사 포인트 결제 할인 | `PAYMENT_PARTNER_POINT_DISCOUNT_AMOUNT` | AIRSTAR 포인트 할인 금액 |

### 주의사항

1. **오프라인 상품 처리**: 오프라인 상품(`productKey=0`)의 경우 IF-803 응답의 가격 정보를 직접 사용하여 `ProductPriceMembership` 더미 데이터 생성
2. **할인 금액 계산**: 할인 금액은 할인 전 가격에서 할인 후 가격을 빼서 계산

  - `PRODUCT_MEMBERSHIP_DISCOUNT_AMOUNT` = `REGULAR_PRICE` - `PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE`
  - `PRODUCT_PARTNER_DISCOUNT_AMOUNT` = `PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE` - `PRODUCT_PARTNER_DISCOUNTED_PRICE`
  - **기존 로직**: `productPartnerDiscountAmountSubtotal = productMembershipDiscountedPriceSubtotal.subtract(productPartnerDiscountedPriceSubtotal)`

3. **최종 주문 금액 검증**: `orderAmountSubtotal`는 반드시 `productPartnerDiscountedPriceSubtotal`와 같아야 함

  - `ORDER_AMOUNT` = `PRODUCT_PARTNER_DISCOUNTED_PRICE`
  - `gdsLastSetlPc` (최종 결제 가격)는 `gdsArcpDcevPc` (제휴사 할인가)와 같아야 함
  - `ProductAmount.validateOrderAmount()`에서 검증됨

4. **환율 적용**: USD 금액은 IF-803 응답에서 직접 제공되며, KRW 금액은 환율을 적용하여 계산
5. **금액 정확성**: 할인액 원화를 보정했기 때문에 할인된 금액은 맞추기 어려울 수 있으므로, 달러(USD)로만 확인 필요
6. **PaymentAmount 초기 생성**: `IncheonDfsOrderProducts.generatePaymentAmount()`는 초기에는 결제 할인 정보를 empty로 생성하며, 실제 결제 할인 정보는 나중에 할당됨
7. **DB 저장 구조**:

  - 주문상품 레벨 금액: `target_ckey=544` (ORDER_PRODUCT), `target_key=order_prod_key`
  - 주문 레벨 금액: `target_ckey=543` (ORDER), `target_key=order_key`
  - 각 금액 타입마다 USD와 KRW 두 가지 통화로 저장됨 (`OrderAmount.initializeToOrderProduct()`, `OrderAmount.initializeToOrder()`)
  - **실제 데이터 확인**: `ORDER_AMOUNT` (875)는 `PRODUCT_PARTNER_DISCOUNTED_PRICE` (874)와 같은 값으로 저장됨

## 상세 구현 계획

### 1단계: IncheonDfsOrder 생성 메서드 구현

**파일**: `external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/service/CorePosOrderCommandService.java`

#### 1.1 주문 상태 변환 메서드

```java
private IncheonDfsOrderState convertOrderStatus(String orderStatus) {
    if ("01".equals(orderStatus)) {
        return IncheonDfsOrderState.ORDER_READY;
    }
    if ("02".equals(orderStatus)) {
        throw new IllegalArgumentException("망취소 상태에서는 주문을 생성할 수 없습니다");
    }
    throw new IllegalArgumentException("알 수 없는 주문 상태: " + orderStatus);
}
```

#### 1.2 오프라인 상품 productKey 처리

- `IncheonDfsResponse803.ProductDiscountUseInfo`에서 `oflnGdsYn` 확인
- `oflnGdsYn == "Y"`인 경우 `productKey = 0` 설정
- `oflnGdsYn == "N"`인 경우 `tfbzSku`로 productKey 조회 (기존 로직)

#### 1.3 IncheonDfsOrderProduct 생성 및 StockAvailable 설정

- 오프라인 상품(`productKey=0`)인 경우 `StockAvailable.IN_STOCK` 설정
- 온라인 상품은 `StockAvailable.NONE`으로 생성 후, 필요 시 `assignStockAvailable()` 호출
- `IncheonDfsOrderProduct` 생성 후 `assignStockAvailable()` 호출하여 설정

#### 1.5 환율 정보 조회 메서드

- `getExchangeRate()` 메서드 구현
- 환율 정보 조회 순서:

  1. 캐시에서 환율 정보 조회 (`ExchangeRateCaches.getByDefaultCurrency(baseDate, partnerKey=2)`)
  2. 캐시에 없으면 `tb_exchange_rate` 테이블에서 `partnerKey=2`, `currency_cd='USD'`, `base_date`로 조회
  3. 그것도 없으면 `tb_exchange_rate` 테이블에서 `partnerKey=1`, `currency_cd='USD'`, `base_date`로 조회
  4. 조회한 환율 정보를 캐시에 추가 (`ExchangeRateCaches.put()`)

- `ExchangeRateRepository`를 사용하여 직접 쿼리 또는 `CustomExchangeRate.create()`로 생성

**구현 예시**:

```java
private CustomExchangeRate getExchangeRate(LocalDate baseDate) {
    int incheonDfsPartnerKey = IncheonDfsPartnerService.getIncheonDfsPartnerKey();
    
    // base_date는 당일자로 무조건 미리 생성되므로, baseDate는 LocalDate.now() 또는 departureDatetime.toLocalDate() 사용
    
    // 1. 캐시에서 조회
    try {
        return ExchangeRateCaches.getByDefaultCurrency(baseDate, incheonDfsPartnerKey);
    } catch (ExchangeRateException e) {
        log.debug("Exchange rate not found in cache for partnerKey={}, baseDate={}", incheonDfsPartnerKey, baseDate);
    }
    
    // 2. tb_exchange_rate에서 partnerKey=2로 조회 (당일자로 미리 생성되므로 조회 성공 가능성 높음)
    Optional<CustomExchangeRate> exchangeRate = exchangeRateRepository.findBy(
        CustomExchangeRate.create(CurrencyType.USD, BigDecimal.ZERO, baseDate, incheonDfsPartnerKey)
    );
    if (exchangeRate.isPresent()) {
        ExchangeRateCaches.put(exchangeRate.get());
        return exchangeRate.get();
    }
    
    // 3. tb_exchange_rate에서 partnerKey=1로 조회 (당일자로 미리 생성되므로 조회 성공 가능성 높음)
    exchangeRate = exchangeRateRepository.findBy(
        CustomExchangeRate.create(CurrencyType.USD, BigDecimal.ZERO, baseDate, 1)
    );
    if (exchangeRate.isPresent()) {
        // partnerKey=1의 환율을 partnerKey=2로 변환하여 캐시에 저장
        CustomExchangeRate convertedRate = CustomExchangeRate.create(
            CurrencyType.USD,
            exchangeRate.get().getFactorValue(),
            baseDate,
            incheonDfsPartnerKey
        );
        ExchangeRateCaches.put(convertedRate);
        return convertedRate;
    }
    
    // 4. 모두 없으면 예외 발생 (당일자로 미리 생성되므로 이 경우는 거의 발생하지 않음)
    throw new ExchangeRateException("Exchange rate not found for baseDate=" + baseDate);
}
```

**주의사항**:

- `ExchangeRateRepository.findBy(CustomExchangeRate)`는 `baseDate`, `currency_cd`, `partner_key` 모두 일치하는 경우만 조회
- **`base_date`는 당일자로 무조건 미리 생성되므로**, `LocalDate.now()` 또는 `departureDatetime.toLocalDate()`를 사용하여 당일자로 조회하면 됨
- 날짜가 다를 경우 조회 실패 가능성은 낮음 (당일자로 미리 생성되므로)
- 범위 조회나 최신 환율 조회 로직은 필요 없음
- `ExchangeRateRepository`는 `@RequiredArgsConstructor`로 주입 가능

#### 1.6 IncheonDfsOrder 생성 메서드

- `createIncheonDfsOrder()` 메서드 구현
- 오프라인 상품 처리 로직 포함
- 망취소 상태 체크 포함
- `IncheonDfsOrderProducts` 생성 시 오프라인 상품의 `StockAvailable` 설정
- 환율 정보는 `getExchangeRate()` 메서드로 조회한 값 사용

#### 1.7 IncheonDfsOrderProduct 생성 및 금액 매핑

- `createIncheonDfsOrderProduct()` 메서드 구현
- IF-803 응답의 `ProductDiscountUseInfo`를 `IncheonDfsOrderProduct`로 변환
- **금액 매핑** (기존 로직 및 DB 데이터 확인 결과):
  - `regularPriceSubtotal`: `gdsNrmlPc` (정상가) × 수량 → DB: `amt_ckey=868` (REGULAR_PRICE), `target_ckey=544` (ORDER_PRODUCT)
  - `productMembershipDiscountedPriceSubtotal`: `gdsTfbzGradSelPc` (멤버십 할인가) × 수량 → DB: `amt_ckey=872` (PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE), `target_ckey=544`
  - `productPartnerDiscountedPriceSubtotal`: `gdsArcpDcevPc` (제휴사 할인가) 또는 `gdsLastSetlPc` (최종 결제 가격) × 수량 → DB: `amt_ckey=874` (PRODUCT_PARTNER_DISCOUNTED_PRICE), `target_ckey=544`
  - `productPartnerDiscountAmountSubtotal`: `productMembershipDiscountedPriceSubtotal.subtract(productPartnerDiscountedPriceSubtotal)` (할인 금액 계산) → DB: `amt_ckey=873` (PRODUCT_PARTNER_DISCOUNT_AMOUNT), `target_ckey=544`
  - `orderAmountSubtotal`: `productPartnerDiscountedPriceSubtotal` (최종 주문 금액 = 제휴사 할인가) → DB: `amt_ckey=875` (ORDER_AMOUNT), `target_ckey=544` (제휴사 할인가와 같아야 함)
- **검증**: `orderAmountSubtotal`는 반드시 `productPartnerDiscountedPriceSubtotal`와 같아야 함 (`ProductAmount.validateOrderAmount()`)
- **오프라인 상품 처리**: `oflnGdsYn == "Y"`인 경우 `productKey=0` 설정
- **온라인 상품 처리**: `tfbzSku`로 `productKey` 조회

### 2단계: ProductPriceMemberships 조회 및 오프라인 상품 처리

**파일**: `external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/service/CorePosOrderCommandService.java`

#### 2.1 ProductPriceMemberships 조회 (온라인 상품만)

- `IncheonDfsOrder.getProductKeys()`에서 `productKey > 0`인 것만 필터링하여 조회
- 온라인 상품이 없는 경우 빈 리스트로 조회

#### 2.2 오프라인 상품 더미 ProductPriceMembership 추가

- `OrderCreationValidator.validateInitialization()`이 `productKey=0`인 상품도 검증하므로, 오프라인 상품에 대한 더미 `ProductPriceMembership`을 `ProductPriceMemberships`에 추가
- 더미 데이터는 IF-803 응답의 가격 정보를 사용하여 생성
- `ProductPriceMembership.of()` 사용하여 생성 (productKey=0, 정상가격 정보 포함)
```java
private ProductPriceMemberships addOfflineProductDummyMemberships(
    ProductPriceMemberships productPriceMemberships,
    IncheonDfsOrder incheonDfsOrder,
    IncheonDfsResponse803 responseData
) {
    List<ProductPriceMembership> memberships = new ArrayList<>(productPriceMemberships.getValues());
    
    // 오프라인 상품(productKey=0)에 대한 더미 데이터 추가
    for (IncheonDfsOrderProduct orderProduct : incheonDfsOrder.getOrderProducts().stream()
            .filter(p -> p.getProductKey() == 0)
            .toList()) {
        
        // IF-803 응답에서 해당 상품의 가격 정보 찾기
        IncheonDfsResponse803.ProductDiscountUseInfo productInfo = responseData.getGdsDsctUseInfos().stream()
            .filter(info -> info.getTfbzSku().equals(orderProduct.getCoreProductCode()))
            .findFirst()
            .orElseThrow();
        
        // 더미 ProductPriceMembership 생성
        // 금액 공식: REGULAR_PRICE → PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE
        // IF-803 응답에서 gdsNrmlPc (정상가)와 gdsTfbzGradSelPc (멤버십 할인가) 사용
        ProductPriceMembership dummyMembership = ProductPriceMembership.of(
            0L,  // priceKey (더미)
            LocalDate.now(),  // baseDate
            Product.initialize(0, orderProduct.getCoreProductCode()),  // product (productKey=0)
            ProductOption.empty(),  // productOption
            1,  // membershipKey (기본값)
            0,  // couponKey
            "Y",  // applyPriceYn
            productInfo.getGdsNrmlPc(),  // usdRegularPrice (gdsNrmlPc)
            BigDecimal.ZERO,  // usdProductEventDiscountedPrice (행사 할인 없음)
            productInfo.getGdsTfbzGradSelPc(),  // usdProductMembershipDiscountedPrice (gdsTfbzGradSelPc)
            "N",  // couponCancelYn
            null,  // couponCanceledDatetime
            incheonDfsOrder.getExchangeRate()  // exchangeRate
        );
        
        memberships.add(dummyMembership);
    }
    
    return new ProductPriceMemberships(memberships);
}
```


### 3단계: 추가 정보 할당 (선택사항)

**파일**: `external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/service/CorePosOrderCommandService.java`

#### 3.1 AirportTerminal, Airline 할당 (선택사항)

- `IncheonDfsDiscountBenefitService`에서는 `getIncheonDfsOrderWithAdditionalInfo()`를 통해 AirportTerminal, Airline을 조회하고 할당
- CorePos에서는 IF-803 응답에 이 정보가 없으므로, 기본값으로 처리하거나 조회하지 않음
- `IncheonDfsMemberAirlineTicket` 생성 시 `AirportTerminal.empty()`, `Airline.empty()` 사용

#### 3.2 StockAvailable 할당 (중요)

- `IncheonDfsOrderProducts.toOrderProductsWithStockAvailable()`에서 `.filter(OrderProduct::isStockAvailable)`로 재고 가능한 상품만 필터링
- 오프라인 상품은 재고 체크가 필요 없을 수 있음
- **처리 방법**:
  - 오프라인 상품: `StockAvailable.IN_STOCK` 또는 `StockAvailable.NONE` 설정
  - 온라인 상품: `ShopProducts` 조회 후 `assignStockAvailable()` 호출 (선택사항, CorePos에서는 terminalKey가 없을 수 있음)

**주의**: `toOrderProductsWithStockAvailable()`에서 재고 필터링이 있으므로, 오프라인 상품이 필터링되지 않도록 `StockAvailable` 설정 필요

### 4단계: applyDiscountBenefit 메서드 완성

**파일**: `external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/service/CorePosOrderCommandService.java`

#### 4.1 주문 생성/업데이트 로직 추가

```java
// 망취소 상태 체크
if ("02".equals(request.getOrderStatus())) {
    log.warn("망취소 상태이므로 주문을 생성하지 않습니다. partnerOrderCode: {}", responseData.getOflnSetlId());
    return CorePosApplyDiscountBenefitResponse.of(responseData);
}

// IncheonDfsOrder 생성
IncheonDfsOrder incheonDfsOrder = createIncheonDfsOrder(request, responseData);

// ProductPriceMemberships 조회 (온라인 상품만)
ProductPriceMemberships productPriceMemberships = getProductPriceMemberships(incheonDfsOrder, request);

// 오프라인 상품 더미 데이터 추가 (기존 검증 로직 통과를 위해)
productPriceMemberships = addOfflineProductDummyMemberships(productPriceMemberships, incheonDfsOrder, responseData);

// 주문 생성 또는 업데이트
int partnerKey = IncheonDfsPartnerService.getIncheonDfsPartnerKey();
String partnerOrderCode = responseData.getOflnSetlId();

orderIntegrationService.getOrderPartnerByPartner(partnerKey, partnerOrderCode)
    .ifPresentOrElse(
        orderPartner -> updateOrder(orderPartner, incheonDfsOrder, productPriceMemberships),
        () -> incheonDfsOrderCommandService.initializeOrder(incheonDfsOrder, productPriceMemberships)
    );
```

## 주의사항

### 1. 기존 로직 수정 불가

- **절대 수정 금지**: `OrderCreationValidator`, `Order.initialize`, `IncheonDfsOrder.initializeOrder` 등 기존 주문 도메인 로직
- 모든 처리는 `CorePosOrderCommandService`에서만 수행
- 기존 검증 로직을 통과하기 위해 오프라인 상품에 대한 더미 `ProductPriceMembership` 추가

### 2. 오프라인 상품 처리

- `productKey=0`으로 설정하여 `Product.initialize(0, coreProductCode)` 사용
- `ProductPriceMemberships` 조회 시 `productKey > 0`인 것만 필터링
- 오프라인 상품이 있는 경우, 조회한 `ProductPriceMemberships`에 더미 `ProductPriceMembership` 추가
- 더미 데이터는 IF-803 응답의 가격 정보를 사용하여 생성

### 2. 망취소 상태 처리

- `02` (망취소)인 경우 주문 생성하지 않고 조기 리턴
- 로그 기록하여 추적 가능하도록 처리

### 3. ProductPriceMemberships 조회 및 더미 데이터 추가

- 온라인 상품만 있는 경우: 정상 조회
- 오프라인 상품만 있는 경우: 빈 리스트로 조회 후 오프라인 상품에 대한 더미 데이터 추가
- 온라인/오프라인 혼합: 온라인 상품만 조회 후 오프라인 상품에 대한 더미 데이터 추가
- `ProductPriceMemberShipCondition.ofWithoutProductOption()`에 빈 리스트 전달 시 빈 `ProductPriceMemberships` 반환 확인 필요

### 4. 환율 처리

- **환율 정보가 IF-803 응답에 없으므로**: `IncheonDfsMigrationService.migrate()` 호출 불필요
- `saveExchangeRate()` 메서드는 제거됨 (실행되지 않아 의미 없음)
- **환율 정보 조회 로직**:

  1. 캐시에서 환율 정보 조회 (`ExchangeRateCaches.getByDefaultCurrency(baseDate, partnerKey=2)`)
  2. 캐시에 없으면 `tb_exchange_rate` 테이블에서 `partnerKey=2`, `currency_cd='USD'`, `base_date`로 조회
  3. 그것도 없으면 `tb_exchange_rate` 테이블에서 `partnerKey=1`, `currency_cd='USD'`, `base_date`로 조회
  4. 조회한 환율 정보를 캐시에 추가 (`ExchangeRateCaches.put()`)
  5. `IncheonDfsOrder` 생성 시 조회한 환율 사용

- **구현**: `CorePosOrderCommandService`에 `getExchangeRate()` 메서드 추가

### 5. StockAvailable 처리

- `IncheonDfsOrderProducts.toOrderProductsWithStockAvailable()`에서 `.filter(OrderProduct::isStockAvailable)`로 재고 필터링
- **오프라인 상품**: `IncheonDfsOrderProduct` 생성 후 `assignStockAvailable(StockAvailable.IN_STOCK)` 호출하여 재고 필터링 통과
- **온라인 상품**: `StockAvailable.NONE`으로 생성 (기본값), 필요 시 `ShopProducts` 조회 후 `assignStockAvailable()` 호출
- **중요**: 오프라인 상품이 필터링되지 않도록 `StockAvailable.IN_STOCK` 설정 필수

### 6. ServiceLock 동시성 제어

- **선택**: CorePos에서는 ServiceLock을 사용하지 않음
- 필요 시 추후 추가 가능

### 7. sendDiscountBenefit() 호출

- **불필요**: CorePos에서는 IF-420 API 호출하지 않음
- IF-803만으로 충분

### 8. IncheonDfsSystemMaintenanceChecker.check() 호출

- **불필요**: CorePos에서는 시스템 유지보수 체크하지 않음

### 9. 완료 로그

- **불필요**: "applying discount benefit has been completed" 로그 출력하지 않음

## 놓칠 수 있는 부분 (기존 로직 분석 결과)

### 1. 환율 처리

**기존 로직**: `IncheonDfsDiscountBenefitService.applyDiscountBenefit()`에서 `IncheonDfsMigrationService.migrate()` 호출

- `Events.publish(new ExchangeRateAddEvent(...))` - 환율 이벤트 발행
- `incheonDfsOrder.updateExchangeRate()` - 환율 캐시에서 최신 환율 조회하여 업데이트

**CorePos 처리**:

- **환율 정보가 IF-803 응답에 없으므로**: `IncheonDfsMigrationService.migrate()` 호출 불필요
- `saveExchangeRate()` 메서드는 제거됨 (실행되지 않아 의미 없음)
- **환율 정보 조회 로직**:

  1. 캐시에서 환율 정보 조회 (`ExchangeRateCaches.getByDefaultCurrency(baseDate, partnerKey=2)`)
  2. 캐시에 없으면 `tb_exchange_rate` 테이블에서 `partnerKey=2`, `currency_cd='USD'`, `base_date`로 조회
  3. 그것도 없으면 `tb_exchange_rate` 테이블에서 `partnerKey=1`, `currency_cd='USD'`, `base_date`로 조회
  4. 조회한 환율 정보를 캐시에 추가 (`ExchangeRateCaches.put()`)
  5. `IncheonDfsOrder` 생성 시 조회한 환율 사용

### 2. getIncheonDfsOrderWithAdditionalInfo()의 추가 정보 할당

**기존 로직**:

- `assignAirportTerminal()` - AirportTerminal 조회 및 할당
- `assignAirline()` - Airline 조회 및 할당  
- `assignStockAvailable()` - ShopProducts 조회 및 StockAvailable 할당

**CorePos 처리**:

- IF-803 응답에는 이 정보가 없으므로 기본값 사용
- `IncheonDfsMemberAirlineTicket` 생성 시 `AirportTerminal.empty()`, `Airline.empty()` 사용
- `StockAvailable`은 오프라인 상품의 경우 `IN_STOCK` 또는 `NONE` 설정

### 3. toOrderProductsWithStockAvailable()의 재고 필터링

**기존 로직**: `.filter(OrderProduct::isStockAvailable)`로 재고 가능한 상품만 필터링

**CorePos 처리**:

- 오프라인 상품은 `StockAvailable.IN_STOCK` 또는 `StockAvailable.NONE` 설정하여 필터링되지 않도록 처리
- `IncheonDfsOrderProduct` 생성 시 `StockAvailable` 설정 필요

### 4. ServiceLock 동시성 제어

**기존 로직**: `ServiceLock lock = tryLock(ServiceLockType.DISCOUNT_BENEFIT, partnerOrderCode);`

**CorePos 처리**:

- 동일한 `partnerOrderCode`에 대한 동시 요청 방지를 위해 고려 필요
- 구현 시 `IncheonDfsOrderLockService.tryLock()` 사용 또는 CorePos 전용 락 서비스 생성

### 5. sendDiscountBenefit() 호출

**기존 로직**: 주문 생성/업데이트 후 IF-420 API 호출

**CorePos 처리**:

- **불필요**: IF-803만으로 충분하므로 IF-420 호출하지 않음

### 6. IncheonDfsSystemMaintenanceChecker.check() 호출

**기존 로직**: 주문 생성/업데이트 후 시스템 유지보수 체크

**CorePos 처리**:

- **불필요**: CorePos에서는 시스템 유지보수 체크하지 않음

### 7. 완료 로그

**기존 로직**: "applying discount benefit has been completed" 로그 출력

**CorePos 처리**:

- **불필요**: 해당 로그 출력하지 않음

### 7. selectExchangeRate() 로직

**기존 로직**:

- `orderState.isPaymentRequest()`인 경우: 출국일 기준 환율 사용
- 그 외: 기존 환율의 baseDate 기준 환율 사용

**CorePos 처리**:

- **환율 정보 조회 로직**:

  1. 캐시에서 환율 정보 조회 (`ExchangeRateCaches.getByDefaultCurrency(baseDate, partnerKey=2)`)
  2. 캐시에 없으면 `tb_exchange_rate` 테이블에서 `partnerKey=2`, `currency_cd='USD'`, `base_date`로 조회
  3. 그것도 없으면 `tb_exchange_rate` 테이블에서 `partnerKey=1`, `currency_cd='USD'`, `base_date`로 조회
  4. 조회한 환율 정보를 캐시에 추가 (`ExchangeRateCaches.put()`)

- `IncheonDfsOrderState.ORDER_READY`는 `isPaymentRequest()`가 false이므로 `getExchangeRateFromCache()` 사용
- `IncheonDfsOrder` 생성 시 조회한 환율 사용

### 8. PartnerLinkContextHolder 처리

**기존 로직**: `IncheonDfsOrder.initializeOrder()`에서 `PartnerLinkContextHolder.getOutbound()` 사용

**CorePos 처리**:

- `CorePosInboundLinkFilter`가 있으므로 `PartnerLinkContextHolder.getInbound()`는 자동 설정됨
- `getOutbound()`는 CorePos에서 외부 API 호출 시 설정되거나 `PartnerLinkLog.empty()` 반환

## 테스트 시나리오

1. 정상주문(01) + 온라인 상품만 있는 경우
2. 정상주문(01) + 오프라인 상품만 있는 경우
3. 정상주문(01) + 온라인/오프라인 혼합
4. 망취소(02)인 경우 주문 생성하지 않음
5. 기존 주문이 있는 경우 업데이트
6. 재고 없는 온라인 상품 필터링 확인
7. 오프라인 상품 재고 필터링되지 않는지 확인
8. 동시 요청 시 락 동작 확인

## 공통코드 참조

공통코드 API: https://api-dev.k-dutyfree.com/operation/oo/common-codes

### 주문 생성에 필요한 주요 공통코드

#### 1. ORDER 관련

- `ORDER.ORDER_STATE`: ORDER_RECEIVED, PICKING_SCHEDULED, PICKING_COMPLETED, PACKING_COMPLETED, TRANSACTION_COMPLETED
- `ORDER.DELIVERY_STATE`: DELIVERY_RECEIPT_ISSUED, DELIVERY_COMPLETED, UNDELIVERED
- `ORDER.ORDER_TABLE.ORDER_STATE_LOG.TARGET_TYPE`: ORDER, ORDER_PRODUCT, ORDER_PRODUCT_GROUP, DELIVERY, CLAIM

#### 2. PAYMENT 관련

- `PAYMENT.PAYMENT_TYPE`: IMMEDIATE_PAYMENT, SCHEDULED_PAYMENT
- `PAYMENT.PAYMENT_STATE`: PAYMENT_RECEIVED, PAYMENT_READY, PAYMENT_IN_PROGRESS, PAYMENT_COMPLETED, PAYMENT_FAILED
- `PAYMENT.PAYMENT_METHOD`: PG_PAYMENT, POINT_PAYMENT

#### 3. CHANNEL 관련

- `COMMON.CHANNEL`: WEB_PC, WEB_MOBILE, APP_IOS, APP_AOS
- **주의**: `IncheonDfsOrder.initializeOrder()`에서 `AccessHeader.getChannel()` 사용
- CorePos API 호출 시 채널 정보가 없을 수 있으므로, `CommonCodeCaches.NONE` 또는 적절한 기본값 사용 고려

#### 4. AIRPORT 관련

- `AIRPORT.ROUTE_TYPE`: DIRECT, LAYOVER
- `IncheonDfsMemberAirlineTicket` 생성 시 사용

#### 5. MEMBER 관련

- `MEMBER.INFO.GENDER`: MALE, FEMALE, ETC
- `MEMBER.STATUS.STATUS_TYPE.MEMBERSHIP`: 멤버십 등급 관련

### CorePos에서의 공통코드 처리

1. **ORDER_CHANNEL**: CorePos는 오프라인 POS 시스템이므로, 적절한 채널 코드 필요

  - `AccessHeader.getChannel()`이 `CommonCodeCaches.NONE`을 반환할 수 있음
  - CorePos 전용 채널 코드가 있는지 확인 필요, 없으면 `CommonCodeCaches.NONE` 사용

2. **ROUTE_TYPE**: `IncheonDfsMemberAirlineTicket` 생성 시 기본값 `CommonCodeCaches.NONE` 사용 (CorePos 요청에 없음)

3. **GENDER**: `IncheonDfsMemberPassport` 생성 시 필요할 수 있으나, CorePos 요청에 없으면 기본값 처리

## 주문 테이블 구조 및 실제 데이터 분석

### 1. tb_order (주문 테이블)

**주요 필드**:

- `order_key` (PK, int): 주문 키 (자동 생성)
- `member_key` (mediumint): 회원 키
- `partner_key` (smallint): 제휴사 키 (IncheonDfs = 2)
- `member_lkey` (int): 회원 로그 키
- `passport_lkey` (int): 여권 로그 키
- `pay_ckey` (mediumint): 결제 타입 공통코드 (예: 473 = IMMEDIATE_PAYMENT)
- `pg_checkout_ckey` (mediumint): PG 체크아웃 공통코드 (예: 693)
- `order_ch_ckey` (mediumint): 주문 채널 공통코드 (예: 223)
- `prod_qty` (smallint): 상품 수량
- `exchange_rate_key` (int): 환율 키
- `pay_state_lkey` (int): 결제 상태 로그 키
- `departure_lkey` (int): 출국 정보 로그 키

**실제 데이터 예시** (order_key=7578):

```sql
order_key: 7578
member_key: 330
partner_key: 2
member_lkey: 491
passport_lkey: 159
pay_ckey: 473
pg_checkout_ckey: 693
order_ch_ckey: 223
prod_qty: 1
exchange_rate_key: 27132
pay_state_lkey: 2401430
departure_lkey: 4698
```

### 2. tb_order_partner (주문-제휴사 연계 테이블)

**주요 필드**:

- `order_partner_key` (PK, int): 주문-제휴사 키 (자동 생성)
- `order_key` (FK, int): 주문 키
- `partner_key` (smallint): 제휴사 키
- `partner_order_cd` (varchar): 제휴사 주문 코드 (IF-803의 oflnSetlId)
- `api_link_lkey` (int): API 링크 로그 키 (PartnerLinkLog의 logKey)
- `del_yn` (char): 삭제 여부 (기본값: "N")

**실제 데이터 예시** (order_key=7578):

```sql
order_partner_key: 7239
order_key: 7578
partner_key: 2
partner_order_cd: "20260124000000043420"
api_link_lkey: 125919
del_yn: "N"
```

**중요**: `partner_order_cd`는 IF-803 응답의 `oflnSetlId`를 사용

### 3. tb_order_product (주문상품 테이블)

**주요 필드**:

- `order_prod_key` (PK, int): 주문상품 키 (자동 생성)
- `order_key` (FK, int): 주문 키
- `prod_key` (mediumint): 상품 키 (오프라인 상품은 0)
- `option_key` (mediumint): 상품 옵션 키 (기본값: 0)
- `same_prod_qty` (smallint): 동일 상품 수량
- `same_prod_seq` (smallint): 동일 상품 순번
- `shop_key` (mediumint): 매장 키
- `receipt_key` (int): 배송 영수증 키 (기본값: 0)
- `exchange_rate_key` (int): 환율 키
- `last_state_lkey` (int): 최종 상태 로그 키
- `order_state_lkey` (int): 주문 상태 로그 키
- `claim_state_lkey` (int): 클레임 상태 로그 키
- `refund_state_lkey` (int): 환불 상태 로그 키
- `pay_state_lkey` (int): 결제 상태 로그 키
- `delivery_state_lkey` (int): 배송 상태 로그 키

**실제 데이터 예시** (order_key=7578):

```sql
order_prod_key: 42812
order_key: 7578
prod_key: 973
option_key: 0
same_prod_qty: 1
same_prod_seq: 1
shop_key: 1
receipt_key: 1
exchange_rate_key: 27132
last_state_lkey: 2401432
order_state_lkey: 2401432
claim_state_lkey: 0
refund_state_lkey: 0
pay_state_lkey: 0
delivery_state_lkey: 0
```

**중요**:

- 오프라인 상품은 `prod_key = 0`으로 저장
- `same_prod_qty`와 `same_prod_seq`는 동일 상품의 여러 개를 구분하기 위한 필드

### 4. tb_order_amount (주문금액 테이블)

**주요 필드**:

- `amt_key` (PK, int): 금액 키 (자동 생성)
- `target_ckey` (mediumint): 대상 타입 공통코드
  - `543`: ORDER (주문)
  - `544`: ORDER_PRODUCT (주문상품)
- `target_key` (int): 대상 키 (order_key 또는 order_prod_key)
- `amt_ckey` (mediumint): 금액 타입 공통코드
  - `868`: 정상가 (USD, KRW)
  - `869`: 상품 이벤트 할인가 (USD, KRW)
  - `870`: 정상가 소계 (USD, KRW)
  - `871`: 상품 이벤트 할인가 소계 (USD, KRW)
  - `872`: 멤버십 할인가 소계 (USD, KRW)
  - `873`: 상품 이벤트 할인 금액 (USD, KRW)
  - `874`: 멤버십 할인 금액 (USD, KRW)
  - `885`: 제휴사 할인가 소계 (USD, KRW)
  - `886`: 제휴사 할인 금액 (USD, KRW)
  - `887`: 제휴사 쿠폰 할인 금액 (USD, KRW)
  - `902`: 최종 결제 금액 (USD, KRW)
  - `1055`: 제휴사 포인트 사용 금액 (USD, KRW)
  - `1056`: 제휴사 쿠폰 할인 금액 (USD, KRW)
  - `1057`: 제휴사 포인트 사용 금액 (USD, KRW)
  - `1058`: 최종 결제 금액 (USD, KRW)
- `currency_cd` (char): 통화 코드 ("USD", "KRW")
- `amount` (decimal): 금액
- `pay_key` (int): 결제 키 (기본값: 0)

**실제 데이터 예시** (order_key=7578):

**주문 레벨 금액** (target_ckey=543):

```sql
amt_key: 1130730, target_ckey: 543, target_key: 7578, amt_ckey: 902, currency_cd: "USD", amount: 18.81, pay_key: 0
amt_key: 1130729, target_ckey: 543, target_key: 7578, amt_ckey: 902, currency_cd: "KRW", amount: 27620.00, pay_key: 4656
```

**주문상품 레벨 금액** (target_ckey=544, target_key=42813):

```sql
amt_key: 1130734, target_ckey: 544, target_key: 42813, amt_ckey: 868, currency_cd: "USD", amount: 19.00, pay_key: 0
amt_key: 1130733, target_ckey: 544, target_key: 42813, amt_ckey: 868, currency_cd: "KRW", amount: 27899.00, pay_key: 0
amt_key: 1130740, target_ckey: 544, target_key: 42813, amt_ckey: 870, currency_cd: "USD", amount: 19.00, pay_key: 0
amt_key: 1130739, target_ckey: 544, target_key: 42813, amt_ckey: 870, currency_cd: "KRW", amount: 27899.00, pay_key: 0
amt_key: 1130736, target_ckey: 544, target_key: 42813, amt_ckey: 872, currency_cd: "USD", amount: 18.81, pay_key: 0
amt_key: 1130735, target_ckey: 544, target_key: 42813, amt_ckey: 872, currency_cd: "KRW", amount: 27620.00, pay_key: 0
amt_key: 1130738, target_ckey: 544, target_key: 42813, amt_ckey: 869, currency_cd: "USD", amount: 0.00, pay_key: 0
amt_key: 1130737, target_ckey: 544, target_key: 42813, amt_ckey: 869, currency_cd: "KRW", amount: 0.00, pay_key: 0
amt_key: 1130742, target_ckey: 544, target_key: 42813, amt_ckey: 871, currency_cd: "USD", amount: 0.19, pay_key: 0
amt_key: 1130741, target_ckey: 544, target_key: 42813, amt_ckey: 871, currency_cd: "KRW", amount: 278.00, pay_key: 0
```

**중요**:

- 주문 레벨과 주문상품 레벨 모두 금액 정보 저장
- 각 금액 타입마다 USD와 KRW 두 가지 통화로 저장
- `target_ckey`와 `target_key`, `amt_ckey`, `currency_cd`의 조합이 유니크 제약조건

### 주문 생성 시 주의사항

1. **tb_order**: 

  - `order_key`는 자동 생성
  - `member_key`, `partner_key`, `member_lkey`, `passport_lkey` 등은 도메인 로직에서 설정
  - `exchange_rate_key`는 환율 정보에서 조회
  - `pay_state_lkey`, `departure_lkey`는 초기화 시 0 또는 적절한 값 설정

2. **tb_order_partner**:

  - `partner_order_cd`는 IF-803 응답의 `oflnSetlId` 사용
  - `api_link_lkey`는 `PartnerLinkContextHolder.getInbound().getLogKey()` 사용

3. **tb_order_product**:

  - 오프라인 상품은 `prod_key = 0`으로 저장
  - `same_prod_qty`와 `same_prod_seq`는 동일 상품의 여러 개를 구분
  - 각 주문상품마다 상태 로그 키들이 설정됨

4. **tb_order_amount**:

  - 주문 레벨 (`target_ckey=543`)과 주문상품 레벨 (`target_ckey=544`) 모두 저장
  - 각 금액 타입마다 USD와 KRW 두 가지 통화로 저장
  - `Order.initialize()`와 `OrderProduct.initialize()`에서 자동으로 생성됨

## 실제 주문 데이터 패턴 분석

### 1. 주문 상태 패턴

**초기 상태 주문** (`pay_state_lkey=0`, `departure_lkey=0`):

- 예시: `order_key=7579, 7576, 7574, 7569, 7566, 7565, 7564, 7563`
- 특징:
  - `member_lkey=0`, `passport_lkey=0` (초기화되지 않음)
  - `pay_ckey=0`, `pg_checkout_ckey=0` (결제 정보 없음)
  - `shop_key=0`, `last_state_lkey=0`, `order_state_lkey=0` (주문상품 초기 상태)
  - `prod_qty`는 설정되어 있으나 실제 주문상품 개수와 일치할 수 있음

**완료 상태 주문** (`pay_state_lkey>0`, `departure_lkey>0`):

- 예시: `order_key=7578, 7577, 7575, 7573, 7572, 7571, 7570`
- 특징:
  - `member_lkey>0`, `passport_lkey>0` (회원/여권 정보 설정됨)
  - `pay_ckey=473` (IMMEDIATE_PAYMENT), `pg_checkout_ckey=693` (PG 체크아웃)
  - `shop_key>0`, `last_state_lkey>0`, `order_state_lkey>0` (주문상품 상태 설정됨)

### 2. 동일 상품 여러 개 처리 패턴

**예시**: `order_key=7573` (prod_key=1378이 2개)

```sql
order_prod_key: 42805, prod_key: 1378, same_prod_qty: 2, same_prod_seq: 1
order_prod_key: 42806, prod_key: 1378, same_prod_qty: 2, same_prod_seq: 2
order_prod_key: 42807, prod_key: 973, same_prod_qty: 1, same_prod_seq: 1
```

**패턴**:

- 동일 `prod_key`의 여러 개는 각각 별도의 `order_prod_key`로 저장
- `same_prod_qty`: 동일 상품의 총 수량
- `same_prod_seq`: 동일 상품 내에서의 순번 (1부터 시작)
- 각각 독립적인 금액 정보를 가짐

### 3. 주문 금액 구조 상세 분석

**주문 레벨 금액** (`target_ckey=543`, `order_key=7578` 기준):

- 총 34개의 금액 레코드 (17개 금액 타입 × 2개 통화)
- 주요 금액 타입:
  - `885, 886, 887, 888, 889, 890, 891, 892`: 제휴사 할인 관련
  - `902`: 최종 결제 금액 (USD: 18.81, KRW: 27620.00)
  - `903`: 기타 금액
  - `1052, 1053, 1054, 1055, 1056, 1057, 1058`: 제휴사 포인트/쿠폰 관련

**주문상품 레벨 금액** (`target_ckey=544`, `order_prod_key=42812` 기준):

- 총 36개의 금액 레코드 (18개 금액 타입 × 2개 통화)
- 주요 금액 타입:
  - `868`: 정상가 (USD: 19.00, KRW: 27899.00)
  - `869`: 상품 이벤트 할인가 (USD: 0.00, KRW: 0.00)
  - `870`: 정상가 소계 (USD: 19.00, KRW: 27899.00)
  - `871`: 상품 이벤트 할인가 소계 (USD: 0.19, KRW: 278.00)
  - `872`: 멤버십 할인가 소계 (USD: 18.81, KRW: 27620.00)
  - `873, 874, 875`: 할인 금액 관련
  - `885, 886, 887, 888, 889, 890, 891, 892`: 제휴사 할인 관련
  - `902`: 최종 결제 금액 (USD: 18.81, KRW: 27620.00)
  - `903`: 기타 금액

### 4. 초기 주문 생성 시 필수 필드

**tb_order 초기 생성 시**:

- `order_key`: 자동 생성
- `member_key`: 필수 (회원 조회)
- `partner_key`: 필수 (IncheonDfs = 2)
- `member_lkey`: 초기에는 0 가능 (나중에 설정)
- `passport_lkey`: 초기에는 0 가능 (나중에 설정)
- `pay_ckey`: 초기에는 0 가능 (나중에 설정)
- `pg_checkout_ckey`: 초기에는 0 가능 (나중에 설정)
- `order_ch_ckey`: 필수 (채널 공통코드)
- `prod_qty`: 필수 (주문상품 개수)
- `exchange_rate_key`: 필수 (환율 키)
- `pay_state_lkey`: 초기에는 0 가능
- `departure_lkey`: 초기에는 0 가능

**tb_order_partner 초기 생성 시**:

- `order_partner_key`: 자동 생성
- `order_key`: 필수 (FK)
- `partner_key`: 필수 (IncheonDfs = 2)
- `partner_order_cd`: 필수 (IF-803의 `oflnSetlId`)
- `api_link_lkey`: 필수 (PartnerLinkLog의 logKey)
- `del_yn`: 기본값 "N"

**tb_order_product 초기 생성 시**:

- `order_prod_key`: 자동 생성
- `order_key`: 필수 (FK)
- `prod_key`: 필수 (오프라인 상품은 0)
- `option_key`: 기본값 0
- `same_prod_qty`: 필수 (동일 상품 수량)
- `same_prod_seq`: 필수 (동일 상품 순번, 1부터 시작)
- `shop_key`: 초기에는 0 가능 (나중에 설정)
- `receipt_key`: 기본값 0
- `exchange_rate_key`: 필수 (환율 키)
- `last_state_lkey`: 초기에는 0 가능
- `order_state_lkey`: 초기에는 0 가능
- `claim_state_lkey`: 기본값 0
- `refund_state_lkey`: 기본값 0
- `pay_state_lkey`: 기본값 0
- `delivery_state_lkey`: 기본값 0

**tb_order_amount 초기 생성 시**:

- `amt_key`: 자동 생성
- `target_ckey`: 필수 (543=ORDER, 544=ORDER_PRODUCT)
- `target_key`: 필수 (order_key 또는 order_prod_key)
- `amt_ckey`: 필수 (금액 타입 공통코드)
- `currency_cd`: 필수 ("USD" 또는 "KRW")
- `amount`: 필수 (금액)
- `pay_key`: 기본값 0

### 5. 주의사항

1. **초기 상태 주문**: `pay_state_lkey=0`, `departure_lkey=0`인 주문들이 많이 존재하므로, CorePos에서도 초기 생성 시 이 값들을 0으로 설정 가능

2. **동일 상품 처리**: 동일 상품이 여러 개인 경우, 각각 별도의 `order_prod_key`로 저장되며 `same_prod_qty`와 `same_prod_seq`로 구분

3. **금액 정보**: 주문 레벨과 주문상품 레벨 모두 많은 금액 타입이 저장되며, 각 금액 타입마다 USD와 KRW 두 가지 통화로 저장됨. 도메인 로직(`Order.initialize()`, `OrderProduct.initialize()`)에서 자동으로 생성되므로 CorePos에서는 직접 처리할 필요 없음

4. **shop_key**: 초기 생성 시 `shop_key=0`으로 저장 가능 (나중에 설정)

5. **상태 로그 키**: 초기 생성 시 `last_state_lkey=0`, `order_state_lkey=0`으로 저장 가능 (나중에 설정)

## 주문 생성 성공 확률 평가

### 전체 평가: **77-87%** (기존 로직 분석으로 금액 매핑 리스크 감소, +2% 조정)

### 성공 가능성 요소 (긍정적 요인)

1. **기존 검증된 로직 재사용** (확률 +30%)

  - `IncheonDfsOrderCommandService.initializeOrder()` 재사용
  - `IncheonDfsOrder.initializeOrder()` 재사용
  - `Order.initialize()` 재사용
  - 도메인 로직이 자동으로 많은 필드 처리 (금액 정보, 상태 로그 등)

2. **초기 상태 주문 패턴 확인** (확률 +20%)

  - 실제 데이터에서 초기 상태 주문들이 많은 필드를 0으로 설정 가능
  - `pay_state_lkey=0`, `departure_lkey=0`, `member_lkey=0`, `passport_lkey=0` 등 모두 0 가능
  - `shop_key=0`, `last_state_lkey=0`, `order_state_lkey=0` 등도 0 가능

3. **오프라인 상품 처리 전략** (확률 +15%)

  - 더미 `ProductPriceMembership` 추가로 `OrderCreationValidator` 검증 통과 가능
  - `StockAvailable.IN_STOCK` 설정으로 재고 필터링 통과 가능

4. **필수 필드 제공 가능** (확률 +10%)

  - `memberCode`, `airlineCode`, `flightNumber`, `departureDatetime` 등 필수 필드는 CorePos 요청에 포함
  - `partnerOrderCode`는 IF-803 응답의 `oflnSetlId` 사용

5. **금액 공식 문서 제공** (확률 +2%)

  - 금액 공식 문서가 명확하게 정의되어 있어 구현 가이드가 있음
  - IF-803 응답에 필요한 금액 정보가 모두 포함되어 있어 추가 조회 불필요

### 실패 가능성 요소 (부정적 요인)

1. **환율 정보 없음** (확률 -2%, 개선됨)

  - **리스크**: `IncheonDfsOrder.initializeOrder()` → `selectExchangeRate()` → `getExchangeRateFromCache()` 호출
  - `ExchangeRateCaches.getByDefaultCurrency()`에서 `ExchangeRateException` 발생 가능
  - **대응**: 환율 정보 처리 로직 구현

  1. 캐시에서 환율 정보 조회 (`ExchangeRateCaches.getByDefaultCurrency()`)
  2. 캐시에 없으면 `tb_exchange_rate` 테이블에서 `partnerKey=2`로 조회
  3. 그것도 없으면 `tb_exchange_rate` 테이블에서 `partnerKey=1`로 조회
  4. 조회한 환율 정보를 캐시에 추가 (`ExchangeRateCaches.put()`)

  - **구현**: `CorePosOrderCommandService`에 환율 조회 메서드 추가 필요
  - **참고**: `base_date`는 당일자로 무조건 미리 생성되므로, 조회 실패 가능성은 매우 낮음

2. **OrderCreationValidator 검증** (확률 -10%)

  - **리스크**: `validateProductDiscountAmount()`에서 `productPriceMemberships.getProductDiscountAmountByProductKey(productKey)` 호출
  - 오프라인 상품(`productKey=0`)에 대한 더미 데이터가 제대로 추가되지 않으면 `ProductPriceMembershipNotFoundException` 발생
  - **대응**: 더미 `ProductPriceMembership` 추가 로직 정확히 구현 필요

3. **StockAvailable 필터링** (확률 -5%)

  - **리스크**: `toOrderProductsWithStockAvailable()`에서 `.filter(OrderProduct::isStockAvailable)`로 필터링
  - 오프라인 상품의 `StockAvailable`이 제대로 설정되지 않으면 필터링됨
  - **대응**: 오프라인 상품은 `StockAvailable.IN_STOCK` 설정 필수

4. **IncheonDfsMemberAirlineTicket 필드 누락** (확률 -5%)

  - **리스크**: `toOrdererDepartureLog()`에서 `flightStatus` 파라미터 필요
  - `IncheonDfsMemberAirlineTicket.toOrdererDepartureLog()`는 `memberDepartureInfoNormalYn`을 `flightStatus`로 사용
  - CorePos 요청에 `memberDepartureInfoNormalYn` 정보 없음
  - **대응**: `UseYn.Y`를 기본값으로 사용 (이미 계획에 포함)

5. **OrdererDepartureLog 검증** (확률 -5%)

  - **리스크**: `OrderCreationValidator.validateOrdererDepartureLog()`에서 `isValidFlightStatus()` 체크
  - `flightStatus.isY()`가 false이면 `InvalidOrdererDepartureException` 발생
  - **대응**: `memberDepartureInfoNormalYn = UseYn.Y` 설정 필요 (이미 계획에 포함)

6. **환율 캐시 조회 실패** (확률 -1%, 개선됨)

  - **리스크**: `selectExchangeRate()`에서 `getExchangeRateFromCache()` 호출 시 환율 캐시에 없으면 예외 발생
  - **대응**: 환율 정보 처리 로직으로 해결 (캐시 → partnerKey=2 → partnerKey=1 순서로 조회)
  - **참고**: `base_date`는 당일자로 무조건 미리 생성되므로, 조회 실패 가능성은 매우 낮음

7. **금액 매핑 오류** (확률 -5%, 신규)

  - **리스크**: IF-803 응답의 금액 필드를 `IncheonDfsOrderProduct`의 금액 필드로 매핑 시 오류 발생 가능
  - **세부 리스크**:
  - `gdsNrmlPc` → `regularPriceSubtotal` 매핑 오류
  - `gdsTfbzGradSelPc` → `productMembershipDiscountedPriceSubtotal` 매핑 오류
  - `gdsArcpDcevPc` 또는 `gdsLastSetlPc` → `productPartnerDiscountedPriceSubtotal` 매핑 오류
  - `gdsLastSetlPc` → `orderTotalSubtotal` 매핑 오류
  - 수량 곱셈 누락 또는 오류
  - **대응**: 금액 공식 문서 참고하여 정확한 매핑 로직 구현
  - **참고**: 금액 공식 문서가 명확하게 정의되어 있어 구현 가이드가 있음

8. **금액 계산 공식 불일치** (확률 -1%, 개선됨)

  - **리스크**: 금액 공식 문서의 계산 공식과 실제 도메인 로직의 계산 공식이 불일치할 가능성
  - **세부 리스크**:
  - 할인 금액 계산 방식 불일치 (`PRODUCT_MEMBERSHIP_DISCOUNT_AMOUNT` = `REGULAR_PRICE` - `PRODUCT_MEMBERSHIP_DISCOUNTED_PRICE`)
  - 주문 레벨 금액 계산 불일치 (`ORDER_TOTAL` = 모든 상품의 `ORDER_AMOUNT` 합계)
  - 결제 레벨 금액 계산 불일치 (`PAYMENT_TOTAL` = `ORDER_TOTAL` - 각종 결제 할인)
  - **대응**: 
  - 기존 로직(`IncheonDfsOrderProduct.ofIncheonDfsOrderProductResponse()`) 확인 결과, 금액 계산 공식이 일치함
  - `ProductAmount.validateOrderAmount()` 검증으로 `orderAmountSubtotal` = `productPartnerDiscountedPriceSubtotal` 확인
  - `PaymentAmount.toOrderAmounts()`에서 결제 레벨 금액 계산 방식 확인
  - **참고**: 기존 로직과 금액 공식 문서가 일치하므로 리스크 낮음

9. **할인 금액 계산 오류** (확률 -2%, 신규)

  - **리스크**: 할인 금액은 할인 전 가격에서 할인 후 가격을 빼서 계산해야 하는데, IF-803 응답에는 할인 금액이 직접 제공되지 않을 수 있음
  - **세부 리스크**:
  - `PRODUCT_MEMBERSHIP_DISCOUNT_AMOUNT` 계산 오류
  - `PRODUCT_PARTNER_DISCOUNT_AMOUNT` 계산 오류
  - `PAYMENT_PARTNER_DISCOUNT_AMOUNT` 계산 오류
  - **대응**: IF-803 응답의 할인 금액 필드 확인 (`gdsArcpDcevAmt` 등) 또는 계산 로직 구현
  - **참고**: 금액 공식 문서에 할인 금액 계산 방식이 명시되어 있음

### 주요 리스크 시나리오

#### 시나리오 1: 환율 정보 없음으로 인한 실패 (확률: 2%, 개선됨)

- **원인**: `IncheonDfsOrder.initializeOrder()` → `selectExchangeRate()` → `getExchangeRateFromCache()` → `ExchangeRateCaches.getByDefaultCurrency()`에서 `ExchangeRateException` 발생
- **대응**: 환율 정보 처리 로직 구현

  1. 캐시에서 환율 정보 조회
  2. 캐시에 없으면 `tb_exchange_rate` 테이블에서 `partnerKey=2`로 조회
  3. 그것도 없으면 `tb_exchange_rate` 테이블에서 `partnerKey=1`로 조회
  4. 조회한 환율 정보를 캐시에 추가

- **참고**: `base_date`는 당일자로 무조건 미리 생성되므로, 조회 실패 가능성은 매우 낮음

#### 시나리오 2: 오프라인 상품 검증 실패 (확률: 10%)

- **원인**: 더미 `ProductPriceMembership` 추가 로직 오류로 `ProductPriceMembershipNotFoundException` 발생
- **대응**: 오프라인 상품에 대한 더미 데이터 추가 로직 정확히 구현

#### 시나리오 3: 재고 필터링으로 인한 실패 (확률: 5%)

- **원인**: 오프라인 상품의 `StockAvailable`이 제대로 설정되지 않아 필터링됨
- **대응**: 오프라인 상품은 `StockAvailable.IN_STOCK` 설정 필수

#### 시나리오 4: 금액 매핑 오류로 인한 실패 (확률: 3%, 개선됨)

- **원인**: IF-803 응답의 금액 필드를 `IncheonDfsOrderProduct`의 금액 필드로 매핑 시 오류 발생
- **세부 원인**:
  - 필드명 불일치 (`gdsNrmlPc` vs `regularPriceSubtotal`)
  - 수량 곱셈 누락 또는 오류
  - 환율 적용 오류 (USD → KRW 변환)
  - `gdsLastSetlPc`와 `gdsArcpDcevPc` 불일치
  - `productPartnerDiscountAmountSubtotal` 계산 오류
- **대응**: 
  - 기존 로직(`IncheonDfsOrderProduct.ofIncheonDfsOrderProductResponse()`) 참고하여 정확한 매핑 로직 구현
  - `ProductAmount.validateOrderAmount()` 검증 통과 확인
- **참고**: 기존 로직이 명확하게 정의되어 있어 구현 가이드가 있음

#### 시나리오 5: 금액 계산 공식 불일치로 인한 실패 (확률: 1%, 개선됨)

- **원인**: 금액 공식 문서의 계산 공식과 실제 도메인 로직의 계산 공식이 불일치
- **세부 원인**:
  - 할인 금액 계산 방식 불일치
  - 주문 레벨 금액 계산 불일치
  - 결제 레벨 금액 계산 불일치
- **대응**: 
  - 기존 로직 확인 결과, 금액 계산 공식이 일치함
  - `ProductAmount.validateOrderAmount()` 검증으로 `orderAmountSubtotal` = `productPartnerDiscountedPriceSubtotal` 확인
- **참고**: 기존 로직과 금액 공식 문서가 일치하므로 리스크 낮음

### 성공 확률 세부 평가

| 시나리오 | 성공 확률 | 실패 확률 | 주요 리스크 |

|---------|---------|---------|-----------|

| 온라인 상품만 있는 경우 | 90-95% | 5-10% | 금액 매핑 오류 (기존 로직 참고 가능) |

| 오프라인 상품만 있는 경우 | 67-72% | 28-33% | 더미 데이터 추가, 재고 필터링, 금액 매핑 오류 |

| 온라인/오프라인 혼합 | 72-77% | 23-28% | 오프라인 상품 처리, 금액 매핑 오류 |

| 망취소(02) 상태 | 100% | 0% | 조기 리턴으로 처리 |

### 최종 평가

**전체 주문 생성 성공 확률: 77-87%** (기존 로직 분석으로 금액 매핑 리스크 감소, +2% 조정)

**주요 성공 요인**:

1. 기존 검증된 도메인 로직 재사용
2. 초기 상태 주문 패턴 확인 (많은 필드가 0으로 설정 가능)
3. 오프라인 상품 처리 전략 수립

**주요 실패 리스크**:

1. 환율 정보 없음으로 인한 예외 발생 (5%, 개선됨 - 환율 조회 로직으로 해결)
2. 오프라인 상품 검증 실패 (10%)
3. 재고 필터링 (5%)

**개선 권장사항**:

1. ~~환율 정보가 없을 때의 처리 로직 명확히 정의~~ (완료: 캐시 → partnerKey=2 → partnerKey=1 순서로 조회)
2. **금액 매핑 로직 정확히 구현** (기존 로직 `IncheonDfsOrderProduct.ofIncheonDfsOrderProductResponse()` 참고)
3. ~~금액 계산 공식 검증~~ (완료: 기존 로직과 금액 공식 문서 일치 확인)
4. 오프라인 상품 더미 데이터 추가 로직 정확히 구현
5. StockAvailable 설정 로직 정확히 구현
6. 테스트 시나리오별로 단계별 검증 (특히 금액 계산 검증)
7. **`gdsLastSetlPc`와 `gdsArcpDcevPc` 일치 여부 확인** (신규: `ProductAmount.validateOrderAmount()` 검증 통과를 위해)

## 오프라인 상품 관련 주문 성공 확률 개선 방안

### 현재 상황 분석

**오프라인 상품만 있는 경우 성공 확률: 67-72%** (실패 확률: 28-33%)

**주요 실패 리스크**:

1. **OrderCreationValidator 검증 실패** (확률 -10%)

  - 더미 `ProductPriceMembership` 추가 로직 오류로 `ProductPriceMembershipNotFoundException` 발생
  - `OrderCreationValidator.validateProductDiscountAmount()`에서 `productKey=0`도 검증함

2. **StockAvailable 필터링** (확률 -5%)

  - 오프라인 상품의 `StockAvailable`이 제대로 설정되지 않아 필터링됨

3. **금액 매핑 오류** (확률 -3%)

  - IF-803 응답의 금액 필드 매핑 오류

4. **기타 리스크** (확률 -10%)

  - 환율 정보 조회 실패, 기타 예외 상황

### 확률 개선 방안

#### 방안 1: 더미 ProductPriceMembership 추가 로직 강화 (추천, 확률 +5-8%)

**현재 문제점**:

- 더미 데이터 추가 로직이 복잡하고 오류 발생 가능성 높음
- IF-803 응답의 `oflnGdsYn` 필드와 `tfbzSku` 매칭 로직 필요
- `ProductPriceMembership.of()` 파라미터가 많아 실수 가능

**개선 방안**:

1. **더미 데이터 추가 전 검증 로직 추가**
   ```java
   // 오프라인 상품별로 IF-803 응답에서 가격 정보 찾기
   for (IncheonDfsOrderProduct orderProduct : offlineProducts) {
       String coreProductCode = orderProduct.getCoreProductCode();
       IncheonDfsResponse803.ProductDiscountUseInfo productInfo = responseData.getGdsDsctUseInfos().stream()
           .filter(info -> info.getTfbzSku().equals(coreProductCode))
           .findFirst()
           .orElseThrow(() -> new IllegalStateException("Product info not found for offline product: " + coreProductCode));
       
       // 필수 필드 검증
       if (productInfo.getGdsNrmlPc() == null || productInfo.getGdsTfbzGradSelPc() == null) {
           throw new IllegalStateException("Required price fields missing for offline product: " + coreProductCode);
       }
   }
   ```

2. **더미 데이터 생성 헬퍼 메서드 분리**
   ```java
   private ProductPriceMembership createOfflineProductDummyMembership(
       IncheonDfsResponse803.ProductDiscountUseInfo productInfo,
       String coreProductCode,
       CustomExchangeRate exchangeRate
   ) {
       // 모든 필수 필드 검증 후 생성
       return ProductPriceMembership.of(
           0L, LocalDate.now(), Product.initialize(0, coreProductCode),
           ProductOption.empty(), 1, 0, "Y",
           productInfo.getGdsNrmlPc(),
           BigDecimal.ZERO,
           productInfo.getGdsTfbzGradSelPc(),
           "N", null, exchangeRate
       );
   }
   ```

3. **단위 테스트 추가**

  - 오프라인 상품만 있는 경우
  - 온라인/오프라인 혼합
  - IF-803 응답 필드 누락 시나리오

**예상 효과**: 실패 확률 10% → 2-5% (확률 +5-8%)

#### 방안 2: StockAvailable 설정 로직 강화 (추천, 확률 +3-5%)

**현재 문제점**:

- `StockAvailable.IN_STOCK` 설정이 누락될 가능성
- 오프라인 상품 필터링 시나리오 미검증

**개선 방안**:

1. **명시적 StockAvailable 설정**
   ```java
   // 오프라인 상품은 무조건 IN_STOCK
   StockAvailable stockAvailable = orderProduct.getProductKey() == 0 
       ? StockAvailable.IN_STOCK 
       : stockAvailableService.getStockAvailable(...);
   ```

2. **검증 로직 추가**
   ```java
   // 주문 생성 전 오프라인 상품의 StockAvailable 검증
   offlineProducts.forEach(product -> {
       if (product.getStockAvailable() != StockAvailable.IN_STOCK) {
           throw new IllegalStateException("Offline product must have IN_STOCK: " + product.getCoreProductCode());
       }
   });
   ```


**예상 효과**: 실패 확률 5% → 0-2% (확률 +3-5%)

#### 방안 3: 테이블/공통코드 추가 (장기 개선, 확률 +10-15%)

**현재 문제점**:

- `productKey=0`으로만 오프라인 상품을 구분하므로 명시성이 부족
- 검증 로직에서 오프라인 상품 예외 처리가 어려움 (기존 로직 수정 불가)

**개선 방안**:

1. **tb_order_product 테이블에 오프라인 상품 구분 컬럼 추가**
   ```sql
   ALTER TABLE tb_order_product 
   ADD COLUMN offline_yn CHAR(1) DEFAULT 'N' COMMENT '오프라인 상품 여부 (Y: 오프라인, N: 온라인)';
   
   -- 기존 데이터 마이그레이션
   UPDATE tb_order_product SET offline_yn = 'Y' WHERE prod_key = 0;
   ```


**장점**:

  - 오프라인 상품을 명시적으로 구분 가능
  - 쿼리 성능 향상 (인덱스 추가 가능)
  - 향후 검증 로직 개선 시 활용 가능

**단점**:

  - 테이블 스키마 변경 필요
  - 기존 데이터 마이그레이션 필요
  - 도메인 로직 수정 필요 (하지만 기존 로직 수정 불가 제약)

2. **공통코드에 오프라인 상품 타입 추가**

**공통코드 구조**:

  - `PRODUCT` (code_key=51, depth=1, upper_key=0): 최상위 레벨
  - `PRODUCT_TYPE` (depth=2, upper_key=51): PRODUCT의 직접 하위 레벨
  - `ONLINE_PRODUCT` (depth=3, upper_key=PRODUCT_TYPE의 code_key): PRODUCT_TYPE의 하위
  - `OFFLINE_PRODUCT` (depth=3, upper_key=PRODUCT_TYPE의 code_key): PRODUCT_TYPE의 하위

**추가 SQL**:

   ```sql
   -- 1. PRODUCT_TYPE 추가 (depth=2, PRODUCT의 하위)
   INSERT INTO tb_common_code (code_key, code_id, code_desc, upper_key, depth, disp_seq, use_yn)
   VALUES ([새로운 code_key], 'PRODUCT_TYPE', '상품 타입', 51, 2, [다음 disp_seq], 'Y');
   
   -- 2. ONLINE_PRODUCT 추가 (depth=3, PRODUCT_TYPE의 하위)
   INSERT INTO tb_common_code (code_key, code_id, code_desc, upper_key, depth, disp_seq, use_yn)
   VALUES ([새로운 code_key], 'ONLINE_PRODUCT', '온라인 상품', [PRODUCT_TYPE의 code_key], 3, 1, 'Y');
   
   -- 3. OFFLINE_PRODUCT 추가 (depth=3, PRODUCT_TYPE의 하위)
   INSERT INTO tb_common_code (code_key, code_id, code_desc, upper_key, depth, disp_seq, use_yn)
   VALUES ([새로운 code_key], 'OFFLINE_PRODUCT', '오프라인 상품', [PRODUCT_TYPE의 code_key], 3, 2, 'Y');
   ```

**공통코드 계층 구조**:

   ```
   PRODUCT (depth=1, code_key=51)
   └── PRODUCT_TYPE (depth=2, upper_key=51)
       ├── ONLINE_PRODUCT (depth=3)
       └── OFFLINE_PRODUCT (depth=3)
   ```

**장점**:

  - 공통코드로 오프라인 상품 타입 관리 가능
  - 향후 확장성 (예: 하이브리드 상품 타입 추가)

**단점**:

  - 공통코드 추가 및 관리 필요
  - 도메인 로직 수정 필요 (하지만 기존 로직 수정 불가 제약)

**예상 효과**: 실패 확률 28-33% → 13-18% (확률 +10-15%)

**참고**: `tb_product_price_membership` 테이블에는 오프라인 상품이 저장되지 않으므로, 해당 테이블에 오프라인 상품 플래그를 추가할 필요 없음

**주의사항**:

- **기존 로직 수정 불가 제약**으로 인해, 테이블/공통코드 추가만으로는 검증 로직 개선이 어려움
- 테이블/공통코드 추가는 **장기 개선 방안**이며, **단기적으로는 더미 데이터 추가 로직 강화가 더 효과적**

#### 방안 4: 검증 로직 예외 처리 (불가능, 기존 로직 수정 불가)

**현재 문제점**:

- `OrderCreationValidator.validateProductDiscountAmount()`에서 `productKey=0`도 검증함
- 기존 로직 수정 불가 제약으로 인해 오프라인 상품 예외 처리 불가능

**대안**:

- 더미 `ProductPriceMembership` 추가로 검증 통과 (현재 계획)

#### 방안 5: 단계별 검증 및 로깅 강화 (추천, 확률 +2-3%)

**개선 방안**:

1. **각 단계별 검증 로직 추가**
   ```java
   // 1. 오프라인 상품 식별 검증
   List<IncheonDfsOrderProduct> offlineProducts = incheonDfsOrder.getOrderProducts().stream()
       .filter(p -> p.getProductKey() == 0)
       .toList();
   log.debug("Offline products count: {}", offlineProducts.size());
   
   // 2. IF-803 응답 매칭 검증
   for (IncheonDfsOrderProduct product : offlineProducts) {
       boolean matched = responseData.getGdsDsctUseInfos().stream()
           .anyMatch(info -> info.getTfbzSku().equals(product.getCoreProductCode()));
       if (!matched) {
           throw new IllegalStateException("Product info not found: " + product.getCoreProductCode());
       }
   }
   
   // 3. 더미 데이터 추가 후 검증
   ProductPriceMemberships enrichedMemberships = addOfflineProductDummyMemberships(...);
   for (IncheonDfsOrderProduct product : offlineProducts) {
       try {
           enrichedMemberships.getProductDiscountAmountByProductKey(0);
           log.debug("Dummy membership added successfully for product: {}", product.getCoreProductCode());
       } catch (ProductPriceMembershipNotFoundException e) {
           throw new IllegalStateException("Failed to add dummy membership", e);
       }
   }
   ```

2. **에러 메시지 개선**

  - 오프라인 상품 관련 에러 발생 시 명확한 메시지 제공
  - IF-803 응답 필드 누락 시 구체적인 필드명 표시

**예상 효과**: 실패 확률 28-33% → 25-30% (확률 +2-3%)

### 최종 권장사항

**단기 개선 (즉시 적용 가능, 확률 +10-16%)**:

1. ✅ **더미 ProductPriceMembership 추가 로직 강화** (방안 1, 확률 +5-8%)
2. ✅ **StockAvailable 설정 로직 강화** (방안 2, 확률 +3-5%)
3. ✅ **단계별 검증 및 로깅 강화** (방안 5, 확률 +2-3%)

## 단기 개선 방안 상세 구현 계획

### 1. 더미 ProductPriceMembership 추가 로직 강화

#### 1.1 구현 위치

- **파일**: `external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/service/CorePosOrderCommandService.java`
- **메서드**: `addOfflineProductDummyMemberships()` (private 메서드)

#### 1.2 구현 단계

**Step 1: 오프라인 상품 식별 및 검증**

```java
private void validateOfflineProducts(
    IncheonDfsOrder incheonDfsOrder,
    IncheonDfsResponse803 responseData
) {
    List<IncheonDfsOrderProduct> offlineProducts = incheonDfsOrder.getOrderProducts().stream()
        .filter(p -> p.getProductKey() == 0)
        .toList();
    
    log.debug("Offline products count: {}", offlineProducts.size());
    
    if (offlineProducts.isEmpty()) {
        return; // 오프라인 상품이 없으면 검증 불필요
    }
    
    // IF-803 응답의 상품 정보와 매칭 검증
    for (IncheonDfsOrderProduct orderProduct : offlineProducts) {
        String coreProductCode = orderProduct.getCoreProductCode();
        
        IncheonDfsResponse803.ProductDiscountUseInfo productInfo = responseData.getGdsDsctUseInfos().stream()
            .filter(info -> info.getTfbzSku().equals(coreProductCode))
            .findFirst()
            .orElseThrow(() -> {
                log.error("Product info not found for offline product. coreProductCode: {}, available SKUs: {}", 
                    coreProductCode,
                    responseData.getGdsDsctUseInfos().stream()
                        .map(IncheonDfsResponse803.ProductDiscountUseInfo::getTfbzSku)
                        .toList());
                return new IllegalStateException(
                    String.format("Product info not found for offline product: %s", coreProductCode));
            });
        
        // 필수 필드 검증
        if (productInfo.getGdsNrmlPc() == null) {
            throw new IllegalStateException(
                String.format("gdsNrmlPc is null for offline product: %s", coreProductCode));
        }
        if (productInfo.getGdsTfbzGradSelPc() == null) {
            throw new IllegalStateException(
                String.format("gdsTfbzGradSelPc is null for offline product: %s", coreProductCode));
        }
        
        // 오프라인 상품 여부 확인 (oflnGdsYn == "Y")
        // 참고: IF-803 응답에는 oflnGdsYn 필드가 없을 수 있으므로, productKey=0으로만 판단
        log.debug("Validated offline product: coreProductCode={}, gdsNrmlPc={}, gdsTfbzGradSelPc={}", 
            coreProductCode, productInfo.getGdsNrmlPc(), productInfo.getGdsTfbzGradSelPc());
    }
}
```

**Step 2: 더미 ProductPriceMembership 생성 헬퍼 메서드**

```java
/**
 * 오프라인 상품에 대한 더미 ProductPriceMembership 생성
 * 
 * @param productInfo IF-803 응답의 상품 할인 정보
 * @param coreProductCode Core 상품 코드
 * @param exchangeRate 환율 정보
 * @return 더미 ProductPriceMembership
 */
private ProductPriceMembership createOfflineProductDummyMembership(
    IncheonDfsResponse803.ProductDiscountUseInfo productInfo,
    String coreProductCode,
    CustomExchangeRate exchangeRate
) {
    // 필수 필드 재검증 (방어적 프로그래밍)
    if (productInfo.getGdsNrmlPc() == null) {
        throw new IllegalArgumentException("gdsNrmlPc is required for offline product: " + coreProductCode);
    }
    if (productInfo.getGdsTfbzGradSelPc() == null) {
        throw new IllegalArgumentException("gdsTfbzGradSelPc is required for offline product: " + coreProductCode);
    }
    
    // ProductPriceMembership.of() 파라미터:
    // - priceKey: 0L (더미 데이터이므로 0)
    // - baseDate: LocalDate.now() (당일자)
    // - product: Product.initialize(0, coreProductCode) (productKey=0, 오프라인 상품)
    // - productOption: ProductOption.empty() (옵션 없음)
    // - membershipKey: 1 (기본 멤버십, 실제로는 사용되지 않음)
    // - couponKey: 0 (쿠폰 없음)
    // - applyPriceYn: "Y" (가격 적용 여부)
    // - usdRegularPrice: productInfo.getGdsNrmlPc() (정상가)
    // - usdProductEventDiscountedPrice: BigDecimal.ZERO (행사 할인 없음)
    // - usdProductMembershipDiscountedPrice: productInfo.getGdsTfbzGradSelPc() (멤버십 할인가)
    // - couponCancelYn: "N" (쿠폰 취소 없음)
    // - couponCanceledDatetime: null (쿠폰 취소 일시 없음)
    // - exchangeRate: exchangeRate (환율 정보)
    
    ProductPriceMembership dummyMembership = ProductPriceMembership.of(
        0L,                                    // priceKey
        LocalDate.now(),                       // baseDate
        Product.initialize(0, coreProductCode), // product (productKey=0)
        ProductOption.empty(),                 // productOption
        1,                                     // membershipKey (기본값)
        0,                                     // couponKey
        "Y",                                   // applyPriceYn
        productInfo.getGdsNrmlPc(),             // usdRegularPrice
        BigDecimal.ZERO,                       // usdProductEventDiscountedPrice (행사 할인 없음)
        productInfo.getGdsTfbzGradSelPc(),     // usdProductMembershipDiscountedPrice
        "N",                                   // couponCancelYn
        null,                                  // couponCanceledDatetime
        exchangeRate                           // exchangeRate
    );
    
    log.debug("Created dummy ProductPriceMembership for offline product: coreProductCode={}, regularPrice={}, membershipPrice={}", 
        coreProductCode, productInfo.getGdsNrmlPc(), productInfo.getGdsTfbzGradSelPc());
    
    return dummyMembership;
}
```

**Step 3: 더미 데이터 추가 메서드 개선**

```java
/**
 * 오프라인 상품에 대한 더미 ProductPriceMembership 추가
 * 
 * @param productPriceMemberships 기존 ProductPriceMemberships (온라인 상품만 포함)
 * @param incheonDfsOrder IncheonDfsOrder (오프라인 상품 포함)
 * @param responseData IF-803 응답 데이터
 * @param exchangeRate 환율 정보
 * @return 더미 데이터가 추가된 ProductPriceMemberships
 */
private ProductPriceMemberships addOfflineProductDummyMemberships(
    ProductPriceMemberships productPriceMemberships,
    IncheonDfsOrder incheonDfsOrder,
    IncheonDfsResponse803 responseData,
    CustomExchangeRate exchangeRate
) {
    List<ProductPriceMembership> memberships = new ArrayList<>(productPriceMemberships.getValues());
    
    // 오프라인 상품(productKey=0)에 대한 더미 데이터 추가
    List<IncheonDfsOrderProduct> offlineProducts = incheonDfsOrder.getOrderProducts().stream()
        .filter(p -> p.getProductKey() == 0)
        .toList();
    
    if (offlineProducts.isEmpty()) {
        log.debug("No offline products found, returning original ProductPriceMemberships");
        return productPriceMemberships;
    }
    
    log.debug("Adding dummy ProductPriceMembership for {} offline products", offlineProducts.size());
    
    for (IncheonDfsOrderProduct orderProduct : offlineProducts) {
        String coreProductCode = orderProduct.getCoreProductCode();
        
        // IF-803 응답에서 해당 상품의 가격 정보 찾기
        IncheonDfsResponse803.ProductDiscountUseInfo productInfo = responseData.getGdsDsctUseInfos().stream()
            .filter(info -> info.getTfbzSku().equals(coreProductCode))
            .findFirst()
            .orElseThrow(() -> {
                log.error("Product info not found for offline product. coreProductCode: {}", coreProductCode);
                return new IllegalStateException(
                    String.format("Product info not found for offline product: %s", coreProductCode));
            });
        
        // 더미 ProductPriceMembership 생성 및 추가
        ProductPriceMembership dummyMembership = createOfflineProductDummyMembership(
            productInfo, coreProductCode, exchangeRate);
        memberships.add(dummyMembership);
        
        log.debug("Added dummy ProductPriceMembership for offline product: coreProductCode={}", coreProductCode);
    }
    
    ProductPriceMemberships enrichedMemberships = new ProductPriceMemberships(memberships);
    
    // 검증: 오프라인 상품에 대한 더미 데이터가 제대로 추가되었는지 확인
    for (IncheonDfsOrderProduct orderProduct : offlineProducts) {
        try {
            enrichedMemberships.getProductDiscountAmountByProductKey(0);
            log.debug("Verified dummy membership for offline product: coreProductCode={}", 
                orderProduct.getCoreProductCode());
        } catch (ProductPriceMembershipNotFoundException e) {
            log.error("Failed to verify dummy membership for offline product: coreProductCode={}", 
                orderProduct.getCoreProductCode(), e);
            throw new IllegalStateException(
                String.format("Failed to add dummy membership for offline product: %s", 
                    orderProduct.getCoreProductCode()), e);
        }
    }
    
    log.info("Successfully added {} dummy ProductPriceMembership(s) for offline products", offlineProducts.size());
    
    return enrichedMemberships;
}
```

**Step 4: applyDiscountBenefit 메서드에 통합**

```java
public CorePosApplyDiscountBenefitResponse applyDiscountBenefit(CorePosApplyDiscountBenefitRequest request) {
    // ... 기존 코드 ...
    
    // IF-803 API 호출
    IncheonDfsCommonResponse<IncheonDfsResponse803> response = incheonDfsClient.useAirstarCouponPoint(if803Request);
    IncheonDfsResponse803 responseData = response.getData();
    
    // 환율 정보 조회
    CustomExchangeRate exchangeRate = getExchangeRate(LocalDate.now());
    
    // 망취소 상태 체크 (02인 경우 주문 생성하지 않음)
    if ("02".equals(request.getOrderStatus())) {
        log.warn("Network cancellation status (02) detected. Skipping order creation. partnerOrderCode: {}", 
            responseData.getOflnSetlId());
        return CorePosApplyDiscountBenefitResponse.of(responseData);
    }
    
    // IncheonDfsOrder 생성
    IncheonDfsOrder incheonDfsOrder = createIncheonDfsOrder(request, responseData, exchangeRate);
    
    // 오프라인 상품 검증 (더미 데이터 추가 전)
    validateOfflineProducts(incheonDfsOrder, responseData);
    
    // ProductPriceMemberships 조회 (온라인 상품만)
    ProductPriceMemberships productPriceMemberships = getProductPriceMemberships(incheonDfsOrder);
    
    // 오프라인 상품 더미 데이터 추가
    ProductPriceMemberships enrichedMemberships = addOfflineProductDummyMemberships(
        productPriceMemberships, incheonDfsOrder, responseData, exchangeRate);
    
    // 주문 생성 또는 업데이트
    int partnerKey = IncheonDfsPartnerService.getIncheonDfsPartnerKey();
    String partnerOrderCode = responseData.getOflnSetlId();
    
    orderIntegrationService.getOrderPartnerByPartner(partnerKey, partnerOrderCode)
        .ifPresentOrElse(
            orderPartner -> updateOrder(orderPartner, incheonDfsOrder, enrichedMemberships),
            () -> incheonDfsOrderCommandService.initializeOrder(incheonDfsOrder, enrichedMemberships)
        );
    
    return CorePosApplyDiscountBenefitResponse.of(responseData);
}
```

#### 1.3 검증 체크리스트

- [ ] 오프라인 상품 식별 로직 (`productKey == 0`)
- [ ] IF-803 응답 매칭 검증 (`tfbzSku` 일치 확인)
- [ ] 필수 필드 검증 (`gdsNrmlPc`, `gdsTfbzGradSelPc` null 체크)
- [ ] 더미 데이터 생성 검증 (모든 파라미터 정확성)
- [ ] 더미 데이터 추가 후 검증 (`getProductDiscountAmountByProductKey(0)` 호출 성공)
- [ ] 에러 메시지 명확성 (필드명, 상품 코드 포함)

#### 1.4 테스트 시나리오

1. **오프라인 상품만 있는 경우**

  - IF-803 응답에 오프라인 상품 정보만 포함
  - 더미 데이터가 정상적으로 추가되는지 확인

2. **온라인/오프라인 혼합**

  - 온라인 상품은 정상 조회, 오프라인 상품은 더미 데이터 추가
  - 두 타입 모두 정상 처리되는지 확인

3. **IF-803 응답 필드 누락**

  - `gdsNrmlPc` 또는 `gdsTfbzGradSelPc`가 null인 경우
  - 명확한 에러 메시지와 함께 예외 발생 확인

4. **IF-803 응답 매칭 실패**

  - `tfbzSku`가 일치하지 않는 경우
  - 명확한 에러 메시지와 함께 예외 발생 확인

### 2. StockAvailable 설정 로직 강화

#### 2.1 구현 위치

- **파일**: `external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/service/CorePosOrderCommandService.java`
- **메서드**: `createIncheonDfsOrderProduct()` (private 메서드)

#### 2.2 구현 단계

**Step 1: IncheonDfsOrderProduct 생성 시 StockAvailable 설정**

```java
/**
 * IF-803 응답의 ProductDiscountUseInfo를 IncheonDfsOrderProduct로 변환
 * 
 * @param productInfo IF-803 응답의 상품 할인 정보
 * @param exchangeRate 환율 정보
 * @param productKey 상품 키 (온라인 상품: 조회한 값, 오프라인 상품: 0)
 * @param quantity 수량
 * @return IncheonDfsOrderProduct
 */
private IncheonDfsOrderProduct createIncheonDfsOrderProduct(
    IncheonDfsResponse803.ProductDiscountUseInfo productInfo,
    CustomExchangeRate exchangeRate,
    int productKey,
    int quantity
) {
    // 금액 매핑 (기존 로직 참고)
    MultiCurrencyAmounts regularPriceSubtotal = MultiCurrencyAmounts.of(
        exchangeRate,
        CurrencyAmount.of(CurrencyType.USD, productInfo.getGdsNrmlPc().multiply(BigDecimal.valueOf(quantity))),
        CurrencyAmount.of(CurrencyType.KRW, exchangeRate.apply(productInfo.getGdsNrmlPc().multiply(BigDecimal.valueOf(quantity))))
    );
    
    MultiCurrencyAmounts productMembershipDiscountedPriceSubtotal = MultiCurrencyAmounts.of(
        exchangeRate,
        CurrencyAmount.of(CurrencyType.USD, productInfo.getGdsTfbzGradSelPc().multiply(BigDecimal.valueOf(quantity))),
        CurrencyAmount.of(CurrencyType.KRW, exchangeRate.apply(productInfo.getGdsTfbzGradSelPc().multiply(BigDecimal.valueOf(quantity))))
    );
    
    BigDecimal partnerDiscountedPrice = productInfo.getGdsArcpDcevPc() != null
        ? productInfo.getGdsArcpDcevPc()
        : productInfo.getGdsLastSetlPc();
    MultiCurrencyAmounts productPartnerDiscountedPriceSubtotal = MultiCurrencyAmounts.of(
        exchangeRate,
        CurrencyAmount.of(CurrencyType.USD, partnerDiscountedPrice.multiply(BigDecimal.valueOf(quantity))),
        CurrencyAmount.of(CurrencyType.KRW, exchangeRate.apply(partnerDiscountedPrice.multiply(BigDecimal.valueOf(quantity))))
    );
    
    MultiCurrencyAmounts productPartnerDiscountAmountSubtotal =
        productMembershipDiscountedPriceSubtotal.subtract(productPartnerDiscountedPriceSubtotal);
    MultiCurrencyAmounts orderAmountSubtotal = productPartnerDiscountedPriceSubtotal;
    
    // StockAvailable 설정: 오프라인 상품(productKey=0)은 무조건 IN_STOCK
    StockAvailable stockAvailable = (productKey == 0) 
        ? StockAvailable.IN_STOCK 
        : StockAvailable.NONE; // 온라인 상품은 나중에 assignStockAvailable()로 설정
    
    IncheonDfsOrderProduct orderProduct = new IncheonDfsOrderProduct(
        productKey,
        productInfo.getTfbzSku(),
        quantity,
        0, // sameProductSequence (나중에 설정)
        regularPriceSubtotal,
        MultiCurrencyAmounts.empty(), // productEventDiscountAmountSubtotal
        MultiCurrencyAmounts.empty(), // productEventDiscountedPriceSubtotal
        MultiCurrencyAmounts.empty(), // productMembershipDiscountAmountSubtotal
        productMembershipDiscountedPriceSubtotal,
        productPartnerDiscountAmountSubtotal,
        productPartnerDiscountedPriceSubtotal,
        orderAmountSubtotal
    );
    
    // StockAvailable 할당
    orderProduct.assignStockAvailable(stockAvailable);
    
    log.debug("Created IncheonDfsOrderProduct: productKey={}, coreProductCode={}, stockAvailable={}", 
        productKey, productInfo.getTfbzSku(), stockAvailable);
    
    return orderProduct;
}
```

**Step 2: 주문 생성 전 StockAvailable 검증**

```java
/**
 * 오프라인 상품의 StockAvailable 검증
 * 
 * @param incheonDfsOrder IncheonDfsOrder
 */
private void validateOfflineProductStockAvailable(IncheonDfsOrder incheonDfsOrder) {
    List<IncheonDfsOrderProduct> offlineProducts = incheonDfsOrder.getOrderProducts().stream()
        .filter(p -> p.getProductKey() == 0)
        .toList();
    
    if (offlineProducts.isEmpty()) {
        return; // 오프라인 상품이 없으면 검증 불필요
    }
    
    for (IncheonDfsOrderProduct product : offlineProducts) {
        if (product.getStockAvailable() != StockAvailable.IN_STOCK) {
            log.error("Offline product must have IN_STOCK. coreProductCode: {}, stockAvailable: {}", 
                product.getCoreProductCode(), product.getStockAvailable());
            throw new IllegalStateException(
                String.format("Offline product must have IN_STOCK: coreProductCode=%s, stockAvailable=%s", 
                    product.getCoreProductCode(), product.getStockAvailable()));
        }
    }
    
    log.debug("Validated {} offline product(s) have IN_STOCK", offlineProducts.size());
}
```

**Step 3: applyDiscountBenefit 메서드에 통합**

```java
public CorePosApplyDiscountBenefitResponse applyDiscountBenefit(CorePosApplyDiscountBenefitRequest request) {
    // ... 기존 코드 ...
    
    // IncheonDfsOrder 생성
    IncheonDfsOrder incheonDfsOrder = createIncheonDfsOrder(request, responseData, exchangeRate);
    
    // 오프라인 상품 StockAvailable 검증
    validateOfflineProductStockAvailable(incheonDfsOrder);
    
    // ... 나머지 코드 ...
}
```

#### 2.3 검증 체크리스트

- [ ] 오프라인 상품 생성 시 `StockAvailable.IN_STOCK` 설정
- [ ] 온라인 상품은 `StockAvailable.NONE`으로 초기화 (나중에 설정)
- [ ] 주문 생성 전 오프라인 상품 StockAvailable 검증
- [ ] 에러 메시지 명확성 (상품 코드, 현재 StockAvailable 값 포함)

#### 2.4 테스트 시나리오

1. **오프라인 상품만 있는 경우**

  - 모든 오프라인 상품이 `StockAvailable.IN_STOCK`으로 설정되는지 확인
  - `toOrderProductsWithStockAvailable()` 필터링 통과 확인

2. **온라인/오프라인 혼합**

  - 오프라인 상품은 `IN_STOCK`, 온라인 상품은 나중에 설정
  - 필터링 시 오프라인 상품이 제외되지 않는지 확인

3. **StockAvailable 설정 누락**

  - 오프라인 상품의 StockAvailable이 `IN_STOCK`이 아닌 경우
  - 명확한 에러 메시지와 함께 예외 발생 확인

### 3. 단계별 검증 및 로깅 강화

#### 3.1 구현 위치

- **파일**: `external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/service/CorePosOrderCommandService.java`
- **메서드**: `applyDiscountBenefit()` 및 각 단계별 검증 메서드

#### 3.2 구현 단계

**Step 1: 단계별 검증 메서드 통합**

```java
public CorePosApplyDiscountBenefitResponse applyDiscountBenefit(CorePosApplyDiscountBenefitRequest request) {
    log.info("Starting applyDiscountBenefit. memberCode: {}, orderStatus: {}", 
        request.getMemberCode(), request.getOrderStatus());
    
    try {
        // Step 1: 상품 가격 정보 계산
        List<Map<String, Object>> productPriceInfos = productIntegrationService.calculateProductPriceInfos(
            request.toCorePosProductCondition());
        log.debug("Calculated product price infos: count={}", productPriceInfos.size());
        
        // Step 2: 망번호 생성
        String networkNumber = NetworkNumberGenerator.generateNetworkNumber(request.getPosNumber());
        log.debug("Generated network number: {}", networkNumber);
        
        // Step 3: IF-803 요청 생성
        IncheonDfsRequest803 if803Request = this.toIf803ApplyDiscountBenefitRequest(
            request, networkNumber, productPriceInfos);
        log.debug("IF-803 request created: memberCode={}, networkNumber={}", 
            request.getMemberCode(), networkNumber);
        
        // Step 4: IF-803 API 호출
        IncheonDfsCommonResponse<IncheonDfsResponse803> response = 
            incheonDfsClient.useAirstarCouponPoint(if803Request);
        IncheonDfsResponse803 responseData = response.getData();
        log.info("IF-803 API call successful. partnerOrderCode: {}", responseData.getOflnSetlId());
        
        // Step 5: 환율 정보 조회
        CustomExchangeRate exchangeRate = getExchangeRate(LocalDate.now());
        log.debug("Exchange rate retrieved: {}", exchangeRate);
        
        // Step 6: 망취소 상태 체크
        if ("02".equals(request.getOrderStatus())) {
            log.warn("Network cancellation status (02) detected. Skipping order creation. partnerOrderCode: {}", 
                responseData.getOflnSetlId());
            return CorePosApplyDiscountBenefitResponse.of(responseData);
        }
        
        // Step 7: IncheonDfsOrder 생성
        IncheonDfsOrder incheonDfsOrder = createIncheonDfsOrder(request, responseData, exchangeRate);
        log.debug("IncheonDfsOrder created. orderProducts count: {}", 
            incheonDfsOrder.getOrderProducts().stream().count());
        
        // Step 8: 오프라인 상품 검증
        validateOfflineProducts(incheonDfsOrder, responseData);
        log.debug("Offline products validated");
        
        // Step 9: 오프라인 상품 StockAvailable 검증
        validateOfflineProductStockAvailable(incheonDfsOrder);
        log.debug("Offline product StockAvailable validated");
        
        // Step 10: ProductPriceMemberships 조회 (온라인 상품만)
        ProductPriceMemberships productPriceMemberships = getProductPriceMemberships(incheonDfsOrder);
        log.debug("ProductPriceMemberships retrieved. count: {}", productPriceMemberships.getValues().size());
        
        // Step 11: 오프라인 상품 더미 데이터 추가
        ProductPriceMemberships enrichedMemberships = addOfflineProductDummyMemberships(
            productPriceMemberships, incheonDfsOrder, responseData, exchangeRate);
        log.debug("Dummy ProductPriceMembership added. total count: {}", 
            enrichedMemberships.getValues().size());
        
        // Step 12: 주문 생성 또는 업데이트
        int partnerKey = IncheonDfsPartnerService.getIncheonDfsPartnerKey();
        String partnerOrderCode = responseData.getOflnSetlId();
        
        Optional<OrderPartner> existingOrderPartner = orderIntegrationService.getOrderPartnerByPartner(
            partnerKey, partnerOrderCode);
        
        if (existingOrderPartner.isPresent()) {
            log.info("Updating existing order. partnerOrderCode: {}", partnerOrderCode);
            updateOrder(existingOrderPartner.get(), incheonDfsOrder, enrichedMemberships);
        } else {
            log.info("Creating new order. partnerOrderCode: {}", partnerOrderCode);
            incheonDfsOrderCommandService.initializeOrder(incheonDfsOrder, enrichedMemberships);
        }
        
        log.info("Successfully completed applyDiscountBenefit. partnerOrderCode: {}", partnerOrderCode);
        return CorePosApplyDiscountBenefitResponse.of(responseData);
        
    } catch (IllegalStateException e) {
        log.error("Failed to apply discount benefit due to validation error", e);
        throw e;
    } catch (Exception e) {
        log.error("Unexpected error during applyDiscountBenefit", e);
        throw new RuntimeException("Failed to apply discount benefit", e);
    }
}
```

**Step 2: 에러 메시지 개선**

```java
// 기존 에러 메시지 예시들을 개선된 형태로 변경

// Before
throw new IllegalStateException("Product info not found");

// After
throw new IllegalStateException(
    String.format("Product info not found for offline product. coreProductCode: %s, available SKUs: %s", 
        coreProductCode,
        responseData.getGdsDsctUseInfos().stream()
            .map(IncheonDfsResponse803.ProductDiscountUseInfo::getTfbzSku)
            .collect(Collectors.joining(", "))));

// Before
throw new IllegalStateException("Required price fields missing");

// After
throw new IllegalStateException(
    String.format("Required price fields missing for offline product. coreProductCode: %s, gdsNrmlPc: %s, gdsTfbzGradSelPc: %s", 
        coreProductCode,
        productInfo.getGdsNrmlPc(),
        productInfo.getGdsTfbzGradSelPc()));
```

#### 3.3 검증 체크리스트

- [ ] 각 단계별 로깅 추가 (DEBUG 레벨)
- [ ] 주요 단계별 INFO 레벨 로깅 (시작, 완료, 에러)
- [ ] 에러 메시지에 구체적인 정보 포함 (상품 코드, 필드명, 값 등)
- [ ] 예외 처리 및 에러 로깅 강화

#### 3.4 테스트 시나리오

1. **정상 케이스**

  - 각 단계별 로그가 정상적으로 출력되는지 확인
  - 최종 성공 로그 확인

2. **에러 케이스**

  - 각 단계에서 발생하는 에러가 명확한 메시지와 함께 로깅되는지 확인
  - 에러 메시지에 디버깅에 필요한 정보가 포함되는지 확인

### 4. 통합 구현 체크리스트

#### 4.1 필수 구현 항목

- [ ] `validateOfflineProducts()` 메서드 구현
- [ ] `createOfflineProductDummyMembership()` 메서드 구현
- [ ] `addOfflineProductDummyMemberships()` 메서드 개선
- [ ] `createIncheonDfsOrderProduct()` 메서드에 StockAvailable 설정 추가
- [ ] `validateOfflineProductStockAvailable()` 메서드 구현
- [ ] `applyDiscountBenefit()` 메서드에 모든 검증 로직 통합
- [ ] 단계별 로깅 추가

#### 4.2 테스트 항목

- [ ] 오프라인 상품만 있는 경우
- [ ] 온라인 상품만 있는 경우
- [ ] 온라인/오프라인 혼합
- [ ] IF-803 응답 필드 누락 시나리오
- [ ] IF-803 응답 매칭 실패 시나리오
- [ ] StockAvailable 설정 누락 시나리오
- [ ] 망취소(02) 상태 처리

#### 4.3 예상 효과

- **더미 ProductPriceMembership 추가 로직 강화**: 실패 확률 10% → 2-5% (확률 +5-8%)
- **StockAvailable 설정 로직 강화**: 실패 확률 5% → 0-2% (확률 +3-5%)
- **단계별 검증 및 로깅 강화**: 실패 확률 28-33% → 25-30% (확률 +2-3%)
- **전체 개선 효과**: 성공 확률 67-72% → **77-88%** (+10-16%)

**장기 개선 (테이블/공통코드 추가 필요, 확률 +10-15%)**:

4. ⚠️ **테이블/공통코드 추가** (방안 3, 확률 +10-15%)

  - **주의**: 기존 로직 수정 불가 제약으로 인해 단기 효과는 제한적
  - **권장**: 향후 시스템 개선 시 고려

**개선 후 예상 성공 확률**:

- **단기 개선 적용 시**: 67-72% → **77-88%** (+10-16%)
- **장기 개선 적용 시**: 77-88% → **87-98%** (+10-15%)

### 테이블/공통코드 추가 필요성 검토 결과

#### 필요하지 않은 경우 (현재 계획대로 진행)

**이유**:

1. **기존 로직 수정 불가 제약**: 테이블/공통코드를 추가해도 `OrderCreationValidator` 등 기존 검증 로직은 수정할 수 없음
2. **더미 데이터 추가로 해결 가능**: 현재 계획대로 더미 `ProductPriceMembership` 추가로 검증 통과 가능
3. **단기 효과 제한적**: 테이블/공통코드 추가만으로는 단기적으로 성공 확률 향상 효과가 제한적

#### 필요한 경우 (장기 개선)

**이유**:

1. **명시성 향상**: `productKey=0`으로만 구분하는 것보다 명시적인 플래그가 더 명확
2. **쿼리 성능**: 오프라인 상품 조회 시 인덱스 활용 가능
3. **향후 확장성**: 향후 오프라인 상품 관련 기능 추가 시 활용 가능
4. **데이터 무결성**: 오프라인 상품 데이터 추적 및 분석 용이

**추가 시 고려사항**:

- 테이블 스키마 변경 및 마이그레이션 계획
- 도메인 로직 수정 범위 (기존 로직 수정 불가 제약 고려)
- 공통코드 관리 및 유지보수 계획

## 참고 파일

- `core-pos-order-creation-update-guide.md`: 상세 가이드 문서
- `IncheonDfsDiscountBenefitService.java`: 참고 패턴
- `IncheonDfsOrderCommandService.java`: 주문 생성/업데이트 서비스
- 공통코드 API: https://api-dev.k-dutyfree.com/operation/oo/common-codes