# System Design

## 1. Goals and constraints

The product is a public, highly available portfolio with a very small trusted-author set: exactly one administrator. Reads should remain useful if Firebase is unavailable, while writes must fail closed. Content must have first-class English and Korean representations and remain manageable without code changes.

The application uses the Next.js App Router, TypeScript, Tailwind CSS, Firebase Authentication, Cloud Firestore, and Firebase Storage. Next.js exports static HTML and browser assets to `out/` for Firebase Hosting. The historical Vinext/Sites configuration is retained but is not used by the production scripts.

## 2. High-level architecture

```text
Public browser ─┬─> Next.js UI ──> bundled seed fallback
                └─> Firestore public read snapshots

Admin browser ──> Google OAuth (Firebase Auth)
             ├──> client route guard (exact verified email + google.com provider)
             ├──> Firestore writes ──> rules repeat identity + schema checks
             └──> Storage uploads ──> rules repeat identity + file checks
```

Static exports include the seed for script-free visitors. A head script sets the theme and guards against displaying provisional content. If hydration never starts, the guard expires after 6.5 seconds. Home waits for language selection and the first profile, Press, speaking timeline and talk-entry snapshots. Initial reads publish together, with a 4.5 second deadline and per-source fallback. Later edits remain live. Careers skips Press and Portfolio only subscribes to profile and projects. The admin dashboard retains all sources.

The portrait preparation script requests only the public avatar URL, restricts downloads to the configured Firebase Storage origin, bucket and portfolio prefix, rejects redirects, bounds image size and creates WebP files. The page uses responsive srcset and sizes to preload one local portrait (384, 640 or 960px wide) and checks the live path before reuse. Press cards reserve their aspect ratio and use IntersectionObserver with a 200px margin to avoid competing with the portrait. A noscript image preserves the static fallback. Public routes request Firestore without explicitly starting admin authentication or uploads.

## 3. Data model

Localized fields are maps with exactly `en` and `ko` string keys. This avoids duplicate documents and guarantees that the CMS edits both representations together.

### `profile/main`

Identity and global presentation data: localized name, title, headline, summary, location, contact email, avatar URL, social links, optional `focus` (`label` and an ordered `items` array), and an ISO update timestamp. Focus supports up to six entries; label and item fields require both languages with 1–120 characters each. Admin Profile edits the label and list; missing focus falls back to seed content, while an empty list hides the strip. Client and Firestore rules validate the same bounds without broadening admin access. Storage rules remain unchanged.

### `press/main` and `press/{cardId}`

`main` holds bilingual `eyebrow`, `title`, `body`, and a unique ordered `cardIds` list (maximum 12). Each card document has a matching `id`, a `kind` enum, bilingual `meta`, `title`, and `imageAlt`, plus `image` and `url`. Section configuration cannot be deleted; removing all cards explicitly leaves the introduction visible. Card writes and removal are admin-only; section and card edits publish atomically. Missing configuration preserves seed content for existing installations without a migration.

### `projects/{projectId}`

The public Portfolio grid and authorized CMS subscribe to projects independently of timeline snapshots. The empty `seedProjects` list avoids publishing invented work. Loading, empty, and failed reads have distinct bilingual messages. Records sort by ascending order and document ID. Removing the last record leaves an empty grid.

Public reads and verified Google administrator writes use the existing identity boundary. A document requires a matching 1–80 character alphanumeric, underscore or hyphen ID, nonblank bilingual `title` and `description` (up to 12,000 characters per language), integer `order` from 0 to 10,000, plus `demoUrl`, `sourceUrl` and `image` strings. URLs can be empty or HTTP(S) up to 2,048 characters. Images also accept local paths and use existing admin-only Storage uploads below 5 MB under `portfolio/*`. The public grid renders Markdown without raw HTML. Project links display the domain without a leading `www.` and open the full saved URL in a new tab. Edits update existing documents and confirmed deletes remove only the project document.

Optional `categories` holds up to six unique IDs from `games`, `ai`, `education`, `productivity`, `macos`, and `chrome`. Client validation and Firestore rules enforce the same list. Legacy documents without the field use defaults keyed by the original project IDs. An explicit empty list and unknown legacy IDs resolve to Uncategorized. Bilingual filters preserve the Firestore order and omit empty groups. Project covers still use the existing Storage rules.

