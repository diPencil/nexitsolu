# Design System

Design tokens and UI contracts, extracted from the actual
`app/globals.css` and component code at audit (2026-12-17). Where current
practice and target differ, both are stated honestly. Laws:
[constitution.md](constitution.md). Entry point: [AGENTS.md](../AGENTS.md).
Modules: [architecture/modules.md](architecture/modules.md).

## Theme

- Dark theme is the default (`defaultTheme="dark"`, system preference off);
  light theme is a first-class toggle, not an afterthought. Every UI change
  is checked in both themes.
- Brand blue: `#0066FF` (light primary `oklch(0.52 0.225 264)`; dark primary
  lightened to about `#4594FF`, `oklch(0.60 0.23 264)`, for contrast).
  Hardcoded brand-blue hex values scattered in components are legacy debt;
  new code uses the `--primary` token.

## Color tokens (from `app/globals.css`)

| Token | Light | Dark |
| --- | --- | --- |
| `--background` | `#F5F7FA` | `#0F1117` |
| `--foreground` | `#0F1420` | `#EAECF0` |
| `--card` | `#FAFBFC` | `#171D2E` |
| `--popover` | `#FFFFFF` | `#1A2133` |
| `--primary` | brand blue `#0066FF` | `#4594FF` |
| `--muted-foreground` | `#6B7280` | `#94A3B8` |
| `--border` | `#DDE1EA` | `#273047` |
| `--ring` | brand blue | brand blue (dark variant) |
| `--destructive` | red `oklch(0.577 0.245 27.325)` | red `oklch(0.506 0.182 25)` |
| `--sidebar` | `#F2F4F8` | `#121929` |

Tokens are CSS variables mapped into Tailwind v4 via `@theme inline`.
New colors enter as tokens in `app/globals.css`, never as one-off hex
values in components. `styles/globals.css` is an orphaned legacy sheet and
must not be used.

## Typography

- English: Geist (sans) and Geist Mono.
- Arabic: Rubik (Arabic subset), applied when `lang="ar"`.
- PDF documents use Rubik and Amiri from `public/fonts` (server-side only).

## Shape, spacing, motion

- Base radius token `--radius: 1rem`; derived sm/md/lg/xl radii. Product UI
  favors large radii (`rounded-3xl` cards and pill buttons).
- The public header shares the sidebar surface across the contact strip
  and navigation. Mirrored S curves join the rows. Only the decorative
  edges are masked so dropdowns and focus rings remain visible. The
  compact menu is used below 80rem.
- Spacing follows the Tailwind scale; page sections use the shared
  `components/sections` templates instead of ad-hoc margins.
- Motion: framer-motion/motion for entrance and layout animation, Lenis
  smooth scroll. Animation must respect reduced-motion preferences
  (target; not uniformly implemented today).

## Form controls contract (binding)

1. **No raw HTML `input`, `select`, or `textarea` outside
   `components/ui`.** Use the design-system primitives in
   `components/ui/forms` (input, textarea, select, checkbox, radio-group,
   switch, slider, calendar, label, field) and `components/ui/actions`
   (button, toggle).
2. No default browser dropdowns or unstyled native controls. Selects,
   date pickers, and time pickers are custom design-system components with
   consistent pill/curvy styling, focus ring (`--ring`), and RTL behavior.
3. Every control has a visible label or accessible name, a clear focus
   state, disabled state, and error state with text (not color alone).
4. Enforcement: `docs/scripts/check-ui-controls.py` scans `app/` and
   `components/` and reports raw-control usage outside `components/ui`.
   Legacy warnings are tracked debt; new violations block delivery.

## Accessibility (WCAG 2.2 AA target)

- Contrast: text meets AA in both themes (muted foreground tokens were
  chosen for readability; verify new combinations).
- Focus visible on every interactive element; keyboard operability for
  menus, dialogs, and forms; focus returns to the trigger on close.
- Touch targets at least 44px where practical; no hover-only essential
  actions.
- Honest status: full AA compliance is a target, not a verified claim.
  No accessibility audit evidence exists yet; add it under
  [tasks/](tasks/README.md) when performed.

## RTL / LTR

- Arabic renders RTL (`dir="rtl"`), English LTR. Language persists in
  localStorage; there are no locale URLs today.
- Use logical properties (`ms-`, `me-`, `ps-`, `pe-`, `text-start`,
  `start-`/`end-`) in new code. Physical left/right ternaries and manual
  icon flips in existing code are legacy debt.
- Directional icons (arrows, chevrons) mirror in RTL; logos, photos, phone
  numbers, emails, and prices never mirror.
- Numbers, currency (EGP), dates, and phone numbers stay readable and
  correctly ordered in both directions.

## Responsive

- Mobile-first Tailwind breakpoints; verify at minimum 360px, 768px,
  1024px, and 1440px widths in both languages and both themes for any UI
  task, with screenshot evidence in the task folder.
- Admin tables must remain usable on small screens (scroll or card layout),
  never clipped controls.

## States

Every data surface defines loading, empty, error, and success states.
Dead controls (buttons that do nothing) are defects, not decoration; see
the [workflow.md](workflow.md) risk register for known instances.

## Home hero pattern

The home hero maps the light video onto NexIT blue (#0066FF) in both
themes. Reduced motion and media failures use a static light texture.
The decorative area scales to 20vw on desktop and 31svh on mobile within
bounds. Keep white text below the bright bands, with a bottom-aligned
7:5 grid on desktop, mirrored for Arabic. Stack content on smaller screens
and use full-width actions on phones. Global navigation stays independent.

## Primary actions

Use Button from components/ui/actions/button.tsx with the default variant.
For navigation, wrap a single Link with Button asChild. Use sm for compact
cards, lg for prominent calls to action and display for the supplied
full-scale 8px border and 50px arrow. Existing native buttons and links can
share the nexit-primary class and an optional nexit-primary-sm or
nexit-primary-lg modifier. Do not append another directional icon. Give
icon-only controls an icon size and choose explicit secondary, destructive,
outline, ghost or link variants when appropriate.

The scoped stylesheet in components/ui/actions/primary-button.css credits
vinodjangid07. Its decorative SVG mirrors in RTL, with motion disabled
under reduced motion. The requested hover blue has 3.98:1 contrast against
white, below the 4.5:1 target for small text. Normal contrast is 4.66:1.
