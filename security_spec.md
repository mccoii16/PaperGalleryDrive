# PaperGallery Security Specification (Phase 0 — Payload-First TDD)

## 1. Data Invariants

1. **Zero Public Direct Database Access to Private Admin Records**:
   - `galleries` (which stores private `driveFolderId`, `passwordHash`, and `draftConfig`), `galleryMedia` (which stores private `driveFileId`), `gallerySessions`, `galleryAnalytics`, `admins`, and `settings` are **never** publicly readable via client Firestore SDK. Public client galleries strictly read sanitized payloads through the verified backend `/api/public/galleries/:slug` endpoint.
2. **Verified Admin-Only Mutations**:
   - All admin reads and writes require `request.auth != null`, `request.auth.token.email_verified == true`, and membership in `/admins/{uid}` (or bootstrapped studio owner `Martiligando@gmail.com` with verified email).
3. **Strict Schema, Bounded Strings & Bounded Arrays**:
   - Every document ID matches `^[a-zA-Z0-9_\-]+$` with length `<= 128`.
   - Every string field enforces `.size() <= maxLength` verbatim from `firebase-blueprint.json`.
   - `favorites.mediaIds` is strictly bounded to `<= 200` items with first-element string check when non-empty.
4. **Immutable Ownership & Temporal Integrity**:
   - `ownerUid` and `createdAt` cannot be modified after creation.
   - `createdAt` on create and `updatedAt` on update must equal `request.time` (server timestamp) when written via Firestore SDK.
5. **PII Isolation**:
   - `admins/{adminUid}` contains admin emails and is strictly restricted to the owning admin or verified admins.
   - `favorites/{favoriteId}` may contain optional guest print inquiry contact info (`guestName`, `guestEmail`) and is strictly readable only by verified admins.
6. **Server-Managed Sessions & Analytics**:
   - `gallerySessions` is denied to all client SDK reads and writes (`allow read, write: if false`) because password sessions are exclusively issued and validated by the Express backend.

## 2. The "Dirty Dozen" Attack Payloads

1. **Unauthenticated Gallery Scrape**: Anonymous user calls `list` on `/galleries` -> `PERMISSION_DENIED`.
2. **Unauthenticated Media Drive ID Leak**: Anonymous user calls `get` on `/galleryMedia/media_1` -> `PERMISSION_DENIED`.
3. **Unverified Admin Email Spoof**: Authenticated user with `email: "Martiligando@gmail.com"` and `email_verified: false` tries to read `/galleries` -> `PERMISSION_DENIED`.
4. **Privilege Escalation (Self-Admin Creation)**: Non-admin signed-in user tries to `create` `/admins/{theirUid}` with `role: "owner"` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection**: Admin attempts to `create` a gallery with an unexpected ghost field `isSuperAdmin: true` -> `PERMISSION_DENIED` (`hasOnly` rejection).
6. **ID Poisoning**: Admin attempts to `create` a gallery with document ID containing invalid characters (`../etc/passwd` or 300-char junk string) -> `PERMISSION_DENIED` (`isValidId`).
7. **Owner Impersonation**: Admin attempts to `create` a gallery with `ownerUid` set to another user's UID -> `PERMISSION_DENIED`.
8. **Immutable Field Tampering**: Admin attempts to `update` `createdAt` or `ownerUid` on an existing gallery -> `PERMISSION_DENIED`.
9. **Denial-of-Wallet Oversized String**: Admin attempts to write a 50KB string to `eventName` (`maxLength: 140`) -> `PERMISSION_DENIED`.
10. **Unbounded Array Flood on Favorites**: Client attempts to create a `favorites` document with 500 `mediaIds` (exceeding max 200) -> `PERMISSION_DENIED`.
11. **Guest PII Read by Non-Admin**: Signed-in non-admin tries to `get` `/favorites/fav_1` containing guest email -> `PERMISSION_DENIED`.
12. **Client-Side Session Forgery**: Any client attempts to `create` a forged session token in `/gallerySessions/fake_sess` -> `PERMISSION_DENIED`.
