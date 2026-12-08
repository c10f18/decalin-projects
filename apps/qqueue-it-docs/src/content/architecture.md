---
title: "뀨잇 아키텍처"
date: 2026-12-08
tags: [아키텍처]
summary: "도메인·데이터·뷰 계층 구조와 배포 구성 개요 (상세 이식 예정)"
---

> ⏳ 작성 예정 — 앱 저장소의 `docs/spec-v3.md` 17~24장(데이터 모델·드래그·Undo·엣지·태그)을 여기로 정리할 예정입니다.
> 개별 기능 명세는 [위키](/wiki), 회고는 [개발노트](/devnote)에 씁니다.

## 한눈에 보는 구조

```
[브라우저]
   └─ Vue 3 SPA (Vite build → 정적 자산)
        ├─ 상태: Pinia (src/stores)
        ├─ 저장: Dexie / IndexedDB (src/db) — 브라우저 로컬, 서버 없음
        └─ Cloudflare Pages 에 정적 배포 (해시 라우팅)
```

## 계층 구조

| 레이어 | 위치 | 역할 |
|---|---|---|
| **도메인** | `src/domain` | 순수 로직 — 보드/레인/슬롯/노드, 이동 규칙, 엣지, 진행도, 템플릿 |
| **데이터** | `src/db` | Dexie(IndexedDB) 저장소 |
| **상태** | `src/stores` | Pinia 보드 스토어 |
| **그래프** | `src/graph` | 큐 그래프 레이아웃·투영(Canvas 2D) |
| **내보내기** | `src/export` | PDF / XLSX / ZIP 다운로드 |
| **UI** | `src/components` · `src/views` | Vue 컴포넌트 (임시, 교체 예정) |

- 도메인·데이터 계층을 UI와 분리해, 화면을 추후 교체할 수 있게 설계함.
- 정적 호스팅(SPA 폴백 없음)이라 라우팅은 해시 모드(`#/b/:id`)를 사용함 — 새로고침 404 없음.

## 배포 구성

- **앱 본체**: 별도 저장소 [c10f18/qqueue-it](https://github.com/c10f18/qqueue-it) → `qqueue-it.pages.dev`
- **문서(이 사이트)**: 포트폴리오 허브 모노레포 `apps/qqueue-it-docs` → `qqueue-it-docs.pages.dev`
