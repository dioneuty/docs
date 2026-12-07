---
name: layered-architecture
description: 레이어드 아키텍처와 도메인 구조(domain, external-domain, internal-domain)를 이해하고 올바른 레이어와 패키지에 코드를 작성합니다. Hexagonal Architecture 기반의 프로젝트 구조를 따릅니다.
---

# Layered Architecture Guide

이 프로젝트는 DDD(도메인 주도 설계)와 Hexagonal Architecture를 기반으로 설계되었습니다.

## 모듈 구조

### 도메인 모듈 분류

**domain** (핵심 비즈니스 도메인)
- 주문, 결제, 클레임, 인도, 정산 등 핵심 비즈니스 로직
- 예: `domain/order`, `domain/payment`, `domain/claim`, `domain/delivery`, `domain/settlement`

**external-domain** (외부 도메인)
- 외부 시스템과의 연동을 담당하는 도메인
- 예: `external-domain/core-pos`, `external-domain/core-system`, `external-domain/incheon-dfs`, `external-domain/entasdfs-home`
- 일부 모듈은 Template repository에서 sync하여 사용

**internal-domain** (내부 도메인)
- 회원, 운영, 상품 등 내부에서 관리하는 도메인
- 예: `internal-domain/product`, `internal-domain/member`, `internal-domain/operation`

**common** (공통 모듈)
- 모든 모듈에서 공통으로 사용하는 유틸리티, 설정 등
- Template repository에서 sync하여 사용

## 레이어 구조 (Hexagonal Architecture)

각 도메인 모듈은 다음 레이어 구조를 따릅니다:

```
com.entasdfs.{domain}.{layer}
```

### 1. presentation (프레젠테이션 레이어)

**역할**:** 외부 요청을 받아 처리하는 API 엔드포인트

**패키지 구조:**
```
presentation
└── api
    ├── BoOrderCommandController.java
    ├── BoOrderQueryController.java
    └── ...
```

**특징:**
- REST API 컨트롤러
- 요청/응답 DTO 변환
- 입력 검증
- 비즈니스 로직은 포함하지 않음

**예시:**
```java
@RestController
@RequestMapping("/api/orders")
public class BoOrderCommandController {
    private final OrderCommandService orderCommandService;
    
    @PostMapping
    public ResponseEntity<OrderResponse> create(@RequestBody OrderRequest request) {
        // ...
    }
}
```

### 2. application (애플리케이션 레이어)

**역할**: Use Case를 구현하는 트랜잭션 제어 계층

#### 2.1 application.service

**패키지 구조:**
```
application
└── service
    ├── OrderCommandService.java
    ├── OrderQueryService.java
    └── ...
```

**특징:**
- Use Case 구현
- `@Transactional` 어노테이션으로 트랜잭션 제어
- 도메인 서비스나 Repository를 조합하여 비즈니스 로직 수행
- 클래스가 커지면 Use Case 단위로 패키지 분리
  - 예: `application.service.cancel.OrderCancelService`

**예시:**
```java
@Service
@RequiredArgsConstructor
public class OrderCommandService {
    private final OrderRepository orderRepository;
    private final OrderCommandRepository orderCommandRepository;
    
    @Transactional
    public void schedulePicking(OrderKeyCode orderCode) {
        Order order = orderRepository.findByOrderCode(orderCode)
            .orElseThrow(() -> new OrderNotFoundException("..."));
        // 비즈니스 로직 수행
        orderCommandRepository.save(order);
    }
}
```

#### 2.2 application.integration

**패키지 구조:**
```
application
└── integration
    └── service
        ├── port
        │   └── OrderIntegrationService.java
        └── adaptor
            └── OrderIntegrationServiceImpl.java
    └── event
        └── handler
            └── OrderEventHandler.java
```

