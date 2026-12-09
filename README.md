# BentoVibe

A local-first, browser-based Bento profile and status card generator. Arrange modular widgets, customize themes and spacing, embed Spotify track metadata, share via URL hash, and export crisp high-DPI PNG cards—with no backend, database, or login required.

## Features

- **Modular Bento Grid:** Drag and drop tiles to reorder (`@dnd-kit`), toggle widgets on or off, and cycle span sizes (`1x1`, `2x1`, `1x2`, `2x2`).
- **6 Customizable Widgets:**
  - **Profile:** Avatar upload (with automatic client-side canvas compression), display name, `@handle`, status dot, and location.
  - **Now Playing:** Paste any `open.spotify.com` track, album, or playlist URL to pull cover art and title via Spotify's public oEmbed endpoint, with manual track/artist overrides.
  - **Status & Mood:** Custom status headline, emoji/icon badge, and charge/vibe indicator.
  - **Quick Note:** Inline-editable micro-note or bio block.
  - **Photo / Cover:** Full-bleed image tile with client-side resizing and caption overlay.
  - **Social Links:** Quick-access pills for GitHub, X/Twitter, Spotify, Portfolio, and custom URLs.
- **Theme & Layout Controls:** Switch between curated themes (`Midnight Neon`, `Matcha Latte`, `Sunset Warmth`, `Retro Cream`), adjust grid gaps, border roundness, card borders, fonts, and layout presets (`Compact`, `Standard`, `Wide`).
- **Local-First & Zero-Backend Sharing:**
  - Auto-saves your active draft to `localStorage`.
  - Compresses the entire card state into a shareable URL hash (`#v=...`) using `lz-string`, complete with a read-only shared view and one-click **Edit My Own Copy**.
- **High-Res PNG Export:** Exports the Bento canvas at 2x pixel density using `html-to-image`, stripping editor controls and safely handling external cover art to prevent canvas CORS issues.

## Tech Stack

- **Framework:** React 19, TypeScript, Vite
- **Styling:** Tailwind CSS, CSS Custom Properties, `lucide-react`
- **Interactions & State:** `@dnd-kit/core`, `@dnd-kit/sortable`, `lz-string`, `localStorage`
- **Export & Metadata:** `html-to-image`, Spotify public oEmbed API (`open.spotify.com/oembed`)
- **Deployment:** Vercel (static build)

## Getting Started

### Prerequisites

- Node.js 18+ and npm

### Installation

```bash
git clone <your-repo-url>
cd bento-vibe
npm install