The admin list uses dnd-kit pointer and keyboard sensors with a dedicated drag handle plus single-step buttons. A move computes consecutive one-based positions and atomically updates only changed order fields in a Firestore batch. The snapshot listener supplies the displayed order, including rollback for rejected writes. Numeric editing remains available.

### `timeline/{itemId}`

An ordered activity entity containing localized title, role, organization, location, and Markdown description; period; external links; label IDs; section ID; optional image; feature flag; numeric order; and timestamp. An optional `highlights` list represents compact sub-entries with bilingual titles and notes, one image, and multiple links. The parent Markdown description remains the fallback for older records.

### `sections/{sectionId}` and `labels/{labelId}`

Sections define public grouping and visibility. Labels define filtering vocabulary and an accent color. Referencing them by stable IDs keeps timeline documents compact and makes renaming safe.

## 4. Internationalization

The language state has this precedence:

1. Valid `lang` query parameter.
2. Saved local preference.
3. English default.

Changes update the URL with `history.replaceState`, `localStorage`, a `SameSite=Lax` cookie, and the document language attribute. Content and interface copy use the same `Language` union, so unsupported language states are not representable in application code.

## 5. Authentication and authorization

Authentication uses Firebase Google OAuth. The admin UI requires all three conditions:

- normalized email equals `seojuyung@gmail.com`;
- Firebase reports the email as verified;
- the linked provider is `google.com`.

This client check improves UX but is not trusted. Firestore and Storage rules repeat the email, verification, and provider checks for every mutation. Unknown collections and paths end with explicit deny rules. Public reads are intentional because the portfolio is public.

No server credential is shipped to the browser. Firebase Web App configuration and the named database ID are runtime-validated before SDK initialization. The local seed script uses an explicitly configured Application Default Credential when present and otherwise uses the locally authenticated Firebase CLI account; neither credential path is bundled into the application.

## 6. Schema validation

Firestore rules use `keys().hasOnly(...)`, type checks, length limits, bounded list sizes, bounded order values, and document-ID equality. Storage rules accept only authenticated admin uploads under `portfolio/*`, limit files to 5 MB, and require an image MIME type.

Firestore Rules cannot deeply iterate arbitrary nested arrays. The rule set therefore bounds `links`, `socialLinks`, and per-record `highlights`, while the typed CMS owns their detailed shape. A future server mutation layer could add deep validation if the author set expands or untrusted collaborators are introduced.

## 7. Rendering and failure behavior

