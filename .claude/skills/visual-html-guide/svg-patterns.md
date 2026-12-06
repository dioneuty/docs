# SVG 그림 패턴집

모든 그림은 `<figure class="fig"><svg viewBox="0 0 W H" width="W">…</svg><figcaption>…</figcaption></figure>` 형태.
너비 W는 **700~880**, 높이는 내용에 맞게. `width`는 viewBox 너비와 같게 두면 `max-width:100%`로 반응형이 된다.

## 공통 약속

- 박스: `<rect rx="10" fill="연한색" stroke="진한색"/>` (강조는 `stroke-width="2"`)
- 제목 글자 `class="b"`, 보조 글자 `class="s"`(11px), 코드 글자 `class="m"`, 진한 배경 위 흰 글자 `class="w"`
- 텍스트는 `text-anchor="middle"` + 박스 중앙 x 좌표. **박스 너비 ≈ 글자수 × 7px(11px 글자 기준 × 6px)** 로 넘침을 가늠한다.
- 화살표: `class="arr"` 회색, `arr-g` 초록(성공·복구), `arr-r` 빨강(차단·삭제), `arr2` 양방향, `dash` 추가로 점선
- 같은 `path`에 클래스 두 개: `class="arr dash"`

## 색 팔레트 (fill / stroke)

| 의미 | fill | stroke |
|---|---|---|
| 파랑(기본·주체) | `#dbeafe` | `#2563eb` |
| 초록(성공·결과) | `#dcfce7` | `#16a34a` |
| 노랑(주의·중간) | `#fef3c7` | `#d97706` |
| 빨강(위험·차단) | `#fee2e2` | `#dc2626` |
| 보라(내부·확장) | `#ede9fe` | `#7c3aed` |
| 주황(수정 중) | `#fff7ed` | `#ea580c` |
| 회색(비활성·외부) | `#f1f5f9` | `#94a3b8` |
| 흰 박스 | `#fff` | `#475569` |

---

## 패턴 A. Before / After 비교 (1장 "왜 필요한가")

```html
<svg viewBox="0 0 860 250" width="860">
  <text x="215" y="22" text-anchor="middle" class="b" style="font-size:15px">😵 이것 없이</text>
  <rect x="20" y="40" width="390" height="190" rx="10" fill="#fff7ed" stroke="#ea580c"/>
  <text x="215" y="130" text-anchor="middle" class="s">문제 상황 설명</text>

  <line x1="430" y1="20" x2="430" y2="235" stroke="#cbd5e1" stroke-dasharray="5 5"/>

  <text x="645" y="22" text-anchor="middle" class="b" style="font-size:15px">😄 이것을 쓰면</text>
  <rect x="450" y="40" width="390" height="190" rx="10" fill="#eff6ff" stroke="#2563eb"/>
  <text x="645" y="130" text-anchor="middle" class="s">해결된 모습</text>
</svg>
```

## 패턴 B. 가로 단계 흐름 (① → ② → ③ → ④)

```html
<svg viewBox="0 0 860 120" width="860">
  <g class="s">
    <rect x="10"  y="25" width="150" height="70" rx="10" fill="#fff" stroke="#475569"/>
    <text x="85" y="52" text-anchor="middle" class="b" style="font-size:12.5px">① 첫 단계</text>
    <text x="85" y="72" text-anchor="middle" class="m">command</text>

    <rect x="200" y="25" width="150" height="70" rx="10" fill="#dbeafe" stroke="#2563eb"/>
    <text x="275" y="52" text-anchor="middle" class="b" style="font-size:12.5px">② 둘째</text>
    <text x="275" y="72" text-anchor="middle">설명</text>
  </g>
  <path class="arr" d="M162 60 H198"/>
</svg>
```
화살표는 **박스 오른쪽 끝+2 → 다음 박스 왼쪽 끝−2** 로 그린다. 박스 사이 간격은 20~40px.

## 패턴 C. 계층/레이어 (이미지 레이어, 스택)

