# GramSakhi

**Every Village. Every Asset.**

GramSakhi helps residents and field teams find village infrastructure, report a problem and follow the evidence through to an independently checked repair. The private pilot covers eight villages in Devanahalli taluk, Karnataka. A mapped road establishes where a road is recorded. A dated field inspection establishes what a verifier observed there.

## Using GramSakhi

| Destination | What you can do |
| --- | --- |
| Home and Explore | Choose a village, switch map layers, filter infrastructure categories and open asset passports with coordinates and source references. |
| Report and GeoSnap | Describe an issue, suggest an unmapped asset or correct a record. Attach a camera or gallery photo, review its location and submit for tracking. |
| Track | Follow acknowledgements, repair claims, independent inspections, disputes and reopened cases. Assisted reports can use a private tracking code. |
| Ask GramSakhi | Ask questions in English or Kannada. Village queries use recent reports visible to the signed-in account. Guided replies and optional AI modes have different capabilities. |
| Insights | Inspect available inventory and verification coverage with the selected village in context. Missing records are gaps in the catalogue. |

The pilot covers Sadahalli, Pujanahalli, Kannamangala, Kempathimmanahalli, Doddappanahalli, Kannamangala Palya, Yerthiganahalli and Uganavadi. Each source has its own coverage and observation date. Government records are credited individually. GramSakhi is independent and does not dispatch complaints to government departments.

## Run locally

Use Node.js 24 for the build and checks. The tracked browser modules and vendored libraries work without an npm install. From the repository root, run:

```sh
node tools/build-site.mjs
python3 -m http.server 8000 --directory dist/client
```

Open <http://localhost:8000/> for the frontend. The static server serves the map pages and browser assets. Authenticated reporting, private evidence and hosted AI require the Worker and its runtime bindings. Use the reporting checks below to exercise the backend locally against a temporary SQLite database.

## Architecture

| Path | Responsibility |
| --- | --- |
| [dist/](dist/) | Editable HTML, CSS and JavaScript for the map, reports, tracking, terrain and chat. Edit these files directly. |
| [dist/data/](dist/data/) | Dated asset extracts, source and validation registers, and sampled elevation data. |
| [dist/vendor/](dist/vendor/) | Vendored browser dependencies and accompanying notices. |
| [worker/index.mjs](worker/index.mjs) | Authenticated API, village-scoped roles, workflow transitions, private evidence and optional hosted chat. |
| [drizzle/](drizzle/) | Ordered SQL migrations for the D1 database. Add a migration when changing persisted records. |
| [tools/](tools/) | Build, regression checks and geographic data preparation. |
| [.openai/hosting.json](.openai/hosting.json) | Existing private Sites deployment configuration. |

The build stages browser assets in `dist/client/` and the Cloudflare Worker in `dist/server/`. Both are generated directories.

## Runtime configuration and access

| Binding or secret | Purpose |
| --- | --- |
| `DB` | Cloudflare D1 database for reports, roles, evidence metadata and audit history. |
| `EVIDENCE` | Private Cloudflare R2 bucket for uploaded photographs. |
| `GRAMSAKHI_ADMIN_EMAIL` | Server-side email setting used to recognise the administrator behind the Sites sign-in gate. |
| `OPENAI_API_KEY` | Optional server-side secret for opt-in hosted text chat. |

The Worker trusts identity supplied by the hosting gateway. An independent deployment needs a trusted authentication layer before exposing its API. Provision credentials through the host's secret settings. Production records, account credentials and private evidence belong outside Git.

A handler can acknowledge a ticket and submit a completion claim. A different authorised verifier records the inspection time and result before closure. Residents can dispute a resolution. GeoSnap coordinates, photographs and AI suggestions alone do not verify a repair.

## AI, accessibility and offline behaviour

Ask GramSakhi can answer supported queries using app records and bilingual guided replies. Compatible browsers can run a local language model. When a hosted API key is configured, users can opt in to share their last five questions and selected village with OpenAI. Photo analysis uses a separate browser capability and requires a compatible image model. Device support also affects voice input, camera access and GPS accuracy.

The opted-in offline queue supports capture from an already-open reporting page and retries on reconnection. Test camera, GPS and Kannada voice input on physical devices before relying on them in the field.

## Verification

```sh
node tools/check-sadahalli.mjs
node tools/check-map-gestures.mjs
node tools/check-terrain.cjs
node tools/check-media.mjs
node tools/check-reporting.mjs
node tools/build-site.mjs
```

The reporting suite covers permissions, village scope, duplicate submissions, evidence access, independent closure and reopening. The geographic checks validate recorded data relationships. Physical condition still requires fieldwork.

## Data sources and reuse

Asset records retain source identifiers and provenance. Keep the OpenStreetMap attribution, imagery credits and third-party licence notices with the material they cover. Some official boundaries are checked locally under source-specific reuse terms. The underlying restricted archives are outside this repository.

See the [data preparation and verification notes](tools/README.md) and [Sadahalli validation register](dist/data/sadahalli-validation.json) for evidence, reproducibility steps and outstanding field checks.
