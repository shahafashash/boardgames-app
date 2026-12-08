# Where can a Game's Library details come from?

Research for [issue #11](https://github.com/shahafashash/boardgames-app/issues/11), part of the MVP map ([#1](https://github.com/shahafashash/boardgames-app/issues/1)).
Surveyed 2026-12-08.

The **Library** records 8 details per **Game** (decided in [#6](https://github.com/shahafashash/boardgames-app/issues/6)): player count, best player count, play time, complexity, co-op/competitive, **Owners**, cover image, and **Expansions** as linked entries. Owners always come from the group. This note asks which sources can fill in the other details, so a **Member** does not have to type them. Typing them in by hand is always the fallback.

Test cases: *Slay the Spire: The Board Game* (BGG id 338960) and *Root* (BGG id 237182) with *The Homeland Expansion* and *The Clockwork Expansion*.

## Short answer

1. **Nearly every usable source is BoardGameGeek data.** The Kaggle and Hugging Face dumps and boardgamefyi.com all derive from BGG. Wikidata is the only independent open source, and it is thin.
2. **Best offline option: a local BGG dump.** The Kaggle *BoardGameGeek Reviews* dataset (jvanelteren, updated 2025-02-01) has a `games_detailed_info2025.csv` file (110 MB, 27,780 rows). I checked it first-hand. It has both test Games, with every detail we need: min/max players, the full "best player count" poll, play time, weight (complexity), mechanics including `Cooperative Game`, and a cover image URL. Licence: the dataset defers to BGG's XML API terms (non-commercial use), which fits our private use.
3. **The dumps don't model Expansions properly.** They hold base games only (`type` is always `boardgame`). For each Game they list only its Expansions' *names*: Root's list includes "Root: The Homeland Expansion" and "Root: The Clockwork Expansion". They have no data on the Expansions themselves, so nothing about what an Expansion changes.
4. **The BGG XML API is the only source of Expansion details, and it needs internet and a token.** Since autumn 2025, every request needs a token from a registered application (boardgamegeek.com/applications), sent as `Authorization: Bearer <token>`. An unauthenticated request now returns HTTP 401. Expansions are separate "things" there, with their own player counts and mechanics. The terms allow non-commercial use only and (per BGG's terms page, which I could not open myself) forbid training AI/LLMs on the data. Use it only when a Game is added, never at the table. That matches the bgg-mcp finding in [#5](https://github.com/shahafashash/boardgames-app/issues/5).
5. **No source states plainly what an Expansion changes.** Root's Clockwork Expansion adds solo and co-op play. Only Leder Games' product page says that; no data field does. Homeland's product page names no change to player count or mode. Plan for a Member to confirm or type what an Expansion changes, with the BGG data as a prefill at most.

Suggested approach (for the spec, not decided here):
- Bundle a BGG-derived dump locally for search-and-prefill of base Games, offline.
- Optionally, use a BGG API token when online to fetch a missing Game, a newer one, or an Expansion's own record.
- Download the cover image once when the Game is added, because image URLs point to BGG's CDN (`cf.geekdo-images.com`).
- Let a Member edit everything.

---

## Method and sources

- **BoardGameGeek pages:** every `boardgamegeek.com` page returned HTTP 403 to automated fetching. That covers `using_the_xml_api`, `applications`, the wiki pages and the terms page, plus their mirrors on rpggeek.com. An archived copy was also refused. The API itself returned **HTTP 401** to an unauthenticated `xmlapi2/thing` request, so BGG now enforces authentication. Everything else about BGG comes from the following sources, each flagged where it is used:
  - Source code of a maintained client, [kkjdaniel/gogeek](https://github.com/kkjdaniel/gogeek), the library behind bgg-mcp.
  - The KDE Tellico bug tracker.
  - The README of the `bgg-ts-client` npm package.
  - Search-engine extracts of BGG's own terms and wiki pages. These are **not confirmed first-hand**.
- **Kaggle:** metadata (licence, dates, version notes, description) from Kaggle's public API, `https://www.kaggle.com/api/v1/datasets/view/<owner>/<slug>`. Downloads need a Kaggle login, so I read the data files from byte-identical mirrors on Hugging Face (same file name and same byte size) and checked them with a script.
- **Hugging Face:** the public Hub API (`/api/datasets?search=`, `/api/datasets/<id>`, `/tree/main`) and file downloads.
- **Wikidata:** SPARQL queries against `query.wikidata.org`.
- **boardgamefyi.com:** its own developer page and live API responses.
- **Expansion contents:** Leder Games' own product pages, read through their Shopify `.json` endpoints.

---

## 1. BoardGameGeek XML API2 (live, online)

| Aspect | Finding | Source |
|---|---|---|
| Access | A token is required. "Starting in Fall 2025, BoardGameGeek requires all API clients to use authorization" and "you must register your application on BoardGameGeek and obtain an access token" at https://boardgamegeek.com/applications. | [bgg-ts-client README](https://cdn.jsdelivr.net/npm/bgg-ts-client@0.3.0/README.md) |
| | GoGeek sends the key as `Authorization: Bearer <key>` and notes that "API keys can be requested at https://boardgamegeek.com/applications". It also supports a login cookie instead. | [gogeek `client.go`](https://github.com/kkjdaniel/gogeek/blob/main/client.go) |
| | Tellico (KDE) broke in November 2025 because "this API is now requiring a bearer token". The fix ("Refactor BGG API data source and include bearer token") shipped in 4.2. | [KDE bug 511824](https://bugs.kde.org/show_bug.cgi?id=511824) |
| | Unauthenticated `GET https://boardgamegeek.com/xmlapi2/thing?id=338960` returned **HTTP 401** (checked 2026-12-08). | first-hand |
| | **Not confirmed:** how long approval takes, whether BGG reviews requests by hand, and whether tokens expire. A Tellico user was told their token "may have expired" ([tellico-users, Dec 2025](https://mail.kde.org/pipermail/tellico-users/2025-December/002088.html)). | |
| Terms | Search extracts of BGG's *XML API Terms of Use* page report three points. **Not confirmed first-hand**, because the page returns 403. (1) A licence to reproduce and display the data "solely for strictly non-commercial purposes". (2) Training an AI or LLM system on the API or its data "is strictly prohibited". (3) A separate commercial licence is required for paid features, ads or merchandise. A private, unmonetised app for one group is non-commercial. Showing BGG data to our local model at question time is retrieval, not training, but that reading should be checked against the terms text before we rely on it. | Search extracts of `boardgamegeek.com/wiki/page/XML_API_Terms_of_Use` (and rpggeek/videogamegeek mirrors) |
| | API responses carry `termsofuse="https://boardgamegeek.com/xmlapi/termsofuse"` on the root element. | [gogeek test fixture](https://github.com/kkjdaniel/gogeek/blob/main/thing/testdata/valid_thing_response.xml) |
| Fields (`thing`) | `type`, `name`, `minplayers`, `maxplayers`, `playingtime`/`minplaytime`/`maxplaytime`, `minage`, `image`, `thumbnail`, `link` (typed: categories, mechanics, expansions, …), the `suggested_numplayers` poll and a `poll-summary` ("Best with 3 players"), and with stats, `averageweight` (complexity). | [gogeek `thing/models.go`](https://github.com/kkjdaniel/gogeek/blob/main/thing/models.go) and fixture |
| Limits | At most **20 ids per `thing` request** (GoGeek splits larger requests). Rate limiting appears as HTTP 429/503, and collection requests are queued with HTTP 202. BGG's published rate limits were not confirmed. | gogeek `thing/request.go`; bgg-ts-client README |
| Coverage | Both test Games exist on BGG, under the ids found in the dump below (338960 and 237182). The Root expansion names come from BGG data (see §2). | via dump |
| Expansions | Expansions are their own items. GoGeek's `Item` doc: "a single thing (board game, expansion, accessory, etc.)". Each has its own `minplayers`/`maxplayers` and mechanic links. Base and expansion are joined by `boardgameexpansion` links. **Not confirmed:** whether an expansion's `maxplayers` means the total with the base game, and how consistently that is entered. Treat it as a hint. | gogeek models |
| Freshness | Live. | |
| Offline | No. Internet and a token are needed, at the moment of adding a Game. | |
| Effort | Medium. Register an app and store the token server-side. Search, then fetch the `thing` with `stats=1`, parse the XML, and derive "best count" from the poll and co-op from the `Cooperative Game` mechanic. Handle 401/429. Clients exist for Node (`bgg-ts-client`) and Go (GoGeek). bgg-mcp wraps GoGeek ([#5](https://github.com/shahafashash/boardgames-app/issues/5)). | |

BGG also publishes a ranks CSV at `boardgamegeek.com/data_dumps/bg_ranks`. A search extract of BGG's API wiki says it holds "names, ids, ranks, and average rating" and is licensed as part of the XML API. **Not confirmed first-hand.** It has no player counts or play times, so it is useful at most as a name-to-id index.

---

## 2. BGG-derived dumps (Kaggle and Hugging Face)

### 2a. Kaggle `jvanelteren/boardgamegeek-reviews`: the best dump checked

- **Kaggle API metadata:** title *BoardGameGeek Reviews*. Version 4, "Update 2025-02-01" (lastUpdated 2025-02-01T14:35:33Z). Licence: "Other (specified in description)". The description says the data came from "querying the BGG API2". Its disclaimer reads: "I don't own this data, it's property of BoardGameGeek and should be used under their terms" (links the XML API terms).
- **File read:** `games_detailed_info2025.csv` (110,063,542 bytes), from the Hugging Face mirrors [`mmpa/board_game_analysis`](https://huggingface.co/datasets/mmpa/board_game_analysis) and [`ChenJinHua/BGG_datasets_Agent`](https://huggingface.co/datasets/ChenJinHua/BGG_datasets_Agent) (`raw/bgg-reviews-jvanelteren/`). Both copies are the same size.
- **Rows and columns:** 27,780 rows, all `type = boardgame`. Columns include `id`, `name`, `minplayers`, `maxplayers`, `suggested_num_players` (full poll), `playingtime`, `minplaytime`, `maxplaytime`, `averageweight`, `boardgamemechanic`, `boardgameexpansion`, `image`, `thumbnail`.

Test Games, checked first-hand:

| Game | Players | Best (poll "Best" votes) | Time | Weight | Co-op | Expansions listed |
|---|---|---|---|---|---|---|
| Slay the Spire: The Board Game (338960, 2024) | 1–4 | 2 (115 Best votes; 1p 34, 3p 51, 4p 17) | 30–150 min (playingtime 150) | 2.94 | `Cooperative Game` + `Solo / Solitaire Game` in mechanics | none |
| Root (237182, 2018) | 2–4 | 4 (1,007 Best votes; 3p 218) | 60–90 min | 3.81 | no co-op mechanic | 15 names, including *Root: The Homeland Expansion*, *Root: The Clockwork Expansion*, *Root: The Clockwork Expansion 2*, *Riverfolk*, *Underworld*, *Marauder*, hirelings packs, and one fan expansion |

- **Coverage:** both test Games are present, and cover images link to `cf.geekdo-images.com`.
- **Expansions:** listed **by name only**. The Expansions themselves are not rows, so there is no player count, co-op flag or id for them.
- **Freshness:** a snapshot as of about January 2025. Anything published later is missing, and the maintainer refreshes it irregularly (2019, 2020, 2022, 2025).
- **Licence or terms:** BGG's XML API terms (non-commercial), by the uploader's own disclaimer. The HF mirror `mmpa/board_game_analysis` declares no licence. `ChenJinHua/BGG_datasets_Agent` declares `license: other` and also re-hosts publishers' rulebook PDFs, so I would not depend on it.
- **Offline:** yes. Import the 110 MB CSV once into SQLite. The 2.2 GB review file is not needed.
- **Effort:** low. A one-off import script, parsing the Python-literal list columns (`ast.literal_eval`-style), plus a search box over `name` and alternate names.

### 2b. Other Kaggle dumps (metadata from the Kaggle API; only threnjen's checked first-hand)

| Dataset | Updated | Licence (Kaggle field) | Notes |
|---|---|---|---|
| `threnjen/board-games-database-from-boardgamegeek` | 2022-01-17 | CC BY-SA 3.0 | Checked first-hand (HF mirror). 21,925 games, latest year 2021. **No Slay the Spire.** Root present (2–4, `BestPlayers` 4, `NumExpansions` 11). Expansions are a count only. Tidy columns (`BestPlayers`, `GoodPlayers`, `GameWeight`, `ImagePath`) but stale. |
| `sylvainballerini/bgg-data-full` | 2026-09-22 | CC BY-NC-SA 4.0 | Described as "up-to-date ... extracted directly from the official BoardGameGeek (BGG) XML API", in a star schema (game + mechanic/category/... bridge tables). The most recent dump. **Not checked:** files need a Kaggle login, and no HF mirror was found. Unknown whether it includes expansion rows. Worth a look first if we want a newer dump than 2a. |
| `bwandowando/boardgamegeek-board-games-reviews-jan-2025` | 2025-02-11 | CC BY-NC-SA 4.0 | "Scraped" BGG games and reviews, 6.4 GB. Not checked. |
| `andrewmvd/board-games` | 2021-10-05 | CC BY 4.0 | Ranked games as of February 2021. Too old for Slay the Spire (2024). |
| `mattadamhouser/ranked-board-game-data-from-boardgamegeek` | 2023-08-15 | CC0 | Ranked games, 2023. Too old for Slay the Spire. |
| `rahman4li/board-game-geek-dataset` | 2026-11-27 | CC BY-NC 4.0 | The card says it is the 21,925-game set "up to 2021" (the threnjen data re-packaged). No Slay the Spire. |

The licences stated on Kaggle are the uploaders' claims. The underlying data is BGG's, under BGG's terms either way.

### 2c. Hugging Face

The Hub search (`boardgamegeek`, `bgg`, `board game`, `boardgame`, `boardgames`) finds **no first-party or well-maintained BGG metadata dataset**. The matches are:
- Mirrors of the Kaggle files above (2a).
- [`reapxdev/boardgamegeek-scraper`](https://huggingface.co/datasets/reapxdev/boardgamegeek-scraper): 437 rows from a commercial scraper's runs.
- Small coursework sets.

This matches [#4](https://github.com/shahafashash/boardgames-app/issues/4) ("no Slay the Spire board-game data on HF"). The Slay the Spire board game *is* present inside the Kaggle-derived mirror, but no HF-native dataset covers it.

---

## 3. Other open board-game databases

| Source | Coverage of test Games | Expansions | Freshness | Licence or terms | Offline | Effort |
|---|---|---|---|---|---|---|
| **Wikidata** (SPARQL) | Root ([Q101242941](https://www.wikidata.org/wiki/Q101242941), BGG id 237182, 2–4 players). **No item** with BGG id 338960 and none labelled "Slay the Spire" with a BGG id. **No Root expansion items** with a BGG id. Only 5,599 items carry a BGG id (P2339). | Not for our test cases. | Live, community-edited. | CC0 | Could be dumped, but sparse. | Low to query, little gain. |
| **boardgamefyi.com** ([developers](https://boardgamefyi.com/developers/)) | `GET /api/v1/games/root/` returns Root (2–4, 60–90 min, weight 3.84, `bgg_id` 237182, `is_expansion` false). `slay-the-spire-the-board-game`, `slay-the-spire`, `root-the-homeland-expansion`, `root-the-clockwork-expansion` all return 404. The slugs are my guesses, and the API ignored a `search=` parameter, so absence is likely but not proven. `best_player_counts` was empty for Root. | Has an `is_expansion` flag. | Python client first released 2026-03. | The developer page states no data terms. The data is visibly BGG-derived (`bgg_id`, `bgg_weight`, images on `cf.geekdo-images.com`). | No (hosted). | Low technically, but unclear terms and missing our test Game. |
| **Board Game Atlas** | n/a | n/a | Defunct. A developer of an app that depended on it wrote that it "has sadly gone out of business", with service ending around October 2023 ([Sofa blog](https://sofahq.com/blog/board-games-being-removed-from-sofa/)). There is no official notice from Board Game Atlas. | n/a | n/a | n/a |
| **OpenTabletop** ([site](https://tabletop-commons.github.io/OpenTabletop/)) | No data. "Not a database. It is the blueprint for building one." | Its data model explicitly covers an expansion that changes the base game's player count, and "effective" properties across expansion combinations. Useful as **design inspiration for our Expansion model**. | Specification phase. | Apache-2.0 code, CC-BY-4.0 spec. | n/a | n/a |

---

## 4. What the test Expansions actually change (publisher's own pages)

No data source records this as a field, so it comes from Leder Games' product pages:

- **[Root: The Clockwork Expansion](https://ledergames.com/products/root-the-clockwork-expansion)** (product published 2020-04). It adds automated versions of the four base factions "that can be used in solo, competitive or co-operative games ... Solo? Great! Add a couple to fill out your multiplayer game? Easy. Cooperate as a team against the Clockwork factions? Yes, even that!" "A copy of Root the board game is required." **Change: adds solo and co-op modes and lets bots fill seats.**
- **[Root: The Clockwork Expansion 2](https://ledergames.com/products/root-the-clockwork-expansion-2)**. Four more bots. "Add one to round out a game with few players, or team up in cooperative play!" It requires Root plus Riverfolk and/or Underworld. The same page calls it "a standalone expansion", which contradicts that requirement.
- **[Root: The Homeland Expansion](https://ledergames.com/products/root-the-homeland-expansion)** (product page published 2026-05). "Three brand-new factions and two new maps": Lilypad Diaspora, Twilight Council, Knaves of the Deepwood. "A copy of Root the board game is required." **The page says nothing about player count or mode changes**, so none is claimed here.

So whether an Expansion changes the player count or co-op status is publisher text, not a structured field. BGG's per-expansion `minplayers`/`maxplayers` and mechanics may hint at it, but they could not be checked first-hand.

---

## 5. Comparison

| Source | Slay the Spire | Root + Homeland/Clockwork | Expansion effects | Freshness | Terms for private non-commercial use | Offline | Effort |
|---|---|---|---|---|---|---|---|
| BGG XML API2 | yes | yes, expansions as own items | per-item players/mechanics (hint) | live | allowed (non-commercial), token needed; no AI training *(terms not seen first-hand)* | no | medium |
| Kaggle jvanelteren 2025 dump | yes | base + expansion names only | none | Jan 2025 | BGG terms | yes | low |
| Kaggle sylvainballerini 2026 | likely (not checked) | unknown | unknown | Sep 2026 | CC BY-NC-SA 4.0 + BGG terms | yes | low–medium (Kaggle login) |
| Kaggle threnjen 2022 | **no** | base + expansion count | none | Jan 2022 | CC BY-SA 3.0 + BGG terms | yes | low |
| Hugging Face | only via Kaggle mirrors | same as mirror | none | as mirror | as mirror | yes | low |
| Wikidata | **no** | base only | none | live | CC0 | possible | low |
| boardgamefyi.com | **not found** | base only found | flag only | 2026 | unstated | no | low |
| Board Game Atlas | n/a (defunct) | n/a | n/a | n/a | n/a | n/a | n/a |
| Hand entry | always | always | the only reliable source | n/a | n/a | yes | per Game |

## Open points

- Confirm BGG's current XML API terms and the `using_the_xml_api` guide in a normal browser. Automated fetching was blocked. In particular, check the AI clause and whether BGG reviews token requests by hand.
- If we want a dump newer than January 2025, download `sylvainballerini/bgg-data-full` with a Kaggle login and check it for Slay the Spire and for expansion rows.
- Decide in the spec how a Member confirms what an Expansion changes (player count, adds co-op/solo). No source supplies it reliably.
