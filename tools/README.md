# GramSakhi Sadahalli pilot

The PS 76 project uses a private Sites deployment with the existing map and a database-backed reporting workspace. Sadahalli’s mapped assets are source-linked and field-unverified. The design sandbox has synthetic data.

## Data intake and handoff

| Area | Evidence on file | Next check |
| --- | --- | --- |
| Boundary | Survey of India Karnataka village vector, one valid multipolygon, record 6002, matching Sadahalli 625397, Devanahalli, Bengaluru Rural | Confirm permission for an overlay and cross-check alignment with local revenue records |
| Schools | Government education records link 29210312001 to GHPS Sadahalli in 2022–23. The existing unnamed OSM footprint is outside the Survey of India polygon | Search [UDISE+ Know Your School](https://kys.udiseplus.gov.in/) for the current profile and obtain dated, geolocated campus evidence before identifying a footprint |
| Healthcare | Sadahalli PHC OSM node 7202935873 falls inside the polygon | Ask the responsible health office for a current facility ID, responsible unit, location and service confirmation |
| Roads | OSM ways 779544368 and 36993366 intersect the village; PWD tender reference WORK_INDENT40805 is a separate lead | Obtain the primary tender, road register, chainage and maintenance responsibility per segment |
| Water | Dated OSM snapshot returned no feature for the selected drinking-water and storage tags; JJM village lookup is available | Look up code 625397 and reconcile it with a dated, geolocated inventory from the Panchayat or rural drinking water office |

The [source register](../dist/data/sadahalli-validation.json) records provenance and limitations. The [Survey of India archive](https://surveyofindia.gov.in/documents/KARNATAKA.zip) has SHA-256 `335ed9815a54892474923ab18f81f6e1d9f527c0b617c1ff4c96fc8e4df46c1f`. The files are dated April 2026. The declared source CRS is WGS 84 Lambert Conformal Conic (2SP), as provided in the PRJ. Use GDAL Python bindings to reproduce the intersection checks:

```sh
/usr/bin/python3 tools/check-boundary.py /path/to/KARNATAKA.zip
```

The polygon stays in source custody under the [Survey of India reproduction terms](https://surveyofindia.gov.in/pages/copyright-policy). Re-download the archive when needed and review the hash and CRS before reusing a newer version. Retain the archive and polygon outside the repository and deployment until reuse permission is established.

The focused and broader OSM queries are under `dist/data` and `tools/`. The road extract retains two original, unclipped OSM ways with source links and ODbL attribution. Road counts and missing tags in a dated query are neither an inventory nor a survey. Raw Overpass exports can also be normalized with `node tools/osm-to-geojson.mjs raw.json candidates.geojson`.

## Village explorer

The public-facing layout uses the GramSakhi name and distinguishes published data sources from service ownership. The private site opens the landing page, where visitors choose a village. Map, Assets, and Sources & verification keep geographic context, record details and validation work separate. Existing sample data routes remain available through their original hashes.

The village selector is driven by `dist/villages.js`. It covers Sadahalli, Pujanahalli, Kannamangala, Kempathimmanahalli, Doddappanahalli, Kannamangala Palya, Yerthiganahalli and Uganavadi. The names and codes were checked against the Census directory and the district list, and all eight map points fall inside their matching Survey of India village polygons. Doddappanahalli uses a published cadastral center, which is shown in the pin details. The other points come from OpenStreetMap. All eight villages have source-linked asset records. The authenticated reporting workflow retains the selected village and enforces staff village assignments.

Both layers use the same map center and source-linked pins. The overview control fits every village pin within the map viewport. The point sources and Census codes are in the directory file. The 2D layer uses OpenStreetMap; the aerial layer streams the 2025 [EOxCloudless](https://cloudless.eox.at) Sentinel-2 mosaic under [CC BY-NC-SA 4.0](https://cloudless.eox.at/license-non-commercial). The aerial layer stops at zoom 15 to limit enlargement past the 10 m source resolution. The detailed satellite link opens Google Maps at the current center or selected pin using a Maps URL. Neither layer presents imagery as an asset verification result. The published site does not redistribute the Survey of India polygons.

## Nearby-village asset extract

`dist/data/nearby-village-assets.json` contains a curated set of 37 mapped records and 9 document records for the seven villages beyond Sadahalli. Mapped records preserve OSM IDs, source dates and original road or area geometry. The Survey of India polygon is used locally to check points and footprints, and to test road intersections. An original road way can extend beyond a village. Pond and lake records describe mapped water bodies, with water use and quality unverified.

School register entries and the Kannamangala water works and health sub-centre references display without pins where the source does not establish an exact position. A category without a sourced record remains a coverage gap in this extract.

To regenerate with GDAL Python bindings, fetch an OSM XML map snapshot for the bounding box in the catalogue's `osmSource`, then run:

```sh
/usr/bin/python3 tools/build-nearby-assets.py /path/to/KARNATAKA.zip /path/to/map.osm
```

The importer contains the reviewed source IDs. On a refresh, review changed tags and missing or altered geometry, and adjust the extraction date before publishing. Raw boundary and map snapshots are kept outside the deployable source tree.

## Reporting and access

- The site gate is restricted to approved accounts. Sites supplies signed-in identity, the Worker enforces application roles and D1 stores tickets and event history. The owner signs in with the email set in the Sites secret `GRAMSAKHI_ADMIN_EMAIL`.
- Team onboarding requires the owner's approved Site access grant first. Each admitted team member signs in and shares the workflow ID shown in the reporting workspace. The administrator assigns Reporter, Reporting assistant, Case handler or Independent verifier. Setting Reporter revokes the staff role.
- Reporters and assistants can retrieve tickets submitted under their account. For an assisted report, read the text back, record consent and share the reference. An assistant can relay updates to a resident without an account. The form does not collect resident contact details or raw audio.
- Case handlers acknowledge receipt for GramSakhi and record resolution evidence. An independent verifier reviews that evidence and closes or reopens the ticket. The submitter and anyone who acknowledged or recorded a resolution for that ticket cannot verify it. Role changes and ticket transitions have server-side event records.
- Voice input uses browser speech recognition where supported, including a Kannada locale. The user reviews the resulting text before submission. The reporting form and ticket workflow have English and Kannada interfaces.
- Before external intake, establish the operating team's access, evidence standards, retention rules, and authorized routing and escalation contacts. The current workflow records action inside the academic project and sends no reports to authorities.

## Build and verify

```sh
node tools/check-sadahalli.mjs
node tools/check-reporting.mjs
node tools/build-site.mjs
```

The existing frontend lives directly in `dist/`. The build stages it under `dist/client/` and the Worker under `dist/server/`. Sites provisions D1 from `.openai/hosting.json` and applies SQL in `drizzle/` on deployment. Add a new migration for later schema changes. The reporting check exercises real SQLite with an in-memory adapter for D1's statement interface and adds no hosted data.

## GeoSnap and terrain

The terrain viewer reads the bundled elevation grid on demand. Reproduce it with GDAL and `python tools/build-terrain.py dist/data/terrain.json`. The grid includes source-tile hashes, sampling bounds and attribution. The boundary matcher separately fetches eight fixed Census identifiers from KGIS and runs its containment and uncertainty checks on the device. It retains the chosen village until the reporter accepts a suggestion.

GeoSnap re-encodes photographs to bounded JPEGs and removes embedded metadata. GPS or EXIF fields displayed to the reporter are stored alongside the ticket. SQL migration 0002 stages the evidence with its ticket event atomically. The Worker transfers the bytes to private R2 and clears the staging copy after acknowledgement. Staff and the reporter access images through the authenticated ticket endpoint. Database-only tests exercise the staging path and an in-memory R2 adapter exercises the object path. Never put a public R2 URL in a passport.

An offline queue is opt-in per signed-in account and village. It works from an already-open reporting page. Reopening the village online or reconnecting retries the original ticket ID. Reporters can delete their local queue entry. A resolution claim remains pending until an independent role reviews it. Verified registration proposals appear on the permitted map only after the verifier explicitly accepts them for mapping. A dispute reopens the case.

Run `node tools/check-reporting.mjs`, `node tools/check-media.mjs`, `node tools/check-terrain.cjs`, `node tools/check-map-gestures.mjs` and `node tools/check-sadahalli.mjs`. Use `node tools/build-site.mjs` before packaging. Desktop and 390px browser checks covered permission failures, camera and GPS fixtures, gallery review, Kannada labels, offline recovery, ticket history, map navigation and QR links. Hardware capture and field accuracy require an actual phone.
