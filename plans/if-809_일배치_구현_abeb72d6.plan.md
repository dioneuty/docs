---
name: IF-809 일배치 구현
overview: external-domain incheon-dfs에 IF-809(AIRSTAR 멤버십 등급 산정 정보) 일배치를 구현합니다. Spring Batch로 집계일자 기준 POS 매출을 회원별로 합산하여 인천 DFS API로 전송합니다.
todos: []
isProject: false
---

# IF-809 AIRSTAR 멤버십 등급 산정 일배치 구현 계획

## 1. 검토 결과 요약

### 1.1 sales_amount vs order_amount

**결론: sales_amount 사용 권장**


| 구분       | tb_sales_amount                                          | tb_order_amount          |
| -------- | -------------------------------------------------------- | ------------------------ |
| 반품/취소 반영 | 반품은 음수로 저장 → SUM 시 자동 반영                                 | pay_key로 결제 연결, 별도 처리 필요 |
| 금액 타입    | REGULAR_PRICE, PAYMENT_TOTAL, 할인 유형별 분리                  | 동일 구조이나 pay_key 의존       |
| 집계 단위    | SalesProduct(상품) 단위 저장                                   | OrderProductAmount 단위    |
| 매출조회 활용  | [매출조회_상품매출_쿼리_구조_분석.md](docs/매출조회_상품매출_쿼리_분석.md)에서 이미 사용 | -                        |


- `oflnSellAmt`(정상가) → `SalesAmountType.REGULAR_PRICE`
- `oflnNsalAmt`(결제금액) → `SalesAmountType.PAYMENT_TOTAL`
- `oflnAstrMbshDsctAmt`(에어스타 할인 원화) → `PAYMENT_PARTNER_*` 3종 합산 후 원화 환산

### 1.2 상품 단위 sum 가능 여부

**가능함.** [if-809-if-811-csms-online-offline-aggregation.md](.cursor/rules/if-809-if-811-csms-online-offline-aggregation.md)에 명시:

- `SalesAmount`는 `SalesProduct` 단위 저장 (target_ckey=SALES_PRODUCT)
- `SalesProduct` ↔ `OrderProduct` 연결, `core_shop_pos_prod_key`/`prod_reg_ckey`로 온라인/오프라인 구분
- `SalesAmountRepository.findAllBySalesProduct()`로 상품별 금액 조회 가능

**우선 사양**: 온라인+오프라인 합산 (상품 구분 없이) → 추후 확장 시 `core_shop_pos_prod_key` 필터 활용 가능

### 1.3 기존 구조 활용 포인트

- 미배송/빌링 배치와 동일한 Spring Batch 패턴: [인천DFS_배치_분석.md](docs/인천DFS_배치_분석.md)
- IF 연동 패턴: [external-interface-if-connector 스킬](.cursor/skills/external-interface-if-connector/SKILL.md)
- 회원 정보: `MemberPartner.partnerMemberId`(mberUuid), `FoMemberKeyCode.getCode()`(tfbzMberUuid)
- 환율: `ExchangeRateRepository.findBy(CurrencyType.KRW, LocalDate)` → applDeEhgtAmt

---

## 2. 아키텍처 및 데이터 흐름

### 2.1 레이어 구조 (BatchService → IntegrationService 경유)

기존 배치 패턴(ProcessUndeliveryBatchService → DeliveryIntegrationService, ConfirmBillingPaymentBatchService → PaymentIntegrationService)과 동일하게 **BatchService는 domain IntegrationService만 호출**합니다.

