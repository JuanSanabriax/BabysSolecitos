# Security Specification · Babysolecito Firestore

## 1. Data Invariants
1. **Default Deny**: Any unmatched path is denied (`allow read, write: if false;`).
2. **Owner-Only Mutations**: Only the verified store owner (`juan.sanabria@uees.edu.ec` with `email_verified == true`) or an administrator registered in `/admins/{uid}` (with `email_verified == true`) may create, update, or delete `/store/public`, `/products/{productId}`, or `/adminSettings/security`.
3. **Secret Isolation**: `adminPin` lives exclusively in `/adminSettings/security`, which is unreadable and unwritable by non-admins. Public storefront reads are strictly scoped to `/store/public` (single doc `get`, never `list`), `/products/{productId}` (bounded catalog reads), and `/test/connection` (`get`).
4. **Strict Schema & Bounds**:
   - All document IDs must match `^[a-zA-Z0-9_-]+$` and be `<= 128` chars.
   - All strings have explicit `.size()` limits; `socialLinks` is capped at `<= 10` items; `sizes` is capped at `1..5` items from the valid enum allowlist.
   - `welcomeDiscountPercent` is bounded `[0, 90]`; `price` is `> 0 && <= 10000`.
   - `updatedAt` must equal `request.time` (server timestamp) on every create and update.
   - No ghost/shadow keys allowed (`keys().hasAll(...) && keys().hasOnly(...)` + `affectedKeys().hasOnly(...)`).

## 2. The "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated write to `/store/public`.
2. Signed-in non-admin user attempting to create or update `/products/vestido-1`.
3. Admin email spoofed with `email_verified: false` attempting write to `/store/public`.
4. Unauthenticated read or write on `/adminSettings/security` (attempting to read `adminPin`).
5. Signed-in non-admin attempting self-escalation by writing `/admins/{uid}`.
6. Shadow/ghost field injection (`isAdmin: true`) in `/products/test-1`.
7. Resource exhaustion ID (`productId` > 128 chars or containing invalid characters).
8. Negative or zero product `price: -5`.
9. Out-of-bounds `welcomeDiscountPercent: 150`.
10. Unbounded array (`socialLinks` with 15 items or invalid `sizes: ["XXL"]`).
11. Spoofed client timestamp (`updatedAt: "2020-01-01T00:00:00Z"` instead of `request.time`).
12. Invalid `collectionId` or `gender` enum value (`gender: "invalid"`).
