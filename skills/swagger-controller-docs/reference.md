# Swagger Controller Docs — 상세 패턴

## 1. 테스트 클래스 기본 구조

```java
@ContextConfiguration(classes = 대상Controller.class)
class XxxControllerTest extends Documentation {

    @MockitoBean
    XxxService xxxService;

    @Test
    void methodName() throws Exception {
        // given
        given(xxxService.xxx(any())).willReturn(response);

        // when & then
        mockMvc.perform(post("/path")
                .accept(MediaType.APPLICATION_JSON)
                .contentType(MediaType.APPLICATION_JSON)
                .content(customObjectMapper.writeValueAsString(request)))
            .andExpect(status().isOk())
            .andDo(document(resourceDetails()
                    .summary("API 요약")
                    .description(description("설명", Author.XXX))
                    .tags("External Client | Core POS | 태그"),
                commonRequestFields(...),
                commonResponseFields("data.", ...)));
    }
}
```

## 2. resourceDetails()

```java
import static com.epages.restdocs.apispec.MockMvcRestDocumentationWrapper.resourceDetails;

resourceDetails()
    .summary("(IF-802) AIRSTAR 쿠폰 및 포인트 조회")
    .description(description("AIRSTAR 쿠폰 및 포인트 정보를 조회합니다.", Author.LIM_SEONG_JIN))
    .tags("External Client | Core POS | (IF-802) AIRSTAR 쿠폰 및 포인트 조회")
```

## 3. 요청 필드 (commonRequestFields)

```java
import static org.springframework.restdocs.payload.PayloadDocumentation.fieldWithPath;
import static org.springframework.restdocs.payload.JsonFieldType;

commonRequestFields(
    fieldWithPath("memberCode").description("회원 코드").type(JsonFieldType.STRING),
    fieldWithPath("airlineCode").description("항공사 코드").type(JsonFieldType.STRING),
    fieldWithPath("items[].sku").description("상품 SKU").type(JsonFieldType.STRING),
    fieldWithPath("items[].quantity").description("수량").type(JsonFieldType.NUMBER).optional()
)
```

## 4. 응답 필드 (commonResponseFields)

```java
commonResponseFields("data.",
    fieldWithPath("tfbzMberYn").description("면세사업자 회원 여부").type(JsonFieldType.STRING),
    fieldWithPath("resDiscountsProducts[]").description("할인 상품 목록").type(JsonFieldType.ARRAY),
    fieldWithPath("resDiscountsProducts[].tfbzSku").description("SKU").type(JsonFieldType.STRING),
    fieldWithPath("arstSetlAddDsctCopn").description("추가혜택 쿠폰").type(JsonFieldType.OBJECT).optional()
)
```

- `"data."` prefix: 공통 응답 `{ code, message, data }` 중 data 하위 필드
- `.optional()`: null 허용 필드

## 5. 인증 헤더

```java
.andDo(commonHttpHeaders("manager_1", "ROLE_BO"))
// 또는
.perform(post("/path").headers(Documentation.commonHttpHeaders("id", "ROLE_BO")))
```

## 6. Documentation 유틸

- `commonHttpHeaders(id, role)` — 인증 + locale 헤더
- `commonRequestFields(FieldDescriptor...)` — 요청 필드 스니펫
- `commonResponseFields(prefix, FieldDescriptor...)` — 응답 필드 스니펫 (code, message 자동 포함)
- `customObjectMapper` — CommonCode, MultilingualNames 등 MixIn 적용된 ObjectMapper

## 7. docs.gradle 흐름

1. `openapi3` — epages-restdocs-api-spec가 각 모듈의 `*ControllerTest`에서 생성한 스니펫을 수집
2. `generateRestDocs` — domain, external-domain 하위 모듈의 generated-snippets 병합
3. `generateOasToSwagger` — `api-spec/openapi3.yaml` → `static/docs/swagger/` 복사
