# Star Citizen Ship Tree

**[Open the interactive ship tree](https://roganedeluna.github.io/Star-Citizen-Ship-Tree/)** in your browser. No download or account required.

Explore 262 Star Citizen ships and vehicles by manufacturer, role, size and type. Select a model to see its stock equipment, specifications, in-game purchase locations and USD pledge price.

This is a free, unofficial, open-source fan project. It is independent of Cloud Imperium Games and Roberts Space Industries.

## Run locally

1. [Download the project ZIP](https://github.com/roganedeluna/Star-Citizen-Ship-Tree/archive/refs/heads/main.zip) or clone this repository.
2. Extract the entire folder and open **index.html** in Chrome or Edge. No server, account, API key or game installation is required.

The browser loads artwork from FleetYards and UEX over the internet. The catalogue, search and filters work locally. Saved ships stay in your browser.

### Optional offline copy

With Python 3.10+ and curl installed, run these commands from the extracted folder.

```sh
python fetch.py
python package.py
```

Open the resulting **Star Citizen Ship Tree.html** for offline use. The downloaded artwork and generated file stay on your machine. If a download fails, rerun the first command to retry missing files.

## Browse

Choose **Manufacturer** or **Role**, then **All ships** for the overview. Pick a group in the sidebar for its breakdown by size and ship type. Role groups overlap. Each model appears once in the overview under its primary focus. The lines describe categories and size order. They do not indicate upgrades, unlocks or purchase prerequisites.

- Pan by dragging. Zoom with the wheel, pinch or + and −. Press F to fit the entire tree. Click the overview map to move around larger trees.
- Use **Ships only** under size to exclude ground vehicles and hover bikes. Search with / to jump to any model or linked edition.
- Click a ship for specifications, stock parts and purchase locations. Click the star to save a selection in the current browser. Moving the standalone file can change which local favorites the browser can see.
- Open **Prices** to check shop names, game versions and edition-specific references. A missing price means no matching price was found. Reference pledges do not guarantee availability.

## Catalogue

The bundled December 22, 2026 snapshot covers 262 models including vehicles and NPC references, with 16 additional editions or configurations listed under related models. It includes all 254 FleetYards model records and eight additional UEX models. Add-on modules are excluded. The duplicate UEX Sabre Raven EX entry is counted once.

- [FleetYards](https://fleetyards.net/) supplies angled renders, specifications, most concept art, manufacturer marks, baseline roles, vehicle sizes and fallback pledge estimates. Types and role groups include editorial classifications. The Mauler is grouped with capital ships by length. The UEX-only construction models use provisional sizes.
- [UEX](https://uexcorp.space/api/documentation/) supplies purchase offers and standalone USD reference prices plus additional models and artwork. The lowest reported positive shop price is displayed. The active patch takes priority. Store discounts, packages and taxes are excluded.
- The component snapshot uses the read-only SC Data Explorer LIVE catalogue for build 13468618. The importer traverses default loadout ports by class and UUID. Quantities count explicit equipment entries, including nested mounts. Parts are grouped by name, size and kind. The display omits internal controllers, generic seats, thrusters and other implementation details. Named configurations, swappable modules and actual player equipment can differ. Unverified concept loadouts are left blank.
- Six UEX-only MPUV and ATLS variants use a labeled family render. The Javelin has conflicting catalogue status. Four ATLS variants have incomplete release information. All five are marked Unconfirmed. NPC status means FleetYards marked the model as unavailable to players.

## Maintenance

The checked-in catalogue is ready to use. Rebuilding the data requires a separate SC Data Explorer LIVE index in `../SC Data Explorer/history/`. That local index is not distributed here.

1. Run `python fetch.py --refresh` to download updated public reference data. Existing pictures are reused. To update a specific image, move its old copy to a backup folder before fetching.
2. Run `python build.py` to regenerate catalog.js and `python fetch.py --links` to regenerate media.js from the cached public API results. Review source changes, aliases, new variants, prices and missing loadouts before packaging. The script checks coverage and may require mapping updates after catalogue changes.
3. Run `python package.py` to emit the standalone HTML from the local assets and source files. This step works offline.
4. For checks, download the artwork first. Use Node.js 20+ and Chrome, then install Playwright with `npm install --no-save --package-lock=false playwright`. Run `node test.cjs` and `node test.cjs "Star Citizen Ship Tree.html"`. Run `node charts.cjs .` to export both high-resolution PNG overviews to this directory.

## License and credits

The original project code is available under the [MIT License](LICENSE). Contributions and bug reports are welcome. Please keep local data, downloaded artwork and generated exports out of pull requests.

Star Citizen® and its artwork, ship designs and marks belong to Cloud Imperium Games and the respective rights holders. The code license does not grant rights to third-party data or artwork. See the [RSI terms](https://robertsspaceindustries.com/en/tos), [FleetYards](https://fleetyards.net/) and [UEX terms](https://uexcorp.space/about/terms) before redistributing third-party material. [Rajdhani](fonts/rajdhani.txt) and [Barlow](fonts/barlow.txt) are bundled under their SIL Open Font Licenses. The tree layout was inspired by [EVE Online’s ship tree](https://www.eveonline.com/news/view/patch-notes-for-rubicon).
