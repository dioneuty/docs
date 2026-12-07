---
name: Core POS API 리팩토링 검토
overview: 두 컨트롤러는 얇은 파사드로 적절하며, 개선은 하위 Application Service의 책임 분리·거대 클래스 분할·중복 제거(회원/IF-811/클레임사유/shopKey)로 좁힐 수 있다. 리팩토링 후 회귀는 기존 통합/컨트롤러 테스트와 IF 시나리오 점검으로 검증한다. 공통 패키지(auth.uilts) 리네이밍은 타 담당 범위로 제외한다.
todos:
  - id: extract-if805-service
    content: CorePosOrderCommandService.cancelDiscountBenefit → CorePosCancelDiscountBenefitService(가칭) 추출 및 기존 테스트/빈 등록 이전
    status: pending
  - id: split-apply-discount-service
    content: CorePosApplyDiscountBenefitService를 IF-803 오케스트레이션·주문/상품 조립 단위로 분할(단계적, 테스트 유지)
    status: pending
  - id: optional-shopkey-helper
    content: IF-802/803 공통 shopKey 보강 로직을 매퍼/헬퍼로 통합
    status: pending
  - id: dedupe-member-if811
    content: getMemberPartner·IF-811 반품 CSMS 발행·resolveClaimReason 중복을 core-pos 공용 컴포넌트로 추출
    status: pending
  - id: impact-verify
    content: 리팩토링 단계별로 CorePosOrderCommandServiceTest·Interface*ControllerTest 및 관련 모듈 테스트 통과·수동 IF 시나리오 확인
    status: pending
isProject: false
---

# Core POS Interface API 리팩토링 검토

## 범위에서 제외하는 항목

- `**common.security.auth.uilts` 패키지명(오타) 정리**: 다른 담당자 영역이며 수정 불가로 **본 리팩토링 계획·산출물 표에 포함하지 않음**. Core POS 등에서 기존 import 경로를 그대로 사용.

---

## 리팩토링 범위 요약 (우선순위)


