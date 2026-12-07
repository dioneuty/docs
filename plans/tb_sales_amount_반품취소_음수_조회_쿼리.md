# tb_sales_amount 반품/취소 금액 음수 조회 쿼리

## 개요

`tb_sales_amount`에서 반품·주문취소 금액이 **음수**로 저장되는지 확인하는 쿼리 모음입니다.  
오프라인 아이디(`partner_order_cd`, 예: `DF0002202602120000000000005724`)를 기준으로 조회할 수 있습니다.

**target_ckey, amt_ckey, sale_ckey** 등은 숫자(공통코드 key)로 저장되므로 `tb_common_code`와 조인하여 코드명을 조회합니다.

---

## 1. 반품/취소 금액 상세 조회 (음수만)

해당 오프라인 주문의 `tb_sales_amount` 중 **음수 금액**만 조회합니다.

```sql
SELECT 
    sa.amt_key,
    sa.target_ckey,
    cc_target.code_id   AS target_type,
    sa.target_key,
    sa.amt_ckey,
    cc_amt.code_id      AS amt_type,
    cc_amt.code_desc    AS amt_type_name,
    sa.amount,
    sa.currency_cd,
    s.sale_ckey,
    cc_sale.code_id     AS sale_type,
    op.partner_order_cd AS offline_id
FROM tb_sales_amount sa
JOIN tb_common_code cc_target 
    ON sa.target_ckey = cc_target.code_key 
    AND cc_target.code_id = 'SALES_PRODUCT'
JOIN tb_sales_product sp 
    ON sa.target_key = sp.sale_prod_key
JOIN tb_sales s 
    ON s.sale_key = sp.sale_key
LEFT JOIN tb_common_code cc_sale 
    ON s.sale_ckey = cc_sale.code_key
JOIN tb_order_product oprod 
    ON oprod.order_prod_key = sp.order_prod_key
JOIN tb_order o 
    ON o.order_key = oprod.order_key
JOIN tb_order_partner op 
    ON op.order_key = o.order_key 
    AND op.del_yn = 'N'
    AND op.partner_order_cd = 'DF0002202602120000000000005724'  -- 오프라인 아이디 (변경 후 실행)
LEFT JOIN tb_common_code cc_amt 
    ON sa.amt_ckey = cc_amt.code_key
WHERE sa.amount < 0
ORDER BY sa.amt_key;
```

---

## 2. 음수 금액 개수 확인

해당 오프라인 주문에 음수 금액이 존재하는지 개수로 확인합니다.

```sql
SELECT 
    COUNT(*) AS total_amount_rows,
    SUM(CASE WHEN sa.amount < 0 THEN 1 ELSE 0 END) AS negative_amount_count
FROM tb_sales_amount sa
JOIN tb_common_code cc_target 
    ON sa.target_ckey = cc_target.code_key 
    AND cc_target.code_id = 'SALES_PRODUCT'
JOIN tb_sales_product sp 
    ON sa.target_key = sp.sale_prod_key
JOIN tb_sales s 
    ON s.sale_key = sp.sale_key
JOIN tb_order_product oprod 
    ON oprod.order_prod_key = sp.order_prod_key
JOIN tb_order o 
    ON o.order_key = oprod.order_key
JOIN tb_order_partner op 
    ON op.order_key = o.order_key 
    AND op.del_yn = 'N'
    AND op.partner_order_cd = 'DF0002202602120000000000005724';  -- 오프라인 아이디 (변경 후 실행)
```

---

## 3. 매출/반품 구분 금액 요약

`SALE`(매출) vs `RETURN`(반품) 구분하여 금액별 합계·집계를 조회합니다.

