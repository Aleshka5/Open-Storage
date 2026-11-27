# ADR-0015 The theme control is a glass dropdown

## Status

Accepted. Supersedes the segmented thumb in [ADR-0006](6-glass-thumb-is-a-rounded-square.md); that ADR is superseded in full (its circle predecessor was [ADR-0005](5-glass-thumb-is-a-circle.md)). [ADR-0004](4-theme-thumb-is-liquid-glass.md) stays: the material is one `Glass` from `@samasante/liquid-glass`.

## Decision

The theme control sits in the header's right slot as one closed trigger: a pill of at least `2.25rem` height, showing the current label (`Light`, `Dark`, `System`) and a caret. One `Glass` covers the trigger; its radius is `18px`, its fill `--paper-raised` at 10%, its optics unchanged from [ADR-0006](6-glass-thumb-is-a-rounded-square.md). Clicking opens a menu of the three choices under the trigger, inside the same rounded shape; the selected choice carries `--accent-text`. Escape and an outside press close it and return focus to the trigger. The markup is `aria-haspopup="menu"` with `role="menu"` / `role="menuitemradio"`, not a radiogroup. The reveal circle ([ADR-0012](../auth-gateway/adrs/12-theme-reveal-without-rim.md)) runs from the control's box. At 620px the wordmark hides and this control stays. Without `backdrop-filter`, the glass is solid `--ink` and the trigger label paints `--paper`.

## Rejected

Three radios sliding under one thumb (ADR-0006). A second glass on the open list. An icon-only trigger. Keeping `role="radiogroup"` around a menu.

## Cost

The brand book's radiogroup sentence and ADR-0006's thumb are replaced for every page that renders the control. The storage SPA keeps its own copy and moves in the same release. Keyboard interaction changes from arrow keys inside a group to Enter/Space/ArrowDown opening a menu.

## Because

Three labels cost header width the service links need. One pill names only the live choice, and the glass — the element's point — reads better on a compact surface than under moving text.
