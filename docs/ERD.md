# ERD — Data Model (Single Source of Truth)

Generated from `prisma/schema.prisma` and verified against it on 2026-12-17.
**Database gate: no database change without a migration plus updating this file in the same task** (see [constitution.md](constitution.md)). Entry point: [AGENTS.md](../AGENTS.md). Risks: [workflow.md](workflow.md).

Provider: MySQL (Prisma 7, MariaDB runtime adapter). IDs are `cuid()` strings unless noted. Money fields are `Float` today (legacy debt; Decimal is the target). Statuses are free strings with comment-documented values except the two enums below; there is no soft delete.

## Enums

- `Role`: ADMIN, CUSTOMER, COMPANY
- `OrderStatus`: PENDING, PROCESSING, SHIPPED, DELIVERED, CANCELLED

## Diagram

```mermaid
erDiagram
    User ||--o{ ActivityLog : "userId"
    Product ||--o{ Favorite : "productId"
    User ||--o{ Favorite : "userId"
    Product ||--o{ Wishlist : "productId"
    User ||--o{ Wishlist : "userId"
    User ||--o{ Order : "userId"
    User ||--o{ Notification : "userId"
    Product ||--o{ OrderItem : "productId"
    Order ||--o{ OrderItem : "orderId"
    User ||--o{ Conversation : "userId"
    Conversation ||--o{ Message : "conversationId"
    User ||--o{ Message : "receiverId"
    User ||--o{ Message : "senderId"
    User ||--o{ Subscription : "userId"
    User ||--o{ ManagedITRequest : "userId"
    Product ||--o{ Review : "productId"
    User ||--o{ Review : "userId"
    Review ||--o{ ReviewMessage : "reviewId"
    User ||--o{ Invoice : "userId"
    Order ||--o{ Invoice : "orderId"
    User ||--o{ Quotation : "userId"
    User ||--o{ QuotationRequest : "userId"
    Supplier ||--o{ Purchase : "supplierId"
    Product ||--o{ Purchase : "productId"
    User ||--o{ InternalExpense : "createdById"
    User {
        String id PK
        String name
        String email UK
        String password
        Role role
        DateTime createdAt
        DateTime updatedAt
        String governorate
        String phone
        String username UK
        String position
        String whatsapp
        Boolean isSupportClosed
        String closedReason
        String status
    }
    ActivityLog {
        String id PK
        DateTime createdAt
        String userId
        String userEmail
        String userRole
        String username
        String action
        String category
        String summary
        String path
        String method
        String resourceType
        String resourceId
        Json metadata
        String ip
        String userAgent
    }
    Product {
        String id PK
        String name
        String nameAr
        String description
        String descriptionAr
        String longDescription
        String longDescriptionAr
        Float price
        Float discountPrice
        String category
        String image
        String gallery
        String tag
        Int stock
        String shippingZones
        Int views
        Int shares
        Boolean active
        DateTime createdAt
        DateTime updatedAt
    }
    Favorite {
        String id PK
        String userId
        String productId
        DateTime createdAt
    }
    Wishlist {
        String id PK
        String userId
        String productId
        DateTime createdAt
    }
    Order {
        String id PK
        String userId
        Float total
        OrderStatus status
        DateTime createdAt
        DateTime updatedAt
        String notes
        String orderNumber UK
        Float paidAmount
        String paymentMethod
        String paymentType
        String shippingAddress
        String shippingCity
        String shippingName
        String shippingPhone
        String senderPhone
        String transactionId
    }
    Notification {
        String id PK
        String userId
        String title
        String message
        String type
        Boolean read
        DateTime createdAt
    }
    ShippingZone {
        String id PK
        String name UK
        String nameAr
        String nameEn
        Float price
        Boolean isActive
    }
    OrderItem {
        String id PK
        String orderId
        String productId
        Int quantity
        Float price
    }
    Category {
        String id PK
        String name UK
        String nameAr
        String nameEn
        DateTime createdAt
    }
    Conversation {
        String id PK
        String ticketId UK
        String userId
        String status
        String closedReason
        DateTime closedAt
        DateTime createdAt
        DateTime updatedAt
    }
    Message {
        String id PK
        String senderId
        String receiverId
        String conversationId
        String content
        DateTime createdAt
    }
    Subscription {
        String id PK
        String userId
        String planName
        String serviceKey
        Float amount
        String type
        String status
        DateTime startDate
        DateTime endDate
        DateTime createdAt
        DateTime updatedAt
    }
    SubscriptionService {
        String id PK
        String key UK
        String nameEn
        String nameAr
        Int sortOrder
        Boolean active
        DateTime createdAt
        DateTime updatedAt
    }
    SubscriptionPlan {
        String id PK
        String serviceKey
        String nameEn
        String nameAr
        Float suggestedAmount
        Int sortOrder
        Boolean active
        DateTime createdAt
        DateTime updatedAt
    }
    ManagedITRequest {
        String id PK
        String userId
        String companyName
        String industry
        String services
        String model
        String days
        String hours
        String contactName
        String email
        String phone
        String status
        DateTime createdAt
        DateTime updatedAt
    }
    Review {
        String id PK
        String userId
        String productId
        Int rating
        String comment
        String reply
        String customerReply
        DateTime customerReplyAt
        String status
        DateTime createdAt
        DateTime updatedAt
    }
    ReviewMessage {
        String id PK
        String reviewId
        String userId
        String content
        Role role
        DateTime createdAt
    }
    ContactMessage {
        String id PK
        String name
        String email
        String phone
        String subject
        String message
        String status
        DateTime createdAt
        DateTime updatedAt
    }
    TechSupportRequest {
        String id PK
        String name
        String email
        String phone
        String whatsapp
        String supportType
        String message
        String status
        DateTime createdAt
        DateTime updatedAt
    }
    Invoice {
        String id PK
        String invoiceNo UK
        String userId
        String orderId
        Float amount
        String status
        String fileUrl
        DateTime dueDate
        String notes
        Json items
        Float subtotal
        Float discount
        Float tax
        DateTime createdAt
        DateTime updatedAt
    }
    Quotation {
        String id PK
        String quotationNo UK
        String userId
        Float amount
        String status
        String notes
        Json items
        Float subtotal
        Float discount
        Float tax
        DateTime validUntil
        DateTime createdAt
        DateTime updatedAt
    }
    QuotationRequest {
        String id PK
        String userId
        String name
        String email
        String phone
        String company
        String service
        String message
        String status
        DateTime createdAt
        DateTime updatedAt
    }
    Supplier {
        String id PK
        String name
        String contact
        String email
        String phone
        String address
        DateTime createdAt
        DateTime updatedAt
    }
    Purchase {
        String id PK
        String supplierId
        String productId
        Int quantity
        Float unitPrice
        Float totalPrice
        String status
        DateTime purchaseDate
        DateTime createdAt
        DateTime updatedAt
        String paymentStatus
        String paymentMethod
        String transactionRef
        Float amountPaid
        Float amountRemaining
    }
    InternalExpense {
        String id PK
        String title
        Float amount
        DateTime spentAt
        String category
        String notes
        DateTime createdAt
        DateTime updatedAt
        String createdById
    }
```

