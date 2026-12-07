# docx 라이브러리 예제

## 프로젝트 견본

**파일**: `docs/회원가입 신규 추가 문서 작성.js`

인수인계서 docx 생성 스크립트. 회원 탈퇴 기능에 대한 인수인계서를 표·제목·불릿·코드 블록·Mermaid 다이어그램으로 구성합니다.

### Mermaid 다이어그램 삽입

```javascript
function generateMermaidPng() {
  const mermaidCode = `flowchart TD\n  A --> B --> C`;
  fs.writeFileSync("temp.mmd", mermaidCode);
  try {
    execSync(`npx -y @mermaid-js/mermaid-cli -i "temp.mmd" -o "temp.png"`);
    return fs.readFileSync("temp.png");
  } catch (e) {
    return null;  // mermaid-cli 미설치 시 생략
  } finally {
    try { fs.unlinkSync("temp.mmd"); fs.unlinkSync("temp.png"); } catch {}
  }
}
const flowImageBuffer = generateMermaidPng();
// flowImageBuffer && new Paragraph({ children: [new ImageRun({ data: flowImageBuffer, transformation: { width: 400, height: 300 }, type: "png" })] })
```

### 폰트 크기 상수화

```javascript
const FONT = { h1: 26, h2: 22, h3: 20, body: 18, code: 16 };
// para, bullet, makeTable 등에서 size: FONT.body 사용
```

### 주요 패턴

```javascript
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  AlignmentType, LevelFormat, HeadingLevel, BorderStyle, WidthType,
  ShadingType, VerticalAlign, PageBreak
} = require("docx");
const fs = require("fs");

// 제목 1
function heading1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 320, after: 160 },
    children: [new TextRun({ text, bold: true, size: 32, font: "Malgun Gothic" })]
  });
}

// 본문
function para(text, opts = {}) {
  return new Paragraph({
    spacing: { before: 60, after: 60 },
    children: [new TextRun({ text, size: 22, font: "Malgun Gothic", ...opts })]
  });
}

// 불릿
function bullet(text, boldPart = null) {
  const children = boldPart
    ? [
        new TextRun({ text: boldPart + ": ", bold: true, size: 22, font: "Malgun Gothic" }),
        new TextRun({ text, size: 22, font: "Malgun Gothic" })
      ]
    : [new TextRun({ text, size: 22, font: "Malgun Gothic" })];
  return new Paragraph({
    numbering: { reference: "bullets", level: 0 },
    spacing: { before: 40, after: 40 },
    children
  });
}

// 표
function makeTable(headers, rows, colWidths) {
  const totalWidth = colWidths.reduce((a, b) => a + b, 0);
  return new Table({
    width: { size: totalWidth, type: WidthType.DXA },
    columnWidths: colWidths,
    rows: [
      new TableRow({
        tableHeader: true,
        children: headers.map((h, i) => new TableCell({
          borders: headerBorders,
          width: { size: colWidths[i], type: WidthType.DXA },
          shading: { fill: "2E75B6", type: ShadingType.CLEAR },
          margins: { top: 80, bottom: 80, left: 120, right: 120 },
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: h, bold: true, size: 22, font: "Malgun Gothic", color: "FFFFFF" })]
          })]
        }))
      }),
      ...rows.map((row, ri) => new TableRow({
        children: row.map((cell, ci) => new TableCell({
          borders,
          width: { size: colWidths[ci], type: WidthType.DXA },
          shading: { fill: ri % 2 === 0 ? "F5F8FF" : "FFFFFF", type: ShadingType.CLEAR },
          margins: { top: 80, bottom: 80, left: 120, right: 120 },
          verticalAlign: VerticalAlign.CENTER,
          children: [new Paragraph({
            children: [new TextRun({ text: cell, size: 22, font: "Malgun Gothic" })]
          })]
        }))
      }))
    ]
  });
}
```

### 최소 실행 예

```javascript
const doc = new Document({
  numbering: {
    config: [{
      reference: "bullets",
      levels: [{
        level: 0, format: LevelFormat.BULLET, text: "•",
        alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 480, hanging: 240 } } }
      }]
    }
  },
  sections: [{
    properties: {
      page: {
        size: { width: 11906, height: 16838 },
        margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 }
      }
    },
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: "회원 시스템 인수인계서", bold: true, size: 56, font: "Malgun Gothic" })]
      }),
      heading1("1. 개요"),
      para("본 문서는 ..."),
      makeTable(["구분", "건수"], [["신규", "7건"]], [1200, 800])
    ]
  }]
});

Packer.toBuffer(doc).then(buffer => {
  fs.writeFileSync("output.docx", buffer);
});
```

---

## 공식 예제 링크

| 예제 | URL | 내용 |
|------|-----|------|
| Simple paragraph | https://runkit.com/dolanmiu/docx-demo1 | 기본 문단 |
| Advanced paragraphs | https://runkit.com/dolanmiu/docx-demo2 | 문단·텍스트 스타일 |
| Bullet points | https://runkit.com/dolanmiu/docx-demo3 | 불릿 |
| Simple table | https://runkit.com/dolanmiu/docx-demo4 | 표 |
| Images | https://runkit.com/dolanmiu/docx-demo5 | 이미지 |
| Margins | https://runkit.com/dolanmiu/docx-demo6 | 여백 |
| Header/Footer | https://runkit.com/dolanmiu/docx-demo8 | 헤더·푸터 |
| My CV | https://runkit.com/dolanmiu/docx-demo10 | 이력서 |
| GitHub demo | https://github.com/dolanmiu/docx/tree/master/demo | 소스 코드 |
