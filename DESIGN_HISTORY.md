# Design updates

## 2026-10-25 — Editorial redesign (implemented, not deployed)

Request: make the news site more refined, using a design integration.

Design integration: Canva generated an editable website layout proposal:
https://www.canva.com/d/6o0FMfHKNgX4OeJ
Design ID: DAHY94G4NUY.
This is a separate design reference, not the deployed website.

Implementation:
- White background, charcoal text, deep green accents, fine rules, restrained typography.
- Featured explainer with three accompanying articles and a small Luna identity strip.
- Compact reel finder with original uncropped Instagram covers and existing search.
- Three-column text-led article index on desktop, single column on mobile.
- Refined article pages; retained original facts, sources, correction notices and consent behavior.
- Responsive overrides in editorial.css; featured layout in editorial.mjs.

Validation:
- node build.mjs: successful.
- node check.mjs: 15 HTML pages, 420 internal links/assets, 9 sourced articles pass.
- Browser QA incomplete: local preview connection timed out; host HTTP request failed with socket access denied.
- Publication blocked: Sites source helper could not fetch from the existing source remote (getaddrinfo thread failed to start). No production deployment was performed.

Resume: use the existing project_id from .openai/hosting.json. Reopen with the Sites source helper, preserve these local edits, run build/check and desktop/mobile browser QA, push/package the same source state, save the resulting version and deploy to the existing public site. Update this entry with deployment/version details after success.
