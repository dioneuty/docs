# Playwright E2E API — 실행 가능 템플릿

이 문서는 `e2e-tests/tests/if802-discounts-find.spec.ts`가 없어도 새 API 테스트를 작성할 수 있도록 템플릿을 인라인 포함합니다.

---

## 1. playwright.config.ts

```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: 'http://localhost:8092',
    extraHTTPHeaders: {
      'Content-Type': 'application/json',
      'X-Api-Key': process.env.CORE_POS_API_KEY || 'dev_ak_e4bb3f07ce4f481b84fb1f5d5381cb66',
    },
  },
  reporter: [['html', { open: 'never' }], ['list']],
});
```

## 2. package.json 의존성·스크립트

```json
{
  "scripts": {
    "test": "npx playwright test",
    "test:if802": "npx playwright test if802",
    "test:report": "npx playwright show-report"
  },
  "devDependencies": {
    "@playwright/test": "^1.58.2"
  }
}
```

---

## 3. spec 파일 기본 구조

```ts
import { test, expect, APIRequestContext } from '@playwright/test';

const ENDPOINT = '/order/partners/corepos/order/your-api:action';

function validRequest(overrides?: Record<string, unknown>) {
  return {
    // 필수 필드 기본값
    field1: 'value1',
    field2: 'value2',
    items: [{ sku: 'SKU001', quantity: 1 }],
    ...overrides,
  };
}

async function postApi(request: APIRequestContext, body: Record<string, unknown>) {
  return request.post(ENDPOINT, { data: body });
}
```

---

## 4. Success 케이스 예시

```ts
test.describe('Success Cases', () => {
  test('TC-001: 정상 요청 → 200, code 0000', async ({ request }) => {
    const res = await postApi(request, validRequest());
    expect(res.status()).toBe(200);

    const json = await res.json();
    expect(json.code).toBe('0000');
    expect(json.data).toBeTruthy();
  });

  test('TC-002: overrides로 변형 요청', async ({ request }) => {
    const res = await postApi(request, validRequest({ field1: 'other' }));
    expect(res.status()).toBe(200);
    const json = await res.json();
    expect(json.code).toBe('0000');
  });
});
```

---

## 5. Validation Failure 예시

```ts
test.describe('Failure Cases - Validation', () => {
  test('TC-101: 필수 필드 빈 문자열 → 400', async ({ request }) => {
    const res = await postApi(request, validRequest({ field1: '' }));
    expect(res.status()).toBe(400);
  });

  test('TC-102: 필드 null → 400', async ({ request }) => {
    const res = await postApi(request, validRequest({ field2: null }));
    expect(res.status()).toBe(400);
  });
});
```

---

## 6. Authentication 예시

```ts
test.describe('Failure Cases - Authentication', () => {
  test('TC-109: 잘못된 API Key → 401/403', async ({ request }) => {
    const res = await request.post(ENDPOINT, {
      data: validRequest(),
      headers: { 'X-Api-Key': 'invalid_key' },
    });
    expect([401, 403]).toContain(res.status());
  });
});
```

---

## 7. Edge Case 예시

```ts
test.describe('Edge Cases', () => {
  test('TC-201: 빈 배열 요청', async ({ request }) => {
    const res = await postApi(request, validRequest({ items: [] }));
    expect(res.status()).toBe(200);
    const json = await res.json();
    expect(json.code).toBe('0000');
  });

  test('TC-202: 존재하지 않는 리소스', async ({ request }) => {
    const res = await postApi(request, validRequest({ sku: 'NONEXISTENT' }));
    expect(res.status()).toBe(200);
    const json = await res.json();
    expect(json.code).toBe('0000');
    // null 또는 빈 데이터
  });
});
```

---

## 8. Response Schema 검증 예시

```ts
test.describe('Response Schema Validation', () => {
  test('최상위 구조 검증', async ({ request }) => {
    const res = await postApi(request, validRequest());
    const json = await res.json();
    expect(json).toHaveProperty('code');
    expect(json).toHaveProperty('message');
    expect(json).toHaveProperty('data');
  });

  test('data 필드 구조 검증', async ({ request }) => {
    const res = await postApi(request, validRequest());
    const { data } = await res.json();
    if (data) {
      expect(data).toHaveProperty('fieldA');
      expect(data).toHaveProperty('fieldB');
    }
  });
});
```

---

## 9. IF-802 discounts:find 요청 예시 (참고)

```ts
const ENDPOINT = '/order/partners/corepos/order/discounts:find';

function validRequest(overrides?: Record<string, unknown>) {
  return {
    memberCode: 'U00000411',
    airlineCode: 'KE',
    flightNumber: 'KE001',
    departureDatetime: '2026-03-01 10:00:00',
    requestGoodsDiscountInfos: [
      { offlineProductYn: 'N', coreProductCode: 'SKU001', quantity: 1 },
    ],
    ...overrides,
  };
}
```

---

## 10. 케이스 그룹 매핑

| 그룹 | 목적 | 예시 |
|------|------|------|
| Success | 정상 요청, 200, code 0000 | 단건, 복수, overrides |
| Validation | 필드 검증 실패 → 400 | 빈 문자열, null, quantity=0 |
| Authentication | 인증 실패 → 401/403 | 잘못된 X-Api-Key |
| Edge | 경계·예외 상황 | 빈 배열, 미존재 리소스, 대량 |
| Schema | 응답 구조 검증 | code, message, data, data.* |
