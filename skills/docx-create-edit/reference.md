# docx 라이브러리 상세 참조

## 공식 링크

| 문서 | URL |
|------|-----|
| 홈페이지 | https://docx.js.org/ |
| API | https://docx.js.org/api/ |
| patchDocument | https://docx.js.org/api/functions/patchDocument.html |
| PatchDocumentOptions | https://docx.js.org/api/types/PatchDocumentOptions.html |
| GitHub demo | https://github.com/dolanmiu/docx/tree/master/demo |
| RunKit 예제 | https://runkit.com/dolanmiu/docx-demo1 ~ demo10 |

## 주요 컴포넌트

### Document
- `sections`: 문서 섹션 배열
- `numbering`: 번호 매기기 설정
- `styles`: 문서 스타일 (paragraphStyles, default 등)

### Paragraph
- `children`: TextRun, ImageRun 등

### ImageRun
- `data`: Buffer | Uint8Array | ArrayBuffer (이미지 바이너리)
- `transformation`: { width, height } (픽셀)
- `type`: "png" | "image/png" | "image/jpeg" 등
- `heading`: HeadingLevel.HEADING_1 ~ HEADING_5
- `alignment`: AlignmentType.CENTER, LEFT, RIGHT
- `spacing`: { before, after } (twips)
- `indent`: { left, right, hanging }
- `numbering`: { reference: "bullets", level: 0 }

### TextRun
- `text`: 문자열
- `bold`, `italic`, `underline`
- `size`: half-points (22 = 11pt)
- `font`: "Malgun Gothic", "Courier New" 등
- `color`: "2E75B6", "FFFFFF" (hex, # 없음)

### Table
- `width`: { size, type: WidthType.DXA }
- `columnWidths`: 컬럼 너비 배열
- `rows`: TableRow 배열

### TableCell
- `borders`: { top, bottom, left, right }
- `width`, `shading`, `margins`
- `verticalAlign`: VerticalAlign.CENTER

## Patcher (기존 문서 수정)

```javascript
const { patchDocument, PatchType } = require("docx");
const { TextRun, Paragraph } = require("docx");

const patch = await patchDocument({
  data: templateBuffer,  // Buffer | ArrayBuffer | Uint8Array | Blob
  patches: {
    "{{placeholder}}": {
      type: PatchType.PARAGRAPH,
      children: [new TextRun({ text: "치환값" })]
    }
  },
  outputType: "nodebuffer",  // "nodebuffer" | "blob" | "uint8array" | "arraybuffer"
  keepOriginalStyles: true,
  placeholderDelimiters: ["{{", "}}"]  // 기본값
});
```

- `patchDetector`: 템플릿 내 플레이스홀더 토큰 목록 확인
- 브라우저: `data`에 ArrayBuffer 전달 (FileReader.readAsArrayBuffer 등)

## 단위

| 단위 | 설명 | 예시 |
|------|------|------|
| twips | 1/20 point | margin: 1440 ≈ 1 inch |
| half-points | 1/2 point | size: 22 = 11pt |
| DXA | 1/20 point | WidthType.DXA |

## Mermaid + docx

1. Mermaid 텍스트를 .mmd 파일로 저장
2. `npx -y @mermaid-js/mermaid-cli -i input.mmd -o output.png` 실행 (mmdc 제외!)
3. PNG Buffer를 ImageRun에 전달

## 프로젝트 견본

`docs/회원가입 신규 추가 문서 작성.js` — 인수인계서 docx 생성 스크립트 (표, 이미지, Mermaid 다이어그램 포함).