```mermaid
flowchart TD
    subgraph Scheduler
        Sched[SendAggregatedSalesJobScheduler]
    end
    
    subgraph BatchLayer
        Reader[SendAggregatedSalesReader]
        Writer[SendAggregatedSalesWriter]
        BatchSvc[SendAggregatedSalesBatchService]
    end
    
    subgraph IntegrationLayer
        SettlementInt[SettlementIntegrationService]
        MemberInt[MemberIntegrationService]
    end
    
    subgraph DomainSettlement
        SalesQuery[SalesQueryService]
        SalesProdRepo[SalesProductQueryRepository]
        SalesAmtRepo[SalesAmountQueryRepository]
    end
    
    subgraph CommonExternal
        ExRateRepo[ExchangeRateRepository]
    end
    
    subgraph IncheonDfs
        Feign[IncheonDfsFeignClient]
    end
    
    Sched -->|"02:30, baseDate-1"| Reader
    Reader -->|aggregateDate| Writer
    Writer --> BatchSvc
    
    BatchSvc -->|"1. 매출 집계 조회"| SettlementInt
    BatchSvc -->|"2. 회원 정보 조회"| MemberInt
    BatchSvc -->|"3. 환율 조회"| ExRateRepo
    BatchSvc -->|"4. IF-809 전송"| Feign
    
    SettlementInt --> SalesQuery
    SalesQuery --> SalesProdRepo
    SalesQuery --> SalesAmtRepo
```



### 2.2 상세 프로세스 흐름

```mermaid
sequenceDiagram
    participant Writer as SendAggregatedSalesWriter
    participant BatchSvc as SendAggregatedSalesBatchService
    participant SettlementInt as SettlementIntegrationService
    participant SalesQuery as SalesQueryService
    participant MemberInt as MemberIntegrationService
    participant ExRateRepo as ExchangeRateRepository
    participant IncheonDfs as IncheonDfsClient

    Writer->>BatchSvc: sendAggregatedSales(aggregateDate)
    
    BatchSvc->>SettlementInt: getPosSalesAggregatedByMemberForArstGradeModify(aggregateDate)
    SettlementInt->>SalesQuery: getPosSalesAggregatedByMemberForArstGradeModify(aggregateDate)
    SalesQuery->>SalesQuery: POS·일자·회원별 tb_sales_amount 집계
    SalesQuery-->>SettlementInt: List of ArstGradeModifyAggregationData (memberKey, memberCode, amounts)
    SettlementInt-->>BatchSvc: List of ArstGradeModifyAggregationData
    
    loop 각 회원별
        BatchSvc->>MemberInt: getMemberPartnerBy(memberCode, INCHEON_DFS)
        MemberInt-->>BatchSvc: MemberPartner (partnerMemberId)
    end
    
    BatchSvc->>ExRateRepo: findBy(KRW, aggregateDate)
    ExRateRepo-->>BatchSvc: applDeEhgtAmt (1 USD = X 원)
    
    BatchSvc->>BatchSvc: IncheonDfsArstGradeModifyRequest 생성
    
    alt arstGradeModify 비어있지 않음 (0건 시 호출 스킵)
        BatchSvc->>IncheonDfs: arstGradeModify(request)
    end
```



---

## 3. 구현 상세

### 3.1 배치 패키지 구조

```
external-domain/incheon-dfs/.../settlement/batch/sendaggregatedsales/
├── scheduler/SendAggregatedSalesJobScheduler.java
├── config/job/
│   ├── SendAggregatedSalesJobConfig.java
│   ├── SendAggregatedSalesJobLauncher.java
│   └── SendAggregatedSalesJobParameter.java
├── config/step/
│   ├── SendAggregatedSalesReader.java
│   └── SendAggregatedSalesWriter.java
└── service/SendAggregatedSalesBatchService.java
```

**Reader/Writer 설계**:

- **Reader**: aggregateDate 1건만 반환 (페이징 없음, `doReadPage`에서 `results.add(aggregateDate)` 1회)
- **Writer**: `Chunk<LocalDate>` 수신 → `batchService.sendAggregatedSales(aggregateDate)` 호출 (전체 집계·전송 로직은 BatchService 내부)

### 3.2 스케줄

- **cron**: `0 30 2 * * *` (매일 02:30)
- **기준일자**: 실행일 - 1일 (baseDate)
- **ShedLock**: `lockAtLeastFor=30m`, `lockAtMostFor=1h`

### 3.3 SettlementIntegrationService 신규 메서드

**domain/settlement**에 매출 집계 조회 경로 추가. BatchService는 이 포트만 호출합니다.


