# Dealer directory (hub and spoke)

| Tier | URL | Source |
|---|---|---|
| National hub | `/find-aluminum-boat-dock-dealer/` | existing page; the block between the `DEALER-DIRECTORY` markers is generated |
| State hubs | `/dealers/<state-slug>/` | `_data/states.json` + every dealer whose `states_served` includes the state |
| Dealer profiles | `/dealers/<dealer-slug>/` | dealers in `_data/dealers.json` with `"profile": true` |

A multi-state dealer has one profile page, linked from each of its state hubs. Dealers without `"profile": true` are listed on hubs but get no page, so thin listings never become doorway pages. Give a dealer a profile once it has unique shoreline notes, permit details and FAQs.

## Workflow

```bash
node tools/build-dealers.mjs            # regenerate pages, hub block and sitemap.xml
node tools/validate-dealers.mjs         # schema, canonical, link and sitemap checks
node tools/build-dealers.mjs --strict   # before launch: fails while seed data is unverified
```

Don't edit generated pages by hand; the next build overwrites them. Commit the generated output (the site is served as static files).

Profile pages use the same embedded quote form as `/find-aluminum-boat-dock-dealer/`: the build copies the `<iframe>` and `form_embed.js` script from that page's `#dealer-quote` block, so change the form there and rebuild. The generator also drops the menu's `fa-caret-down` icon (the menu already shows `arrow.png`).
