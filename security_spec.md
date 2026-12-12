# Firestore Security Specification (`KasProyek`)

## 1. Data Invariants
1. **Strict Owner Isolation (PII & Financial Data)**: A user's private profile (`/users/{userId}`), report headers (`/users/{userId}/reports/{reportId}`), and expense items with receipt photos (`/users/{userId}/reports/{reportId}/items/{itemId}`) may only be read or mutated by the verified authenticated owner (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. **Master Gate Relational Integrity**: Every `ExpenseReport` must bind atomically (`getAfter`) or persistently (`get`) to `/users/{userId}` with matching `uid`, and every `ExpenseReportItem` cannot exist or be modified without a valid parent `ExpenseReport` owned by the same `request.auth.uid`.
3. **Immutability & Server-Time Integrity**: `uid`, `id`, `ownerId`, `reportId`, `email` (on profile), and `createdAt` are immutable after creation; `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
4. **No Shadow Fields / Type & Size Bounds**: Every write validates exact required and allowed key sets (`hasAll` + `hasOnly`), `affectedKeys().hasOnly(...)` on update, strict string `.size()` limits, positive numeric bounds, and `receiptImage` prefix/size limits (`<= 450,000` chars) to protect the 1 MB Firestore document limit.
5. **Path Hardening**: All path IDs (`userId`, `reportId`, `itemId`) must match `^[a-zA-Z0-9_\-]+$` with length `1..128`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read/Write**: Unauthenticated client attempts `get` or `create` on `/users/userA/reports/utama`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Spoofing**: Authenticated user with `email_verified: false` attempts to create `/users/userA` or an item. Expected: `PERMISSION_DENIED`.
3. **Cross-Tenant Profile Read (PII Leak)**: User B (`uid: userB`, verified) reads `/users/userA`. Expected: `PERMISSION_DENIED`.
4. **Cross-Tenant List Scraping**: User B queries `/users/userA/reports` or `/users` collection. Expected: `PERMISSION_DENIED`.
5. **Identity Spoofing on Create**: User B creates `/users/userB/reports/utama` with `ownerId: "userA"`. Expected: `PERMISSION_DENIED`.
6. **Shadow / Ghost Field Injection**: User A creates or updates an `ExpenseReportItem` injecting an extra field `isApproved: true`. Expected: `PERMISSION_DENIED`.
7. **ID Poisoning (Invalid Document ID)**: User A tries to create `/users/userA/reports/utama/items/bad$id..slash` or a 200-char ID. Expected: `PERMISSION_DENIED`.
8. **Type & Value Poisoning (Negative Amount / Bad Scope)**: User A creates an item with `amount: -50000` or `scope: "pribadi"`. Expected: `PERMISSION_DENIED`.
9. **Oversized Base64 / Denial of Wallet**: User A tries to attach a `receiptImage` exceeding `450000` chars or non-image prefix (`text/html`). Expected: `PERMISSION_DENIED`.
10. **Client-Forged Timestamp**: User A sets `createdAt` or `updatedAt` to a client timestamp instead of `request.time`. Expected: `PERMISSION_DENIED`.
11. **Immutable Field Mutation**: User A updates an `ExpenseReportItem` changing `ownerId`, `reportId`, or `createdAt`. Expected: `PERMISSION_DENIED`.
12. **Orphaned Item Write**: User A creates `/users/userA/reports/nonexistent/items/item1` when parent report does not exist in database or batch. Expected: `PERMISSION_DENIED`.