| 계층         | 파일                                                                                                                                                                               | 신규 메서드                                                                                                          |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Port       | [SettlementIntegrationService](domain/settlement/src/main/java/com/entasdfs/domain/settlement/application/integration/service/port/SettlementIntegrationService.java)            | `List<ArstGradeModifyAggregationData> getPosSalesAggregatedByMemberForArstGradeModify(LocalDate aggregateDate)` |
| Adaptor    | [SettlementIntegrationServiceImpl](domain/settlement/src/main/java/com/entasdfs/domain/settlement/application/integration/service/adaptor/SettlementIntegrationServiceImpl.java) | `salesQueryService.getPosSalesAggregatedByMemberForArstGradeModify(aggregateDate)` 위임                           |
| Service    | [SalesQueryService](domain/settlement/src/main/java/com/entasdfs/domain/settlement/application/service/SalesQueryService.java)                                                   | `getPosSalesAggregatedByMemberForArstGradeModify(aggregateDate)`                                                |
| Repository | SalesProductQueryRepository 또는 신규 QueryRepository                                                                                                                                | POS·일자·회원별 집계 쿼리 수행                                                                                             |


**ArstGradeModifyAggregationData** (domain/settlement 또는 incheon-dfs DTO): memberKey, memberCode(FoMemberKeyCode), oflnSellAmt(USD), oflnNsalAmt(USD), oflnAstrMbshDsctAmt(KRW)

### 3.4 쿼리 및 집계 (SalesQueryService 내부)

**위치**: `SalesProductQueryRepository` 확장 또는 `SalesAmountQueryRepository`에 회원별 집계 메서드 추가

**조건**:

- `SALES_.SALE_DTTM` = baseDate (00:00 ~ 23:59:59)
- `ORDER_.PARTNER_KEY` = `Partner.INCHEON_DFS.partnerKey()`
- `ORDER_.ORDER_CH_CKEY` = `COMMON-CHANNEL-POS` 공통코드
- PAYMENT JOIN: `claim_key=0`, `PAYMENT_COMPLETED` (기존 매출조회와 동일)

**집계**:

- `GROUP BY ORDER_.MEMBER_KEY`
- `SUM(REGULAR_PRICE)` USD → oflnSellAmt
- `SUM(PAYMENT_TOTAL)` USD → oflnNsalAmt
- `SUM(PAYMENT_PARTNER_DISCOUNT + PAYMENT_PARTNER_COUPON + PAYMENT_PARTNER_POINT)` KRW → oflnAstrMbshDsctAmt (에어스타 3종, [IncheonDfsDiscountCode](external-domain/incheon-dfs/src/main/java/com/entasdfs/externaldomain/incheondfs/domain/data/type/IncheonDfsDiscountCode.java) 참고)

### 3.5 IF-809 API 계층


| 구분           | 파일                                                                                                                                                                 | 내용                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| FeignClient  | [IncheonDfsFeignClient](external-domain/incheon-dfs/src/main/java/com/entasdfs/externaldomain/incheondfs/infrastructure/provider/feign/IncheonDfsFeignClient.java) | `arstGradeModify()` 메서드 추가, **private(ifint) URL** 베이스로 세팅 |
| Client       | IncheonDfsClient, IncheonDfsClientImpl                                                                                                                             | `arstGradeModify()` 추가                                     |
| Request DTO  | `IncheonDfsArstGradeModifyRequest`                                                                                                                                 | `arstGradeModify` 리스트                                      |
| Response DTO | `IncheonDfsArstGradeModifyResponse`                                                                                                                                | 인천스면세 스펙에 맞게 정의                                            |
| 예외           | `ArstGradeModifyFailedException`                                                                                                                                   | 신규 생성                                                      |


**Request DTO 필드** (이미지 스펙 기준):

- `arstGradeModify`: List of { mberUuid, tfbzMberUuid, oflnSellApplDe, oflnSellAmt, oflnNsalAmt, oflnAstrMbshDsctAmt, applDeEhgtAmt }

**엔드포인트 URL**: `/api/offline/airstar-mbsh-grade-modify` (전체: `https://dev-ifint.incheondfs.kr/api/offline/airstar-mbsh-grade-modify`)

