# Security Specification — HouseholdChores Firestore Rules

## 1. Data Invariants & Relationship Mapping
- **Master Source of Truth**: `/households/{householdId}` owns all subcollections (`members`, `chores`, `completions`, `occupancy`).
- **Master Gate**: Access to any subcollection requires verified authentication (`request.auth.token.email_verified == true`) and active membership or ownership of the parent household.
- **No Unbounded Arrays**: Roommates, chores, completion logs, and occupancy states live in dedicated subcollections rather than arrays inside the household document.
- **Tamper-Proof Archives**: `/households/{householdId}/completions/{completionId}` is strictly append-only (`update` and `delete` denied for all clients).
- **Terminal State Locking**: Once a chore is completed and `locked == true`, regular members cannot alter its title, points, or completion timestamp; only the household owner can cycle it on Monday rotation.
- **PII Isolation**: User email and personal alert settings are isolated in `/users/{userId}/private/{docId}`, readable and writable strictly by `request.auth.uid == userId`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Reading `/households/hh-1` with `auth == null`.
2. **Unverified Email Spoofing**: Writing with `email: "adrianyaun23@gmail.com"` and `email_verified: false`.
3. **Owner Identity Spoofing**: Creating `/households/hh-2` with `ownerId: "victim_uid"` while signed in as `attacker_uid`.
4. **Shadow / Ghost Field Injection**: Creating a chore with extra undeclared field `isSuperAdmin: true`.
5. **ID Poisoning (Denial of Wallet)**: Creating a document with a 200-character or invalid-symbol ID (`../../evil`).
6. **String Size Exhaustion**: Creating a chore with a 5,000-character `title`.
7. **Cross-Household Scraping (`allow list`)**: Listing `/households` owned by another user or listing chores of a household the user does not belong to.
8. **PII Blanket Read**: Reading `/users/victim_uid/private/settings` as `attacker_uid`.
9. **Tamper-Proof Log Mutation**: Updating or deleting an existing `/households/hh-1/completions/comp-1` record.
10. **Terminal Lock Bypass**: Non-owner attempting to edit a `locked: true, status: "completed"` chore.
11. **Value Poisoning on Update**: Updating a whitelisted chore field (`points`) with a string `"99999"` instead of an integer within range.
12. **Client Timestamp Forgery**: Creating a household or chore with a backdated `createdAt` instead of `request.time`.