- Public content starts with visible seed data and upgrades to Firebase snapshots without hiding the archive during connection setup.
- Grouped archives render unmatched records in a bilingual fallback group, preventing partial section metadata from silently dropping otherwise valid timeline content.
- Grouped archive entries render as compact chapter cards with a section navigator, numbered color cues, chapter-colored period markers, live filtered counts, accessible per-item disclosure controls, and a filter-aware expand-all toggle. Career records place the employer badge before the entry heading, with the role below it. Single-year period badges use larger type, and generic “Various locations” / “여러 지역” labels are hidden while specific locations stay visible. The talks chapter computes its format breakdown from the current filtered timeline records, uses a distinct editorial title for each year, and is the only chapter expanded on initial load.
- Optional timeline highlights preserve a restrained numbered list while allowing an individual line to carry a short bilingual note, thumbnail, and supporting links. Records without highlights continue to render their Markdown description unchanged.
- The bundled Archive seed is derived from Daniel's public `profile.md`. Dense speaking history is normalized into bilingual yearly digests, while career, mentoring, open-source, publication, award, and education milestones remain independently searchable records. This keeps the source history complete without sacrificing scanability.
- Missing images render initials rather than broken media.
- The fallback profile portrait is a checked-in asset at `public/seoz.jpg`; Firebase may replace it at runtime with an uploaded CMS image using the same profile field.
- The hero uses a concise bilingual promise about turning ideas into impact alongside a neutral offset editorial portrait frame, a high-contrast information panel, broad regional location copy without precise coordinates, and a compact bilingual focus strip below the summary. The hero provides a bilingual LinkedIn link below the summary; the email call-to-action lives in Connect.
- The compact statistics strip calculates completed Google tenure from March 2015 at runtime and keeps it visually dominant; the six-year Samsung and 6+ year startup tenures are grouped as supporting experience without crowding the page. Its combined speaking count uses `getTalkMetrics(content.timeline)` from live `timeline` snapshots, independently of archive filters. The chapter uses the same function on its filtered items. Highlights take precedence over Markdown list lines; standalone records count once. Categories follow detailed-line label IDs, with parent-label fallback for older records; categories may overlap and unrelated labels do not imply a talk. Each authored entry counts once even if it covers multiple appearances; no totals are stored or hardcoded. Seed content uses the identical calculation. This introduces no schema, collection, or security rule changes. The portrait has no top badge. Software experience and employer tenure occupy the first row, with combined speaking engagements and open-source commits below; both rows stack on narrow screens.
- The compact bilingual Donation Mentoring and Connect sections follow the complete archive, in that order. Connect uses the lighter elevated surface with stronger top and bottom rules. Mentoring has one explicit external profile link and remains bundled editorial content rather than a Firestore collection.
- The Press heading uses a smaller responsive 2–3.5rem size with 1.05 line height. The Press section reads `press/main` and `press/{cardId}` through one collection snapshot. Its bilingual introduction and ordered list of up to 12 cards are editable in the admin Press tab, including image upload, type, source labels, title, alt text, and destination URL. Missing or malformed configuration uses `src/data/press.ts` through the tested seed fallback; empty saved lists remain empty. Saves atomically write the introduction, ordered IDs, and cards while deleting removed cards, independently of the profile. A separate document per card keeps full validation within Firestore's rule expression budget. The collection allows public reads and only verified Google admin writes, with explicit document identity and schema rules, bounded bilingual text, icon kinds, IDs, HTTP(S) destinations, and safe image locations. Storage continues to enforce the existing admin-only `portfolio/*` image path, MIME type, and size bound.
- Empty filters have a purposeful reset state.
- Loading remote content uses motion-respecting skeletons.
- Markdown is rendered with `react-markdown`; raw HTML is not enabled.
- The admin fails closed when environment variables, identity, or Firebase authorization are missing.

## 8. CMS behavior

The CMS provides Press introduction and card editing, profile editing, bilingual timeline CRUD, multiple links per item, optional per-line highlights with image upload and links, label assignment, image upload, section and label CRUD, feature flags, and timeline reordering. Reordering uses a Firestore batch so swapped order values commit atomically.

The public view is a direct toggle from the CMS. Firestore snapshots make saved edits visible without a rebuild or redeploy.

## 9. Performance and accessibility

- The public route has no blocking Firebase dependency because seed content is bundled.
- Images use lazy loading outside the hero and have explicit fallbacks.
- Controls have visible focus states, accessible labels, adequate touch targets, and reduced-motion behavior.
- The primary navigation stays sticky and is intentionally kept outside any vertical overflow container so it remains accessible throughout long archive pages.
- Layouts are fluid from small mobile screens to wide desktop canvases. The hero headline uses a responsive clamp(3.15rem, 7.5vw, 7.8rem) size, -0.025em letter spacing and 0.92 line height to keep characters and lines legible. Header navigation follows page order; mobile links share the compact top header row, and language controls remain visible at all widths.
- The theme uses color variables and preserves contrast in both modes.

## 10. Deployment and operations

The production build exports `/` and `/seoz_admin/` to `out/`; Firebase Hosting serves each exported route without a catch-all SPA rewrite. Hashed Next.js assets use immutable caching. Public Firebase environment values are embedded at build time and must be supplied in the GitHub build environment or ignored local `.env.local`. A configuration change requires a rebuild. No application server is required: Authentication, Firestore snapshots, and Storage uploads run through the browser SDK.

The default Firebase project is `seoz-com`, with named Firestore database `seozcom`. Firebase rules are versioned beside source and deployed separately because they are the authorization boundary. Seed imports are deliberate operations that overwrite matching document IDs, never part of automatic deployment. GitHub remains the source repository; Gabia remains the registrar. Custom-domain DNS must be edited at the authoritative DNS provider. Firebase Hosting manages TLS certificates for each connected hostname. See README for the deployment and cutover runbook.

Recommended operational checks:

1. Run lint and production build on every change.
2. Test Firebase rules with the Emulator Suite before changing schemas.
3. Rotate and revoke service-account credentials independently from Web App config.
4. Monitor Auth sign-ins, denied Firestore requests, Storage usage, and broken external links.

## 11. Future extensions

- Cloud Functions can create optimized image variants and remove unreferenced uploads.
- An immutable audit collection can record admin mutations.
- Scheduled link checking can mark stale external URLs in the CMS.
- If multiple editors are added, replace the literal allowlist with custom claims and role-based rules.

Single-year talks digests hide the repeated header block (feature/tag badges, title, and role/organization). Year badges, engagement lists, and accessible year-specific disclosure controls align on the same desktop grid row without an empty header or divider. On mobile, engagement details stack beneath the year and control. The underlying fields remain stored for CMS editing, search, and filtering. Other archive entries retain their existing header structure.

The public archive and its section navigator place “Presentations, lectures & interviews” directly after “Career journey” in both languages, including when live section ordering differs. Other chapters retain their configured relative order.

### Editable yearly engagements

In **Admin → Timeline**, edit a speaking year to create, edit, or remove its detailed entries, then **Save item**. Legacy bilingual Markdown bullets are converted to editable entries on read without reseeding; Markdown links remain intact. Each entry supports bilingual title/detail, up to 12 label IDs from **Labels**, up to 3 links, and up to six photos (HTTP(S), local path, or image upload). Removing all entries preserves an empty year without reviving its legacy description. Years remain the public grouping; label and search filters select individual entries and recalculate the chapter metrics. Label buttons display counts across the full archive. Existing single-image entries remain compatible.

Saved speaking years use `timeline/{id}.entryIds` (up to 40 ordered document IDs) and an empty `highlights` list. Each `talkEntries/{yearId}--{entryId}` document contains `id`, `yearId`, and `entry`, with bilingual title/detail, links, optional `tags`, and optional `images`. Legacy highlights remain readable. Saving a year atomically writes its entries and removes deleted documents. Deleting a year also removes its saved entries. Individual documents keep full validation within the Firestore expression budget. Firestore validates entry identities, bilingual fields, links, label IDs, photo paths, and bounded lists. Storage continues to use verified-Google-admin-only `portfolio/*` writes with image MIME and 5 MB limits. Deploy updated rules with `npm run firebase:deploy` before saving the new fields in production. The local preview does not deploy rules. Verify with `npx tsx scripts/test-talk-entries.ts` and `npx firebase emulators:exec --only firestore --project demo-portfolio 'npx tsx scripts/test-talk-entries.ts --emulator'`.

The bundled profile has an empty headline in both languages. The hero renders its headline only when nonempty CMS content is available (or in an admin preview). Initial loading, missing profiles, and offline fallback show no default headline; the remaining seed content stays available. No schema or security rule changes are required.

Archive entry labels follow the title inline as fixed-height compact badges and wrap with the text on narrow screens. Photos occupy a separate wrapping row below the entry text and links, so gallery images never stretch label height.

The admin timeline editor starts with Section, Date / period, Organization / event, Role, and Team, before the remaining item fields. Team labels the existing bilingual `title` field; stored data, public rendering, validation, and security rules remain unchanged. English and Korean inputs stay paired in each row.

On mobile and tablet (below the `lg` breakpoint), the hero portrait appears before the headline and introduction. At desktop widths, the introduction stays on the left and the portrait on the right. The portrait appears once in the document and precedes the introduction in reading order.

Header and footer name labels use **Admin → Profile → Name**, selecting the English or Korean field for the active language. Live profile updates and the bundled profile fallback use the same localization path; no schema or security rules change is needed.

On mobile and tablet, the location/leader line sits above the portrait and the current-role panel occupies its own row above the photo without covering it. Desktop keeps the location above the left introduction and the role overlay at the bottom of the right portrait.

The mobile header is a single 64px row containing the localized name, navigation, theme toggle, and language controls. Navigation can scroll horizontally on narrow screens without adding a second row; desktop retains the 72px header.

In the admin timeline editor, each detailed line has **Move up** and **Move down** buttons, including keyboard access and disabled boundary controls. Reordering moves the complete bilingual entry with its labels, photos, and links; **Save item** publishes the chosen order through the existing ordered highlights/entry IDs. The photo picker uses an **Upload photo** button next to **Add photo URL**, disabled during uploads or at the six-photo limit. Upload results follow the entry identity if a line is removed or reordered. These controls reuse the current schema and security rules.