- **FeignClient**: ifint(사설) URL용 private 설정 사용. 기존 `incheon-dfs-api`와 동일 FeignClient에 `@PostMapping` 추가 시, 베이스 URL이 ifint(dev-ifint.incheondfs.kr)를 가리키는 private URL로 세팅되면 됨

**배치 Job명**: `sendAggregatedSalesJob` (ConfirmBillingPaymentJob, ProcessUndeliveryJob과 동일한 동작 기반 네이밍)

### 3.6 금액·환율·회원 매핑


| IF-809 필드           | 출처                                             | 비고                      |
| ------------------- | ---------------------------------------------- | ----------------------- |
| mberUuid            | `MemberPartner.partnerMemberId`                | partner_key=INCHEON_DFS |
| tfbzMberUuid        | `FoMemberKeyCode.getCode()` (예: U00000411)     | Order → Member          |
| oflnSellApplDe      | baseDate                                       | YYYY-MM-DD              |
| oflnSellAmt         | REGULAR_PRICE USD                              | 소수 2자리                  |
| oflnNsalAmt         | PAYMENT_TOTAL USD                              | 소수 2자리                  |
| oflnAstrMbshDsctAmt | 에어스타 3종 할인 KRW 합계                              | 원화                      |
| applDeEhgtAmt       | `ExchangeRateRepository.findBy(KRW, baseDate)` | 1 USD = X 원             |


### 3.7 SendAggregatedSalesBatchService 구체 흐름

```java
// SendAggregatedSalesBatchService (의존성)
private final SettlementIntegrationService settlementIntegrationService;
private final MemberIntegrationService memberIntegrationService;
private final ExchangeRateRepository exchangeRateRepository;
private final IncheonDfsClient incheonDfsClient;

// Writer에서 호출
public void sendAggregatedSales(LocalDate aggregateDate) {
    // 1. SettlementIntegrationService 경유 매출 집계 조회
    List<ArstGradeModifyAggregationData> aggregations =
        settlementIntegrationService.getPosSalesAggregatedByMemberForArstGradeModify(aggregateDate);
    
    if (aggregations.isEmpty()) return;  // arstGradeModify 빈 리스트 시 IF-809 호출 불필요
    
    // 2. 회원별 partnerMemberId 조회 (MemberIntegrationService)
    // 3. 환율 조회 (ExchangeRateRepository.findBy(KRW, aggregateDate))
    // 4. IncheonDfsArstGradeModifyRequest 생성
    // 5. incheonDfsClient.arstGradeModify(request)
}
```

---

## 4. 의존성 및 포트

- **domain/settlement**: `SettlementIntegrationService` 신규 메서드 추가 → `SalesQueryService` → Repository
- **internal-domain/member**: `MemberIntegrationService.getMemberPartnerBy(MemberPartnerCondition)`
- **common/money**: `ExchangeRateRepository.findBy(CurrencyType, LocalDate)`

---

## 5. 확인 완료 사항

1. **IF-809 엔드포인트 경로**: `/api/offline/airstar-mbsh-grade-modify`
2. **POS 주문 채널 공통코드**: `ORDER_CH_CKEY` = `COMMON-CHANNEL-POS` 공통코드 사용
3. **0건 처리**: `arstGradeModify`가 빈 리스트일 때 IF-809 호출하지 않음

---

## 6. 작업 순서

1. **domain/settlement**: `ArstGradeModifyAggregationData` DTO, `SalesQueryService`/Repository에 POS·일자·회원별 집계 메서드 추가
2. **domain/settlement**: `SettlementIntegrationService`(port) 및 `SettlementIntegrationServiceImpl`에 `getPosSalesAggregatedByMemberForArstGradeModify()` 추가
3. **external-domain/incheon-dfs**: IF-809 Request/Response DTO, FeignClient, Client, 예외 클래스 추가
4. **external-domain/incheon-dfs**: `SendAggregatedSalesBatchService` 구현 (SettlementIntegrationService, MemberIntegrationService, ExchangeRateRepository, IncheonDfsClient 호출)
5. **external-domain/incheon-dfs**: Reader, Writer, JobConfig, Launcher, Scheduler 구현 (`SendAggregatedSalesJob`)
6. `.cursor/rules`, `docs` 업데이트

