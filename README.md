# XEGVA — Every Event. One Experience.

**XEGVA** (Experience • Engagement • Graphics & Design • Visibility • Administration) is an intelligent all-in-one event management ecosystem with dynamic event-themed workspaces, per-event Brand Kits, and an interactive Creative Design Studio.

A full-stack, production-oriented Event Management Platform built with **React + TypeScript + Tailwind CSS + Vite** on the frontend and **Node.js + Express + SQLite (`node:sqlite`) + Nodemailer + SheetJS (`xlsx`)** on the backend.

## Features Implemented

1. **Organizer Authentication & Profile** (`/login`, `/signup`, `/forgot-password`, `/reset-password`, `/profile`)
   - Secure JWT authentication with `bcryptjs` password hashing and per-organizer event isolation.
   - Avatar upload, profile editing, password change, and password reset flow.
2. **Multi-Event Creation & Independent Workspaces** (`/events`, `/events/:eventId`)
   - Create, edit, duplicate, and delete (with confirmation) events across all event categories.
   - Logo & banner uploads, theme & accent colors, registration dates, social links, and status lifecycle (`Draft`, `Upcoming`, `Ongoing`, `Completed`, `Cancelled`).
3. **Dynamic Participant Categories & Management** (`/events/:eventId/categories`, `/events/:eventId/participants`)
   - Fully dynamic per-event categories with custom badge colors and labels.
   - Manual participant CRUD, avatar upload, custom fields, search, filtering, bulk category assignment, and bulk delete.
4. **Excel / CSV Import & Export**
   - Upload `.xlsx`, `.xls`, or `.csv` files with automatic column header detection & mapping.
   - Inline editable preview with email validation, duplicate detection, and category assignment before import.
   - Export all participants or category-wise multi-sheet Excel workbooks.
5. **Email Generation & Invitation Center** (`/events/:eventId/emails`)
   - 11 built-in templates (Invitation, Sponsor, Judge, Guest, Speaker, Registration Confirmation, Reminder, Thank You, Certificate Notification, Announcement, Custom).
   - Rich text composer with formatting, image/logo insertion, file attachments, CC/BCC, and dynamic `{placeholders}`.
   - Mandatory preview & approval workflow (never auto-sends) + privacy-protected individual dispatch for bulk recipients + Excel recipient upload + Draft/Sent/Failed history & retry.
   - Configurable SMTP or 1-click Ethereal real test SMTP in **Settings** (`/settings`).
6. **ID Card Generation Studio** (`/events/:eventId/id-cards`)
   - Live preview, 4 customizable layouts, photo/QR/org/category toggles, single PDF, bulk multi-page PDF, ZIP of individual PDFs, and print view.
7. **Certificate Studio & Public QR Verification** (`/events/:eventId/certificates`, `/verify/:code`)
   - 4 customizable templates, organizer signature upload, 7+ certificate types, unique verification IDs, QR codes, bulk PDF & ZIP export, and public verification portal.
8. **Attendance & QR Check-In** (`/events/:eventId/attendance`)
   - Live camera QR scanner (`jsqr`) + manual code check-in, bulk attendance marking, category-wise statistics, check-in timestamps, and Excel attendance export.
9. **Announcements & Event Posts** (`/events/:eventId/announcements`)
   - Rich-text posts, banner images, attachments, scheduling, category targeting, and 1-click staging into Email Center drafts.
10. **Team, Volunteers & Task Management** (`/events/:eventId/team`)
    - Role-based access control (`Main Organizer`, `Event Manager`, `Registration Manager`, `Email Manager`, `Check-in Staff`, `Volunteer`) and task tracking.
11. **Dashboard, Analytics & In-App Notifications** (`/`, `/events/:eventId/analytics`)
    - Global and per-event interactive charts (Recharts) and real-time notification bell.

## Running Locally

```bash
# 1. Seed demo data (if not already seeded)
npm run seed

# 2. Option A: Development mode (API on :4000, Vite HMR on :5173)
npm run dev

# 2. Option B: Production mode (Single server serving API + built SPA on :4000)
npm run build
npm start
```

### Demo Credentials
- **Email:** `organizer@eventra.demo`
- **Password:** `Demo@1234`
- **Sample Certificate Verification ID:** `CERT-2026-DEMO01` (at `/verify/CERT-2026-DEMO01`)