**특징:**
- 외부 서비스 연동을 위한 패키지
- **은닉과 격리**를 위해 별도 패키지로 분리
- `application.service`는 `application.integration`을 의존하지 않음
- Port-Adapter 패턴 사용
  - `port`: 인터페이스 (다른 모듈에서 의존)
  - `adaptor`: 구현체 (`application.service`만 의존)

**예시:**
```java
// port (인터페이스)
public interface ProductIntegrationService {
    CorePosProductBenefitResponse getProductDiscounts(CorePosProductCondition condition);
}

// adaptor (구현체)
@Service
public class ProductIntegrationServiceImpl implements ProductIntegrationService {
    private final ProductQueryRepository productQueryRepository;
    // 구현...
}
```

### 3. domain (도메인 레이어)

**역할**: 핵심 비즈니스 로직과 도메인 모델

#### 3.1 domain.data

**패키지 구조:**
```
domain
└── data
    ├── entity
    │   └── Order.java
    ├── vo
    │   └── OrderAmount.java
    ├── type
    │   └── OrderState.java (enum)
    ├── query
    │   ├── OrderQuery.java
    │   └── condition
    │       └── OrderCondition.java
    └── ...
```

**특징:**
- `entity`: 도메인 엔티티 (비즈니스 로직 포함 가능)
- `vo`: 값 객체 (Value Object)
- `type`: enum 또는 코드성 상수 클래스
- `query`: 조회용 DTO (화면 조회용)

#### 3.2 domain.port

**패키지 구조:**
```
domain
└── port
    ├── repository
    │   ├── OrderRepository.java
    │   ├── command
    │   │   └── OrderCommandRepository.java
    │   └── query
    │       └── OrderQueryRepository.java
    ├── assembler
    │   └── OrderAssembler.java
    └── client
        └── PaymentClient.java
```

**특징:**
- **인터페이스만 정의** (구현체는 infrastructure에)
- `repository`: 조회용 Repository
- `repository.command`: 데이터 변경용 Repository
- `repository.query`: 화면 조회용 Repository
- `assembler`: 1:N 매핑 지원 (JOOQ lazy loading 미지원 대응)
- `client`: 외부 서비스 클라이언트 인터페이스

**예시:**
```java
public interface OrderRepository {
    Optional<Order> findByOrderCode(OrderKeyCode orderKey);
    Optional<Order> findByPartnerOrderCode(int partnerKey, String partnerOrderCode);
}

public interface OrderCommandRepository {
    Order save(Order order);
    void update(Order order);
}
```

#### 3.3 domain.service

**패키지 구조:**
```
domain
└── service
    └── OrderCommander.java
```

**특징:**
- **필요성 논의 중** (선택적 사용)
- 비즈니스 로직을 수행하는 도메인 서비스
- Transaction의 최소 단위
- 여러 엔티티를 조합하는 복잡한 비즈니스 로직에 사용

### 4. infrastructure (인프라스트럭처 레이어)

**역할**: 외부 기술에 대한 구현체

**패키지 구조:**
```
infrastructure
└── adaptor
    ├── repository
    │   ├── OrderRepositoryImpl.java
    │   ├── command
    │   │   └── OrderCommandRepositoryImpl.java
    │   └── query
    │       └── OrderQueryRepositoryImpl.java
    ├── assembler
    │   └── OrderAssemblerImpl.java
    └── client
        └── PaymentClientImpl.java
```

**특징:**
- domain.port의 인터페이스 구현체
- JOOQ, MyBatis 등 데이터베이스 접근 기술 구현
- 외부 API 클라이언트 구현 (Feign 등)
- `@Repository` 어노테이션 사용

**예시:**
```java
@Repository
@RequiredArgsConstructor
public class OrderRepositoryImpl implements OrderRepository {
    private final DSLContext dslContext;
    
    @Override
    public Optional<Order> findByOrderCode(OrderKeyCode orderKey) {
        return dslContext.select(ORDER)
            .from(ORDER_)
            .where(ORDER_.ORDER_KEY.eq(orderKey.getNumber()))
            .fetchOptional(Records.mapping(order -> order));
    }
}
```