Loose links without foreign keys (known debt): `Product.category` is a free string, not a Category FK; `Subscription.serviceKey` and `SubscriptionPlan.serviceKey` match `SubscriptionService.key` by value only; `Invoice.orderId` exists but the admin UI never sets it.

## Models

### ActivityLog

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| createdAt | DateTime | default now( |  |
| userId | String? |  |  |
| userEmail | String? |  |  |
| userRole | String? |  |  |
| username | String? |  |  |
| action | String |  |  |
| category | String |  |  |
| summary | String |  |  |
| path | String? |  |  |
| method | String? |  |  |
| resourceType | String? |  |  |
| resourceId | String? |  |  |
| metadata | Json? |  |  |
| ip | String? |  |  |
| userAgent | String? |  |  |

Indexes: `@@index([createdAt])`; `@@index([userId])`; `@@index([category])`; `@@index([action])`

Foreign keys: user -> User? via userId (onDelete: SetNull).

### Category

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| name | String | unique | unique slug like "workstations" |
| nameAr | String |  |  |
| nameEn | String |  |  |
| createdAt | DateTime | default now( |  |

### ContactMessage

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| name | String |  |  |
| email | String |  |  |
| phone | String? |  |  |
| subject | String? |  |  |
| message | String | @db.LongText |  |
| status | String | default "UNREAD" | UNREAD, READ, REPLIED |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |

### Conversation

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| ticketId | String | unique | e.g., NEX-1001 |
| userId | String |  |  |
| status | String | default "OPEN" | OPEN, CLOSED |
| closedReason | String? |  |  |
| closedAt | DateTime? |  |  |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |

Foreign keys: user -> User via userId.

### Favorite

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| userId | String |  |  |
| productId | String |  |  |
| createdAt | DateTime | default now( |  |

Composite uniques: `@@unique([userId, productId])`

Foreign keys: product -> Product via productId; user -> User via userId.

### InternalExpense

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| title | String |  |  |
| amount | Float |  |  |
| spentAt | DateTime | default now( |  |
| category | String? |  |  |
| notes | String? | @db.Text |  |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |
| createdById | String? |  |  |

Indexes: `@@index([spentAt])`

Foreign keys: createdBy -> User? via createdById (onDelete: SetNull).

### Invoice

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| invoiceNo | String | unique |  |
| userId | String |  |  |
| orderId | String? |  |  |
| amount | Float |  |  |
| status | String | default "PENDING" | PENDING, PAID, CANCELLED |
| fileUrl | String? |  |  |
| dueDate | DateTime? |  |  |
| notes | String? | @db.Text |  |
| items | Json? |  |  |
| subtotal | Float? |  |  |
| discount | Float? |  |  |
| tax | Float? |  |  |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |

Foreign keys: user -> User via userId; order -> Order? via orderId.

### ManagedITRequest

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| userId | String |  |  |
| companyName | String |  |  |
| industry | String? |  |  |
| services | String |  |  |
| model | String |  |  |
| days | String |  |  |
| hours | String |  |  |
| contactName | String |  |  |
| email | String |  |  |
| phone | String |  |  |
| status | String | default "PENDING" |  |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |

Foreign keys: user -> User via userId.

### Message

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| senderId | String |  |  |
| receiverId | String |  |  |
| conversationId | String? |  |  |
| content | String | @db.LongText |  |
| createdAt | DateTime | default now( |  |

Foreign keys: conversation -> Conversation? via conversationId; receiver -> User via receiverId; sender -> User via senderId.

### Notification

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| userId | String |  |  |
| title | String |  |  |
| message | String |  |  |
| type | String |  |  |
| read | Boolean | default false |  |
| createdAt | DateTime | default now( |  |

Foreign keys: user -> User via userId.

### Order

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| userId | String |  |  |
| total | Float |  |  |
| status | OrderStatus | default PENDING |  |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |
| notes | String? | @db.Text |  |
| orderNumber | String? | unique |  |
| paidAmount | Float? |  |  |
| paymentMethod | String? |  |  |
| paymentType | String? |  |  |
| shippingAddress | String? | @db.Text |  |
| shippingCity | String? |  |  |
| shippingName | String? |  |  |
| shippingPhone | String? |  |  |
| senderPhone | String? |  |  |
| transactionId | String? |  |  |

Foreign keys: user -> User via userId.

### OrderItem

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| orderId | String |  |  |
| productId | String |  |  |
| quantity | Int |  |  |
| price | Float |  |  |

Foreign keys: product -> Product via productId; order -> Order via orderId.

### Product

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| name | String |  |  |
| nameAr | String? |  |  |
| description | String? | @db.Text |  |
| descriptionAr | String? | @db.Text |  |
| longDescription | String? | @db.LongText |  |
| longDescriptionAr | String? | @db.LongText |  |
| price | Float |  |  |
| discountPrice | Float? |  |  |
| category | String |  |  |
| image | String? |  |  |
| gallery | String? |  |  |
| tag | String? |  |  |
| stock | Int | default 0 |  |
| shippingZones | String? |  |  |
| views | Int | default 0 |  |
| shares | Int | default 0 |  |
| active | Boolean | default true |  |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |

### Purchase

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| supplierId | String |  |  |
| productId | String |  |  |
| quantity | Int |  |  |
| unitPrice | Float |  |  |
| totalPrice | Float |  |  |
| status | String | default "COMPLETED" | PENDING, COMPLETED, CANCELLED |
| purchaseDate | DateTime | default now( |  |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |
| paymentStatus | String | default "UNPAID" | PAID | UNPAID |
| paymentMethod | String? |  | INSTAPAY, WALLET, CASH, BANK_TRANSFER |
| transactionRef | String? |  |  |
| amountPaid | Float | default 0 |  |
| amountRemaining | Float | default 0 | snapshot: totalPrice - amountPaid at save |

Foreign keys: supplier -> Supplier via supplierId; product -> Product via productId.

### Quotation

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| quotationNo | String | unique |  |
| userId | String |  |  |
| amount | Float |  |  |
| status | String | default "PENDING" | PENDING, SENT, APPROVED, REJECTED, EXPIRED |
| notes | String? | @db.Text |  |
| items | Json? |  |  |
| subtotal | Float? |  |  |
| discount | Float? |  |  |
| tax | Float? |  |  |
| validUntil | DateTime? |  |  |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |

Foreign keys: user -> User via userId.

### QuotationRequest

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| userId | String? |  |  |
| name | String |  |  |
| email | String |  |  |
| phone | String? |  |  |
| company | String? |  |  |
| service | String? |  |  |
| message | String | @db.LongText |  |
| status | String | default "PENDING" | PENDING, REVIEWED, QUOTED, CLOSED |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |

Foreign keys: user -> User? via userId.

### Review

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| userId | String |  |  |
| productId | String |  |  |
| rating | Int | default 5 |  |
| comment | String | @db.Text |  |
| reply | String? | @db.Text |  |
| customerReply | String? | @db.Text |  |
| customerReplyAt | DateTime? |  |  |
| status | String | default "APPROVED" |  |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |

Foreign keys: product -> Product via productId; user -> User via userId.

### ReviewMessage

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| reviewId | String |  |  |
| userId | String |  |  |
| content | String |  |  |
| role | Role | default CUSTOMER |  |
| createdAt | DateTime | default now( |  |

Foreign keys: review -> Review via reviewId (onDelete: Cascade).

### ShippingZone

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| name | String | unique |  |
| nameAr | String |  |  |
| nameEn | String |  |  |
| price | Float |  |  |
| isActive | Boolean | default true |  |

### Subscription

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| userId | String |  |  |
| planName | String |  |  |
| serviceKey | String? |  |  |
| amount | Float |  |  |
| type | String |  |  |
| status | String | default "ACTIVE" |  |
| startDate | DateTime | default now( |  |
| endDate | DateTime |  |  |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |

Foreign keys: user -> User via userId.

### SubscriptionPlan

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| serviceKey | String? |  |  |
| nameEn | String |  |  |
| nameAr | String |  |  |
| suggestedAmount | Float? |  |  |
| sortOrder | Int | default 0 |  |
| active | Boolean | default true |  |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |

### SubscriptionService

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| key | String | unique |  |
| nameEn | String |  |  |
| nameAr | String |  |  |
| sortOrder | Int | default 0 |  |
| active | Boolean | default true |  |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |

### Supplier

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| name | String |  |  |
| contact | String? |  |  |
| email | String? |  |  |
| phone | String? |  |  |
| address | String? |  |  |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |

### TechSupportRequest

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| name | String |  |  |
| email | String |  |  |
| phone | String? |  |  |
| whatsapp | String? |  |  |
| supportType | String |  |  |
| message | String | @db.LongText |  |
| status | String | default "PENDING" | PENDING, IN_PROGRESS, RESOLVED, CLOSED |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |

### User

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| name | String? |  |  |
| email | String | unique |  |
| password | String |  |  |
| role | Role | default CUSTOMER |  |
| createdAt | DateTime | default now( |  |
| updatedAt | DateTime | updatedAt |  |
| governorate | String? |  |  |
| phone | String? |  |  |
| username | String? | unique |  |
| position | String? |  |  |
| whatsapp | String? |  |  |
| isSupportClosed | Boolean | default false |  |
| closedReason | String? |  |  |
| status | String | default "ACTIVE" | ACTIVE, BLOCKED |

### Wishlist

| Field | Type | Constraints | Notes |
| --- | --- | --- | --- |
| id | String | PK, default cuid( |  |
| userId | String |  |  |
| productId | String |  |  |
| createdAt | DateTime | default now( |  |

Composite uniques: `@@unique([userId, productId])`

Foreign keys: product -> Product via productId; user -> User via userId.

