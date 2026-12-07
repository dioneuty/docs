---
name: parallel-agent-workflow
description: >-
  디렉터리(패키지) 단위로 작업을 슬라이스해 여러 에이전트를 동시에 돌리고, 동일 파일 충돌을 피한다. 공통 프롬프트·파일 목록 고정·검증·짧은 회고까지 포함한다.
  Use when the user runs parallel agents, multi-agent tasks, slice-based edits (comments, docs, mechanical refactors), or asks to split work across agents without merge conflicts.
---

# 병렬 에이전트 워크플로

## 목표

- **한 저장소**에서 여러 에이전트(또는 Task 서브에이전트)를 **동시에** 돌릴 때, **서로 다른 파일만** 건드리게 해 충돌을 없앤다.
- 작업은 **주석·문서·기계적 수정**처럼 범위가 명확한 것에 두고, 동작 변경·대규모 리팩터는 이 패턴에 넣지 않는다.

## 핵심 원칙

1. **슬라이스 = 디렉터리 경계**: 에이전트마다 겹치지 않는 루트(예: `.../presentation/**` vs `.../application/service/**`)를 배정한다.
2. **파일 목록 고정**: 시작 전에 glob/grep으로 슬라이스별 파일 목록을 한 번 뽑아, **각 에이전트 프롬프트에 전체 경로 또는 repo 기준 상대 경로로 붙인다.** “이 목록만 수정”이 계약이다.
3. **병렬도**: 처음에는 **2~4개** 에이전트로 시험한 뒤, 머지 부담이 없으면 늘린다. 한 슬라이스에 파일이 너무 많으면(특히 DTO+domain+infra 묶음) **슬라이스를 더 쪼갠다.**
4. **금지(기본)**: 로직/시그니처 변경, 포맷 전면 정리, 범위 밖 파일 수정. **import 정리·미사용 코드 삭제도 금지** — “주석만” 실험에서 여기서 이탈이 잦았다.
5. **검증**: `git status`로 수정 파일이 슬라이스와 일치하는지 본다. 이 저장소는 `.cursor/rules/no-compile.md`에 따라 **AI가 Gradle 빌드/테스트를 실행하지 않을 수 있으므로**, 컴파일은 사용자가 필요 시 수행한다.

## 실행 순서

1. **베이스라인**: 작업 브랜치 확정.
2. **슬라이스 설계**: 모듈 루트 아래 패키지 트리를 보고 A, B, C… 로 나눈다. [reference.md](reference.md)의 표를 참고해 `external-domain/core-pos` 같은 구조에 맞게 조정한다.
3. **목록 확정**: 슬라이스별 `**/*.java`(또는 대상 확장자) glob 결과를 스냅샷으로 남긴다(선택: `docs/`에 마크다운으로 첨부).
4. **동시 실행**: 슬라이스당 에이전트 1개, **동일한 공통 지침** + **해당 슬라이스 파일 목록**만 다른 프롬프트로 위임한다. Cursor에서는 **한 턴에 여러 Task 호출**로 병렬 실행할 수 있다.
5. **합치기**: 한 워크스페이스에 직접 쓰는 경우 파일이 겹치지 않으면 충돌이 거의 없다. 브랜치를 슬라이스별로 나눴다면 순차 머지 후 충돌만 확인한다.
6. **회고(권장)**: 3줄 — (1) 병렬도·충돌 유무 (2) 슬라이스 크기 병목 (3) 프롬프트/골든 샘플 효과. Order 프로젝트 Core POS 실험 회고 예시: [docs/corepos-parallel-comments-retro.md](../../../docs/corepos-parallel-comments-retro.md).

## 공통 프롬프트 블록 (복붙)

에이전트마다 아래를 넣고, `Workspace root`, `Base`, `Files`만 슬라이스에 맞게 바꾼다. 전문은 [reference.md](reference.md).

```text
Workspace root: <절대 경로 또는 저장소 루트>

작업: 아래 Files에 대해서만 <한국어 Javadoc 추가 | 문서 수정 | …>. 그 외 파일은 수정하지 않는다.

금지: 로직·시그니처 변경, 리팩터, 대량 포맷, 범위 밖 파일, 미사용 import 제거·코드 삭제.

Base: <모듈 루트부터의 상대 경로, 예: external-domain/core-pos/src/main/java/.../corepos/>

Files:
- (repo 기준 상대 경로 나열)

완료 후: 수정한 파일 목록과 파일당 한 줄 요약만 보고한다.
```

## 스타일 정렬(선택)

여러 에이전트가 톤이 달라지는 것을 줄이려면:

- 먼저 **한 슬라이스만** 머지해 “골든” 파일 1~2개를 만든 뒤, 나머지 프롬프트에 그 파일 경로를 **예시로 첨부**한다.

## Order 프로젝트 특기

- **빌드**: `.cursor/rules/no-compile.md` — 에이전트/AI에게 compile/test 실행을 맡기지 않는 정책이면, 검증 안내를 사용자에게 넘긴다.
- **Core POS 예시 슬라이스**: `order/presentation`, `order/application/service`+`integration`, `order/application/data`+`domain`+`infrastructure`, `claim`, `delivery`, `product`+`presentation/filter` — 상세·프롬프트 템플릿은 [reference.md](reference.md).

## 관련 문서

- 회고 샘플: [docs/corepos-parallel-comments-retro.md](../../../docs/corepos-parallel-comments-retro.md)
- 실험 기록(롤백됨): `.cursor/rules/activeContext.md`, `.cursor/rules/systemPatterns.md`의 Core POS 병렬 주석 실험 언급