## 의존성 규칙 및 파악 가이드

### 모듈 간 의존성

**의존성 다이어그램:**
```
┌─────────────┐
│   common    │ ← 모든 모듈이 의존 가능
└─────────────┘
       ↑
       │
┌──────┴──────────────────────────────────────┐
│                                              │
│  ┌──────────────┐      ┌──────────────┐    │
│  │   domain     │←─────│external-domain│    │
│  │              │      │              │    │
│  │  (order,     │      │  (core-pos,  │    │
│  │   payment,   │      │   incheon-dfs)│    │
│  │   claim...)  │      │              │    │
│  └──────┬───────┘      └──────┬───────┘    │
│         ↑                     │            │
│         │                     │            │
│         │                     ↓            │
│  ┌──────┴──────────┐  ┌──────────────┐   │
│  │ internal-domain │  │              │   │
│  │  (product,      │  │              │   │
│  │   member,       │  │              │   │
│  │   operation)    │  │              │   │
│  └─────────────────┘  └──────────────┘   │
└────────────────────────────────────────────┘
```

**규칙:**
1. `domain`은 `internal-domain`, `external-domain`을 의존할 수 있음
2. `external-domain`은 `domain`, `internal-domain`을 의존할 수 있음
3. `internal-domain`은 `domain`을 의존할 수 있지만, `domain`은 `internal-domain`을 직접 의존하지 않음
4. 모든 모듈은 `common`을 의존할 수 있음

**의존성 결정 가이드:**

| 현재 모듈 | 필요한 기능 | 의존할 모듈 | 예시 |
|---------|----------|----------|------|
| `domain/order` | 상품 정보 조회 | `internal-domain/product` | `ProductIntegrationService` |
| `domain/order` | 회원 정보 조회 | `internal-domain/member` | `MemberRepository` |
| `external-domain/core-pos` | 주문 생성 | `domain/order` | `OrderIntegrationService` |
| `external-domain/core-pos` | 상품 할인 정보 | `internal-domain/product` | `ProductIntegrationService` |
| `internal-domain/product` | 주문 정보 (제한적) | `domain/order` (port만) | `OrderQueryRepository` |

### 레이어 간 의존성

**의존성 다이어그램:**
```
┌─────────────────┐
│  presentation   │
│   (Controller)  │
└────────┬────────┘
         │ 의존
         ↓
┌─────────────────┐
│   application   │
│    (Service)    │
└────────┬────────┘
         │ 의존
         ↓
┌─────────────────┐
│     domain      │
│  (Entity, Port) │
└────────┬────────┘
         ↑
         │ 구현
┌────────┴────────┐
│ infrastructure  │
│  (Repository)  │
└─────────────────┘
```

**규칙:**
1. **의존성 방향은 안쪽으로만** (외부 레이어는 내부 레이어를 의존)
2. `application.service`는 `application.integration`을 의존하지 않음
3. `domain`은 다른 레이어를 의존하지 않음 (순수 도메인 로직)
4. `infrastructure`는 `domain.port`의 인터페이스만 구현

### 의존성 확인 방법

#### 1. build.gradle에서 확인

**모듈 의존성 확인:**
```gradle
// build.gradle 파일에서 확인
dependencies {
    implementation project(':domain:order')           // domain 모듈 의존
    implementation project(':internal-domain:product') // internal-domain 모듈 의존
    implementation project(':external-domain:core-pos') // external-domain 모듈 의존
}
```

**자동 스캔 플러그인:**
```gradle
// domain-dependency 플러그인 사용 시
plugins {
    id 'com.entasdfs.domain-dependency'  // domain 모듈 자동 스캔
    id 'com.entasdfs.internal-domain-dependency'  // internal-domain 모듈 자동 스캔
}
```

#### 2. import 문에서 확인

