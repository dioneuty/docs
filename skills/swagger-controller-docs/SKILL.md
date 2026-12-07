---
name: swagger-controller-docs
description: 새 API에 Swagger 문서를 추가할 때 ControllerTest 패턴을 따라 Restdocs 기반 OpenAPI를 생성하는 방법을 안내합니다. Use when adding API documentation, creating *ControllerTest, or generating Swagger/OpenAPI from Restdocs.
---

# Swagger Controller Docs

새 Controller/API에 Swagger 문서를 추가할 때 이 스킬을 사용하세요. `*ControllerTest` extends `Documentation` 패턴으로 Restdocs를 작성하면 OpenAPI → Swagger UI로 자동 생성됩니다.

## 사용 시점

- 새 API 엔드포인트 추가 시 Swagger 문서화
- 기존 Controller에 문서 누락 시 보완
- `generateOasToSwagger` 실행 전 ControllerTest 패턴 확인

---

## 흐름

```
*ControllerTest extends Documentation
  → mockMvc.perform(...).andDo(document(...))
  → openapi3 task (epages-restdocs-api-spec)
  → generateOasToSwagger
  → openapi3.yaml → Swagger UI (/docs/swagger)
```

---

## 체크리스트

### 1. 테스트 클래스 설정

- [ ] `@ContextConfiguration(classes = 대상Controller.class)` — 테스트할 Controller만 로드
- [ ] `extends Documentation` — common/api-docs testFixtures
- [ ] Service 의존성: `@MockitoBean` 으로 Mock 주입

### 2. document() 호출

- [ ] `resourceDetails().summary("API 요약").description(...).tags("태그1 | 태그2")`
- [ ] `commonRequestFields(...)` 또는 `PayloadDocumentation.requestFields(...)`
- [ ] `commonResponseFields("data.", ...)` 또는 `PayloadDocumentation.responseFields(...)`
- [ ] `fieldWithPath("path").description("설명").type(JsonFieldType.XXX).optional()` — 선택 필드

### 3. 모듈 설정

- [ ] 대상 모듈 `build.gradle`에 `id 'com.entasdfs.api-docs'` 플러그인 적용
- [ ] common/api-docs testFixtures 의존 (api-docs 플러그인이 처리)

### 4. 빌드

```bash
./gradlew :common:api-docs:generateOasToSwagger
```

결과: `common/api-docs/src/main/resources/static/docs/swagger/openapi3.yaml` (gitignore 대상, CI에서 생성)

---

## 참고

- **상세 패턴**: [reference.md](reference.md)
- **예시**: `external-domain/core-pos/.../CorePosInterfaceQueryControllerTest.java` (IF-802 discounts:find)
- **시나리오 작성**: test-scenario-writer 스킬
