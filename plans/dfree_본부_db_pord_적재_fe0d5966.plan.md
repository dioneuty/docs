---
name: DFREE 본부 DB PORD 적재
overview: 기존 매장별 포스 DB(SALE.PORD*) 적재에 이어, 본부 DB(118.129.169.111)의 DFREE.PORDHDR/PORDDTL/PORDPAY 테이블에 추가 적재를 구현합니다. 매장별과 본부는 별도 트랜잭션으로 분리하여, 본부 적재 실패 시 매장별 적재는 롤백되지 않도록 합니다.
todos: []
isProject: false
---

# DFREE 본부 DB PORD 적재 구현 계획

## 1. 현재 구조 요약

### 1.1 기간계 적재 흐름

```mermaid
flowchart TD
    subgraph EventFlow [이벤트 흐름]
        A[SalesConfirmedForPosEvent] --> B[CoreSystemSalesEventHandler]
        B --> C[CoreSalesAggregateService.confirmForPos]
        C --> D[CoreSalesLinkService.linkAggregation]
    end
    
    subgraph Current [현재 적재]
        D --> E[ShopCoreSalesLinkService 선택]
        E --> F1[T1ECoreSalesLinkService]
        E --> F2[T1CoreSalesLinkService]
        E --> F3[T2CoreSalesLinkService]
        F1 --> G1["SALE.PORD* @ 118.129.169.104 (92)"]
        F2 --> G2["SALE.PORD* @ 118.129.169.102 (96)"]
        F3 --> G3["SALE.PORD* @ 118.129.169.126 (97)"]
    end
```



### 1.2 주요 파일 및 설정


| 구분             | 내용                                                                                                                                                                                                                                                                                                               |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **매장별 DB**     | T1E(92): 104, T1(96): 102, T2(97): 126/112                                                                                                                                                                                                                                                                       |
| **본부 DB**      | 118.129.169.111 (dev/stg/local의 core datasource URL에 이미 정의됨, enabled: false)                                                                                                                                                                                                                                     |
| **스키마/테이블**    | SALE.PORDHDR_D, SALE.PORDDTL_D, SALE.PORDPAY_D (개발)                                                                                                                                                                                                                                                              |
| **Repository** | [CoreSalesHeaderCommandRepositoryImpl](external-domain/core-system/src/main/java/com/entasdfs/externaldomain/coresystem/settlement/infrastructure/adaptor/repository/core/command/CoreSalesHeaderCommandRepositoryImpl.java), CoreSalesDetailCommandRepositoryImpl, CoreSalesPaymentHistoryCommandRepositoryImpl |
| **공통 로직**      | [CommonCoreSalesLinkService](external-domain/core-system/src/main/java/com/entasdfs/externaldomain/coresystem/settlement/application/service/core/CommonCoreSalesLinkService.java).linkAggregation(DataSource, CoreSalesAggregation)                                                                             |


---

## 2. 요구사항 정리

- **추가 적재 대상**: 본부 DB(118.129.169.111)의 **DFREE.PORDHDR**, **DFREE.PORDDTL**, **DFREE.PORDPAY**
- **적재 순서**: 1) 매장별 SALE.PORD* → 2) 본부 DFREE.PORD*
- **트랜잭션 분리**: 매장별 성공 후 본부 실패 시, 매장별 적재는 롤백되지 않아야 함

---

## 3. 구현 방안

### 3.1 본부 DataSource: 기존 `core` 사용

- **설정**: `application-core-system.yaml`에 이미 정의된 `spring.datasource.core` 사용
  - dev/stg/local 프로필에서 URL: 118.129.169.111
  - **본부 DFREE 적재 활성화를 위해** `core.enabled: true` 필요 (현재 false)
- **Config**: 기존 [CoreDataSourceConfig](external-domain/core-system/src/main/java/com/entasdfs/externaldomain/coresystem/common/datasource/CoreDataSourceConfig.java) 사용
  - `coreDataSource`, `coreTransactionManager` Bean
  - **주의**: 현재 `hikari.setReadOnly(true)` 설정되어 있음 → DFREE INSERT를 위해 `readOnly: false`로 변경 필요

### 3.2 DFREE 스키마용 Repository 확장

**옵션 A (권장)**: 기존 Repository에 스키마 파라미터 추가

- `CoreSalesHeaderCommandRepository.save(DataSource, String schema, CoreSalesHeader)` 형태로 오버로드
- `CommonCoreSalesLinkService`에 `linkAggregation(DataSource, String schema, CoreSalesAggregation)` 추가
- 매장별: `SALE`, 본부: `DFREE` 전달

**옵션 B**: DFREE 전용 Repository/Service 분리

- `DfreeCoreSalesHeaderCommandRepository` 등 별도 구현
- 스키마가 DFREE로 고정, 코드 중복 가능성

→ **옵션 A** 권장: 기존 Repository가 `withSchemaName(SCHEMA)`만 다르고 나머지 동일하므로, 스키마를 파라미터로 받는 방식이 유지보수에 유리함.

### 3.3 HeadquartersCoreSalesLinkService 추가

- `ShopCoreSalesLinkService`와 **별도**로, **항상 실행**되는 본부 전용 LinkService
- `@Transactional(transactionManager = CoreDataSourceConfig.CORE_TX_MANAGER)`로 **독립 트랜잭션**
- **linkAggregation**: `CommonCoreSalesLinkService.linkAggregation(coreDataSource, "DFREE", aggregation)` 호출
- **linkConfirmation**: `CommonCoreSalesLinkService.linkConfirmation(coreDataSource, "DFREE", aggregation)` 호출 (DFREE.PORDHDR CTJ_FLAG UPDATE)
- `@ConditionalOnBean(CoreDataSourceConfig.class)` 또는 `core.enabled` 조건으로 core Bean 존재 시에만 등록