Archive detailed-entry titles use the primary ink color, extra-bold weight, and responsive 16–18px type with 28px line height to distinguish them from descriptions and compact labels.

Markdown links within detailed-entry titles open in a new tab with `noopener noreferrer`, keeping the portfolio open. Titles continue to use `react-markdown` without raw HTML support.

The localized header name uses bold 14px type on mobile and 20px on desktop, giving the personal identity more prominence within the existing compact header.

Activity entry photos open a native modal dialog through `PhotoGallery`, with contained full-size images and a localized position counter. Navigation wraps within the selected entry and appears only for multiple photos. The dialog traps focus, makes the page inert, locks background scrolling, and restores focus to the thumbnail on close. Escape, the close button, and backdrop clicks dismiss it; left/right arrow keys navigate. Mobile places 44px navigation controls beneath the image. English/Korean labels, visible focus, and a motion-free layout preserve accessibility. This presentation change reuses existing photo fields and requires no schema or security-rule changes.

Public career cards display the bilingual role as the main heading and the team (stored `title`) beneath it, below the organization badge. Other archive sections retain their existing title and role hierarchy. This changes presentation only and preserves the existing seed fallback, data model, and security rules.

Timeline items support up to six photos via **Item photos** in the timeline editor (URL or upload, with individual removal). Public item photos appear beneath the summary and open the same bilingual modal viewer as detailed-line photos. The optional `timeline.images` array takes precedence over the legacy `imageUrl`; an empty array hides photos, while records without it retain their existing thumbnail as a single-photo gallery. Saving validates the six-photo limit and HTTP(S)/local URLs, mirrored in Firestore rules. Storage uses the existing admin-only image path and 5 MB limit. Deploy Firestore rules before saving item galleries in production.

Admin Timeline groups records by section in configured section order, with bilingual section headings and item counts. Each group retains item order and supports moving records up or down within that group; boundary buttons are disabled. Unknown or missing section references remain visible under Other / unassigned (기타 / 미지정). Grouping includes hidden public sections so administrators can still manage their records. This uses the existing section and order fields without schema or security-rule changes.

The software-experience statistic keeps its duration together on one line: “30+ Years” in English and “30년 이상” in Korean, with the software-experience label right-aligned at the right edge of the cell, matching the other statistics. The label may wrap below on narrow columns while the duration stays on one line.

Korean Google and startup tenure values use “년 이상” (for example, “11년 이상” and “6년 이상”); English retains the plus suffix. Google tenure remains calculated from March 2015. Korean tenure values use responsive type in a two-column layout: Google tenure stays on the left, while Samsung and startup tenure are grouped on the right with right-aligned values and labels.

Engagement statistics use detailed-line label IDs rather than title text: `lecture`, `presentation`, `talk`, `panel`, `roundtable`, or `interview` → talks/lectures/panels/roundtables/interviews; `interview` or `media` → interviews/media; `panel` or `roundtable` → panels/roundtables; `mentoring` → mentoring sessions. Multiple matching labels count once per category, and categories can overlap. Each nonempty line counts once in total engagements even without a category label. Missing line tags inherit parent labels for legacy compatibility; an explicit empty list does not. Legacy Markdown and standalone items use parent labels. No schema or security-rule changes are needed. Validate with `npx tsx scripts/test-talk-metrics.ts`.

The public speaking metric combines talks, lectures, presentations, panels, roundtables, and interviews, counting each line once across these labels. Its English label is “Talks, lectures, panels, roundtables & interviews” and its Korean label is “발표·강연·패널·간담회·인터뷰”. The separate panel/roundtable tile is removed from both statistics areas. The archive breakdown shows only the combined speaking metric; the hero places it beside open-source commits.

The hero statistics use two columns per row: software experience and employer tenure above, combined speaking engagements and open-source commits below. The interviews/media tile is removed. On narrow screens the four cells stack in that reading order; each value keeps its localized label.

Hero statistic accent values share `clamp(2rem, 3.2vw, 3rem)` (32–48px with a default 16px root), including software duration, Google tenure, speaking count, and commits. Supporting labels and tenure figures use larger type for readability. Employer tenure keeps Google left and supporting experience right; cells allow wrapping where needed on narrow screens.

