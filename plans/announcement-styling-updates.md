# Announcement Styling Updates

## Overview

Update the student-facing announcement banners to be more visually prominent and add a heartbeat/pulse-zoom animation for **urgent** and **critical** priority announcements. The teacher view keeps its current left-border styling approach.

---

## Files to Modify

| File | Change |
|------|--------|
| `apps/web/src/components/announcement-banner.tsx` | Enhanced prominence + heartbeat animation for urgent/critical |
| `packages/ui/src/styles/globals.css` | Add `@keyframes heartbeat` animation |

---

## Step 1: Add Heartbeat Keyframe Animation

**File:** `packages/ui/src/styles/globals.css`

Add a new `@keyframes heartbeat` animation near the existing `@keyframes slide-up` block (~line 245). The animation should smoothly scale the element up and back down, creating a subtle breathing/pulse effect:

```css
@keyframes heartbeat {
  0%, 100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.03);
  }
}
```

Then register it as a Tailwind utility inside the `@theme inline` block (or as a custom utility alongside `animate-slide-up`):

```css
.animate-heartbeat {
  animation: heartbeat 2s ease-in-out infinite;
}
```

- Use `scale(1.03)` — subtle enough to draw attention without being distracting.
- Use a 2-second duration with `ease-in-out` for a smooth, natural pulse.
- `infinite` so it loops continuously while visible.

---

## Step 2: Update Priority Config for Student View

**File:** `apps/web/src/components/announcement-banner.tsx`

### 2a: Enable `pulse: true` for urgent priority

In the `getPriorityConfig` function (~line 13-45), update the `"urgent"` case to set `pulse: true`:

```diff
 case "urgent":
     return {
         icon: AlertTriangle,
         borderColor: "border-l-attention",
         bgColor: "bg-amber-50/80 dark:bg-amber-950/20",
         textColor: "text-amber-900 dark:text-amber-100",
         iconColor: "text-attention",
         glowColor: "shadow-attention/10",
-        pulse: false,
+        pulse: true,
     };
```

### 2b: Make announcements more prominent

Update the styling for each priority level to make them stand out more. Changes:

**Normal priority:**
- Add a subtle box shadow/glow: `glowColor: "shadow-primary/20"`
- Slightly stronger background tint

**Urgent priority:**
- Stronger background: `bgColor: "bg-amber-100/90 dark:bg-amber-950/30"`
- Add a ring or glow effect via shadow

**Critical priority:**
- Strongest treatment: `glowColor: "shadow-critical/25"`
- More saturated background

### 2c: Apply the heartbeat animation

In the banner JSX where `animate-slide-up` and the conditional `animate-pulse` are applied, replace `animate-pulse` with `animate-heartbeat` for both urgent and critical priorities. The logic should be:

```tsx
// In the banner wrapper div className, add:
config.pulse ? "animate-heartbeat" : ""
```

This replaces the current `animate-pulse` (which uses Tailwind's default pulse that only changes opacity) with the new `animate-heartbeat` (which scales up/down for a more noticeable zoom effect).

---

## Step 3: Enhance Banner Visual Prominence (Student View)

**File:** `apps/web/src/components/announcement-banner.tsx`

Apply these visual enhancements to the banner wrapper element:

1. **Add a subtle ring/outline** — Use `ring-1 ring-[color]/20` to give the banner a soft glow border that matches the priority color.
2. **Increase shadow** — Add `shadow-lg` in addition to the existing shadow for a more elevated look.
3. **Slightly larger padding** — Increase padding on the banner for a bolder presence.
4. **Slightly bolder text** — Consider `font-semibold` on the announcement title to make it pop more.

Example of updated banner wrapper classes:

```tsx
<div
  className={cn(
    "relative flex items-start gap-3 rounded-xl p-5",
    "border-l-4 shadow-lg",
    "animate-slide-up",
    config.pulse && "animate-heartbeat",
    config.borderColor,
    config.bgColor,
    config.textColor,
    config.glowColor && `shadow-lg ${config.glowColor}`,
    "ring-1 ring-inset",
    // ring color matches priority
  )}
>
```

---

## Step 4: Verify Dark Mode Compatibility

All new classes and styles must work in both light and dark mode. Specifically:

- The `animate-heartbeat` animation is transform-based, so it works in both modes.
- Updated `bgColor` values include `dark:` variants.
- Ring and shadow colors use CSS custom properties (`--primary`, `--attention`, `--critical`) which already have dark mode variants.

---

## Priority Color Reference

| Priority | CSS Variable | Light | Dark |
|----------|-------------|-------|------|
| Normal | `--primary` | `#0064e0` (blue) | `#0091ff` (blue) |
| Urgent | `--attention` | `#f2a918` (amber) | `#f2a918` (amber) |
| Critical | `--critical` | `#e41e3f` (red) | `#f0284a` (red) |

---

## Summary of Changes

- **Teacher view:** No changes (keeps current left-border + tinted background).
- **Student view (all priorities):** More prominent banners — increased shadow, ring outline, bolder text.
- **Student view (urgent + critical only):** Heartbeat/pulse-zoom animation (`scale(1)` to `scale(1.03)` over 2s loop).
- **New CSS:** `@keyframes heartbeat` + `.animate-heartbeat` utility class in `globals.css`.
