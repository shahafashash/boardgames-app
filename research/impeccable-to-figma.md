# How do impeccable's outputs get into Figma?

Research for issue #39 (map #37, "UI redesign as a proper web app"). Checked 2026-12-10 against Figma plugin 2.2.211 (`claude-plugins-official/figma`), the live Figma MCP tool schemas, Figma developer and help docs, and `.claude/skills/impeccable/reference/document.md`. Nothing was written to Figma; the only Figma call made was `whoami`.

## Short answer

- **Code is the source of truth.** The CSS custom properties in the app are canonical. `/impeccable document` extracts DESIGN.md from them. Figma is downstream: rebuild or reconcile it from code with `use_figma`, following the `figma-generate-library` skill. Don't treat Figma as a second place to edit tokens.
- **Tokens and components:** use `use_figma` with the `figma-use` and `figma-generate-library` skills. That gives a Primitives collection, a semantic Color collection with **Light and Dark modes** aliased to the primitives, and Spacing, Radius and Typography collections. Each variable gets scopes and WEB code syntax `var(--…)`. Components are then built as component sets bound to those variables. No tool imports a token file in one shot: it is a scripted build.
- **Screens:** use `generate_figma_design` on the running Next.js dev server, once per page per viewport width. Its output is flat, though. The skills treat it as a pixel reference and image donor only. Editable, library-linked frames are rebuilt with `use_figma` (`figma-generate-design`), and then the capture is deleted. `send_code_to_figma` is the wrong tool for this job: it makes a runnable Code Layer or a Make file, not editable design layers.
- **Code Connect** maps published Figma components to `src/…` React components. Dev Mode and `get_design_context` then return the real component, which matters on the Figma-to-code path. It doesn't sync tokens. Token round-tripping comes from each variable's code syntax.
- **The blocker is the current account.** `whoami` shows a **Starter** team with a **View** seat. That means 1 variable mode per collection (no Light/Dark modes), 3 files, no library publishing, no Code Connect, writing to the canvas documented only for Professional and up, and 20 rate-limited MCP calls a month. A Professional plan with a Full seat is the practical minimum for this route.

## 1. DESIGN.md tokens to Figma variables with modes, and components to a library

### What impeccable emits

- DESIGN.md frontmatter holds token primitives in Stitch's schema: `colors`, `typography`, `rounded`, `spacing` and `components`. Component sub-tokens are capped at 8 props (`backgroundColor`, `textColor`, `typography`, `rounded`, `padding`, `size`, `height`, `width`). Shadows, motion and breakpoints go into the `.impeccable/design.json` sidecar instead, along with tonal ramps and full component HTML/CSS. (`.claude/skills/impeccable/reference/document.md`, "The frontmatter: token schema", Step 4b, rules at lines ~396-418.)
- In scan mode, impeccable reads CSS custom properties (`--color-*`, `--font-*`, `--spacing-*`, `--radius-*`, `--shadow-*`, `--ease-*`, `--duration-*`) from the stylesheets. DESIGN.md is therefore *derived from* the CSS, which is the reason code is the source of truth. (document.md, Scan mode Step 1.)
- **The gap:** the DESIGN.md frontmatter has one value per color token. It has no light/dark pair. The dark values exist only in the CSS (`@media (prefers-color-scheme: dark)` or a `[data-theme=dark]` block). So **the Figma build should read the CSS for the mode values** and use DESIGN.md only for names, roles and prose.

### Route (Figma skills)

1. Load the `figma-use` skill, which is mandatory before every `use_figma` call, and the `figma-generate-library` skill. Pass `skillNames: "figma-use,figma-generate-library"` on each call. (figma-generate-library SKILL.md, Prerequisites.)
2. Call `create_session`, then `get_libraries` and `search_design_system`, before any change to the file. (Figma MCP server instructions; figma-generate-library section 5.)
3. Scope "Tokens / foundations only" (section 1), or "Full library" when components are included. Use the token architecture in section 8: **Primitives** (1 mode), **Color** (modes `Light` and `Dark`, aliased to the primitives), **Spacing** (1 mode) and **Typography** (1 mode).
4. Rules that matter for this repo (section 3):
   - Every variable gets scopes. Never use `ALL_SCOPES`, and give primitives `[]`.
   - Every variable gets `setVariableCodeSyntax('WEB', 'var(--color-…)')` with the *actual* CSS name. This is the code-to-design link Dev Mode and MCP read back. (references/code-connect-setup.md section 3.)
   - Semantic variables alias primitives and never repeat raw values.
   - Calls are sequential, never parallel. Keep a state ledger of node and variable IDs on disk.