**패키지 경로로 의존성 파악:**
```java
// 현재 파일: domain/order/.../OrderCommandService.java
import com.entasdfs.internaldomain.product...  // ✅ internal-domain 의존 (가능)
import com.entasdfs.externaldomain.corepos... // ✅ external-domain 의존 (가능)
import com.entasdfs.domain.payment...          // ✅ domain 내부 의존 (가능)

// 현재 파일: internal-domain/product/.../ProductService.java
import com.entasdfs.domain.order...            // ⚠️ domain 의존 (제한적, port만)
import com.entasdfs.externaldomain...          // ❌ external-domain 의존 (불가)
```

**레이어 의존성 확인:**
```java
// presentation 레이어
import com.entasdfs.domain.order.application.service.OrderCommandService; // ✅
import com.entasdfs.domain.order.domain.data.entity.Order; // ❌ 직접 의존 불가

// application 레이어
import com.entasdfs.domain.order.domain.data.entity.Order; // ✅
import com.entasdfs.domain.order.domain.port.repository.OrderRepository; // ✅
import com.entasdfs.domain.order.infrastructure.adaptor.repository.OrderRepositoryImpl; // ❌ 구현체 직접 의존 불가

// infrastructure 레이어
import com.entasdfs.domain.order.domain.port.repository.OrderRepository; // ✅ 인터페이스만
```

### 의존성 결정 플로우차트

**어떤 모듈을 의존해야 할까?**

```
시작
  ↓
현재 작업 중인 모듈은?
  ├─ domain → 필요한 기능이?
  │           ├─ 상품/회원/운영 정보? → internal-domain
  │           ├─ 외부 시스템 연동? → external-domain (port만)
  │           └─ 다른 domain? → domain (가능)
  │
  ├─ external-domain → 필요한 기능이?
  │                     ├─ 비즈니스 로직? → domain
  │                     ├─ 상품/회원 정보? → internal-domain
  │                     └─ 다른 external-domain? → external-domain (가능)
  │
  └─ internal-domain → 필요한 기능이?
                        ├─ 비즈니스 로직 (제한적)? → domain (port만)
                        ├─ 다른 internal-domain? → internal-domain (가능)
                        └─ external-domain? → ❌ 불가
```

**어떤 레이어를 의존해야 할까?**

```
현재 레이어는?
  ├─ presentation → application.service만 의존
  │
  ├─ application.service → domain (entity, port)만 의존
  │
  ├─ application.integration → domain (port)만 의존
  │
  ├─ domain → 다른 레이어 의존 불가
  │
  └─ infrastructure → domain.port만 구현
```

### 의존성 위반 체크리스트

**코드 작성 시 확인:**

- [ ] **모듈 의존성 위반**
  - `internal-domain`이 `external-domain`을 의존하는가? → ❌ 위반
  - `domain`이 `internal-domain`의 구현체를 직접 의존하는가? → ❌ 위반 (port만 가능)

- [ ] **레이어 의존성 위반**
  - `presentation`이 `domain`을 직접 의존하는가? → ❌ 위반
  - `application.service`가 `infrastructure` 구현체를 직접 의존하는가? → ❌ 위반
  - `domain`이 `application`을 의존하는가? → ❌ 위반
  - `application.service`가 `application.integration`을 의존하는가? → ❌ 위반

- [ ] **인터페이스 vs 구현체**
  - `application`에서 `domain.port` 인터페이스를 사용하는가? → ✅ 올바름
  - `application`에서 `infrastructure` 구현체를 직접 사용하는가? → ❌ 위반

### 실제 의존성 패턴 예시

**올바른 의존성 패턴:**

