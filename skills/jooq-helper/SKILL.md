---
name: jooq-helper
description: JOOQ 쿼리 작성, 테이블명 변환, 컬럼명 매핑을 지원합니다. JOOQ 관련 작업, 테이블 클래스와 원본 테이블 간 변환, JOOQ 쿼리 작성이나 수정이 필요할 때 사용합니다.
---

# JOOQ Helper

JOOQ 쿼리 작성 및 테이블/컬럼명 변환을 지원합니다.

## 테이블명 변환 규칙

이 프로젝트는 `JooqGeneratorStrategy`를 사용하여 테이블명을 변환합니다.

### 데이터베이스 테이블 → JOOQ 테이블 클래스

**규칙:**
- `TB_`로 시작하는 테이블: `TB_` 접두사 제거 후 `_` 접미사 추가
- `TC_`로 시작하는 테이블: `TC_`는 유지하고 `_` 접미사 추가
- 테이블 상수는 대문자 스네이크 케이스

**예시:**
```
tb_product          → Product_ (클래스명) / PRODUCT_ (상수)
tb_shop             → Shop_ (클래스명) / SHOP_ (상수)
tb_product_status_log → ProductStatusLog_ (클래스명) / PRODUCT_STATUS_LOG_ (상수)
tc_shop_pos_product → TcShopPosProduct_ (클래스명) / TC_SHOP_POS_PRODUCT_ (상수)
tc_shop_stock       → TcShopStock_ (클래스명) / TC_SHOP_STOCK_ (상수)
```

**사용 패턴:**
```java
// 클래스 import
import com.entasdfs.common.jooq.generated.tables.Product_;
import com.entasdfs.common.jooq.generated.tables.Shop_;

// 상수 사용
Product_ PRODUCT_ = Product_.PRODUCT;
Shop_ SHOP_ = Shop_.SHOP;
```

### JOOQ 테이블 클래스 → 원본 테이블명

**역변환 규칙:**
1. 클래스명에서 `_` 접미사 제거
2. 첫 글자를 소문자로 변환
3. `Product` → `tb_product` (TB_ 접두사 추가)
4. `TcShop` → `tc_shop` (TC_ 접두사 유지)

**예시:**
```
Product_           → tb_product
Shop_              → tb_shop
ProductStatusLog_  → tb_product_status_log
TcShopPosProduct_  → tc_shop_pos_product
TcShopStock_       → tc_shop_stock
```

## 컬럼명 변환

**규칙:**
- 데이터베이스 컬럼명(스네이크 케이스) → JOOQ 필드(대문자 스네이크 케이스)

**예시:**
```
prod_key      → PROD_KEY
core_cd       → CORE_CD
js_maega_d    → JS_MAEGA_D
hs_maega_d    → HS_MAEGA_D
disp_yn       → DISP_YN
link_yn       → LINK_YN
```

**사용:**
```java
PRODUCT_.PROD_KEY
SHOP_.CORE_CD
CORE_SHOP_POS_PRODUCT_.JS_MAEGA_D
```

## JOOQ 쿼리 작성 패턴

### 기본 SELECT 쿼리

```java
dslContext.select(PRODUCT_.PROD_KEY, PRODUCT_.CORE_CD)
    .from(PRODUCT_)
    .where(PRODUCT_.PROD_KEY.in(productKeys))
    .fetch();
```

### JOIN 쿼리

```java
dslContext.select(...)
    .from(CORE_SHOP_POS_PRODUCT_)
    .join(CORE_SHOP_)
    .on(CORE_SHOP_.JUMCD.eq(CORE_SHOP_POS_PRODUCT_.JUMCD))
    .leftJoin(SHOP_)
    .on(SHOP_.CORE_CD.eq(CORE_SHOP_.JUMCD))
    .where(...)
    .fetch();
```

### 같은 테이블을 여러 번 조인할 때

**중요:** 같은 테이블을 여러 번 조인할 때는 반드시 `.as()`로 별칭 지정 필요

```java
ProductStatusLog_ PRODUCT_STATUS_LOG_ = ProductStatusLog_.PRODUCT_STATUS_LOG;
ProductStatusLog_ PRODUCT_STATUS_LOG_TPSL = PRODUCT_STATUS_LOG_.as("tpsl");
ProductStatusLog_ PRODUCT_STATUS_LOG_TPSL2 = PRODUCT_STATUS_LOG_.as("tpsl2");

.leftJoin(PRODUCT_STATUS_LOG_TPSL)
.on(PRODUCT_STATUS_LOG_TPSL.LOG_KEY.eq(PRODUCT_.STATUS_LKEY))
.leftJoin(PRODUCT_STATUS_LOG_TPSL2)
.on(PRODUCT_STATUS_LOG_TPSL2.LOG_KEY.eq(PRODUCT_.LINK_LKEY))
```

### 서브쿼리