5. Text and effect styles come from the typography and shadow tokens. Shadows and motion come from the impeccable sidecar, not the frontmatter.
6. Then build components in dependency order (`references/component-creation.md`): base, variants via `combineAsVariants`, laid out on a grid, with every fill, stroke, padding, radius and gap bound to a variable. Icons use `INSTANCE_SWAP`. Cap the variant matrix at 30 combinations or split it.
7. Fonts: the app self-hosts its fonts. `use_figma` can use only fonts uploaded to the Figma account, not fonts installed only on the computer, so the brand fonts must be uploaded to Figma first. Otherwise text falls back to another font and validation fails. (write-to-canvas "Current limitations"; figma-generate-design Step 1.4.)
8. OKLCH: the Plugin API takes colors as 0-1 RGB(A). If DESIGN.md uses OKLCH, convert to sRGB before writing, and note any loss from gamut clipping. (figma-generate-library section 3, "Colors are 0–1 range".)

### Not an option

- **The Variables REST API** (`POST /v1/files/:key/variables`) would allow a scripted token import from CI. It requires an **Enterprise** plan and a Full seat. ([developers.figma.com/docs/rest-api/variables](https://developers.figma.com/docs/rest-api/variables/))

## 2. HTML prototypes or Next.js screens to editable frames at phone and tablet widths

| Tool | Output | Editable? | Fit |
|---|---|---|---|
| `generate_figma_design` | Capture of a running web page (localhost or URL) | "Standard Figma layers" but "flat layers, without a connection to your libraries"; matching color, number and string variables bind automatically if the library is already added to the file | Layout and image reference |
| `use_figma` + `figma-generate-design` | A screen built from design-system component instances, variables and styles | Fully editable and library-linked | **The deliverable** |
| `send_code_to_figma` | A runnable **Code Layer** in a Design file, or a standalone Make file | Not native shapes ("/design/ (not native shapes)") | Interactive prototype only |
| `html_to_figma` | Static self-contained HTML to editable Design layers | Per `figma-code-workflows` | **Not exposed** by the connected server (absent from the tool list), so not usable today |

Sources: tool descriptions from the live MCP server; [code-to-canvas](https://developers.figma.com/docs/figma-mcp-server/code-to-canvas/); `figma-code-workflows` SKILL.md table; `figma-generate-design` SKILL.md.

### Recommended route

1. Serve the screen. The Next.js dev server works. impeccable HTML prototypes can be served from any static localhost server, which makes them "running web pages" too, so `html_to_figma` isn't needed.
2. For each screen and width, run `generate_figma_design` on the same `fileKey`. Poll every 5 s, up to 10 times. Each capture ID is single-use and covers one page, and a capture is capped at 50 MB including images. **Width:** the tool has no viewport parameter. It captures the browser view, or a selected element, from its injected toolbar. So set the width by sizing the browser window or using device emulation (Playwright `browser_resize` or chrome-devtools `emulate`) to, for example, 390 px phone and 820 px tablet before capturing. *(Inference: the docs and schema are silent on viewport.)*
3. In parallel, rebuild each screen with `use_figma` following `figma-generate-design`. That means Code Connect lookup, `search_design_system`, importing component sets, and assembling section by section with variables. Wrapper frames are sized to the source width: one frame per breakpoint, for example `Home / Phone 390` and `Home / Tablet 820`.
4. Copy `imageHash` values from the capture into the rebuilt frames, because `use_figma` can't fetch image URLs. Compare screenshots, check the font, then **delete the capture**. The skill's hard gate forbids leaving a flattened capture or screenshot in the deliverable.

### What doesn't come across editable

- A `generate_figma_design` capture has no component instances and no library links. Only exact-value variable matches bind, and only when the library was added before the capture.
- `use_figma` can't create images by itself. It needs `upload_assets`, `generate_image` (which spends AI credits) or capture hashes. Components that contain images or video can't be imported. Each call returns at most 48 KB. (write-to-canvas "Current limitations".)
- SVG icons using `currentColor` import as black. Bind the fill to a variable afterwards. (figma-generate-design, icons section.)
- Responsive CSS (media queries, container queries, `clamp()`) doesn't become a single responsive frame. Each width is its own frame. Interactions and motion aren't captured: `figma-use-motion` and prototyping are separate work.
- `send_code_to_figma` output stays code. The layers can't be edited as shapes.

## 3. Keeping DESIGN.md and Figma in step

- **Edit code. Never edit Figma for tokens.** The chain is CSS custom properties, then `/impeccable document` (re-extracts DESIGN.md and the sidecar), then the `figma-generate-library` **Reconciliation / update** scope. That scope diffs code against Figma and updates only the drifted variables, styles and components *in place*, keeping names, IDs and bindings. (figma-generate-library sections 1-2.) When code and Figma disagree, the skill's decision-fork rule surfaces both values with their provenance and asks which one wins (section 6).
- **Figma to code**, when a designer changes something in Figma: read it with `get_variable_defs` or `get_design_context` (after loading the `figma-design-to-code` skill), apply the change to the CSS, and regenerate DESIGN.md. Variable WEB code syntax makes these reads return `var(--token)` instead of raw hex.
- **Screens:** update captured or rebuilt screens with `use_figma`, not a fresh capture (`use_figma` tool description: "Updating/syncing a Figma page already captured: use_figma — even if source code changed").
- **What Code Connect adds:**
  - It maps a *published* Figma component to a code component (`source`, `componentName`, label `React`), either a simple mapping or a template mapping.
  - Dev Mode then shows the real snippet, and `get_design_context` returns the real component name and path. That makes Figma-to-code generation reuse `src/components/*` instead of inventing markup.
  - `figma-generate-design` also uses Code Connect files (`*.figma.tsx`) to find component keys when building screens.
  - It does **not** sync tokens or detect drift.
  - It needs Professional or above with a Full or Dev seat. Professional allows 1 active library and 1 framework.
  - Components must be published before mapping, or the call fails with the `CODE_CONNECT_COMPONENT_NOT_PUBLISHED` error.

  (help.figma.com [Code Connect](https://help.figma.com/hc/en-us/articles/23920389749655-Code-Connect); figma-generate-library `references/code-connect-setup.md`.)
- **Verdict:** Code Connect is optional for a one-person, code-led project. It pays off only if Figma becomes the place UI is designed *before* code, and it needs a paid plan anyway.

## Limits

| Limit | Value | Source |
|---|---|---|
| This account | Starter team "Shahaf Ashash's team", **View** seat, admin, `code_layers_enabled: true` | `whoami`, 2026-12-10 |
| MCP rate limit, View/Collab seats (any plan) | Up to 20 calls / month | [rate-limits-access](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/) |
| MCP rate limit, Full/Dev seats | Professional: 200/day, 10/min. Organization: 200/day, 15/min. Enterprise: 600/day, 20/min | same |
| Exempt from rate limits | "tools that write to Figma files", e.g. `add_code_connect_map`, `create_new_file`, `generate_figma_design`, `whoami` (`use_figma` not named explicitly) | same |
| Write to canvas (`use_figma`) | Professional, Education, Organization, Enterprise. Needs edit access. Needs "a Full seat to write outside your drafts" | [write-to-canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/), [MCP overview](https://developers.figma.com/docs/figma-mcp-server/) |
| Code to canvas (`generate_figma_design`) | Starter and up. Remote server only. Claude Code supported | [code-to-canvas](https://developers.figma.com/docs/figma-mcp-server/code-to-canvas/) |
| Variable modes per collection | Starter: 1 (skill docs: `addMode` throws "Limited to N modes only"; plans page shows a blank cell). Professional: up to 10 per the plans page (the skill references still say 4) | [Figma plans and features](https://help.figma.com/hc/en-us/articles/360040328273-Figma-plans-and-features); figma-generate-library `references/token-creation.md` |
| Variables per collection | 5,000 | [Overview of variables](https://help.figma.com/hc/en-us/articles/14506821864087-Overview-of-variables-collections-and-modes) |
| Starter files / libraries / Dev Mode | 1 team, 1 folder, 3 files; no shared libraries; no Dev Mode | plans page |
| Code Connect | Professional+ with a Full or Dev seat | help.figma.com Code Connect |
| Variables REST API | Enterprise only | [REST variables](https://developers.figma.com/docs/rest-api/variables/) |
| Capture size | 50 MB per capture, single-use ID, one page per capture | `generate_figma_design` schema |
| `use_figma` | 50,000-char script, 48 KB response, sequential only, uploaded fonts only, no `createImageAsync` | tool schema; write-to-canvas |

### Workarounds if you stay on Starter

These are inferences, not tested:

- Light and dark can live as two single-mode collections (`Color Light`, `Color Dark`), or as `light/…` and `dark/…` groups in one collection. Frames then can't switch with a mode toggle.
- Everything has to fit in 3 files, with components local to one file and no publishing. That rules out Code Connect.
- `use_figma` writes on Starter aren't documented as supported. Try one in drafts before planning around it.