```java
// ✅ external-domain/core-pos → domain/order (port만)
// external-domain/core-pos/.../CorePosOrderCommandService.java
@Service
public class CorePosOrderCommandService {
    private final OrderIntegrationService orderIntegrationService; // port 인터페이스
}

// ✅ external-domain/core-pos → domain/delivery (application.service 직접 주입 가능)
// POS 인도증 발급 등 external-domain이 domain의 Use Case를 호출할 때
@Service
public class CorePosApplyDiscountBenefitService {
    private final DeliveryIssueService deliveryIssueService; // domain/delivery application.service
}

// ✅ domain/order → internal-domain/product (port만)
// domain/order/.../OrderCommandService.java
@Service
public class OrderCommandService {
    private final ProductIntegrationService productIntegrationService; // port 인터페이스
}

// ✅ application → domain (entity, port)
// domain/order/application/service/OrderCommandService.java
@Service
public class OrderCommandService {
    private final OrderRepository orderRepository; // domain.port
    private final Order order; // domain.data.entity
}

// ✅ infrastructure → domain.port (구현)
// domain/order/infrastructure/adaptor/repository/OrderRepositoryImpl.java
@Repository
public class OrderRepositoryImpl implements OrderRepository { // domain.port 인터페이스 구현
}
```

**잘못된 의존성 패턴:**

```java
// ❌ internal-domain/product → external-domain/core-pos
// internal-domain/product/.../ProductService.java
@Service
public class ProductService {
    private final CorePosOrderService corePosOrderService; // 위반!
}

// ❌ presentation → domain 직접 의존
// domain/order/presentation/api/OrderController.java
@RestController
public class OrderController {
    private final Order order; // 위반! application.service를 통해야 함
}

// ❌ application → infrastructure 구현체 직접 의존
// domain/order/application/service/OrderCommandService.java
@Service
public class OrderCommandService {
    private final OrderRepositoryImpl orderRepository; // 위반! 인터페이스만 사용
}
```

### 의존성 해결 가이드

**문제: 다른 모듈의 기능이 필요한데 의존할 수 없는 경우**

1. **Integration Service 패턴 사용**
   - `application.integration.service.port`에 인터페이스 정의
   - 다른 모듈은 port 인터페이스만 의존
   - 예: `ProductIntegrationService` (port) ← `OrderCommandService` (의존)

2. **이벤트 기반 통신**
   - 직접 의존 대신 이벤트 발행/구독
   - `common/event` 모듈 활용

3. **공통 모듈 활용**
   - 공통 기능은 `common` 모듈로 이동
   - 모든 모듈이 `common`을 의존 가능

## 코드 작성 가이드

### 새로운 기능 추가 시 체크리스트

1. **도메인 모듈 선택**
   - 핵심 비즈니스 로직? → `domain`
   - 외부 시스템 연동? → `external-domain`
   - 내부 관리 도메인? → `internal-domain`

2. **레이어 선택**
   - API 엔드포인트? → `presentation.api`
   - Use Case 구현? → `application.service`
   - 외부 서비스 연동? → `application.integration`
   - 도메인 엔티티? → `domain.data.entity`
   - Repository 인터페이스? → `domain.port.repository`
   - Repository 구현? → `infrastructure.adaptor.repository`

3. **패키지 네이밍**
   - 도메인명: 하이픈 제거 (예: `core-system` → `coresystem`)
   - 패키지명: 소문자, 하이픈 없음

### Repository 패턴

**조회용 Repository:**
```java
// domain.port.repository
public interface OrderRepository {
    Optional<Order> findByOrderCode(OrderKeyCode orderKey);
}

// infrastructure.adaptor.repository
@Repository
public class OrderRepositoryImpl implements OrderRepository {
    // JOOQ 구현
}
```

**변경용 Repository:**
```java
// domain.port.repository.command
public interface OrderCommandRepository {
    Order save(Order order);
}

// infrastructure.adaptor.repository.command
@Repository
public class OrderCommandRepositoryImpl implements OrderCommandRepository {
    // JOOQ 구현
}
```

**화면 조회용 Repository:**
```java
// domain.port.repository.query
public interface OrderQueryRepository {
    List<OrderSummaryQuery> findAllByCondition(OrderCondition condition);
}

// infrastructure.adaptor.repository.query
@Repository
public class OrderQueryRepositoryImpl implements OrderQueryRepository {
    // JOOQ 구현
}
```