```java
Table<?> stockInfoSubquery = dslContext
    .select(
        TC_SHOP_STOCK_.SPCODE,
        TC_SHOP_STOCK_.JUMCD,
        DSL.sum(TC_SHOP_STOCK_.TOT_QTY).as("actual_stock_qty")
    )
    .from(TC_SHOP_STOCK_)
    .where(...)
    .groupBy(TC_SHOP_STOCK_.SPCODE, TC_SHOP_STOCK_.JUMCD)
    .asTable("stock_info");

// 메인 쿼리에서 사용
.leftJoin(stockInfoSubquery)
.on(stockInfoSubquery.field("spcode", String.class).eq(CORE_SHOP_POS_PRODUCT_.SPCODE))

// 서브쿼리 필드 접근
ifnull(stockInfoSubquery.field("actual_stock_qty", Integer.class), 0)
```

### DSL 함수 사용

```java
import static org.jooq.impl.DSL.ifnull;
import static org.jooq.impl.DSL.when;

// IFNULL
ifnull(PRODUCT_.PROD_KEY, 0)

// CASE WHEN
when(PRODUCT_.PROD_KEY.isNull(), "N").otherwise("Y")
when(PRODUCT_.LINK_LKEY.eq(0L), "N").otherwise(ifnull(PRODUCT_STATUS_LOG_TPSL2.LINK_YN, "N"))

// 계산
CORE_SHOP_POS_PRODUCT_.JS_MAEGA_D.minus(ifnull(CORE_SHOP_POS_PRODUCT_.HS_MAEGA_D, 0))

// 타입 캐스팅
CORE_SHOP_POS_PRODUCT_.JS_MAEGA_D.cast(Integer.class)
```

### DSL.row()를 사용한 복합 필드 매핑

```java
SelectField<CorePosProductQuery> queryField = DSL.row(
    CORE_SHOP_POS_PRODUCT_.SPCODE,
    CORE_SHOP_POS_PRODUCT_.SPNM,
    PRODUCT_.PROD_KEY,
    when(PRODUCT_.PROD_KEY.isNull(), "N").otherwise("Y")
)
.mapping(CorePosProductQuery::new);

return dslContext.select(queryField)
    .from(...)
    .fetchOne(Records.mapping(result -> result));
```

## 유틸리티 함수

### JooqUtils.inIfNotEmpty()

```java
import com.entasdfs.common.jooq.util.JooqUtils;

.where(JooqUtils.inIfNotEmpty(PRODUCT_.PROD_KEY, productKeys))
```

## 주의사항

1. **같은 테이블을 여러 번 조인할 때**: 반드시 `.as()`로 별칭 지정 (별칭 없으면 "Not unique table/alias" 오류)
2. **서브쿼리 필드 접근**: `.field("field_name", Type.class)` 사용
3. **타입 캐스팅**: `.cast(Type.class)` 사용
4. **NULL 처리**: `ifnull()` 또는 `when().isNull()` 사용
5. **테이블 클래스 생성**: `generateDslJooq` Gradle 태스크로 생성됨

## 변환 도우미

### 원본 테이블명 → JOOQ 테이블 클래스 찾기

1. 테이블명 확인 (예: `tb_product`)
2. `TB_` 접두사 제거 → `product`
3. 파스칼 케이스로 변환 → `Product`
4. `_` 접미사 추가 → `Product_`
5. 상수는 대문자 스네이크 케이스 → `PRODUCT_`

### JOOQ 테이블 클래스 → 원본 테이블명 찾기

1. 클래스명 확인 (예: `Product_`)
2. `_` 접미사 제거 → `Product`
3. 첫 글자 소문자 → `product`
4. 스네이크 케이스로 변환 → `product` (단일 단어)
5. `TB_` 접두사 추가 → `tb_product`

## 프로젝트 특정 패턴

### SelectFields 인터페이스 패턴

```java
public interface ProductSelectFields {
    Product_ PRODUCT_ = Product_.PRODUCT.as("PRODUCT");
    Shop_ SHOP_ = Shop_.SHOP.as("SHOP");
    
    SelectField<ProductInfoQuery> PRODUCT_INFO_QUERY = DSL.row(
        PRODUCT_.PROD_KEY,
        PRODUCT_.BRAND_KEY
    );
}
```

### Repository 구현 패턴

```java
@Repository
public class ProductQueryRepositoryImpl implements ProductQueryRepository, ProductSelectFields {
    private final DSLContext dslContext;
    
    @Override
    public List<ProductInfoQuery> findAllByIds(List<Integer> productKeys) {
        return dslContext.select(PRODUCT_INFO_QUERY)
            .from(PRODUCT_)
            .where(JooqUtils.inIfNotEmpty(PRODUCT_.PROD_KEY, productKeys))
            .fetch(Records.mapping(product -> product));
    }
}
```
