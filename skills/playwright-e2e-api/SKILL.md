---
name: playwright-e2e-api
description: API E2E 테스트를 Playwright(TypeScript)로 추가할 때 사용합니다. Core POS/인천DFS IF API 대상. request 픽스처로 HTTP API 직접 호출, validRequest 팩토리·헬퍼 패턴. Use when adding API E2E tests, Playwright API testing, or Core POS/IF API verification.
---

# Playwright E2E API

새 API에 Playwright E2E 테스트를 추가할 때 이 스킬을 사용하세요. **브라우저 없이** `request` 픽스처로 HTTP API를 직접 호출하는 패턴입니다.

## 사용 시점

- Core POS / 인천DFS IF API E2E 테스트 추가
- 새 `*Controller`에 대한 API 수준 검증
- 정상/Validation/인증/엣지/스키마 케이스 일괄 작성

---

## 핵심 패턴

| 요소 | 설명 |
|------|------|
| `request` 픽스처 | `async ({ request })` — APIRequestContext, 브라우저 미사용 |
| `request.post(ENDPOINT, { data: body })` | baseURL + 상대 경로, JSON body |
| `validRequest(overrides)` | 기본 요청 팩토리, overrides로 변형 |
| `postXxx(request, body)` | 공통 POST 헬퍼 |
| `test.describe()` | Success / Validation / Authentication / Edge / Schema 그룹 |

## 검증 문법

```ts
expect(res.status()).toBe(200);
const json = await res.json();
expect(json.code).toBe('0000');
expect(json.data).toHaveProperty('fieldName');
```

---

## 체크리스트

- [ ] `e2e-tests/` 내 `tests/*.spec.ts` 파일 생성
- [ ] `playwright.config.ts` — baseURL(8092), `X-Api-Key` 헤더
- [ ] `ENDPOINT` 상수 + `validRequest(overrides)` + `postXxx(request, body)` 구조
- [ ] 성공 / Validation / 인증 / 엣지 / 스키마 그룹별 `test.describe` 작성
- [ ] 서버 localhost:8092 기동 후 `cd e2e-tests && npm run test` 실행

---

## 실행

```bash
cd e2e-tests
npm install
npx playwright install   # 최초 1회
npm run test
# 또는 특정 파일: npm run test -- if802
```

---

## 참고

- **실행 가능 템플릿**: [reference.md](reference.md) — ts 파일 없이도 새 API 테스트 작성 가능
- **실제 구현** (있을 경우): `e2e-tests/tests/if802-discounts-find.spec.ts`
- **실패 케이스 문서**: json-failure-response-doc 스킬, `docs/corepos_order_*_실패응답.jsonc`
