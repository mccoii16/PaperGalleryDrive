# PaperGallery by Paper Dreams Cebu

Private editorial photo delivery platform for **Paper Dreams Cebu**, turning private Google Drive folders into bespoke branded client galleries with QR code sharing, live visual customization, guest favorites, and streaming downloads.

## Architecture Overview

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Motion for React, React Router, Lucide Icons
- **Backend**: Node.js + Express (`server.ts`) with server-side Google Drive API v3 (`server/driveProvider.ts`), `scrypt` password hashing, HMAC-SHA256 short-lived guest sessions, password rate limiting, and streaming ZIP archiving (`archiver`)
- **Database & Auth**: Firebase Authentication (Google Sign-In) + Cloud Firestore metadata with hardened `firestore.rules` and `firebase-blueprint.json`
- **Media Storage**: Original photographs remain strictly inside your private Google Drive folders — never duplicated into Firebase Storage.

## Demo Mode vs. Live Production Mode

PaperGallery separates **Demo Mode** from **Live Production Mode**:
- Realistic sample galleries and editorial photographs are pre-loaded so you can explore the admin workspace, multi-step wizard, live editor, four public layouts (`Editorial`, `Mosaic`, `Classic`, `Photostrip`), password gate (`cebu2026` on the Corporate Gala sample), favorites, and downloads immediately.
- Google Drive status is honestly reported as **Setup Required** until server-side service account credentials are provided.

## Configuring Live Google Drive Integration (Read-Only Service Account)

1. In [Google Cloud Console](https://console.cloud.google.com/), create or select a project and enable **Google Drive API**.
2. Go to **IAM & Admin → Service Accounts** and create a dedicated read-only service account (e.g., `papergallery-reader@your-project.iam.gserviceaccount.com`).
3. Create a JSON key for this service account.
4. Add these server-side environment secrets (never prefix with `VITE_`):
   ```env
   GOOGLE_SERVICE_ACCOUNT_EMAIL="papergallery-reader@your-project.iam.gserviceaccount.com"
   GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
   PUBLIC_BASE_URL="https://gallery.paperdreamscebu.com"
   ADMIN_EMAILS="Martiligando@gmail.com"
   ```
5. In Google Drive, keep your client folders **private** and share only the intended event folders with the service account email as **Viewer**.
6. Paste the folder URL in **Create Gallery → Step 2 (Connect Google Drive)** to synchronize metadata without re-uploading originals.

## Configuring Firebase & Security Rules

1. Firebase web config is stored in `firebase-applet-config.json`.
2. Firestore security rules are defined in `firestore.rules` (aligned with `firebase-blueprint.json` and `security_spec.md`).
3. Only verified administrators can read/write private gallery metadata (`driveFolderId`, `passwordHash`, `draftConfig`, guest PII in `favorites`). Public guests strictly receive sanitized responses through `/api/public/galleries/:slug` and `/api/media/:slug/:mediaId/*`.

## Free-Tier Deployment Notes

- Run `npm run build` to bundle the frontend into `dist/`.
- Start the server with `NODE_ENV=production npm start` (or `npx tsx server.ts`).
- Compatible with Cloud Run, Render, Fly.io, or Railway free/low-cost tiers using streaming downloads (`archiver` store mode) and bounded ZIP batches (`DRIVE_MAX_ZIP_FILES`, `DRIVE_MAX_ZIP_MB`).