### 3.4 호출 순서 및 트랜잭션 분리

[CoreSalesLinkService.linkAggregation()](external-domain/core-system/src/main/java/com/entasdfs/externaldomain/coresystem/settlement/application/service/CoreSalesLinkService.java) 수정:

```
1. shopCoreSalesLinkService.linkAggregation(coreSalesAggregation)  // 매장별, 기존 트랜잭션
2. headquartersCoreSalesLinkService.linkAggregation(coreSalesAggregation)  // 본부, 별도 트랜잭션
```

- 1번이 성공·커밋된 후 2번 실행
- 2번 실패 시 1번은 이미 커밋되어 롤백되지 않음

### 3.5 linkConfirmation 처리

- **본부에도 동일하게 적용**: DFREE.PORDHDR에 CTJ_FLAG UPDATE 수행
- `HeadquartersCoreSalesLinkService`에 `linkConfirmation()` 구현 → `CommonCoreSalesLinkService.linkConfirmation(coreDataSource, "DFREE", aggregation)` 호출
- `CoreSalesLinkService.linkConfirmation()`에서 매장별 호출 후 본부 호출 추가

---

## 4. 수정 후 적재 다이어그램

### 4.1 전체 흐름

```mermaid
flowchart TD
    subgraph Event [이벤트]
        A[SalesConfirmedForPosEvent] --> B[CoreSystemSalesEventHandler]
        B --> C[CoreSalesAggregateService.confirmForPos]
        C --> D[aggregateAndConfirmForPos]
    end

    subgraph Save [saveCoreSalesForPos]
        D --> E[CoreSalesAggregation 생성]
    end

    subgraph LinkAgg [linkAggregation - 2단계 순차]
        E --> F1[1. ShopCoreSalesLinkService]
        F1 --> F2[2. HeadquartersCoreSalesLinkService]
    end

    subgraph LinkConfirm [linkConfirmation - 2단계 순차]
        F2 --> G1[1. ShopCoreSalesLinkService]
        G1 --> G2[2. HeadquartersCoreSalesLinkService]
    end

    subgraph StoreTx [매장별 TX - T1E/T1/T2]
        F1 --> H1["SALE.PORDHDR/DTL/PAY INSERT"]
        G1 --> H2["SALE.PORDHDR CTJ_FLAG UPDATE"]
    end

    subgraph HqTx [본부 TX - core]
        F2 --> I1["DFREE.PORDHDR/DTL/PAY INSERT"]
        G2 --> I2["DFREE.PORDHDR CTJ_FLAG UPDATE"]
    end
```



### 4.2 트랜잭션 분리 및 적재 대상

```mermaid
flowchart LR
    subgraph Phase1 [1단계: 매장별]
        TX1[TX: T1E/T1/T2]
        TX1 --> DB1["118.129.169.104/102/126<br/>SALE.PORDHDR<br/>SALE.PORDDTL<br/>SALE.PORDPAY"]
    end

    subgraph Phase2 [2단계: 본부]
        TX2[TX: core]
        TX2 --> DB2["118.129.169.111<br/>DFREE.PORDHDR<br/>DFREE.PORDDTL<br/>DFREE.PORDPAY"]
    end

    Phase1 -->|"커밋 후"| Phase2
```



### 4.3 실패 시나리오


| 시나리오          | 매장별 적재 | 본부 적재 | 결과                        |
| ------------- | ------ | ----- | ------------------------- |
| 매장별 실패        | 롤백     | 미실행   | 전체 실패                     |
| 매장별 성공, 본부 실패 | 커밋 유지  | 롤백    | 매장별만 반영 (본부 재시도/수동 보정 필요) |
| 둘 다 성공        | 커밋     | 커밋    | 정상                        |


---

## 5. 확인 필요 사항

1. **DFREE 테이블 스키마**: DFREE.PORDHDR/PORDDTL/PORDPAY가 SALE.PORD*와 **컬럼 구조가 동일**한지 확인 필요. 다르면 매핑 로직 추가.
2. **본부 DB 접속 계정**: core datasource와 동일 (`CORE_DB_USERNAME`, `CORE_DB_PASSWORD`).
3. **프로필별 활성화**: dev/stg/local에서만 본부 적재를 켜고, prd에서는 어떻게 할지 (예: prd에서도 본부 111 사용 vs 별도 본부 URL).

---

## 6. 구현 단계 (Todo)

1. `application-core-system.yaml`에서 본부 DFREE 적재용 프로필(dev/stg/local)에 `core.enabled: true` 설정
2. `CoreDataSourceConfig`: `readOnly: false`로 변경 (DFREE INSERT용)
3. Repository에 스키마 파라미터 오버로드 추가 (Header, Detail, PaymentHistory)
4. `CommonCoreSalesLinkService`에 `linkAggregation(DataSource, String schema, ...)` 추가
5. `HeadquartersCoreSalesLinkService` 생성 (core DataSource, DFREE 스키마, 별도 트랜잭션)
6. `CoreSalesLinkService.linkAggregation()`에서 매장별 호출 후 본부 호출 추가
7. linkConfirmation 본부 적용 (DFREE.PORDHDR CTJ_FLAG UPDATE)
8. 테스트: 매장별 성공 + 본부 성공, 매장별 성공 + 본부 실패(매장 롤백 없음) 시나리오 검증

