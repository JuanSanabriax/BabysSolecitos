# Security Specification · Babysolecito Firestore

## 1. Data Invariants
1. **Default Deny**: Any unmatched path is denied (`allow read, write: if false;`).
2. **Owner-Only Store & Catalog Mutations**: Only the verified store owner (`juan.sanabria@uees.edu.ec` with `email_verified == true`) or an administrator registered in `/admins/{uid}` (with `email_verified == true`) may create, update, or delete `/store/public`, `/products/{productId}`, or `/adminSettings/security`.
3. **Secret & PII Isolation**:
   - `adminPin` lives exclusively in `/adminSettings/security` (admin-only `get`, never `list`).
   - Customer billing & delivery PII (`customerName`, `taxId`, `email`, `phone`, `address`) lives in `/orders/{orderId}`. Customers may only `create` a new order in initial `'Pendiente'` state with `request.time` timestamps; `get`, `list`, `update`, and `delete` on `/orders` are strictly restricted to `isAdmin()`.
4. **Strict Schema & Bounds**:
   - All document IDs match `^[a-zA-Z0-9_-]+$` (`<= 128` chars).
   - All strings enforce explicit `.size()` bounds; `socialLinks` <= 10; `coupons` <= 15; `sizes` 1..7 from enum allowlist; `items` in orders 1..30.
   - Numeric bounds: `price > 0 && <= 10000`, `compareAtPrice >= 0 && <= 10000`, `welcomeDiscountPercent` `[0, 90]`, `shippingCost` `[0, 500]`, order `total` `[0, 51000]`.
   - `updatedAt` (and `createdAt` on orders) must equal `request.time` (server timestamp).

## 2. The "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated write to `/store/public`.
2. Signed-in non-admin user attempting to create or update `/products/vestido-1`.
3. Admin email spoofed with `email_verified: false` attempting write to `/store/public`.
4. Unauthenticated read or write on `/adminSettings/security` (attempting to read `adminPin`).
5. Unauthenticated or non-admin user attempting `get` or `list` on `/orders` (PII scraping).
6. Customer attempting to create an order directly with `status: "Pagado"` instead of `"Pendiente"`.
7. Shadow/ghost field injection (`isAdmin: true`) in `/orders/ord-1` or `/products/test-1`.
8. Resource exhaustion ID (`orderId` > 128 chars or containing `/`).
9. Negative product `price: -5` or negative order `subtotal: -10`.
10. Unbounded array (`coupons` with 25 items or `items` with 50 items).
11. Spoofed client timestamp (`createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`).
12. Non-admin updating `/orders/ord-1` status or tampering with `total` after creation.