```sql
SELECT 
    s.sale_ckey,
    cc_sale.code_id     AS sale_type,
    sa.amt_ckey,
    cc_amt.code_id      AS amt_type,
    cc_amt.code_desc    AS amt_type_name,
    COUNT(*)            AS row_count,
    SUM(sa.amount)      AS total_amount,
    MIN(sa.amount)      AS min_amount,
    MAX(sa.amount)      AS max_amount
FROM tb_sales_amount sa
JOIN tb_common_code cc_target 
    ON sa.target_ckey = cc_target.code_key 
    AND cc_target.code_id = 'SALES_PRODUCT'
JOIN tb_sales_product sp 
    ON sa.target_key = sp.sale_prod_key
JOIN tb_sales s 
    ON s.sale_key = sp.sale_key
LEFT JOIN tb_common_code cc_sale 
    ON s.sale_ckey = cc_sale.code_key
JOIN tb_order_product oprod 
    ON oprod.order_prod_key = sp.order_prod_key
JOIN tb_order o 
    ON o.order_key = oprod.order_key
JOIN tb_order_partner op 
    ON op.order_key = o.order_key 
    AND op.del_yn = 'N'
    AND op.partner_order_cd = 'DF0002202602120000000000005724'  -- 오프라인 아이디 (변경 후 실행)
LEFT JOIN tb_common_code cc_amt 
    ON sa.amt_ckey = cc_amt.code_key
GROUP BY s.sale_ckey, cc_sale.code_id, sa.amt_ckey, cc_amt.code_id, cc_amt.code_desc
ORDER BY s.sale_ckey, sa.amt_ckey;
```

---

## 4. 오프라인 아이디 없이 전체 음수 건 조회

오프라인 아이디로 필터하지 않고, 전체 `tb_sales_amount` 중 **음수 금액**만 조회합니다.

```sql
SELECT 
    sa.amt_key,
    sa.target_ckey,
    cc_target.code_id   AS target_type,
    sa.target_key,
    sa.amt_ckey,
    cc_amt.code_id      AS amt_type,
    cc_amt.code_desc    AS amt_type_name,
    sa.amount,
    sa.currency_cd,
    s.sale_ckey,
    cc_sale.code_id     AS sale_type,
    op.partner_order_cd AS offline_id
FROM tb_sales_amount sa
JOIN tb_common_code cc_target 
    ON sa.target_ckey = cc_target.code_key 
    AND cc_target.code_id = 'SALES_PRODUCT'
JOIN tb_sales_product sp 
    ON sa.target_key = sp.sale_prod_key
JOIN tb_sales s 
    ON s.sale_key = sp.sale_key
LEFT JOIN tb_common_code cc_sale 
    ON s.sale_ckey = cc_sale.code_key
JOIN tb_order_product oprod 
    ON oprod.order_prod_key = sp.order_prod_key
JOIN tb_order o 
    ON o.order_key = oprod.order_key
LEFT JOIN tb_order_partner op 
    ON op.order_key = o.order_key 
    AND op.del_yn = 'N'
    AND op.partner_key = 2
LEFT JOIN tb_common_code cc_amt 
    ON sa.amt_ckey = cc_amt.code_key
WHERE sa.amount < 0
ORDER BY sa.amt_key
LIMIT 100;
```

---

## 참고

| 항목 | 설명 |
|------|------|
| **target_ckey** | 공통코드 key (숫자). `tb_common_code` 조인 시 `code_id = 'SALES_PRODUCT'`로 SALES_PRODUCT 타입만 조회 |
| **amt_ckey** | 공통코드 key (숫자). `tb_common_code` 조인으로 REFUND_TOTAL, PG_REFUND_AMOUNT 등 금액 타입명 조회 |
| **sale_ckey** | 공통코드 key (숫자). SALE(매출), RETURN(반품) 구분 |
| **오프라인 아이디** | `tb_order_partner.partner_order_cd` (DF 형식 예: `DF0002202602120000000000005724`) |
| **반품 시 음수** | REFUND_TOTAL, PG_REFUND_AMOUNT, POINT_REFUND_AMOUNT 등이 음수로 저장됨 |
| **tb_common_code** | `code_key`(PK), `code_id`(코드식별자), `code_desc`(코드설명) 컬럼 |

---

*문서 작성일: 2026-02-12*
