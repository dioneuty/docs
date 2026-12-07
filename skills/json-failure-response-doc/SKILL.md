---
name: json-failure-response-doc
description: API 실패 응답 JSON 문서를 작성한다. Controller, Service, Feign 호출, 전역 예외 처리기를 분석하여 실제로 발생 가능한 실패 케이스만 추출하고, JSONC 형식으로 정리한다. Use when documenting API error responses, writing failure response JSON, or when the user asks for API 실패응답, 에러 응답 문서화.
---

# JSON 실패 응답 문서 작성

## 목표

API 엔드포인트에 대해 **실제로 발생 가능한** 실패 응답만 추출하여 JSONC 형식으로 문서화한다.

## 작업 흐름

1. **Controller 찾기**: API 경로로 Controller와 메서드 식별
2. **Service 분석**: 호출되는 Service 메서드가 던지는 예외 확인 (예외를 던지지 않으면 해당 실패 케이스 제외)
3. **Feign 호출 추적**: Service → Adapter/Client → `@FeignClient` 호출 경로 확인. Feign 호출이 있으면 해당 실패 케이스 포함
4. **예외 처리기 분석**: `@RestControllerAdvice`, `@ExceptionHandler`, Filter 체인(인증/인가) 확인
5. **실패 케이스 추출**: Controller 진입 전(Filter) + Controller 진입 후(Validation, Service 예외, Feign 호출 에러) 구분하여 실제 발생 가능한 것만 선별
6. **문서 작성**: 아래 형식에 맞춰 JSONC 파일 생성

## 출력 형식

- **실제 JSON 응답값만** 본문에 작성
- **그 외 모든 정보**(시나리오명, HTTP 상태, 발생 이유)는 `//` 주석으로 표기
- 파일 형식: JSONC (주석 포함 JSON)

### 템플릿

```
// [API 경로] - 이 API에서 실제로 발생 가능한 실패 응답만 정리

// [번호]. [시나리오명] ([HTTP 상태])
// [발생 이유 - 구체적으로]
{
  "code": "...",
  "message": "...",
  ...
}

// [다음 케이스]
...
```

## 분석 시 확인할 항목

| 구분 | 확인 대상 | 실패 응답 발생 위치 |
|------|-----------|---------------------|
| Filter 체인 | 인증 Provider, Security 설정 | 401, 403 등 (Controller 진입 전) |
| Validation | `@Valid`, `@RequestBody` | 400, errors 배열 (BindException) |
| Request 파싱 | `@RequestBody` JSON | 400 (HttpMessageNotReadableException) |
| Service | 예외 throw 여부 | DomainException, NotFoundException 등 |
| **Feign 호출** | Service 내부 `@FeignClient` 호출 | 연결 실패, 타임아웃, downstream 4xx/5xx → globalException (9999) |
| 전역 예외 처리 | `CommonControllerAdvice` | 각 ExceptionHandler 매핑 |

## 주의사항

- Service가 `Optional.empty()` 또는 빈 객체를 반환하는 경우 → **실패 응답 아님** (성공 응답에 빈 데이터)
- `@Valid` 검증 실패 시 `errors` 배열 구조: `{ "field", "message", "rejectedValue" }`
- Filter 단계 실패는 `CommonResponse.of(code, message)` 형태로 `data`, `errors`, `error` 없음
- **Feign 인터페이스 호출 에러**: 연결 실패, 타임아웃, downstream 서비스 4xx/5xx 등 → `FeignException` 등이 globalException으로 처리되어 code 9999 응답

## 예시

```
// POST /member/partners/corepos/members/info:find - 이 API에서 실제로 발생 가능한 실패 응답만 정리

// 1. API Key 인증 실패 (401)
// Core Pos API Key 헤더가 누락되었거나, 잘못된 API Key로 요청한 경우
{
  "code": "0401",
  "message": "인증 오류"
}

// 2. passportNumber 누락 또는 빈 값 (400)
// 요청 body에 passportNumber 필드가 없거나, null/빈 문자열인 경우 (@NotBlank 검증 실패)
{
  "code": "0400",
  "message": "요청이 올바르지 않음",
  "errors": [...]
}

// 3. Feign 호출 실패 (400)
// Service 내부 FeignClient 호출 시 연결 실패, 타임아웃, downstream 4xx/5xx 등 (FeignException → globalException)
{
  "code": "9999",
  "message": "알 수 없는 오류"
}
```

## 출력 파일

- 경로: `docs/{api명}_실패응답.json`
- API명은 경로 기반으로 축약 (예: `corepos_members_info_find`)

## 추가 참조

- CommonResponse 구조, 에러 코드, errors/error 필드 상세: [reference.md](reference.md)
