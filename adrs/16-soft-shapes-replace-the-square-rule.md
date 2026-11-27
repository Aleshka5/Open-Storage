# ADR-0016 Soft shapes replace the square rule

## Status

Accepted. Supersedes "Corners are square" in [brand book](../docs/brand-book/init.md) (line 2 of that file).

## Decision

The general shape rule is soft: surfaces, controls, and fields take radii from tokens (`--radius-s` `8px`, `--radius-m` `14px`, `--radius-l` `18px`, `--radius-pill` `999px`). Buttons and inputs are `--radius-m`, panels, tables, banners, menus, and chat bubbles are `--radius-l`, chips and pills are `--radius-pill`. Circles stay circles (the owl, spine dots, avatars). The glass keeps its own radius per [ADR-0015](15-theme-control-is-a-glass-dropdown.md). No drop shadows were introduced; the no-shadow rule stands.

## Rejected

Keeping squares everywhere except the glass. Per-component radii written as literals instead of tokens.

## Cost

Every page's chrome changes at once, so brand-book tests that assert square corners are rewritten to assert the token radii. Screenshots and hand-offs drawn under the old rule look dated.

## Because

The reader asked for a liquid-glass feel; hard corners fight the one glass element on the page. Tokens keep the softness consistent instead of drifting per component.