```html
<svg viewBox="0 0 400 220" width="400">
  <rect x="40" y="20"  width="300" height="42" rx="6" fill="#bbf7d0" stroke="#16a34a"/><text x="190" y="46"  text-anchor="middle" class="s m">맨 위 층</text>
  <rect x="40" y="65"  width="300" height="42" rx="6" fill="#bfdbfe" stroke="#2563eb"/><text x="190" y="91"  text-anchor="middle" class="s m">중간 층</text>
  <rect x="40" y="110" width="300" height="42" rx="6" fill="#fde68a" stroke="#ca8a04"/><text x="190" y="136" text-anchor="middle" class="s m">기반 층</text>
</svg>
```
층 간 간격 3px, 위에서 아래로 "나중에 쌓인 것 → 기반" 순서.

## 패턴 D. 영역 간 파일/데이터 이동 (Git의 4공간 같은 구조)

큰 박스 3~4개를 가로로 배치하고 사이를 `arr` + 명령어 라벨(`class="s m"`)로 연결. 되돌아오는 화살표는 `arr-g`를 아래쪽 y에 둔다.

## 패턴 E. 갈림길 / 의사결정 트리

```html
<rect x="300" y="10" width="220" height="44" rx="22" fill="#1f2430"/>
<text x="410" y="38" text-anchor="middle" class="w">질문?</text>
<path class="arr" d="M360 54 L150 100"/><path class="arr" d="M410 54 V100"/><path class="arr" d="M460 54 L670 100"/>
<!-- 아래에 선택지 박스 3개 → 각각 해결책 박스 -->
```
질문은 어두운 둥근 알약, 선택지는 의미 색 박스, 해결책은 흰 박스 + 색 테두리.

## 패턴 F. 중앙 허브 + 방사형 (구조도, 확장 기능 지도)

가운데에 둥근 박스(`rx` = 높이/2), 네 모서리에 설명 박스, 연결선은 `arr2`. 허브는 `stroke-width="3"` 으로 강조.

## 패턴 G. 타임라인 / 커밋 그래프

`<path class="ln" d="M40 70 H400"/>` 위에 `<circle r="16">`을 80~90px 간격으로. 가지는 `Q` 곡선(`d="M130 70 Q150 150 190 150 H300"`)으로 갈라지게 하고 색을 달리한다. 브랜치 이름표는 어두운 `rect` + 흰 글자.

## 패턴 H. 터미널 화면 모사

```html
<rect x="20" y="20" width="800" height="90" rx="8" fill="#0f172a"/>
<text x="34" y="48" style="fill:#e2e8f0;font-family:Consolas,monospace;font-size:12.5px">$ command</text>
<text x="34" y="70" style="fill:#86efac;font-family:Consolas,monospace;font-size:12.5px">✔ 성공 메시지</text>
```
`svg text` 의 기본 fill 이 어두운 색이므로 **어두운 배경 위 글자는 반드시 `style="fill:…"` 를 지정**한다.

## 패턴 I. 진행 막대 / 용량 게이지

바깥 `rect`(`fill="none" stroke`) + 안쪽 `rect`(채움). 임계선은 빨간 `line` + 라벨.

## 패턴 J. 모드 스펙트럼 (안전 ↔ 자유)

가로 그라디언트 막대(`<linearGradient>` 초록→노랑→빨강) 아래에 모드 박스를 왼쪽(안전)→오른쪽(위험) 순으로 배치. `linearGradient` 의 `id` 는 문서 내에서 유일해야 한다.

---

## 체크리스트 (그림 하나 끝낼 때마다)

- [ ] 글자가 박스 밖으로 나가지 않는다 (긴 문장은 두 줄로 나눠 `y` +18px)
- [ ] 화살표가 박스 안으로 파고들거나 글자를 가로지르지 않는다
- [ ] 어두운 배경 위 글자에 `fill` 을 지정했다
- [ ] 색의 의미가 위 팔레트와 맞다
- [ ] `<figcaption>` 으로 "이 그림을 어떻게 읽는지" 한 줄을 달았다
- [ ] `defs` 의 `id`(마커·그라디언트)가 문서 안에서 중복되지 않는다
