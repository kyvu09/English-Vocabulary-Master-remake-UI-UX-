# Design System Master — EV Master (Premium EdTech)

> Source of truth for UI/UX Pro Max visual polish across all pages and components.

## Typography
- **Primary UI & Headings**: `Be Vietnam Pro` (400 / 500 / 600 / 700 / 800) — engineered specifically for crisp Vietnamese diacritics and modern SaaS legibility.
- **Monospace / IPA / Timers**: `JetBrains Mono` (400 / 500 / 600 / 700) with `tabular-nums`.

## Color Palette
- **Light Mode**: Canvas `#F6F7FB`, Card `#FFFFFF`, Border `#E5E7EB`, Primary `#4F46E5` (Learning Indigo), Text `#0F172A`, Muted `#64748B`, Success `#059669`, Warning `#D97706`, Destructive `#DC2626`.
- **Dark Mode**: Canvas `#0B0F19`, Card `#111827`, Border `#1F2937`, Primary `#6366F1`, Text `#F8FAFC`, Muted `#94A3B8`.
- **Rank Accent Discipline**: Rank colors apply to `--rank-accent` (Rank badges, Rank progress, Leaderboard emblem) — primary action buttons ALWAYS remain calm Learning Indigo so they never clash or resemble destructive/delete buttons.

## Strict Visual Rules
- **NO colored top borders** on cards or components (`1px solid border-border` everywhere, elevation via subtle shadow & hover border tint).
- **NO emojis as structural UI icons** (use consistent Lucide SVG icons).
- Minimum `44x44px` touch targets on mobile, `>= 4.5:1` text contrast in both Light and Dark modes, `prefers-reduced-motion` respected globally.
