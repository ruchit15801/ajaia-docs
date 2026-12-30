# Design Direction: Ajaia Docs

Dial: ENERGY 1 / RHYTHM 2 / MOTION 1

## Product Character
Internal team document editor focused on fast reading, clear formatting, and unambiguous document ownership. Avoids generic SaaS gradients, dark-mode-for-show, and decorative dashboard chrome.

## Palette
- Workspace canvas: `#F7F6F2` (warm alabaster, reduces glare during writing)
- Document sheet and cards: `#FFFFFF` (crisp paper surface)
- Elevated hover / subtle wash: `#EFECE4`
- Hairline border: `#DFDBD2` (stronger interactive border `#B7B1A4`)
- Primary ink: `#1C1B18` (15.93:1 on workspace)
- Secondary ink: `#57534E` (7.05:1 on workspace, 7.63:1 on paper)
- Primary accent: `#1F513B` (deep pine green, 9.14:1 with white text; used strictly for primary actions, active formatting state, and focus rings)
- Soft accent tint: `#EAF2EE` (8.02:1 with `#1F513B` text)
- Error ink and tint: `#B42318` on `#FEF3F2` (6.05:1)

## Typography
- UI and document body: `"IBM Plex Sans"`, falling back to `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`.
- Reason: crisp humanist proportions keep toolbar labels compact while giving headings, bold, italic, and lists strong visual separation on the page.

## Layout & Rhythm
- Workspace view: compact top bar with account switcher, filter row (`All accessible`, `Owned by me`, `Shared with me`) with search and primary actions, and a single decision-focused document table showing title, owner, role, and last updated time.
- Editor view: single-column centered paper sheet (`max-width: 780px`) under a sticky formatting bar so long documents stay comfortable to read on desktop and narrow screens.
