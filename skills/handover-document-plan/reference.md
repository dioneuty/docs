# docx 인수인계서 생성 지침 (Claude Desktop용)

이 문서는 **Claude Desktop** 등에서 handover-document-plan 스킬이 출력한 지침을 바탕으로 docx 인수인계서를 만들 때 참고할 상세 가이드입니다.

---

## Claude Desktop에서 docx 생성

Claude Desktop은 첨부·생성 기능으로 docx를 만들 수 있습니다. 지침 문서를 붙여넣고 아래와 같이 요청하세요.

### 요청 예시

```
위에 붙여넣은 [인수인계서] docx 생성 지침을 바탕으로 MS Word docx 형식 인수인계서를 작성해줘.

요구사항:
- 제목: "Order 시스템 인수인계서"
- 부제: "YYYY-MM-DD ~ YYYY-MM-DD 변경사항"
- 본문: 한글
- 표: 포함 (변경사항 요약, 도메인별 상세)
- 스타일: 업무 문서용 (제목, 본문, 표 구분)
```

---

## docx 문서 구조 권장

| 섹션 | 내용 | 비고 |
|------|------|------|
| 표지/제목 | 프로젝트명, 인수인계서, 기간 | |
| 1. 개요 | 프로젝트 소개, 분석 범위 | 2~3문장 |
| 2. 변경사항 요약 | 신규/수정/삭제 건수, 표 | |
| 3. 도메인별 상세 | 각 도메인별 신규·수정·삭제 | 핵심 섹션 |
| 4. API 변경 | 엔드포인트 추가/변경 | 해당 시 |
| 5. 설정 변경 | yaml, env 등 | 해당 시 |
| 6. 주의사항 | 인수인 시 확인 사항 | |

---

## 지침 문서 작성 시 유의사항

handover-document-plan 스킬이 지침을 만들 때:

1. **구체적일수록 좋음**: "로직 수정" 대신 "CoreSalesLinkService에서 본부 DB 연결 시 DataSource 분리"
2. **변경 이유 포함**: 왜 수정했는지(버그 수정, 요구사항 반영, 리팩터링)
3. **파일 경로 명시**: `external-domain/core-system/.../CoreSalesLinkService.java`
4. **호출 경로**: Controller → Service → Repository 흐름이 바뀌었다면 명시

---

## Order 프로젝트 특화 포인트

- **도메인 분리**: domain/order, external-domain/core-pos 등 모듈별로 구분
- **IF 연동**: IF-803, IF-804 등 인터페이스 번호가 있으면 명시
- **테이블/DB**: tb_order_amount, tb_sales_amount 등 변경 시 테이블명 포함
- **플랜 참조**: `.cursor/plans/` 내 plan 파일명을 "관련 문서"로 링크

---

## 지침 → docx 변환 시 체크

Claude가 docx를 생성할 때 확인할 항목:
- [ ] 표가 제대로 포함되었는지
- [ ] 한글이 깨지지 않았는지
- [ ] 코드/파일명은 고정폭 또는 인라인 코드 스타일
- [ ] 섹션 번호가 일관되는지 (1, 2, 3.1, 3.2...)
