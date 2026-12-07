# JSON 실패 응답 참조

## CommonResponse 구조

이 프로젝트의 실패 응답은 `CommonResponse` record를 사용한다. null 필드는 `@JsonInclude(NON_NULL)`로 제외된다.

```json
{
  "code": "에러코드",
  "message": "에러메시지",
  "dataCount": null,
  "data": null,
  "page": null,
  "errors": null,
  "error": null
}
```

## 에러 코드 참조

| code | 의미 | HTTP Status |
|------|------|-------------|
| 0400 | 요청이 올바르지 않음 | 400 |
| 0401 | 인증 오류 | 401 |
| 0403 | 인가 오류 | 403 |
| 0404 | API 없음 | 404 |
| 0409 | 충돌 발생 | 409 |
| 1404 | 리소스 없음 | 404 |
| 6000 | 도메인 처리 오류 | 400 |
| 9999 | 알 수 없는 오류 | 400 |

## errors (Validation 실패 시)

`BindErrorResponse` 구조:

```json
{
  "field": "필드명",
  "message": "검증 실패 메시지",
  "rejectedValue": "거부된 값 또는 null"
}
```

## error (CommonException + CustomErrorCode 시)

`CustomErrorResponse` 구조:

```json
{
  "errorCode": "커스텀 에러코드",
  "errorMessage": "커스텀 에러메시지"
}
```

## Feign 호출 에러

Service가 `@FeignClient` 인터페이스를 통해 외부 API를 호출하는 경우, 다음 상황에서 예외가 발생할 수 있다:

- 연결 실패 (Connection refused, DNS 실패 등)
- 타임아웃 (Connect timeout, Read timeout)
- Downstream 서비스 4xx/5xx 응답

→ `FeignException`, `DecodeException` 등이 전파되어 `globalException`으로 처리됨 → code 9999

**분석 시**: Controller → Service → (Adapter/Client) → FeignClient 호출 경로를 따라 Feign 사용 여부 확인

## 관련 소스

- `CommonControllerAdvice` - 전역 예외 처리
- `FilterExceptionResponseUtils` - Filter 체인 예외 (401, 403)
- `ResponseUtils` - 응답 생성
- `CommonResponseType` - 에러 코드 정의
