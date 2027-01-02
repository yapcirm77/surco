# Surco — Crop planner

**Read this guide in English. [Leer en español](README.md).**


**Surco** is an installable web app (PWA) in Spanish and English for planning a garden or a small vegetable farm. It brings together plots and beds, fruit trees, structures, field map, crop and fruit-tree catalogue, plantings and successions, tasks and workload, nurseries and seeds, harvests, Huerto Mercadillo sales, costs and profitability, reports and season analytics, weather, notebook, supplies, irrigation and drip hydraulic design, crop health and purchasing. It works offline, stores data on the device and can sync it securely with **Surco Cloud** or optional WebDAV.

**Status:** actively evolving project. Released version: **Surco 1.20.0**.

**Latest update (January 2027):**
- **Fruit-tree history, notes and crop health (1.20.0):** each fruit tree has **View history**, with its tasks, harvests, irrigations, notes and photos, and Pests and diseases observations, filters by year and type, totals, editing and CSV export. **Notebook** and **Pests and diseases** let you choose an optional fruit tree: notes and photos appear as “Fruit tree: …” and observations appear in the fruit tree's plot as “Fruit tree · …”, with their plot and without a bed. Deleting a fruit tree or its plot keeps the notes and observations without the link. Crop yield and the bed water balance do not change. The unit suite rises to 195 tests and browser regressions to 15.
- **Fruit-tree tasks, harvests and irrigation (1.19.0):** each recorded fruit tree has quick links to record a harvest, add a task or log an irrigation. Manual tasks can be linked to a fruit tree and appear in Tasks and on the calendar as “Fruit tree: …”; repeating tasks keep the link. Fruit-tree harvests are stored in their own collection with date, kilograms, quality and notes, and are summarised by year in the Fruit trees section, separately from vegetable yields. Fruit-tree irrigations appear in Irrigation with their plot and fruit tree, without a bed, and are not added to the bed water balance. Deleting a fruit tree removes its harvests and irrigations, and its tasks remain without the fruit-tree link. The unit suite rises to 190 tests and browser regressions to 14.
- **Fruit-tree catalogue and guides (1.18.0):** the Catalogue now separates **Vegetables** and **Fruit trees** into two tabs. The **Fruit trees** tab brings together 11 agronomic guides covering climate, pollination, soil, irrigation, pruning, feeding, harvest, pests and varieties; they open from the catalogue, from each recorded fruit tree and from the Fruit trees layer of the map. The guides are available in Spanish and English and do not change any crop or fruit-tree data. The unit suite rises to 181 tests and browser regressions to 13.
- **Fruit trees (1.17.0):** new **Fruit trees** section under Garden to store a tree or a group of similar trees within a plot, with species, variety, number of trees, spacing, year and notes. The map adds the **Fruit trees** layer, which shows only the fruit trees of each plot, without beds or vegetables. Fruit trees do not take part in the crop plan, rotations or bed area. The unit suite stood at 179 tests and browser regressions at 12.
- **Per-plot water summary (1.16.1):** in Irrigation → Hydraulic design, each plot header adds the estimated daily demand and total flow of beds with active crops. If some data is missing, it shows the available sum and how many active beds have it. The unit suite rises to 175 tests.
- **Guided observation in Pests and diseases (1.16.0):** the section adds “Learn to look”, a form with crop or planting, signs, affected part, up to three photos, optional name, “Observing” status and next review, plus a first indicative aphid guide. Observations appear as cards with a photo or crop icon, and existing observations remain valid. The unit suite rises to 174 tests and browser regressions to 11.
- **Crops ordered by cycle in Rotations (1.15.9):** within each season, a bed's crops are ordered by the actual start of their cycle (sowing or planting; transplant for crops grown from seed), with sowing date and identifier as tie-breakers. Plantings created later no longer interleave with an earlier block. No data or rotation warning changes. The unit suite rises to 171 tests and browser regressions to 10.
- **Revenue without double-counting harvests and sales (1.15.8):** if a crop has imported Huerto Mercadillo sales in the season, the report uses the actual sales amount and does not add the estimated value of its harvests; if there are no sales, it keeps the harvest value. Assigned sales are split across the beds with harvests of that crop. Harvested kilograms remain the physical production and sold kilograms are not added to them. The unit suite rises to 170 tests and browser regressions to 9.
- **Rotation by real cycles (1.15.7):** the repeated-family notice compares the real cycles in the same bed (start in the bed and harvest end), not the assigned season. Only a prior cycle that has already ended counts; copies of one sowing in two seasons and overlapping crops do not warn, and a real repetition within the same season is detected. The notice shows the previous crop and the start date. The unit suite stood at 169 tests and browser regressions at 8.
- **Harvest season by date year (1.15.6):** each harvest belongs to the season of the year of its harvest date, not to its planting's season. A 2027-season planting harvested on 31 December 2026 appears in the 2026 season. The Harvests view has a filter by year (current year by default, active season and years with harvests), switches to the record's year after saving and the CSV, report, comparison and harvest-work valuation follow the same rule. The planting's season does not change. The unit suite stood at 166 tests and browser regressions at 7.
- **Variable Kc across plantings (1.15.5):** if a crop has several active plantings with different Kc values, the table shows “Variable Kc · minimum–maximum” instead of omitting Kc. The need is still calculated with each planting's and stage's Kc. The unit suite stood at 165 tests and browser regressions at 6.
- **Single map order (1.15.4):** Plots and beds, Map Cards, Map Beds, Map Irrigation and Irrigation → Hydraulic design use the physical order of plots on the map, the same order changed by dragging plots in Beds. Differences between Cards and Beds and the alphabetical hydraulic design order are removed. No design, irrigation or data changes. Browser regressions remain at 6.
- **Hydraulic design order (1.15.3):** Irrigation → Hydraulic design and the Map's Irrigation mode use the same plot order as Plots and beds and the Map cards. They no longer sort plots alphabetically or move designed plots first, and each bed stays under its plot. No design, irrigation or data changes. Browser regressions rise to 6.
- **Hydrawise zones → plots (1.15.2):** each Hydrawise zone is assigned to its plot in Surco, not to a bed. The imported irrigation is recorded for the whole plot and the balance treats it as a full recharge of all its beds; it is excluded from the over-irrigation warning. Zone flow is optional: with flow, litres use the default drip efficiency of 90%; without flow, the record stays at 0 L. Old bed mappings are converted to that bed's plot. The unit suite remains at 165 tests.
- **Hydrawise controller (1.15.1):** if the account has several controllers, Surco asks which one to use instead of selecting the first. Settings → Hydrawise lets you switch controller without re-entering the API key. Switching reloads the zones, clears the previous mapping and resets the controller's state and events in the bridge; irrigations already imported are kept. The unit suite remains at 165 tests.
- **Hydrawise by zone (1.15.0; plot mapping since 1.15.2):** Settings → Hydrawise connects to the `surco-hydrawise` Worker on Cloudflare. The bridge stores the API key, checks the controller every minute and detects the start and end of each zone. Surco loads the zones, maps zone → plot, shows status and next irrigation, and imports each duration as a plot irrigation marked as Hydrawise without duplicates. The API key is not stored in Surco. If the bridge is not running, that irrigation is not captured. Surco does not start or change the controller. The unit suite now totals 165 tests.
- **Over-irrigation warning (1.14.2):** Irrigation → Hydraulic design compares the litres applied by recorded partial irrigations since the first one with estimated demand for the same period plus the reserve deficit at the start. If they exceed it by more than 25 %, it shows a possible excess warning with the litres applied, demand, water needed and days considered, and recommends reviewing the time, flow or open lines. It does not apply to whole-plot irrigations or irrigations without litres or known flow. The unit suite now totals 163 tests.
- **Partial recharges and theoretical cycle (1.14.1):** Irrigation → Hydraulic design simulates the last 14 days day by day from a full reserve. A bed irrigation subtracts recorded litres or, if only minutes are available, minutes / 60 × total flow × efficiency; whole-plot irrigations and bed irrigations without litres or known flow are treated as a full recharge and warned about. In mixed beds the shallowest roots and the lowest depletion are used; depletion is edited per crop and the bed value becomes the default. The balance, dose and time use the whole bed area, with a warning if only part is planted. “Indicative frequency” becomes “Theoretical reserve cycle”, with the daily reference “If you irrigate daily, reference: X L/day · Y min/day” and a warning if the cycle exceeds 7 days with roots of 25 cm or less. It creates no tasks or irrigation records.
- **Soil water reserve and next irrigation (1.14.0):** Irrigation → Hydraulic design adds a soil water balance: total and usable reserve from texture, root depth and allowed depletion; it uses the last 14 days from Open-Meteo, the forecast and recorded irrigations. It shows depletion, indicative frequency, next irrigation, dose in mm and litres, and time, with warnings for recent data, old irrigation, insufficient forecast and manual profile. It creates no tasks or irrigation records.
- **Daily need with ET0 and rain (1.13.0):** Irrigation → Hydraulic design uses forecast ET0 and rain from Open-Meteo. Need is ET0 × Kc × local adjustment − effective rain; Kc is edited by stage in the crop form and rain use in the drip design. Without ET0 or Kc the manual profile in mm/day is used. The panel shows ET0, forecast and effective rain, Kc and manual fallback warnings, and Climate shows the ET0 column.
- **iPad keyboard (1.12.1):** forms move above the keyboard and the active field stays visible; on iPhone the bottom sheet is kept. The 1.12.0 water-need calculation does not change.
- **Daily irrigation need (1.12.0):** Irrigation → Hydraulic design estimates each crop's daily water and the bed's irrigation time from crop stage, occupied area, flow, efficiency and a local adjustment. In mixed beds it allocates area among crops sharing rows and shows joint time for the most demanding crop. Needs are edited in the crop form.
- **Documentation revision 1.11.7:** the User Manual now has a dedicated Irrigation chapter (chapter 14) covering hydraulic design, the irrigation map and records; the following chapters are renumbered up to 18. Covers, headers and all four PDFs are updated; the page numbers in the English contents are also corrected. There are no functional changes.
- **Documentation revision 1.11.6:** the “What's new in this update” callout in the Spanish and English manuals is updated with the features of the 1.11 line, the chapter and section counts are corrected, and all four PDFs are rebuilt. There are no functional changes from 1.11.5.
- **Free segment with metres only (1.11.5):** the Plan bar shows only the free metres, for example “12 m”; the footer and tooltip keep “Libre 12 m de línea”. Horizontal padding of the free segment is reduced so it fits even in narrow bars.
- **Legible free segment (1.11.4):** in Plan view, the free gap of a narrow bar shows a compact label such as “Libre 12 m” and keeps “Libre 12 m de línea” in the footer and tooltip. Text is clamped to two lines to avoid clipping; occupancy and measurements do not change.
- **Mixed bed by rows (1.11.3):** with **Bed rows** set, occupancy adds the intercropped lengths per row and caps each row at the bed length; without rows it keeps the longest-planting calculation. The bed and planting details show rows and occupied lines. Example: 3 rows of 12 m with Broccoli and Cauliflower at 6 m each on rows 2-3 give 24 of 36 row-m (67 %) and leave row 1 free.
- **Map · Plan (1.11.2):** plot cards with many beds reflow vertically without overlapping and the board grows with them; the view now fits to a readable width. The bed details list all plantings in the season, mark those not active on the reference date and let you open them; occupancy and plan rows still use only the plantings active on that date. Includes a browser regression test with 9 plots and 4 beds per plot on desktop and iPad.
- **Revision 1.11.1 (documentation):** corrected the QROP comparison in the technical documentation —its Spanish translation in 0.4.6, platform, maintenance status and differentiating features—, updated PDF covers and version references, and rebuilt all four PDFs. There are no functional changes from 1.11.0.
- **Irrigation · Drip hydraulic design:** the Irrigation section now separates **Records** and **Hydraulic design**. For each bed you define one or more drip lines with emitter spacing (0.1–2000 cm) and optional flow per emitter (up to 1000 L/h). Surco derives emitters per line (length in cm ÷ spacing, rounded down), flow per line, total emitters and estimated flow, and draws a proportional bed diagram with colours by spacing. Example: on an 8 m bed, three lines at 33 cm and one at 50 cm, at 2 L/h per emitter, give 88 emitters and 176 L/h. The design is stored on the bed itself, does not create irrigation records and is kept in backups, exports and sync. The **Map** adds a **Riego** (Irrigation) mode with designed plots first, legend, totals and a print button; printing spreads beds over several pages without cutting diagrams. Existing data remains valid and needs no manual migration.
- **Surco Cloud:** encrypted device sync with a code and passphrase, with no server setup required; entity-level merge, optimistic revision and SJCL fallback when WebCrypto is unavailable.
- **Huerto Mercadillo sales:** local connection in the same browser, clipboard handoff on iPad when the apps are isolated, sale deduplication by `sourceId` and sync of that status across devices.
- **Map:** Plan, Cards, Real and Beds views aligned with Layers and filters, zoom and agronomic layers; Map is in the fixed bottom bar on tablets. The Cards and Plan board was widened to three plot columns, with more vertical spacing to prevent overlap and automatic migration of the old layout. The Beds view also uses three columns, follows the Cards reading order and lets you reorder plots by dragging their handle or with the keyboard arrows and move a bed to another plot by dragging the handle on its header.
- **Planning:** linked automatic successions, weekly workload with a four-week forecast, real structures, multi-season comparison and planned versus actual. The crop timeline shows nursery, growth and harvest phases as full, clearly differentiated bands on desktop and iPad, with a solid green fill and a left border in the crop colour, without `color-mix()` or other modern colour functions that Safari on iPad may invalidate. The stylesheet uses a versioned URL so iPad immediately drops an older cached copy.
- **Management:** supplies and stock, irrigation, pests and diseases, purchase planning and a notebook whose notes and photos link to plantings, beds and tasks.
- **Catalog:** all 62 crop icons have been renewed with more detailed, product-specific original vector illustrations, and the screenshots, manuals and documentation have been updated.
- **Community:** the suggestions and bugs inbox is available at [huertomercadillo.es/soporte](https://huertomercadillo.es/soporte/) and from **Settings → About**. It lets you send reports without an account, attach a screenshot and check their status with a tracking code.
- **Harvests:** each harvest stores the bed where it was collected and is grouped by the year of its harvest date, not by its planting's season. Moving a planting to another bed no longer shifts or deletes the source bed's history; new harvests use the current bed and older records can be corrected in the edit form. When adding a new harvest you can tick **several beds**: the total quantity is split between them (amounts can be edited per bed) and one historical record is saved per bed, linked by `harvestGroupId`, without double-counting kilograms, minutes or income in reports.
- **Access:** local read-only mode for shared devices.
- **Documentation:** Spanish and English manuals updated with current-interface screenshots.

It is inspired by the philosophy of **QROP** and **Brinjel**, free tools created by and for horticulturists, but it is an independent and original development.

![Season summary](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-dashboard.png)

## What's included

- **Season summary**: planned surface area, crops, pending tasks, upcoming harvests, distribution by family and rotation alerts.
- **Guided start**: first welcome with explicit choice between example data or empty orchard; three-step assistant with name of the garden, first plot/bed and first planting.
- **Plots and beds**: plots with color and notes; beds with length, width and calculated area; real polytunnel and greenhouse structures with create, edit, delete and notes; bed associations, grouping by location and plan filters by structure or outdoors; batch creation of equal beds, quick copy and list grouped by location.
- **Field map**: visual board with plots placed by position; drag plots from the handle, move plantings between beds, edit or delete a plot from its header and create plots or plantings from the map itself. Includes automatic grid reorganization, zoom, pan, fit to screen, Ctrl + wheel, touch pinch, keyboard shortcuts and a view remembered on the device. The **Plan** mode draws beds to scale, with one section per planting, free gaps, an over-capacity warning and configurable horizontal or vertical orientation. The side inspector (bottom sheet on narrow screens) shows occupancy and allows adding plantings to a bed, editing, moving beds or plantings, duplicating, viewing tasks and undoing moves. For intercropped beds, the **Mixed bed** option keeps the real length and calculates occupancy from the longest planting instead of adding all of them. The **Layers & filters** panel hides plantings, covers or empty beds and filters by family, crop, status and plot; preferences are remembered. **Print map** produces an A4 landscape sheet with header, legend and footer. The **agronomic layer** shows per-bed notices for rotation, pending tasks, next harvest and recorded harvests; “Only what needs attention” gathers beds with rotation conflicts, overdue or upcoming tasks, or an active or imminent harvest. Occupancy is calculated on a reference date (next harvest by default) and can account for bed rows: total bed rows × length × rows of each planting. **Real mode** shows an undistorted aerial photo or plan with an adjustable background (drag, scale, rotate), opacity, metre scale, north, and polygonal plot outlines with labels. The **Beds** view draws each plot as translucent brown garden beds with numbered rows and icons of the crops active on the date; the planting form includes **Occupied rows** to choose arbitrary rows (for example 1,4) and the view can also be printed. In a **Mixed bed**, each row alternates the active crops assigned to that row. The grid fills the whole map frame and remains fixed when plots are moved; zoom and pan are preserved across rotation and reopening on iPad, storing the new frame size without enlarging the image. On tablets Settings switches to one column and fields avoid Safari automatic zoom.
- **Editable catalog**: 60 example crops with their own illustrated icons, botanical family, nursery days, days until harvest, harvest duration, planting frame, estimated yield, indicative sale price and seed data (seeds per gram, seeds per hole, reserve, cells per tray and nursery loss); 21 varieties. When you update the app, it automatically incorporates new crops and varieties without overwriting the edited ones. It includes 5 example associations with comments and the farmer can add his own.
- **Fruit-tree catalogue**: **Fruit trees** tab with search by species, family or variety and 11 indicative agronomic guides covering climate, pollination, soil, irrigation, pruning, feeding, harvest, pests and varieties. Each guide opens from the catalogue, from the **View guide** link on each fruit tree and from the information button on its chip in the Fruit trees map layer. Hand-written species are flagged as having no guide yet.
- **Crop plan**:
  - annual schedule with nursery, growth and harvest bars;
  - list view in table (desktop) and cards (mobile);
  - automatically calculated dates;
  - type of start by sowing: direct sowing, home-grown seedling or purchased seedling;
  - the length of the sowing is adjusted to the length of the bed chosen when creating or duplicating a sowing;
  - estimated plants, area and yield;
  - duplicate, edit and delete plantings;
  - batch selection and editing: move to bed, change season, move dates and delete;
- duplicate several selected plantings and reorder the plan by dragging one planting or a selected block;
- create automatic planting successions with interval, repetitions, i/N badges, chain extension, an × button to remove a planting and automatic cleanup of orphaned successions;
  - export CSV of the plan, print or save to PDF and duplicate the entire season;
  - search and filter by plot.
- **Seeds and seedlings**: lists generated from the season's sowing:
  - seeds to buy, with grams and number of seeds;
  - seedlings to be produced in a nursery, with plants to be started and the necessary trays;
  - seedlings to buy, for planting purchased seedlings;
  - stock of seeds per lot, with grams or seeds, supplier and expiration date; stock is discounted from purchase;
  - real nurseries with trays, cells, seeds sown, born, transplanted and planned transplant;
  - search by crop, variety or family and **Print / PDF** button.
- **Harvests**: record of what was collected by sowing:
  - date, quantity, unit, sale price, quality, working time and notes;
  - summary of kilos, total time and harvests by crop;
  - comparison of the actual yield with the estimated yield of each sowing;
  - filter by active season or full history, search, edit, delete, **Export CSV** and **Print / PDF**.
- **Huerto Mercadillo sales**: local connection with Huerto Mercadillo on the same device (simplified and normal invoices, products, updates and removal of cancelled sales) plus JSON backup import; on iPad, when both apps are installed separately, the button copies sales for pasting into Surco. Includes product-to-crop and variety assignment, summaries by invoice, product, crop, month and payment method, deduplication by `sourceId`, use of actual sales revenue in the season report (without adding the harvest value of the same crop when sales exist) and persistent connected status after pasting.
- **Notebook**:
  - dated notes with title, text, optional link to a planting, bed and task, and an optional photo;
  - automatic photo compression and expanded viewer;
  - search by title, text, planting, bed, task or date and filter by notes with or without photo;
  - editing and deletion; Notes from a deleted planting are preserved as historical notes;
   - photos are saved in IndexedDB and JSON copies include the notes and photos;
- notes and photos can be linked to a planting, bed and task, and searched by those names.
- **Labour and costs**:
  - tasks with date, description, optional link to a sowing, minutes and own hourly rate;
  - expenses with category, description, amount and optional link to a planting;
  - automatic valuation of the time recorded in harvests with the general Adjustment rate;
  - summary of hours, labour, other costs, total cost and cost per kilo when kilos are registered;
  - grouping by crop and by category; expenses without planting are shown as general;
  - CSV export of the detail and harvest work, and **Print / PDF**;
  - income, gross margin and profitability by crop and field;
  - the labour and costs of an eliminated sowing are kept as historical.
- **Season report**: performance graphs, cost per crop, monthly evolution of harvests and completed tasks; plan tables, harvests, costs, notes and profitability; single print or PDF with all the season data.
- **Monthly evolution charts**: harvested yield, sales, costs and planned versus completed tasks, with tooltips and season switching.
- **Advanced analytics**: season comparison of yield, revenue, costs, margin and tasks; planned versus actual yield, revenue, tasks and hours, with completion percentage and separate CSV exports.
- **Surco Cloud**: built-in synchronisation with a code and encryption passphrase, no WebDAV required; the Cloudflare Worker stores only an AES-GCM block and revision, and Surco merges per entity with manual or automatic sync.
- **Local access and collaboration**: read-only mode to prevent accidental changes on shared devices, with visible notice while reading, exporting and printing remain available; stored only on this device.
- **Supplies and stock**: fertilisers, plant protection products, substrates and other materials with stock, minimum stock, cost, supplier, expiry, alerts and filters.
- **Irrigation**: log by date, plot, bed and method, with duration, litres, averages, search, filters and consumption insights. The **Hydraulic design** tab lets you configure drip lines per bed (spacing and flow), preview estimated emitters and flow, inspect the per-line detail and see the design in the Map's **Irrigation** mode and its printout. The design is independent of the log: it creates no irrigation records automatically. It is a layout and emitter-estimate tool, not a hydraulic calculation of pressure or head loss. The **estimated daily water need** block adds daily water per crop and irrigation time from an editable profile, efficiency and a local adjustment; in mixed beds it allocates area by rows and shows joint time for the most demanding crop. Each plot header adds the daily demand and flow of beds with active crops, flagging missing data.
- **Pests and diseases**: observations of pests, diseases, weeds and beneficial fauna as cards, with help for learning to look, a guided form, up to three photos, optional name, extent-based severity, Observing status, next review, follow-up, filters and an indicative aphid guide.
- **Purchase planning**: seed, seedling, supply and material list with quantity, supplier, price, priority, status, budget and automatic low-stock suggestions.
- **Monthly calendar** with nurseries, sowings, transplants, plantings, harvests and tasks; filters by plot and type; detail by pressing a day.
- **Local climate**:
  - profile with Open-Meteo or with dates entered by hand;
  - historical calculation of the last and first frost, with probable and certain dates;
  - seven-day forecast with minimum, maximum, rain and wind;
  - warnings of frost, intense heat and heavy rain;
  - indicative windows for nurseries, transplants, direct sowing and autumn for seasonal crops;
  - notice in the sowing form and in the calendar, without automatically blocking or changing dates.
- **Rotations**: history of the last four seasons per field, with each season's crops ordered by the actual start of their cycle, and warnings when a family is repeated before the configured deadline.
- **Soil and agronomy**: rest or green manure per bed, 5 example associations with comment and folding list to avoid lengthening the page, sun exposure of the bed and crop needs; Surco warns when planning a sowing and the farmer can add his own associations.
- **Tasks**:
  - automatically generated from each sowing: nursery or direct sowing, transplant, planting (if the seedling is purchased), start and end of harvest;
  - itinerary tasks generated with dates related to the milestones of each sowing;
  - independent manual tasks;
  - grouped list view (overdue, today, next 7 days, later, completed) and weekly view;
  - daily, weekly, biweekly or monthly repetition, with optional deadline;
  - postpone a day or a week, visible completion dates and filters for today, behind and next 7 days;
  - export of pending tasks to `.ics` for the mobile calendar;
- **Weekly workload**: team of people with weekly capacity, estimated hours per task, editable default hours, automatic four-week forecast, planned-versus-actual hours comparison, daily and weekly totals per person, overload warning and drag-and-drop tasks between days.
  - editing and deleting manual tasks.
- **Custom itineraries and tasks**:
  - task templates with a planting milestone and a shift of days before or after;
  - available milestones: sowing in the nursery, moving to the bed, start and end of harvest;
  - application to one or more crops of the active season;
  - dates are automatically recalculated if the sowing or itinerary changes;
  - creation, editing, duplication and deletion of itineraries and tasks;
  - generated tasks appear in Tasks, on the calendar and in the summary.
- **Settings**: farm name, rotation years, hourly rate and language; app installation, JSON backup export/import, automatic local backups with restore, persistent storage, **Surco Cloud** with code and passphrase, optional WebDAV, example-data restore, plan clearing and **Permissions on this device** with local read-only mode.
- **PWA**: manifest, icons, service worker, installation from the browser, offline use, **Update app** button and shortcuts to Plan, Tasks, Sales, Harvests and Weather.
- **Responsive**: desktop with sidebar; tablets and mobile with drop-down menu, fixed six-access bottom bar —Home, Plan, Calendar, Tasks, Map and More—, forms on the bottom sheet, safe areas and larger touch controls.
- **Accessibility and keyboard**: visible focus, stuck focus dialogue, motion reduction, help with `?` and shortcuts `Alt+1`–`Alt+6`, `Alt+N` and `Alt+T`.
- **Local-first control**: there are no accounts and no mandatory server; data lives in the browser. **Surco Cloud** is optional and stores only an AES-GCM encrypted block plus its revision; WebDAV remains available as an alternative. Several people can share the same cloud or URL and passphrase; merging is per entity and deletions propagate. Weather only uses Open-Meteo when the user searches for a place or refreshes the forecast. The local Huerto Mercadillo connection never leaves the browser.
- **License**: MIT. The full text is at [`LICENSE`](LICENSE).

| Crop plan (desktop) | Crop plan (mobile) |
| --- | --- |
| ![Plan Schedule](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-plan-timeline.png) | ![Mobile plan](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/mobile-plan.png) |

| Batch editing | Duplicate season |
| --- | --- |
| ![Batch Edit](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-plan-batch.png) | ![Duplicate season](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-duplicate-season.png) |

| Welcome | Startup Wizard |
| --- | --- |
| ![Surco Welcome](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-onboarding.png) | ![Surco Startup Wizard](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-onboarding-step.png) |

| Season report | Report graphics |
| --- | --- |
| ![Season Report](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-report.png) | ![Report Charts](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-report-charts.png) |

| Rest and green fertilisers | Crop associations |
| --- | --- |
| ![Rest and green fertilisers](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-soil.png) | ![Crop associations](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-associations.png) |

| Sunshine on the map | Keyboard Help |
| --- | --- |
| ![Sunshine on the map](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-map.png) | ![Keyboard Help](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-keyboard-help.png) |

| Seeds and seedlings (desktop) | Seeds and seedlings (mobile) |
| --- | --- |
| ![Seeds and seedlings](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-seeds.png) | ![Seeds and seedlings on mobile](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/mobile-seeds.png) |

| Royal nursery and stock | Seeds to buy |
| --- | --- |
| ![Recorded nursery and stock](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-seeds-stock.png) | ![Seeds to buy](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-seeds-lists.png) |

| Tasks (desktop) | Tasks (mobile) |
| --- | --- |
| ![Tasks](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-tasks.png) | ![Mobile Tasks](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/mobile-tasks.png) |

| Copies and synchronization | Settings (mobile) |
| --- | --- |
| ![Copy and sync](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-settings-cloud.png) | ![Mobile settings](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/mobile-settings.png) |

| Itineraries (desktop) | Itineraries (mobile) |
| --- | --- |
| ![Itineraries](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-itineraries.png) | ![Mobile Itineraries](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/mobile-itineraries.png) |

| Notebook (desktop) | Notebook (mobile) |
| --- | --- |
| ![Notebook](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-notebook.png) | ![Notebook on mobile](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/mobile-notebook.png) |

| Field Map (Desktop) | Field Map (Mobile) |
| --- | --- |
| ![Field Map](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-map.png) | ![Field map on mobile](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/mobile-map.png) |

| Labour and costs (desktop) | Labour and costs (mobile) |
| --- | --- |
| ![Labour and costs](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/desktop-costs.png) | ![Labour and mobile costs](https://huertomercadillo.es/agricultores/surco/docs/pdf-src/captures/mobile-costs.png) |

## PDF Documentation

- [**Technical documentation (English)**](docs/Surco-Technical-Documentation-EN.pdf): what Surco is for, models from which it is inspired, functionalities, architecture, data model, quality, limitations and references.
- [**User Manual (English)**](docs/Surco-User-Manual-EN.pdf): practical step-by-step guide, from the welcome and start wizard to sowing, the field map, irrigation, drip hydraulic design and daily water-need estimates, seeds and seedlings with recorded nursery and stock, repeatable tasks, itineraries, harvests, labour and costs, profitability, season report, local climate, soil agronomy, batch editing, exports, season duplication, automatic copies, WebDAV synchronization, notebook with photos in IndexedDB and keyboard shortcuts.
- [**Inventory and translation plan into English**](docs/i18n/PLAN-TRADUCCION-EN.md): count of the interface, catalog and documentation texts, and proposed phases to add English.
- [**Comparison with Excel rotations**](docs/COMPARACION-ROTACION-EXCEL.md): contrast of the files, frames, families, nurseries, green fertilisers and associations of the Rincón book with the Surco catalog.

PDFs include cover, index with page numbers, bookmarks and numbering, and are updated to version 1.20.0. The HTML/CSS sources used to generate them are in `docs/pdf-src/`.

## Start the application

### Windows

Double-click **`iniciar.cmd`** (in the `surco` folder). The script:

1. Look for Node.js on your computer (it also recognizes the Node included in the workbench).
2. Start the local server.
3. Open the browser to the URL displayed by the terminal (by default `http://127.0.0.1:4173/`).

### Manually

You need **Node.js 18 or higher**:

```bash
node serve.mjs --open
```

or, if you prefer to start without opening the browser:

```bash
node serve.mjs
# o, si tienes npm o pnpm:
npm start
pnpm start
```

The default address is `http://127.0.0.1:4173/`. If the port is busy, the server tries the following and displays the resulting URL. It can be changed with the environment variable `PORT` and the host with `HOST`.

> **Important:** do not open `index.html` by double-clicking. The application uses ES modules, routes and a service worker, so it must be served over HTTP/HTTPS. The included local server is for `localhost` or `127.0.0.1`; To use it from another device with a PWA installation you will need to serve it over HTTPS (or a tunnel).

## Install as application

Surco can be installed as a desktop or mobile app:

- **Chrome / Edge on computer**: open the URL displayed by the terminal (by default `http://127.0.0.1:4173/`). If the browser offers installation, the **Install** button will appear in the top bar or sidebar. You can also use the install icon in the address bar or the **⋮ → Install Surco** menu.
- **Android**: in Chrome, menu **⋮ → Install app** or **Add to home screen**.
- **iPhone / iPad**: in Safari, **Share → Add to home screen**.

In **Settings → Install and use offline** there is a button with instructions. When the app is installed, the install button disappears.

Installation and offline mode require `localhost`, `127.0.0.1` or HTTPS. In `localhost` or `127.0.0.1` you can test the service worker as is.

## Quick use

When you open Surco for the first time, choose between **try with example data** or **start your garden from scratch**. The second option opens a three-step wizard: name of the garden, first plot/bed and first planting.

1. **Season**: Use the `‹ ›` arrows in the top bar to change the year you are planning. When you open the app for the first time, the active season is the current year or the next year if it is already autumn.
2. **Plots**: create a plot and its beds. The measurements are used to calculate surface area, number of plants and yield; You can indicate its sun exposure and plan rest periods or green fertilisers.
3. **Map**: open **Map**, drag the plots from the handle to place them and move the crops between beds by dragging their chips. **Rearrange** returns the plots to a three-column grid.
4. **Catalog**: review the default crops, edit them or create your own. Each crop can have several varieties, its seed and nursery data, an indicative sale price and its need for sun. In the associations section you can indicate which crops get along well or poorly.
5. **Crop plan**: press **New sowing** and choose crop, variety (optional), bed, start type, date and days. Surco calculates:
   - type of start: direct sowing, home-grown home-grown seedling or purchased seedling;
   - transplant = sowing + days in the nursery (if they are 0, it is direct sowing or planting a purchased seedling);
   - start of harvest = transplant (or sowing/direct planting) + days until harvest;
   - end of harvest = start + duration of harvest;
   - plants = `suelo(largo en cm / distancia entre plantas)` × rows;
   - surface = length × width of the bed;
   - estimated yield = area × crop yield.
   With **Select** you can edit several plantings at the same time; **Export CSV** downloads the filtered view, **Print / PDF** generates a printable table and **Duplicate Season** copies the plan to another year.
6. **Calendar**: check the month, filter by plot or type and click on a day to see the details.
7. **Tasks**: the tasks for each planting appear alone. Mark them as done or add manual tasks. You can switch between list and week.
8. **Itineraries**: Create task templates with a planting milestone and a before or after offset. Apply the itinerary to one or more crops in the active season; Tasks will appear in Tasks and on the calendar.
9. **Rotations**: check the history by field. If you repeat a botanical family in the same bed before the configured years, you will see a notice in both the plan and the rotation sheet.
10. **Seeds and seedlings**: check the seasonal lists. Surco calculates:
   - seeds = plants × seeds per hole × (1 + reserve);
   - seedlings to start = plants / (1 − loss of nursery);
   - trays = roof(seedlings to start / cells per tray);
   - grams = seeds / seeds per gram.
   The seed and nursery data are edited in the crop catalog. Quantities affected by incomplete data are marked as “Missing Data”.
11. **Harvests**: Record what you collect from **Harvests** or with the **Record Harvest** button in the summary. Indicates sowing, date, quantity, unit, optional sale price, quality and work time. Quantities in kg or g are compared to the estimated yield; Units, bundles and liters are saved as separate figures. The view allows you to filter between the active season and the entire history.
12. **Sales**: import the JSON copy of Huerto Mercadillo, review the assignment of products to crops and varieties and consult the imported invoices. In the report, a crop's sales replace the estimated value of its harvests when they exist; sales without a crop are grouped as Unassigned and still count in the total.
13. **Labour and costs**: records labour with minutes and rate and expenses with category and amount. Harvest time is valued with the general Adjustments rate. Review the summary by crop, the cost per kilo and access the profitability report.
14. **Notebook**: Create dated notes, link them to a planting or leave them as general notes and attach a photo. Photos are saved in IndexedDB and loaded when you open the app; You can search, filter by notes with or without photo, edit, delete and open enlarged photos.
15. **Season Report**: Choose the season, review revenue, costs, gross margin, profitability by crop and bed, graphs, plan, harvests and notes, and print or save a single PDF. You can also import average sale prices from a CSV.
16. **Settings**: Change orchard name, rotation years and hourly rate, export or import copies, and manage sample data.

### Example data

If you choose **Test with example data**, Surco loads a garden with two plots, four beds, plantings from the current season and the previous two, tasks, itineraries, tasks, costs, notes, harvests, rest periods and example green manures. The catalog includes associations and sun needs. If you choose **start from scratch**, the wizard creates your garden and you can add the rest of the plantings whenever you want. Both paths can be changed later from **Settings**.

## Data, privacy and copies

- The state is saved in `localStorage` of the browser with the key `surco.state.v1`; notebook photos are saved in IndexedDB (`surco-photos`) and the state only retains its reference.
- Local automatic copies are saved in IndexedDB (`surco-backups`) and the last eight are kept.
- Nothing is sent to the Internet by default; the local server only serves the static files. WebDAV synchronization is optional, configured by the user and travels encrypted with AES-GCM. If shared, merging is done per entity with timestamps and erasure tombstones; uploads use `If-Match` when the server returns ETag.
- **Export copy** downloads a JSON with all the status and photos (`surco-copia-AAAAMM-DD.json`).
- **Import copy** reads that JSON and asks for confirmation before replacing the current data.
- **View automatic copies** allows you to list, restore and delete local copies.
- WebDAV credentials and passphrase are saved only in this browser; they are not included in the JSON copies.
- If you clear your browser data, use another device, or uninstall the app without exporting, local automatic copies are not recovered either.
- The app is ready to work offline once loaded or installed: the service worker pre-caches all files.

## License

© 2026 Yapci Rodríguez Martín. Surco is distributed under **MIT** license. The full text is in [`LICENSE`](LICENSE) and in [`NOTICE`](NOTICE). It is a standalone application inspired by QROP and Brinjel; does not include code from those projects.

## Project structure

```text
surco/
├─ index.html               # Cascarón de la PWA
├─ LICENSE                  # Licencia MIT
├─ NOTICE                   # Autoría, copyright y licencia
├─ manifest.webmanifest     # Manifest de instalación
├─ sw.js                    # Service worker (precache y sin conexión)
├─ css/
│  └─ styles.css            # Estilos responsive
├─ js/
│  ├─ app.js                # Arranque, router, modales, eventos
│  ├─ actions.js            # Operaciones que modifican el estado
│  ├─ store.js              # Estado + persistencia en localStorage
│  ├─ backups.js            # Copias automáticas locales en IndexedDB
│  ├─ sync.js               # Cifrado AES-GCM, WebDAV opcional y fusión de estados
│  ├─ climate.js            # Clima local, Open-Meteo, heladas, alertas y ventanas de cultivo
│  ├─ sales.js              # Importación y análisis de ventas de Huerto Mercadillo
│  ├─ hydrawise.js          # Hydrawise bridge connection and zone-to-irrigation conversion
│  ├─ photos.js             # Fotos del cuaderno en IndexedDB
│  ├─ seed.js               # Catálogo base, variedades y datos de ejemplo
│  ├─ model.js              # Fechas, métricas, semillas, cosechas, costes, itinerarios, notas, rotaciones, tareas
│  ├─ utils.js              # Fechas, formato, iconos y utilidades
│  ├─ constants.js          # Familias, meses y versión
│  └─ views/                # Vistas HTML de cada sección
├─ icons/                   # SVG y PNG de la app (incluye make_icons.py)
├─ tests/                   # Pruebas unitarias con node:test
├─ docs/                    # Capturas para la documentación
├─ serve.mjs                # Servidor local estático (Node, sin dependencias)
├─ iniciar.cmd              # Lanzador para Windows
├─ package.json
└─ README.md
```

There are no runtime dependencies: the app uses native JavaScript, HTML and CSS. The browser tests are outside this folder, in `../surco-test-tools` (Playwright + jsdom), and are not required to use Surco.

## Tests

### Unit tests

With Node.js 22 or higher:

```bash
npm test
```

or directly:

```bash
node --test --test-isolation=none tests/*.test.mjs
```

The tests cover:

- date and formatting utilities;
- calculation of dates, plants, surface and yield;
- calculation of seeds, seedlings, trays and shopping lists;
- seed stock, stock discount and real nurseries;
- registration, conversion and comparison of harvests;
- generation of automatic tasks, itineraries and mixing with manual tasks;
- repeated tasks, postpone, completion and export dates `.ics`;
- milestones, movements and application of itineraries to plantings;
- dated notes, compressed photos, links to plantings and historical conservation;
- positions of plots on the map, reorganization and movement of crops between beds;
- batch editing, season duplication and CSV of the plan, crops and costs;
- labour, costs, hourly rates, summary by crop, cost per kilo and historical conservation;
- sale prices, income, gross margin and profitability by crop and field;
- import of average prices from CSV;
- import of Huerto Mercadillo sales, assignment of products to crops and actual sales revenue in the report without double-counting the harvest value;
- local bridge with Huerto Mercadillo, sales update and withdrawal of canceled invoices;
- rotation notices;
- rest periods, green manures, crop associations and sunlight;
- photos in IndexedDB and persistent state without embedded images;
- cascade registration, editing and deletion of plots, beds, crops, varieties, sowing and harvesting;
- export and import of copies;
- AES-GCM encryption, state merging, erase tombstones and change tracking;
- climate profile, frost dates from daily temperatures, alerts and cultivation windows;
- example status, status normalization and migration of the extended catalog;
- guides for all 11 fruit trees with complete fields in Spanish and English, varieties and exclusion of custom species;
- fruit-tree tasks, harvests and irrigation: link to the fruit tree, recurrence, yearly summary, validation, normalisation and cascades when deleting the fruit tree, its plot or clearing the plan;
- fruit-tree history, filters and totals; linked notes and observations, derived location, cascades, normalisation and CSV export;
- synchronisation of the `fruitHarvests` collection and exclusion of fruit-tree irrigations from the bed water balance;
- crop water profiles, Kc, roots and depletion, daily need estimates with ET0, Kc and effective rain, water reserve and irrigation scheduling with partial recharges from litres or minutes, most restrictive roots and depletion and bed-area dose, over-irrigation warning, Hydrawise integration with mapping and deduplication, and area allocation in mixed beds;
- validity of the manifest, icons and resources pre-cached by the service worker.

Result of the verification carried out: **195 tests, 195 correct**.

### Browser testing

In `surco-test-tools` there are verification scripts with **Playwright** and **jsdom** that check:

- loading of all sections and console without errors;
- welcome and three-step wizard to start from scratch;
- creation of plot, bed, sowing, task and variety from the interface;
- plan search/filtering;
- lists of seeds and seedlings, stock, recorded nursery, search and print button;
- repeated tasks, snooze, filters, completion date and export `.ics`;
- harvest log, historical filter, real yield and print button;
- creation of itineraries and tasks, application to sowing and generated tasks;
- creation of notes, linking to plantings, compressed photo, filter and viewer;
- persistence of the photo in IndexedDB after reloading the application;
- agronomy: rest, green manure, associations and keyboard shortcuts;
- map: loading of plots, beds and plantings, reorganization, dragging of plantings and plots, deletion of a plot with confirmation and touch dragging on mobile;
- fruit trees: creating and editing in a plot, custom species, Fruit trees layer without beds, mode persistence and notice when there are no fruit trees;
- fruit-tree catalogue: Vegetables and Fruit trees tabs, search, 11 guides, complete guide in Spanish and English, access from Fruit trees and the map and mobile layout without overflow;
- fruit-tree tasks, harvests and irrigation: quick links from each fruit tree, creating and editing harvests with totals and year filter, linked tasks with recurrence, fruit-tree irrigation with plot and bed locked, persistence, English labels, mobile layout without overflow and cascade when deleting the fruit tree;
- fruit-tree history: note with photo from the fruit tree, linked crop-health observation, filters, totals, CSV export, task editing, English labels, mobile layout and keeping notes and observations when deleting the fruit tree;
- labour and costs: registration, editing and deletion of labour and expenses, hourly rate and summary;
- season report: profitability, graphics and printing;
- plan: batch selection and editing, CSV export, seasonal printing and duplication;
- crops: CSV export; costs: CSV export and printing;
- calendar day modal;
- manual weather, configuration with Open-Meteo, seven-day forecast with ET0, the last 14 days and warning in the sowing form;
- settings saving and rotation notice;
- rotation by real dates: copies in two seasons without a false notice and real repetition within the same season;
- Rotations order: a block of broccoli and cauliflower stays together and above lettuces and radishes even when the cauliflowers are created later;
- report revenue: a crop sale replaces the value of its harvest and sold kilograms are not added;
- pests and diseases: guided form, photos, Observing status, aphid guide, filters and persistence;
- copy export;
- automatic local copy and restore;
- WebDAV synchronization between two devices with merging of changes and propagation of a delete;
- local connection with Huerto Mercadillo in the same browser: import, update and withdrawal of canceled sales;
- daily irrigation need estimates: per-crop calculation, row allocation in mixed beds, joint time and profile and settings fields in the forms;
- daily need with ET0 and rain: ET0 × Kc − effective rain calculation, editable Kc, rain use and manual fallback;
- water reserve and next irrigation: texture, roots, depletion, last irrigation, forecast, warnings and editing roots and soil;
- iPad keyboard: the modal fits the visible area, the focused field stays above the keyboard and the mode clears on close;
- mobile layout without horizontal overflow, bottom bar with **More** and forms on bottom sheet;
- service worker active and **offline reload**;
- PWA installability: manifest without errors, service worker controlling the page and `beforeinstallprompt` captured in a persistent profile (Chrome headless reports `in-incognito` in temporary contexts, so the final check was done with persistent profile).

## References and inspiration

- **QROP** — free desktop crop planning software, original design by André Hoarau with L'Atelier Paysan. GPLv3 license. Development stopped in 2023.  
  Web: <https://qrop.frama.io/> · Code: <https://framagit.org/ah/qrop>
- **Brinjel** — QROP web evolution, with subscription payment service and self-hosting option. AGPLv3 license.  
  Web: <https://brinjel.com/> · Code: <https://framagit.org/brinjel/brinjel>

The downloadable version of QROP used as a reference is at `../referencias/Qrop-0.4.6-x64.exe` (35 MB). Public documentation and screenshots from QROP and Brinjel were also consulted. Surco does not include code from those projects or share data with them: it is an independent implementation inspired by their ideas.

## Troubleshooting

- **App does not open**: Check that the server is running and use `http://` (not `file://`).
- **Port Busy**: The server displays the URL with the alternative port. You can also define `PORT=4180` (PowerShell: `$env:PORT=4180; node serve.mjs`).
- **The install button does not appear**: open the website in Chrome or Edge, wait a few seconds for the service worker to activate and check the browser menu. On iPhone you have to do it from Safari.
- **Does not work offline**: recharge once online after installing or opening the app; the service worker needs to download the files. Make sure you are on `localhost`, `127.0.0.1` or HTTPS.
- **I have lost data**: try **Settings → View automatic backups** first and restore the most recent one. If it does not exist, import the last exported JSON copy. Without a copy they cannot be recovered from a server, because the data never leaves the browser except in the optional WebDAV synchronization.
- **I want to start from scratch**: In Settings, use **Clear planning** to keep the catalog, itineraries and settings and delete the rest (including notes, tasks and costs), or **Restore sample data** to return to the sample garden.