### Integration Service 패턴

**외부 도메인 연동 시:**
```java
// application.integration.service.port (인터페이스)
public interface ProductIntegrationService {
    CorePosProductBenefitResponse getProductDiscounts(CorePosProductCondition condition);
}

// application.integration.service.adaptor (구현체)
@Service
public class ProductIntegrationServiceImpl implements ProductIntegrationService {
    private final ProductQueryRepository productQueryRepository;
    // 구현...
}

// application.service에서 사용
@Service
public class OrderCommandService {
    private final ProductIntegrationService productIntegrationService; // port만 의존
    // ...
}
```

### Assembler 패턴

**1:N 매핑이 필요한 경우:**
```java
// domain.port.assembler
public interface OrderAssembler {
    Optional<Order> findByOrderCode(OrderKeyCode orderKey);
}

// infrastructure.adaptor.assembler
@Repository
public class OrderAssemblerImpl implements OrderAssembler {
    private final OrderRepository orderRepository;
    private final OrderProductRepository orderProductRepository;
    
    @Override
    public Optional<Order> findByOrderCode(OrderKeyCode orderKey) {
        Order order = orderRepository.findByOrderCode(orderKey).orElse(null);
        if (order != null) {
            List<OrderProduct> products = orderProductRepository.findAllByOrderKey(orderKey);
            order.setProducts(products);
        }
        return Optional.ofNullable(order);
    }
}
```

## 주의사항

1. **레이어 간 직접 참조 금지**
   - `presentation`이 `domain`을 직접 참조하지 않음
   - `application`을 통해서만 접근

2. **의존성 역전 원칙 (DIP)**
   - `domain.port`에 인터페이스 정의
   - `infrastructure`에서 구현
   - `application`은 인터페이스만 의존

3. **트랜잭션 경계**
   - `@Transactional`은 `application.service`에만 사용
   - `domain.service`는 필요시에만 사용

4. **Integration 격리**
   - `application.integration`은 `application.service`와 분리
   - 외부 서비스 연동 로직을 격리하여 유지보수성 향상

5. **도메인 순수성**
   - `domain` 레이어는 다른 레이어를 의존하지 않음
   - 순수한 비즈니스 로직만 포함

## 예시: 주문 생성 기능 구현

```java
// 1. presentation.api
@RestController
@RequestMapping("/api/orders")
public class BoOrderCommandController {
    private final OrderCommandService orderCommandService;
    
    @PostMapping
    public ResponseEntity<OrderResponse> create(@RequestBody OrderRequest request) {
        Order order = orderCommandService.create(request.toCommand());
        return ResponseEntity.ok(OrderResponse.from(order));
    }
}

// 2. application.service
@Service
@RequiredArgsConstructor
public class OrderCommandService {
    private final OrderAssembler orderAssembler;
    private final OrderCommandRepository orderCommandRepository;
    private final ProductIntegrationService productIntegrationService;
    
    @Transactional
    public Order create(OrderCreateCommand command) {
        // 외부 도메인 연동
        CorePosProductBenefitResponse productInfo = 
            productIntegrationService.getProductDiscounts(command.toCondition());
        
        // 도메인 엔티티 생성
        Order order = Order.create(command, productInfo);
        
        // 저장
        return orderCommandRepository.save(order);
    }
}

// 3. domain.data.entity
public class Order {
    public static Order create(OrderCreateCommand command, CorePosProductBenefitResponse productInfo) {
        // 비즈니스 로직
        return new Order(...);
    }
}

// 4. domain.port.repository.command
public interface OrderCommandRepository {
    Order save(Order order);
}

// 5. infrastructure.adaptor.repository.command
@Repository
public class OrderCommandRepositoryImpl implements OrderCommandRepository {
    private final DSLContext dslContext;
    
    @Override
    public Order save(Order order) {
        // JOOQ 구현
    }
}
```