| 우선순위 | 범위                                            | 패키지/디렉터리 경계                                               | 비고                                                                                                                                                                        |
| ---- | --------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0   | IF-805 로직 전용 서비스 추출                           | `external-domain/core-pos/.../order/application/service/` | [§1](#1-coreposordercommandservice--if-805만-구조가-다름-우선-검토-가치-높음)                                                                                                           |
| P1   | shopKey + `RequestGoodsDiscountInfo` 보강 한 곳으로 | 위와 동일 + (선택) `.../support` 또는 `.../mapper`                | [§중복-1](#중복-1-shopkey--requestgoodsdiscountinfo-보강-if-802--if-803)                                                                                                        |
| P1   | IF-804/807 간 동일 private 메서드 추출                | 위와 동일                                                     | [§중복-2](#중복-2-회원조회--if-811-반품-측-csms-클레임-사유)                                                                                                                              |
| P2   | `CorePosApplyDiscountBenefitService` 분할       | 동일 모듈 내 다수 클래스                                            | 회귀 범위 큼 [§3](#3-coreposapplydiscountbenefitservice--거대-클래스-구조적-부채)                                                                                                        |
| P3   | IF-803 vs IF-805 **망번호 규칙** 공통화 여부            | 서로 다른 엔드포인트·폴백 규칙                                         | [§중복-3](#중복-3-망번호-결정-if-803-vs-if-805) — **IF-803 분할 시** 망번호는 별도 클래스 없이 `CorePosAirstarCouponPointService`에 둠([§3](#3-coreposapplydiscountbenefitservice--거대-클래스-구조적-부채)) |


**구체적 파일 경계**: 이번 검토의 “Core POS 주문 인터페이스” 관련 소스는 주로 아래에 집중된다.

- `external-domain/core-pos/src/main/java/com/entasdfs/externaldomain/corepos/order/application/service/`
- (중복 추출 시) `.../corepos/order/application/support/` 또는 `.../integration/incheon/` 등 **팀 컨벤션에 맞는 단일 패키지** 1곳에 헬퍼·컴포넌트 배치

---

## 컨트롤러 계층 ([CorePosInterfaceQueryController.java](c:\workspace-megazone\order\external-domain\core-pos\src\main\java\com\entasdfs\externaldomain\corepos\order\presentation\api\CorePosInterfaceQueryController.java), [CorePosInterfaceCommandController.java](c:\workspace-megazone\order\external-domain\core-pos\src\main\java\com\entasdfs\externaldomain\corepos\order\presentation\api\CorePosInterfaceCommandController.java))

- **상태**: `@Valid` + `ResponseUtils.ok(...)` 위임만 수행하는 전형적인 어댑터. 구조상 큰 문제 없음.
- **사소한 정리**: `cancelDiscountBenefit` 메서드의 `return` 들여쓰기가 다른 줄과 불일치(스페이스 1칸). 스타일 통일 정도.

```35:38:c:\workspace-megazone\order\external-domain\core-pos\src\main\java\com\entasdfs\externaldomain\corepos\order\presentation\api\CorePosInterfaceCommandController.java
    @PostMapping("/order/discounts:cancel")
    public CommonResponse<CorePosCancelDiscountBenefitResponse> cancelDiscountBenefit(@Valid @RequestBody CorePosCancelDiscountBenefitRequest request) {
       return ResponseUtils.ok(corePosOrderCommandService.cancelDiscountBenefit(request));
    }
```

---

## 1. `CorePosOrderCommandService` — IF-805만 구조가 다름 (우선 검토 가치 높음)

[CorePosOrderCommandService.java](c:\workspace-megazone\order\external-domain\core-pos\src\main\java\com\entasdfs\externaldomain\corepos\order\application\service\CorePosOrderCommandService.java)에서:


| 메서드                         | 패턴                                                     |
| --------------------------- | ------------------------------------------------------ |
| `applyDiscountBenefit`      | `CorePosApplyDiscountBenefitService` 위임                |
| `changeOrderStatus`         | `CorePosOrderStatusChangeService` 위임                   |
| `returnPartialProducts`     | `CorePosOrderPartialReturnService` 위임                  |
| `paymentOrderConvert`       | `IncheonDfsClient` 직접 호출 (짧음)                          |
| `**cancelDiscountBenefit**` | **망번호 결정 → IF-805 빌드 → 클라이언트 호출 → 응답 매핑이 한 클래스에 ~40줄** |


**권장 방향**: IF-804/807와 동일하게 `**CorePosCancelDiscountBenefitService`(또는 `CorePosOrderDiscountCancelService`)로 추출**하면 `CorePosOrderCommandService`는 “유스케이스 진입 + 트랜잭션 경계”만 남고, 단위 테스트도 IF-805 시나리오에 집중해 작성하기 쉬움.

**추가 메모**:

- 망번호 미존재 시 `IllegalArgumentException` — 프로젝트 전역 예외/에러코드 규약과 맞는지 한 번 확인하는 것이 좋음 (다른 Core POS 흐름은 도메인 예외를 쓰는 경우가 많음).
- `DATE_TIME_FORMATTER`는 IF-805 전용이면 추출된 서비스로 함께 이동.

---

## 2. `CorePosOrderQueryService#getProductDiscounts` — 응집도·테스트 관점

[CorePosOrderQueryService.java](c:\workspace-megazone\order\external-domain\core-pos\src\main\java\com\entasdfs\externaldomain\corepos\order\application\service\CorePosOrderQueryService.java)의 `getProductDiscounts`:

- `AuthenticationUtils.getCorePos()`로 `shopKey`를 꺼내 `RequestGoodsDiscountInfo` 리스트를 보강한 뒤 `CorePosProductResponse.of(...)` 호출.
- **IF-802와 IF-803** 모두 `shopKey`/상품 할인 정보를 다루므로, 장기적으로는 **“인증 컨텍스트에서 shopKey 주입” 로직을 공통 컴포넌트 또는 `CorePosProductRequest` 팩토리/매퍼**로 묶으면 중복·단위 테스트가 줄어듦 (현재 [CorePosApplyDiscountBenefitService](c:\workspace-megazone\order\external-domain\core-pos\src\main\java\com\entasdfs\externaldomain\corepos\order\application\service\CorePosApplyDiscountBenefitService.java)도 동일 `AuthenticationUtils` 사용 — **패키지 리네이밍은 제외**, 호출 방식만 유지).

리팩토링 긴급도는 **중간** — 동작은 명확하고 라인 수도 짧음.

---

## 3. `CorePosApplyDiscountBenefitService` — 거대 클래스 (구조적 부채)

해당 파일은 **1500줄 이상** 규모(IF-803 + 주문 생성/갱신 + 상품·환율·망취소 등이 한 클래스에 집중).

**기존 코드베이스 네이밍 참고** (동일 모듈·인접 모듈에서 이미 쓰는 패턴):

- 유스케이스 단위 애플리케이션 서비스: `CorePosOrderCommandService`, `CorePosOrderQueryService`, `CorePosOrderStatusChangeService`, `CorePosOrderPartialReturnService` — 접미사 `**Service`**.
- 인천 DFS 주문 연동: `IncheonDfsOrderCommandService`, `IncheonDfsDiscountBenefitService` 등 — 역시 `**Service`** (`external-domain/incheon-dfs/.../order/application/service/`).
- 이벤트 리스너만 예외적으로 `CorePosCsmsEventHandler` — 접미사 `**Handler`**.
- `core-pos`의 `order/application/service`에는 **Orchestrator / Assembler / Builder / Support** 접미사 클래스가 없으므로, 분할 시에도 `**CorePos…​…Service`** 를 기본으로 맞춘다.
- **IF 스펙 번호(802/803 등)는 클래스명에 넣지 않는다.** 인터페이스 문서와의 대응은 **Javadoc·주석**(`@see IncheonDfsClient#useAirstarCouponPoint`, `IF-803` 등)으로 남긴다. 코드베이스에 이미 있는 **Airstar / CouponPoint / IncheonDfs** 용어로 식별한다.

**분할 후 역할**: `CorePosApplyDiscountBenefitService`는 **유스케이스 진입·트랜잭션·단계 순서 조율**만 남기고, 아래 **신규 클래스(동일 패키지 `.../order/application/service/` 가정)** 로 private 메서드를 이전한다. 책임 경계가 맞지 않으면 병합·이름만 조정 가능.


| 분할 대상 클래스명                                       | 옮길 책임(현재 메서드 기준)                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **CorePosAirstarCouponPointService**             | **망번호(`resolveNetworkNumber`)** — 외부 POS 주입이 주 경로이므로 **별도 Resolver 클래스 없이** 본 클래스에 private(요청 trim, 망취소(02) 시 `billNumber`→DB 폴백, 검증). 이어서 `toIf803ApplyDiscountBenefitRequest`, `createGdsDsctUseInfo`, `IncheonDfsCouponPointUseRequest` 조립, `incheonDfsClient.useAirstarCouponPoint`, `tryRollbackIf803WithReqType02`(망취소 롤백) |
| **CorePosIncheonDfsOrderFromCouponPointService** | `createIncheonDfsOrder`, `createIncheonDfsOrderProduct`, `createIncheonDfsOrderProductWithReflection`, `convertOrderStatus`, `parseDepartureDatetime`, `resolveOrderTotalTierUsd`, `resolveOrderTotalTierKrw`, `getProductKeyByCoreProductCode`                                                                                  |
| **CorePosCouponPointResponseAmountService**      | `getExchangeRate`, `multiCurrencyFromUsdAndKrw`, `extractProductPartnerDiscount` / `Coupon` / `Point`, `extractPaymentPartnerDiscount` / `Coupon` / `Point`, `createProductPaymentAmount`, `extractPaymentTotal`                                                                                                                 |
| **CorePosOfflineProductApplyService**            | `getProductPriceMemberships`, `validateOfflineProducts`, `createOfflineProductDummyMembership`, `addOfflineProductDummyMemberships`, `validateOfflineProductStockAvailable`                                                                                                                                                      |
| **CorePosApplyDiscountOrderLifecycleService**    | `updateOrder`, 신규 주문 분기의 저장·상태로그·금액·인도증(`issue`/`reassign`) 전체, `getAirportTerminalByShopKey`, `assignShopToOrderProducts`, `getOrderOperator`                                                                                                                                                                                   |


**참고**:

- 망번호는 **외부 POS에서 주입**하는 것이 기본 흐름이므로, `**CorePosAirstarCouponPointService` 한 클래스**에 IF-803 요청 직전까지 묶는 편이 응집도에 맞다.
- `applyDiscountBenefit` 본문에 남는 것: 인증·`PartnerLinkContextHolder`·Step 순서·예외 매핑 정도.

이 작업은 회귀 범위가 크므로 **테스트([CorePosOrderCommandServiceTest](c:\workspace-megazone\order\external-domain\core-pos\src\test\java\com\entasdfs\externaldomain\corepos\order\application\service\CorePosOrderCommandServiceTest.java) 등)와 함께** 진행하는 것이 안전함.

---

## 중복 코드 분석 (코드베이스 기준)

### 중복-1: shopKey + `RequestGoodsDiscountInfo` 보강 (IF-802 · IF-803)

- **위치 1**: `CorePosOrderQueryService#getProductDiscounts` — `stream().map(RequestGoodsDiscountInfo.withShopKey(info, shopKey))`.
- **위치 2**: `CorePosApplyDiscountBenefitService#applyDiscountBenefit` (초반) — 동일 스트림 패턴 후 `request.withRequestGoodsDiscountInfos(...)`.
- **판단**: 문장 단위로 동일에 가깝다. **단일 보조 클래스(예: `CorePosGoodsDiscountInfoService` — 상태 없으면 `@Service` 또는 `final` 유틸)** 로 모으면 IF-802/803 양쪽 테스트가 짧아짐.
- **범위**: `external-domain/core-pos/.../order/application/` 하위 신규 1파일 + 위 2파일 수정. `AuthenticationUtils` import는 기존 유지.

### 중복-2: 회원 조회 + IF-811 반품 측 CSMS + 클레임 사유

- `**getMemberPartner(FoMemberKeyCode)`**  
  - `CorePosOrderStatusChangeService` (private, 주석 포함 거의 동일)  
  - `CorePosOrderPartialReturnService` (private, 동일 구현)  
  - 둘 다 `IncheonDfsPartnerService.getIncheonDfsPartnerKey()` + `MemberPartnerCondition` + `memberIntegrationService.getMemberPartnerBy`.
- `**resolveClaimReason(String)`**  
  - `CorePosOrderStatusChangeService` (private)  
  - `CorePosOrderPartialReturnService` (private)  
  - 로직 동일: 공백 시 `CUSTOMER_CHANGE_OF_MIND`, `ClaimReason.of` 실패 시 fallback.
- **IF-811 반품 흐름**  
  - `CorePosOrderStatusChangeService#sendCsmsInfoForReturn` — `getReturnSalesByForPos` → `Claim` → `toSalesPartner` → `getMemberPartner` → `IncheonDfsSendCsmsInfoRequest.ofForOfflinePos`(..., `IncheonDfsSaleType.RETURN`, ...) → `SendCsmsInfoForPosEvent`.  
  - `CorePosOrderPartialReturnService#sendCsmsInfoForPartialReturn` — 동일한 후반부 체인(매출 조회 경로만 동일 패턴).
- **판단**: 회원 조회·클레임 사유는 **그대로 공용 메서드로 빼기 좋음**. IF-811 반품 CSMS는 매출/클레임 조회 진입이 IF-804 취소 vs IF-807 부분반품에서 약간 다르므로, **공통 private를 한 컴포넌트로 옮길 때는 “이벤트 발행 직전까지” 또는 “동일 인자로 `SendCsmsInfoRequest` 만드는 팩토리 메서드”** 수준으로 범위를 나누는 것이 안전하다.
- **권장 범위 (구체)**  
  - **최소**: `CorePosIncheonMemberService` 등 (가칭)에 `loadMemberPartnerForIncheonDfs(FoMemberKeyCode)` + `resolveClaimReasonForPos(String)` 만 두고, 두 서비스에서 위임.  
  - **확장**: 반품 CSMS용 `CorePosOfflineReturnCsmsService`(가칭)에서 후반부 통합 — 이때 `StatusChange` / `PartialReturn`의 Sales 조회 차이는 **호출 측에서 Sales/Claim만 넘기도록** 시그니처 설계.

### 중복-3: 망번호 결정 (IF-803 vs IF-805)

- **IF-803** (`resolveNetworkNumber`): 요청값 trim 우선, 망취소(02)면 `billNumber` → 배송/주문으로 DB 폴백, 그 외 필수 검증. 분할 시 `**CorePosAirstarCouponPointService` 내부 private**로 통합(별도 망번호 전용 클래스 없음, [§3](#3-coreposapplydiscountbenefitservice--거대-클래스-구조적-부채)).
- **IF-805** (`cancelDiscountBenefit`): 요청 `networkNumber` 있으면 trim, 없으면 `getNetworkNumberByPartnerOrderCodeForPos(offlineOrderCode)`.
- **판단**: 두 IF는 입출력·폴백 규칙이 달라 **한 메서드로 강제 통합하기 어렵다**. IF-803/805 **사이**의 공통 추출은 **선택(P3)** — IF-803 쪽 `CorePosAirstarCouponPointService` 내부 통합과는 별 이슈.

### 기타: `AuthenticationUtils.getCorePos()` 호출 빈도

- `CorePosApplyDiscountBenefitService` 내 **여러 지점**(진입, `createIncheonDfsOrderProduct` 등)에서 반복 호출. 중복 “제거”라기보다 **한 번 조회해 인자로 전달**하면 가독성·테스트 용이성이 좋아짐 — Apply 서비스 분할(P2)과 함께 검토.

### 기타: 시스템 운영자 키

- `CorePosOrderStatusChangeService` / `CorePosOrderPartialReturnService`에 `SYSTEM_OPERATOR_KEY` + `getOperatorKey` 패턴. DTO(`CorePosOrderStatusChangeRequest`, `CorePosApplyDiscountBenefitRequest`)에 기본값 `new OperatorKeyCode(0)`이 이미 있음. **완전 통합은 필수 아님**, 필요 시 `OperatorKeyCode`용 소규모 util 한 곳.

---

## 리팩토링 시 산출물 표 (실행 시 채워 넣기)

아래는 **작업별로 예상되는 생성·수정 범위**를 한눈에 보기 위한 틀이다. 실제 구현 후 경로·클래스명은 확정에 맞게 갱신한다.

### A. IF-805 전용 서비스 추출 (`cancelDiscountBenefit`)


| 구분     | 경로(예시)                                                                               | 생성/수정  | 변경·추가 코드 요약                                                                                                                                                                       |
| ------ | ------------------------------------------------------------------------------------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 신규     | `external-domain/core-pos/.../service/CorePosCancelDiscountBenefitService.java` (가칭) | **생성** | 망번호 결정, `cancelDateTime`, `IncheonDfsCancelDiscountBenefitRequest` 조립, `incheonDfsClient.cancelDiscountBenefit`, `CorePosCancelDiscountBenefitResponse` 매핑, `DATE_TIME_FORMATTER` |
| 수정     | `.../CorePosOrderCommandService.java`                                                | **수정** | 위 로직 제거, 신규 서비스 주입 후 `cancelDiscountBenefit` 한 줄 위임, 불필요 import 정리                                                                                                                |
| 수정     | `CorePosOrderCommandServiceTest.java` (해당 케이스 존재 시)                                  | **수정** | Mock 대상이 신규 서비스로 바뀌면 스텁/검증 대상 조정                                                                                                                                                  |
| 신규(선택) | `CorePosCancelDiscountBenefitServiceTest.java`                                       | **생성** | IF-805 단위 시나리오(망번호 요청값/DB 조회, `ALREADY_CANCELLED`, data null 등)                                                                                                                   |


### B. `CorePosApplyDiscountBenefitService` 분할

**신규 클래스(파일) — §3 표와 동일**


| 구분  | 경로(예시)                                                          | 생성/수정  | 비고                                                  |
| --- | --------------------------------------------------------------- | ------ | --------------------------------------------------- |
| 신규  | `.../service/CorePosAirstarCouponPointService.java`             | **생성** | 망번호(`resolveNetworkNumber`) 포함·IF-803 DTO·호출·망취소 롤백 |
| 신규  | `.../service/CorePosIncheonDfsOrderFromCouponPointService.java` | **생성** | `IncheonDfsOrder` / `IncheonDfsOrderProduct` 조립     |
| 신규  | `.../service/CorePosCouponPointResponseAmountService.java`      | **생성** | 환율·통화·응답 금액/할인 VO                                   |
| 신규  | `.../service/CorePosOfflineProductApplyService.java`            | **생성** | 오프라인 상품 검증·멤버십 더미                                   |
| 신규  | `.../service/CorePosApplyDiscountOrderLifecycleService.java`    | **생성** | 주문 갱신·신규 생성·인도증                                     |
| 수정  | `.../service/CorePosApplyDiscountBenefitService.java`           | **수정** | 위 **5종** 주입 후 조율만, `@Transactional` public API 유지   |
| 수정  | `CorePosOrderCommandServiceTest.java` 등                         | **수정** | 동작 동일 검증                                            |


### C. shopKey 보강 공통화 (선택)


| 구분  | 경로(예시)                                                  | 생성/수정  | 변경·추가 코드 요약                                               |
| --- | ------------------------------------------------------- | ------ | --------------------------------------------------------- |
| 신규  | `.../service/CorePosGoodsDiscountInfoService.java` (가칭) | **생성** | `CorePos`/`shopKey` + `List<RequestGoodsDiscountInfo>` 보강 |
| 수정  | `CorePosOrderQueryService.java`                         | **수정** | `getProductDiscounts`에서 위 서비스(또는 유틸) 호출로 치환               |
| 수정  | `CorePosApplyDiscountBenefitService.java` (해당 구간)       | **수정** | 동일 로직 사용으로 중복 제거                                          |


### D. IF-804/807 중복 제거 (회원·클레임 사유·IF-811 반품 CSMS)


| 구분     | 경로(예시)                                                            | 생성/수정  | 변경·추가 코드 요약                                         |
| ------ | ----------------------------------------------------------------- | ------ | --------------------------------------------------- |
| 신규     | `.../service/CorePosIncheonMemberService.java` 등 (가칭)             | **생성** | `getMemberPartner` 통합, (선택) `resolveClaimReason` 통합 |
| 수정     | `CorePosOrderStatusChangeService.java`                            | **수정** | private 중복 제거, 서비스 주입 또는 static 호출                  |
| 수정     | `CorePosOrderPartialReturnService.java`                           | **수정** | 동일                                                  |
| 신규(선택) | `.../service/CorePosOfflineReturnCsmsService.java` (가칭)           | **생성** | 반품/부분반품 공통 `SendCsmsInfoRequest` 조립만 담당 시           |
| 수정     | 위 두 서비스의 `sendCsmsInfoForReturn` / `sendCsmsInfoForPartialReturn` | **수정** | 팩토리·이벤트 발행 위임                                       |
| 수정     | 통합 테스트·기존 IF-804/807 시나리오                                         | **수정** | 동작 동일 검증                                            |


### E. IF-803 vs IF-805 망번호 규칙 (선택, P3)

IF-803 분할 시 망번호 전용 파일은 만들지 않는다([§3](#3-coreposapplydiscountbenefitservice--거대-클래스-구조적-부채), [§B](#b-coreposapplydiscountbenefitservice-분할)). 아래는 **두 IF 간** 공통화를 검토할 때만 해당한다.


| 구분     | 경로(예시)                                                 | 생성/수정        | 변경·추가 코드 요약                              |
| ------ | ------------------------------------------------------ | ------------ | ---------------------------------------- |
| 문서/주석만 | `CorePosAirstarCouponPointService` 내부 vs IF-805 취소 서비스 | **수정 없음 가능** | “POS 주입 vs 오프라인주문코드 조회” 등 규칙 차이를 주석으로 고정 |
| 신규(선택) | `NetworkNumberResolution` 인터페이스 + IF-803/805 구현체 2개    | **생성**       | 강제 통합보다는 **이름·경계 명확화** 목적이면 충분           |


---

## 리팩토링 영향도 및 정상 동작 검증

**전제**: HTTP 경로·요청/응답 DTO·`CorePosOrderCommandService` / `CorePosOrderQueryService`의 **public 시그니처를 유지**하면, 외부 POS·게이트웨이·Feign 소비자는 **변경 없이** 동작해야 한다. 깨짐은 주로 **내부 위임 구조·트랜잭션 경계·스레드 로컬(컨텍스트)·빈 라이프사이클**에서 발생한다.

### 작업별 위험 요소·완화


| 작업                  | 영향받는 런타임 경계                                                 | 주요 리스크                                                                                                                      | 완화                                                                                                         |
| ------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| IF-805 서비스 추출       | `CorePosOrderCommandService#cancelDiscountBenefit` → 신규 서비스 | `@Transactional`이 진입점에만 있으면 하위는 동일 트랜잭션(기본 전파). 빈 미등록·순환 참조                                                                 | 진입 `@Transactional` 유지, 단위 테스트로 IF-805 Mock 검증                                                             |
| Apply 서비스 분할        | IF-803~주문저장·인도증까지 한 트랜잭션                                    | **같은 트랜잭션 안에서** 헬퍼를 다른 `@Service`로 쪼갤 때 불필요한 `REQUIRES_NEW` 도입 금지. `PartnerLinkContextHolder` / `PartnerLinkLog` 키 읽기 순서 변경 | 분할 클래스는 **일반 `@Service` + 기본 전파**만 사용. 진입은 기존 `CorePosApplyDiscountBenefitService#applyDiscountBenefit` 유지 |
| IF-811 이벤트·회원 중복 제거 | `SendCsmsInfoForPosEvent` → `CorePosCsmsEventHandler`       | 이벤트 페이로드·발행 시점(커밋 후) 변경 시 IF-811 호출 누락/중복                                                                                   | 기존 `Events.publish` + 리스너 패턴 유지, 시그니처만 헬퍼로 이동                                                              |
| shopKey 헬퍼          | IF-802 조회·IF-803 적용                                         | `null` shopKey·빈 리스트 처리 분기 실수                                                                                               | 기존 동작과 동일한 단위 테스트 또는 스냅샷 비교                                                                                |


### 자동 회귀 (우선 실행)


| 테스트                                     | 경로                                                                                                                                                                                                                                       | 커버하는 범위                                                                          |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `CorePosOrderCommandServiceTest`        | [external-domain/core-pos/.../CorePosOrderCommandServiceTest.java](c:\workspace-megazone\order\external-domain\core-pos\src\test\java\com\entasdfs\externaldomain\corepos\order\application\service\CorePosOrderCommandServiceTest.java) | IF-803 적용: 오프라인/온라인/혼합·망취소(02)·망번호 폴백·기존주문 업데이트 등 (`applyDiscountBenefit_`* 메서드) |
| `CorePosInterfaceCommandControllerTest` | [CorePosInterfaceCommandControllerTest.java](c:\workspace-megazone\order\external-domain\core-pos\src\test\java\com\entasdfs\externaldomain\corepos\order\presentation\api\CorePosInterfaceCommandControllerTest.java)                   | 컨트롤러 → 커맨드 서비스 위임·모킹 응답                                                          |
| `CorePosInterfaceQueryControllerTest`   | [CorePosInterfaceQueryControllerTest.java](c:\workspace-megazone\order\external-domain\core-pos\src\test\java\com\entasdfs\externaldomain\corepos\order\presentation\api\CorePosInterfaceQueryControllerTest.java)                       | IF-802 `discounts:find`                                                          |


리팩토링 PR/머지 전 **위 테스트 전부 통과**를 성공 기준으로 둔다. (프로젝트 루트에서 `external-domain/core-pos` 모듈만 골라 실행해도 됨 — 실제 명령은 팀 Gradle 래퍼 규칙에 맞출 것.)

### 수동·통합 시나리오 (테스트가 Mock 위주인 구간 보완)

- **IF-802**: 할인 조회, 인증 기반 `shopKey` 보강 후 상품 조회와 동일 응답.
- **IF-803**: 정상 적용·망취소(02)·Partner 링크 로그 키·인도증(bill) 재할당/신규.
- **IF-805**: 망번호 요청/DB 폴백·`ALREADY_CANCELLED`·data null 응답 매핑.
- **IF-804 / IF-807**: 상태 변경·부분반품 후 IF-811 이벤트(회원 헬퍼 추출 시 특히).

### 체크리스트 (머지 전)

- 신규 `@Service`가 Spring 컴포넌트 스캔 범위(`core-pos` 모듈)에 포함되는가.
- `CorePosOrderCommandServiceTest`의 `@MockitoBean IncheonDfsClient` 등 **기존 Mock이 분할 후에도 동일 빈에 연결**되는가(필요 시 `@Import` 또는 테스트 설정 보강).
- `@Transactional`은 **외부 진입점**(Controller가 호출하는 서비스 메서드)에 남아 있는가.
- `PartnerLinkContextHolder` / `AuthenticationUtils` 사용 순서가 리팩토링 전과 동일한가(IF-803 초반).

### 병렬 에이전트 활용 가능 여부

프로젝트 스킬 [parallel-agent-workflow](c:\workspace-megazone\order.cursor\skills\parallel-agent-workflow\SKILL.md) 기준으로, 병렬은 **서로 다른 파일만 수정**할 때 유효하고, **동일 파일(특히 `CorePosApplyDiscountBenefitService.java`)을 여러 에이전트가 동시에 건드리면 충돌·불일치 위험이 크다.**


| 구분             | 병렬 적합                                                                                                         | 이유                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| **적합**         | IF-805 전용 `CorePosCancelDiscountBenefitService` 신규 + `CorePosOrderCommandService`만 위임 변경                      | 신규 파일 1 + 기존 1파일, Apply 거대 클래스와 **경로 분리** 가능                    |
| **적합**         | `CorePosIncheonMemberService` 신규 + `CorePosOrderStatusChangeService` / `CorePosOrderPartialReturnService`만 위임 | Apply와 **파일 겹침 없음**이면 병렬 후보                                     |
| **적합**         | `CorePosGoodsDiscountInfoService` 신규 + `CorePosOrderQueryService` + Apply 초반만 수정                              | Apply를 건드리므로 **다른 에이전트와 동시에 Apply 수정은 비권장** — 순차 또는 Apply 담당 1인 |
| **비적합(순차 권장)** | `CorePosApplyDiscountBenefitService` 분할(여러 신규 `*Service` + 기존 파일 대량 삭제/위임)                                    | **한 파일에 수렴**하므로 한 에이전트(또는 단계별 머지)가 안전                           |
| **참고**         | 스킬의 기본 금지: 로직·시그니처 변경을 동반한 대규모 리팩터를 병렬 패턴에 넣지 않는다                                                             | 주석·문서·기계적 수정 위주가 원래 쓰임새                                         |


**실무 권장**: (1) **독립 슬라이스**(IF-805, 회원/IF-811 중복, shopKey)를 먼저 병렬 또는 병렬에 가깝게 진행, (2) **Apply 분할**은 **신규 클래스 파일을 에이전트별로 나눴다가**, 마지막에 **한 에이전트가 `CorePosApplyDiscountBenefitService`만 줄이는 통합** 또는 순차 머지. (3) 슬라이스별 **파일 목록 고정**·`git status`로 범위 검증은 [reference.md](c:\workspace-megazone\order.cursor\skills\parallel-agent-workflow\reference.md) 절차 따름.

---

## 요약 다이어그램 (현재 의존)

```mermaid
flowchart LR
  QCtrl[CorePosInterfaceQueryController]
  CCtrl[CorePosInterfaceCommandController]
  QSvc[CorePosOrderQueryService]
  CSvc[CorePosOrderCommandService]
  Apply[CorePosApplyDiscountBenefitService]
  Status[CorePosOrderStatusChangeService]
  Partial[CorePosOrderPartialReturnService]
  Dfs[IncheonDfsClient]
  QCtrl --> QSvc
  CCtrl --> CSvc
  CSvc --> Apply
  CSvc --> Status
  CSvc --> Partial
  CSvc --> Dfs
  Apply --> Dfs
```



**결론**: 컨트롤러는 리팩토링 우선순위가 낮다. **실질적 개선**은 (1) IF-805 전용 서비스 추출, (2) **shopKey 보강·회원/클레임/IF-811 반품 측 중복 제거**(위 표 D·C), (3) `CorePosApplyDiscountBenefitService` 분할(망번호는 `**CorePosAirstarCouponPointService`에 통합**, 별도 Resolver 클래스 없음), (4) IF-803 vs IF-805 **망번호 규칙** 공통화는 **선택(P3)** 순으로 두는 것이 타당하다. **정상 동작 여부는 [리팩토링 영향도 및 정상 동작 검증](#리팩토링-영향도-및-정상-동작-검증)의 자동·수동 기준으로 확인**한다. **병렬 에이전트**는 [위 절](#병렬-에이전트-활용-가능-여부)처럼 파일 겹침이 없는 슬라이스에 한한다. 공통 패키지 `auth.uilts` 정리는 **본 계획 범위 밖**이다.