---
name: spring-batch-incheon-dfs
description: 인천 DFS 배치(미배송 처리, Billing 결제 확인) 분석·수정·추가 시 사용. Spring Batch 구조, Reader/Writer 호출 방식, BatchService 레이어, ShedLock을 이해하고 일관된 패턴으로 구현합니다.
---

# Spring Batch Incheon DFS

인천 DFS 관련 **배치 Job**를 분석·수정·추가할 때 이 스킬을 사용하세요. 프로젝트의 배치 구조와 패턴을 따라 구현합니다.

## 사용 시점

- 인천 DFS 배치 구조·프로세스 파악
- 새 Step/Reader/Writer 추가 또는 수정
- 스케줄 시간 변경
- 배치 관련 버그 분석

## 배치 목록

| 배치 | Job명 | 실행 | 경로 |
|------|-------|------|------|
| 미배송 처리 | processUndeliveryJob | 매일 23:50 | `claim/batch/undelivery` |
| Billing 결제 확인 | confirmBillingPaymentJob | 매일 00:00 | `payment/batch/billingpayment` |

## 패키지 구조

```
external-domain/incheon-dfs/.../batch/{batch-name}/
├── scheduler/{JobName}Scheduler.java   # @Scheduled, @SchedulerLock
├── config/job/
│   ├── {JobName}Config.java           # Step 정의, reader/writer 연결
│   ├── {JobName}Launcher.java         # JobParameters, JobLauncher.run
│   └── {JobName}Parameter.java        # JobParameter DTO (departureDate, paymentDate 등)
├── config/step/
│   ├── {Step}Reader.java              # AbstractPagingItemReader 상속
│   └── {Step}Writer.java              # ItemWriter 구현
└── service/{JobName}BatchService.java  # 비즈니스 로직, 도메인/IntegrationService 호출
```

## Reader/Writer 패턴

### Reader

- `AbstractPagingItemReader<T>` 상속
- `doReadPage()` 오버라이드: `BatchService.getXxxBy(parameter, PageCondition)` 호출 후 `results.addAll(...)`
- `initialize()`: `results`가 비어 있으면 `CopyOnWriteArrayList` 생성, 아니면 `clear()`
- `setPageSize(PAGE_SIZE)` (보통 100)

### Writer

- `ItemWriter<T>` 구현
- `write(Chunk<? extends T> chunk)`: `chunk.getItems()`를 BatchService 메서드로 전달

### BatchService

- Reader/Writer는 **직접 도메인/IntegrationService를 호출하지 않고** BatchService 경유
- BatchService가 `ClaimIntegrationService`, `DeliveryIntegrationService`, `PaymentIntegrationService` 등 호출

## 스케줄·락

- **cron**: `@Scheduled(cron = "0 50 23 * * *")` 형태로 **코드에 하드코딩**
- **ShedLock**: `@SchedulerLock(name = JOB_NAME, lockAtLeastFor = "1h", lockAtMostFor = "1h")`로 분산 중복 실행 방지
- cron 변경 시: 소스 수정 후 재배포. 설정 파일로 분리하려면 `${scheduler.xxx.cron}` 형태로 마이그레이션 필요

## Step 설정 (JobConfig)

```java
return new StepBuilder(STEP_NAME, jobRepository)
    .<Input, Output>chunk(CHUNK_SIZE, transactionManager)
    .reader(reader)
    .writer(writer)
    .allowStartIfComplete(true)
    .faultTolerant()
    .skipPolicy(new AlwaysSkipItemSkipPolicy())
    .build();
```

- `CHUNK_SIZE`: 1 (1건씩 처리)
- `PAGE_SIZE`: 100 (Reader 페이징)
- DB 트랜잭션이 필요한 Step만 `PlatformTransactionManager`, 외부 API 호출 등은 `ResourcelessTransactionManager`

## 새 배치 추가 체크리스트

- [ ] `scheduler/{JobName}Scheduler` - @Scheduled, @SchedulerLock
- [ ] `config/job/{JobName}Config` - Job, Step, JobParameter Bean
- [ ] `config/job/{JobName}Launcher` - JobParameters(날짜 등), JobLauncher.run
- [ ] `config/job/{JobName}Parameter` - JobParameter DTO (날짜 파라미터)
- [ ] `config/step/{Step}Reader` - AbstractPagingItemReader, doReadPage, initialize
- [ ] `config/step/{Step}Writer` - ItemWriter, write → BatchService 호출
- [ ] `service/{JobName}BatchService` - 도메인/IntegrationService 호출

## 참고 문서

- `docs/인천DFS_배치_분석.md` - 상세 분석
- `.cursor/rules/incheon-dfs-batch.md` - 메모리뱅크 규칙
