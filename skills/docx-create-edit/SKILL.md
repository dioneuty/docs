---
name: docx-create-edit
description: docx 라이브러리로 .docx 파일을 생성·수정·편집합니다. Node.js/브라우저에서 Word 문서를 프로그래밍 방식으로 만들거나, 기존 문서의 플레이스홀더를 치환할 때 사용합니다. Use when creating docx files, generating Word documents with JavaScript, modifying existing docx templates, or when the user asks for docx, Word 문서 생성, 인수인계서 docx.
---

# docx 라이브러리 - Word 문서 생성/편집

docx는 JavaScript/TypeScript로 .docx 파일을 선언적으로 생성·수정하는 라이브러리입니다. Node.js와 브라우저 모두 지원합니다.

## 공식 리소스

| 리소스 | URL |
|--------|-----|
| **공식 홈페이지** | https://docx.js.org/ |
| **API 문서** | https://docx.js.org/api/ |
| **GitHub** | https://github.com/dolanmiu/docx |
| **npm** | https://www.npmjs.com/package/docx |
| **데모/예제** | https://github.com/dolanmiu/docx/tree/master/demo |
| **플레이그라운드** | https://docxjs-editor.vercel.app/ |

## 설치

```bash
npm install --save docx
```

## 사용 시점

- **신규 문서 생성**: 인수인계서, 보고서, 계약서 등 .docx 파일을 처음부터 생성
- **기존 문서 수정**: 템플릿 docx의 `{{placeholder}}` 치환 (Patcher)
- **표·목차·스타일**: 테이블, 번호 매기기, 제목 스타일이 포함된 문서 작성

---

## 워크플로우

### 1. 신규 문서 생성

```javascript
const { Document, Packer, Paragraph, TextRun } = require("docx");
const fs = require("fs");

const doc = new Document({
  sections: [{
    properties: { page: { margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
    children: [
      new Paragraph({
        children: [
          new TextRun({ text: "제목", bold: true, size: 32 }),
          new TextRun({ text: " 본문 텍스트", size: 22 })
        ]
      })
    ]
  }]
});

Packer.toBuffer(doc).then(buffer => {
  fs.writeFileSync("output.docx", buffer);
});
```

### 2. 기존 문서 수정 (Patcher)

템플릿 docx에 `{{name}}`, `{{date}}` 등 플레이스홀더를 넣어두고 치환:

```javascript
const { patchDocument, PatchType } = require("docx");
const fs = require("fs");

const templateBuffer = fs.readFileSync("template.docx");

const patchedBuffer = await patchDocument({
  data: templateBuffer,
  patches: {
    name: {
      type: PatchType.PARAGRAPH,
      children: [new TextRun({ text: "홍길동", bold: true })]
    },
    date: {
      type: PatchType.PARAGRAPH,
      children: [new TextRun({ text: "2025-03-12" })]
    }
  },
  outputType: "nodebuffer"
});

fs.writeFileSync("output.docx", patchedBuffer);
```

### 3. 문서 구조 패턴

프로젝트 내 견본: `docs/회원가입 신규 추가 문서 작성.js`

| 요소 | 사용 클래스 | 비고 |
|------|-------------|------|
| 제목 1~3 | `Paragraph` + `HeadingLevel` / `TextRun` | `heading: HeadingLevel.HEADING_1` |
| 본문 | `Paragraph` + `TextRun` | `size: 18~22`, `font: "Malgun Gothic"` |
| 불릿 | `Paragraph` + `numbering` | `numbering: { reference: "bullets", level: 0 }` |
| 표 | `Table`, `TableRow`, `TableCell` | `WidthType.DXA`, `ShadingType.CLEAR` |
| 이미지 | `ImageRun` | `data: Buffer`, `transformation: { width, height }`, `type: "png"` |
| 코드 블록 | `TextRun` + `font: "Courier New"` | 들여쓰기 `indent: { left: 360 }` |
| 페이지 나누기 | `PageBreak` | `children: [new PageBreak()]` |

---

## 핵심 API 요약

| 용도 | import | 예시 |
|------|--------|------|
| 문서 | `Document` | `new Document({ sections: [...] })` |
| 출력 | `Packer` | `Packer.toBuffer(doc)` 또는 `Packer.toBlob(doc)` |
| 문단 | `Paragraph` | `new Paragraph({ children: [...] })` |
| 텍스트 | `TextRun` | `new TextRun({ text, bold, size, font, color })` |
| 표 | `Table`, `TableRow`, `TableCell` | `makeTable(headers, rows, colWidths)` |
| 이미지 | `ImageRun` | `new ImageRun({ data, transformation, type: "png" })` |
| 스타일 | `AlignmentType`, `BorderStyle`, `ShadingType`, `VerticalAlign` | |
| 수정 | `patchDocument`, `PatchType` | 기존 docx 플레이스홀더 치환 |

---

## 한글 문서 작성 시

- `font: "Malgun Gothic"` 또는 `"맑은 고딕"` 사용
- `size` 단위: half-points (22 = 11pt, 18 = 9pt)
- 폰트 크기 상수화: `const FONT = { h1: 26, h2: 22, h3: 20, body: 18, code: 16 }` — 일관된 크기 조절
- 페이지 여백: `margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 }` (twips, 1 inch ≈ 1440)
- A4: `width: 11906, height: 16838` (twips)

---

## Mermaid 다이어그램 삽입

Mermaid로 플로우차트 PNG 생성 후 docx에 삽입:

```javascript
const { execSync } = require("child_process");
const mermaidCode = `flowchart TD\n  A --> B --> C`;
fs.writeFileSync("temp.mmd", mermaidCode);
execSync(`npx -y @mermaid-js/mermaid-cli -i "temp.mmd" -o "temp.png"`);  // mmdc 제외!
const imageBuffer = fs.readFileSync("temp.png");

new Paragraph({
  alignment: AlignmentType.CENTER,
  children: [new ImageRun({ data: imageBuffer, transformation: { width: 400, height: 300 }, type: "png" })]
});
```

**주의**: `npx @mermaid-js/mermaid-cli`가 이미 mmdc를 실행하므로 `mmdc`를 별도로 넣으면 "too many arguments" 오류 발생.

---

## 추가 자료

- **상세 API·패턴**: [reference.md](reference.md)
- **견본 코드**: [examples.md](examples.md) — `docs/회원가입 신규 추가 문서 작성.js` 기반
