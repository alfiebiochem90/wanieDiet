# NutriLangkah Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`meals`, `workouts`, `weights`) belongs strictly to the authenticated verified user whose UID equals `{userId}` and `data.ownerId`.
2. Subcollection writes require the parent `/users/{userId}` document to exist (Master Gate), except users may create their own `/users/{userId}` profile first.
3. No extra/shadow fields are allowed on create (`hasAll` + `hasOnly`) or update (`affectedKeys().hasOnly(...)`).
4. Immutable fields (`ownerId`, `createdAt`) can never be changed on update.
5. All timestamps (`createdAt`, `updatedAt`) must equal `request.time`.
6. Once a workout reaches `status == 'completed'`, it cannot be mutated back to `'planned'` or arbitrarily altered except updating `syncedToFit` and `updatedAt` (terminal state protection for workout logs, while still allowing deletion if logged by mistake).
7. All string fields enforce explicit `.size()` boundaries and regex patterns matching `firebase-blueprint.json`.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read of `/users/u1`.
2. Cross-user read of `/users/u2/meals/m1` by user `u1`.
3. Unverified email user writing to `/users/u1/meals/m1`.
4. Identity spoofing: user `u1` creating meal with `ownerId: "u2"`.
5. Shadow field injection: creating profile with extra key `isAdmin: true`.
6. ID poisoning: creating meal with 200-char or invalid document ID `a$b!`.
7. Client timestamp spoofing: creating meal with past `createdAt` instead of `request.time`.
8. Value poisoning: updating `weightKg` to `"heavy"` or `9999`.
9. Negative calorie injection: creating meal with `calories: -500`.
10. Invalid date pattern: creating meal with `date: "01/01/2027"`.
11. Mutating immutable `ownerId` or `createdAt` on profile update.
12. Terminal state regression: changing completed workout `status` back to `"planned"`.
