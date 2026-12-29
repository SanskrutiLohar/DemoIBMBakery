# Crumb & Ledger — Security Specification & Payload-First TDD

## 1. Data Invariants

1. **Owner Isolation**: Every `bakeryProfiles`, `bakeryTransactions`, and `bakeryBudgets` document strictly belongs to one authenticated user (`ownerId == request.auth.uid`). Cross-user reads, lists, updates, and deletes are rejected.
2. **Verified Email Writes**: All `create`, `update`, and `delete` operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Referential Integrity**: Every `bakeryTransactions` and `bakeryBudgets` document requires an existing (or same-batch created) `bakeryProfiles/{ownerId}` document via `existsAfter()`.
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` can never be mutated on update. `createdAt` and `updatedAt` must equal `request.time`.
5. **Category-Type Coupling**: An `'income'` transaction must use an income category (`Counter Sales`, `Custom Cakes`, `Wholesale`, `Catering`, `Coffee & Drinks`, `Pastry Boxes`, `Other Income`); an `'expense'` transaction must use an expense category (`Ingredients`, `Dairy & Eggs`, `Packaging`, `Staff Wages`, `Rent & Lease`, `Utilities`, `Equipment`, `Marketing`, `Delivery`, `Other Expense`).
6. **Strict Schema & Bounds**: All documents enforce `hasAll` and `hasOnly` key checks, bounded string sizes, positive finite monetary amounts, valid ISO dates (`YYYY-MM-DD`) and months (`YYYY-MM`), and regex-hardened document IDs (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
7. **One-Way Seeding Flag**: `sampleDataSeeded` on `bakeryProfiles` can only transition from `false` to `true`, never reset back to `false`.

## 2. The "Dirty Dozen" Payloads

1. **Identity Spoofing on Transaction Create**: Authenticated as `userA`, attempt to create `/bakeryTransactions/tx1` with `ownerId: "userB"`. Expected: `PERMISSION_DENIED`.
2. **Unverified Email Write**: Authenticated with `email_verified: false`, attempt to create `/bakeryProfiles/userA`. Expected: `PERMISSION_DENIED`.
3. **Shadow Field Injection on Create**: Valid transaction payload plus `"isVerified": true`. Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection on Update**: Update transaction `description` plus `"ownerId": "userB"`. Expected: `PERMISSION_DENIED`.
5. **Negative / Zero Monetary Amount**: Transaction with `amount: -50` or `amount: 0`. Expected: `PERMISSION_DENIED`.
6. **Cross-Type Category Mismatch**: Transaction with `type: "income"` and `category: "Ingredients"`. Expected: `PERMISSION_DENIED`.
7. **Oversized String / Resource Poisoning**: Transaction `description` with 500 characters or `notes` with 2,000 characters. Expected: `PERMISSION_DENIED`.
8. **ID Poisoning**: Document path `/bakeryTransactions/invalid id with spaces$$$` or >128 char ID. Expected: `PERMISSION_DENIED`.
9. **Client-Spoofed Timestamp**: Transaction create with `createdAt: new Date('2020-01-01')` instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
10. **Unscoped List Query**: Authenticated as `userA`, run `collection('bakeryTransactions')` without `where('ownerId', '==', 'userA')`. Expected: `PERMISSION_DENIED`.
11. **Malformed Date String**: Transaction with `transactionDate: "12/28/2026"` instead of `YYYY-MM-DD`. Expected: `PERMISSION_DENIED`.
12. **Profile Deletion Attempt & Flag Reversal**: Attempt to delete `/bakeryProfiles/userA` or revert `sampleDataSeeded` from `true` to `false`. Expected: `PERMISSION_DENIED`.

## 3. Red Team Audit Summary

- **Identity Spoofing**: Blocked by `data.ownerId == request.auth.uid` on create and `incoming().ownerId == existing().ownerId` on update.
- **Email Spoofing**: Blocked by `request.auth.token.email_verified == true` inside `isVerified()`.
- **Shadow Updates**: Blocked by `hasOnly` in every validation blueprint and `affectedKeys().hasOnly(...)` in every update branch.
- **Value Poisoning**: Blocked because `isValid[Entity](incoming())` wraps every `allow create` and `allow update`.
- **Query Scraping**: Blocked because every `allow list` checks `existing().ownerId == request.auth.uid`.
- **Orphaned Records**: Blocked by `hasBakeryProfile(request.auth.uid)` (`existsAfter`) on transaction and budget creation.
