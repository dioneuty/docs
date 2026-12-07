---
name: slack-alarm-triage
description: >-
  Slack·모니터링 알람에 찍힌 짧은 로그(스택 일부, trace, 서비스 태그)만으로 order 서비스 장애를 빠르게 분류합니다.
  인바운드/아웃바운드 API, IF 번호, DB 링크 로그 조회, 다음 액션(스킬·코드 위치)을 안내합니다.
  트리아지 시 가능하면 MCP DBHub(user-DBHub)의 execute_sql로 tb_partner_api_link_log 등을 조회 시도한다.
  Use when the user pastes Slack alerts, APM snippets, truncated ERROR logs, or asks to triage production errors quickly.
---

# Slack 알람 빠른 트리아지 (order)

## 언제 쓰는지

- Slack/알림에 **한두 줄 로그·스택 상단·trace만** 올아온 경우
- `[BO,incheondfs-if,0]` 같이 **호출 주체 태그**만 있는 경우
- **어느 API·인바운드인지**부터 잡아야 할 때

## 1. 알람 텍스트에서 꺼낼 것 (순서)

1. **시각** (KST / UTC 구분)
2. **trace_id** — 보통 MDC `[xxxxxxxx...-yyyyyyyy...]` 앞/뒤 32hex, 또는 `-` 앞 한 덩어리만 있음
3. **예외 타입·메시지** 한 줄 (`InvalidOrderAmountException`, `code 6000` 등)
4. **스레드/리소스 힌트** — `nio-8080-exec-*` → HTTP 요청 처리 중
5. **태그** — `BO,incheondfs-if` → 스마트면세 연동 계열 인바운드가 **후보**

## 2. order에서 제일 빠른 근거: `tb_partner_api_link_log`

**먼저 링크 로그**로 API를 특정한다 (애플리케이션 로그 전체보다 빠를 때가 많음). DB는 **가능하면 §2 `DBHub(MCP)로 조회 시도`** 로 실행하고, 불가하면 수동으로 동일 SQL을 실행한다.

```sql
-- trace 한 덩어리로 (앞 32자만 있어도 LIKE)
SELECT log_key, trace_id, api_key, domain_key, resp_status, req_dttm, resp_dttm,
       LEFT(req_body, 400) AS req_snip, resp_body
FROM entasdfsdb.tb_partner_api_link_log
WHERE trace_id LIKE '%{TRACE_PREFIX}%'
ORDER BY req_dttm DESC
LIMIT 10;
```

`api_key` → 실제 경로:

```sql
SELECT api_key, partner_key, api_path
FROM entasdfsdb.tb_partner_api
WHERE api_key = ?;
```

- 예: `api_key = 326` → `POST /order/partners/incheon-dfs/orders` (IF-401 주문요청 **인바운드**)
- `path_var` 가 비어 있으면 보통 **path에 path variable 없음**

### DBHub(MCP)로 조회 시도

- **가능하면** Cursor MCP 서버 **`user-DBHub`** 의 **`execute_sql`** 도구로 §2의 링크 로그·`tb_partner_api` SQL을 실행해 API·경로를 확정한다. 도구 호출 전 MCP 도구 스키마(파라미터명·제약)를 확인한다.
- DBHub 미설정·미연결·권한 오류 등으로 실패하면 → 동일 SQL을 수동으로 실행하거나 애플리케이션 로그로 보완한다.
- MDC가 `32hex-32hex` 두 덩어리일 때 `tb_partner_api_link_log.trace_id`는 **앞 32hex만** 저장되는 경우가 많다. 히트가 없으면 앞·뒤 각각 `LIKE '%…%'`로 시도하고, trace가 잘렸다면 **§1 시각 기준 ±몇 분**으로 `req_dttm` 구간 조건을 추가한다.

## 3. 인바운드 vs 아웃바운드 (경복궁 order 기준)

| 구분 | 의미 | 예시 |
|------|------|------|
| **인바운드** | 상대가 우리 `order` HTTP API 호출 | `POST /order/partners/incheon-dfs/...`, Core POS가 호출하는 경로 등 |
| **아웃바운드** | 우리가 Feign 등으로 스면세/타 시스템 호출 | `IncheonDfsFeignClient` — IF-802/803/804… |

알람만으로 “IF-803이냐”처럼 보이면 **링크 로그의 `api_path`로 먼저 확정**한다.  
**IF-401 주문요청** (`.../incheon-dfs/orders`) 처리에는 **IF-803 Feign이 같은 스레드에 없다** — 금액 예외는 **`IncheonDfsCreateOrderRequest.toEntity`** 쪽이 우선 의심.

## 4. `code:6000` + `CommonControllerAdvice` / 도메인 오류

- HTTP 400 + JSON `code` **6000** 근처 → 전역 처리된 **도메인/비즈니스 오류**가 많음
- 메시지가 예외 FQCN+메시지 그대로인 경우도 있음 → **실제 원인은 메시지 본문**과 **`throw` 지점** grep

## 5. 다음에 넘길 스킬

| 단계 | 스킬 |
|------|------|
| 스택·예외 계층·CustomErrorCode | `log-error-analyzer` |
| 패키지·클래스 위치 탐색 | `order-project-structure-navigator` |
| IF 추가/연동 체크리스트 | `external-interface-if-connector` |

## 6. 사용자에게 돌려줄 답변 형식 (짧게)

1. **무슨 API인지** (메서드 + path, 인바운드 여부)
2. **가능하면** `log_key` / `ordrRqstId` 등 요청 식별자
3. **코드 상 의심 메서드** (한 파일·한 줄까지 가능하면)
4. **스면세 IF 번호를 붙일 때는** 링크 로그·컨트롤러 주석으로 **근거를 붙일 것** (추측만 하지 말 것)

## 주의

- Slack 메시지는 **개인정보·주문번호** 포함 가능 → 외부 공유 시 마스킹
- trace가 잘려 있으면 **시각 ± 몇 분**으로 `tb_partner_api_link_log` 시간 범위 검색