The combined count reads only `talks` timeline records. Highlights take precedence over legacy Markdown bullets; records without either count as one standalone title. Empty entries are skipped, translations count once, missing highlight tags inherit parent tags, and explicit empty tags remain unclassified. The hero uses the full timeline while the chapter uses filtered records. The chapter displays the exact computed category count without a “+” suffix; its header also displays an exact count of all nonempty engagements regardless of category in both languages. Generic `media` tags alone do not enter the combined count.

The Korean software-experience label (“소프트웨어 경력”) stays on one line without a fixed maximum width. The statistics cell can wrap the label below the duration on narrow screens.

Supporting English employer tenures align to the right with a compact gap between each value and label. The Korean Samsung duration includes its unit (“6년”); Korean supporting tenures retain their right-aligned stacked layout.

Timeline **Save item** keeps the editor open and displays saving, success, or error feedback in its footer. **Close** dismisses the editor. New items retain their generated document ID for subsequent saves, and saved yearly entry IDs are retained so later deletions remove the correct child records. Edits made while a save is pending stay in the draft. No schema or security-rule changes are required.

Public routing uses `app/page.tsx` for Home and `app/careers/page.tsx` for the full Career journey archive, and `app/portfolio/page.tsx` for Portfolio. All three use `PortfolioApp` with an explicit page variant, sharing the header, footer, localization, theme controls, and content fallback. Home retains the profile, statistics, Press, donation mentoring, and contact sections, with an “Explore the journey” link to Careers. The top navigation contains Home / 홈, Careers / 커리어, and Portfolio / 포트폴리오, using Next.js links with the active language query and `aria-current="page"`. Careers starts with its own level-one heading and retains all archive sections, filters, search, group/timeline views, details, and photo dialogs. All three routes are statically exported for direct navigation on Firebase Hosting. Existing keyboard focus, reduced-motion rules, and responsive header behavior apply to all three. The Portfolio route uses the separate projects collection described above.

The Home / Careers / Portfolio menu uses a bordered pill container, larger bold labels, 44px minimum link targets, and a solid high-contrast active-page highlight. Below 768px the menu occupies a full second row, and keyboard focus and reduced-motion support remain available in both themes and languages.

Below the desktop breakpoint, the hero uses a compact profile card (maximum 576px wide): a 128 × 176px portrait beside the current-role text, increasing to 168 × 224px on tablets. The initials fallback uses the same dimensions. Rounded framing, smaller role typography, and tighter hero spacing bring the introduction into view sooner. Offset borders and the accent rail appear only on desktop, which retains the full portrait and role overlay.

Mobile portraits use the slightly larger compact-card dimensions above while preserving room for the role text.

## Public data and session checks

The unlinked /seoz_admin/ static route remains publicly discoverable. Only an authorized session mounts the editor and its listeners. Firebase Auth uses session persistence. Firestore and Storage independently enforce an eight-hour limit from auth_time against server time, so token refresh cannot extend access. The admin UI checks the active ID token on sign-in and refresh, requiring the same email, verification and Google provider as the backend. A changed user or failed token check cannot inherit access. Firestore validates profile and timeline image locations and each top-level outbound link URL. The renderer also filters legacy values. The hosting policy disallows embedded objects and framing, limits base and form destinations to this origin and leaves Firebase popup authentication available. These controls do not replace Firestore or Storage authorization.

## Public analytics

The public app defers the Google tag until opt-in on the two production hostnames. The consent prompt supports English and Korean and respects DNT and GPC. Explicit page views use canonical public paths and referrer origins. The CMS does not mount the tag.

## Visitor dashboard

Only the authorized CMS mounts Visitors. A separate Firebase Google reauthentication requests analytics.readonly on demand. The access token lives in a component ref. Leaving the tab cancels pending requests. Google Analytics checks report access independently. No visitor records or new permissions are added to Firestore or Storage.

Dashboard queries select public page_view events and group views by date, path, session source, device and country. Users and sessions come from a whole-period query. Dates follow the GA4 property timezone. A range input gives keyboard access to daily values. The separate realtime count covers the linked web stream and can be unavailable independently of standard reports.
