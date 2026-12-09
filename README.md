# Daihan Scientific Global Sales Hub (PWA + Web)

B2B Sales Enablement & Self-Study Platform for Daihan Scientific HQ & Global Resellers.

## Features Implemented
- **Closed B2B Auth**: Invite-only login, mandatory first-login password change, account suspend/activate, Tier & Country tagging.
- **Multi-Search & Dashboard**: Category tree (12 equipment categories), Model Name & Article No. instant search, New Training Rolling Banner, Recently Viewed Equipment, Offline Mode (Service Worker + IndexedDB).
- **Product Study View**:
  - **Video**: YouTube/Vimeo embed (mapped to Daihan's YouTube channel) + 3–5 min script & Web Speech API TTS.
  - **Overview**: Price-free technical specs, 1-click Copy, Model/Article table, up to 4 watermark-free high-res PNG marketing assets with individual Save & ZIP Download All.
  - **FAQ & Script**: Customer Q&A with top-right native English TTS speaker button.
- **Voca Flashcards**: 27 technical terms from Self OJT 1–3 & product guides, 3D flip animation, TTS pronunciation, Need Review / Got it classification.
- **Admin CMS (PO)**: Dashboard metrics, User Mgmt, Category/Series CMS (auto-TTS on FAQ save), Excel/CSV bulk flashcard upload, and Analytics `.xlsx` export.

## Free Deployment (Vercel)
```powershell
vercel login
cd sales-hub
vercel --prod
```

## Demo Login Accounts
- **Admin (PO)**: `admin@daihan-sci.com` / `password123`
- **Reseller (1st-Login Password Change Flow)**: `partner.eu@labdist.de` / `changeme123`
- **Reseller (Active)**: `sales@biotech-usa.com` / `changeme123`

## Optional Cloud Database (Supabase Free Tier)
Run `supabase/schema.sql` in your Supabase SQL Editor when connecting to a live Supabase backend.
