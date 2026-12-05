# CareerLoop Design Direction — Warm Editorial Studio

## Identity & Character
CareerLoop is a deliberate interview practice studio. The interface should feel like a calm, high-craft editorial notebook and technical desk: warm paper surfaces, crisp ink typography, and generous breathing room so candidates can think clearly without visual noise.

## Dials
- **ENERGY: 2 (Balanced)** — Clear typographic hierarchy and purposeful contrast without loud gradients or hype.
- **RHYTHM: 2 (Balanced)** — Varied section compositions (asymmetric hero, 2-up mode split, structured question cards, compact track index) separated by deliberate whitespace.
- **MOTION: 3 (Choreographed)** — Tactile hover zoom/lift, interactive 3D pointer tilt on the hero preview, and CSS scroll-driven parallax & entry reveals, all GPU-composited and guarded by `prefers-reduced-motion`.

## Palette
- **Paper Background (`--background`):** `#f7f5f0` (warm off-white paper)
- **Surface (`--panel`):** `#ffffff` (elevated card surface)
- **Subtle Surface (`--panel-2`):** `#efeae0` (warm stone inset)
- **Primary Ink (`--foreground`):** `#1a1917` (deep charcoal ink, >14:1 contrast on paper)
- **Muted Ink (`--muted`):** `#57534e` (warm stone grey, >6:1 contrast on paper and white)
- **Border (`--border`):** `#e5dfd3` (warm hairline)
- **Strong Border (`--border-strong`):** `#cfc7b8`
- **Primary Accent (`--accent`):** `#b84a27` (warm terracotta — used for primary CTAs and key focus moments; hover `#9f3d1e`, >4.5:1 contrast with white text)
- **Secondary Semantic (`--accent-cobalt`):** `#1d4ed8` (editorial cobalt — used sparingly for focus rings and peer/info cues)

## Typography
- **Sans:** Geist Sans (`--font-geist-sans`) for headings, UI controls, and prose.
- **Mono:** Geist Mono (`--font-geist-mono`) strictly for timers, code blocks, and short technical metadata (never as decorative uppercase labels).

## Rules & Restraint
- No background grid wallpaper or radial glows.
- No stock photos behind text cards.
- At most 1–2 subtle elevation shadows; rely on crisp `1px` warm borders and surface contrast.
- Every interactive control shows `cursor: pointer` and a `2px` high-contrast `:focus-visible` ring.
