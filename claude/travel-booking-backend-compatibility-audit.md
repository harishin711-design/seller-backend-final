# Travel Booking — Backend Compatibility Audit

**Read-only audit. Nothing was changed.** No backend file, database record, seed, Postman or Newman asset was created or modified, and no API or Newman run was made.

**Basis and limits**

- The backend source was re-read from disk for this audit: `app.js`, `package.json`, `.gitignore` and every model, controller, route, middleware and utility file in the 21 source folders (`node_modules`, `uploads`, `.git` and `.env` were not opened).
- The Figma screens were not available to me. Every "visible in Figma" statement below comes from the written description in the request.
- The database was not queried. Statements about stored data rest on the verified Phase 21 and Phase 22 results (2 categories: Electronics and Appliance).
- Travel Booking is treated as advance work that has not been fully assigned.

**Verdict: GO for advance implementation, limited to an internal travel catalog, search and a mock booking workflow in a new, isolated `travel/` module. NO-GO for real-time availability, real ticketing or real payment until a provider and gateway are chosen.**

---

## 1. Inventory of the current backend

### 1.1 Travel-related code

A keyword search of all source files (travel, flight, hotel, booking, reservation, bus, train, cab, rental, insurance, visa, itinerary, passenger, traveller, airline, IRCTC, PNR, GDS, holiday, tour) found:

| Area | Result |
|---|---|
| Models, controllers, routes, middleware, utilities, services | **None** |
| Routes mounted in `app.js` (25 routers) | None related to travel |
| Configuration / environment keys | Only `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `OTP_EXPIRES_MINUTES`, `PORT` |
| Only match | `CATEGORY_SEED_SCRIPT.js`, lines 48–53: a "Travel Booking" category with 4 subcategories (Flights, Hotels, Holiday Packages, Bus & Train) and 13 leaves |

That seed entry is not usable:

- The script starts with `deleteMany({})` on categories, subcategories and sub-subcategories. Running it would destroy the Electronics and Appliance hierarchies. It must never be run.
- Its travel taxonomy does not match Figma (4 groups instead of 9; no Car Rentals, Insurance, Activities or Visa).
- By the verified Phase 22 counts, no "Travel Booking" category exists in the database.

### 1.2 What exists (all e-commerce)

| Folder | Purpose |
|---|---|
| `seller`, `business`, `kyc`, `bank` | Seller signup/login, onboarding |
| `user` | Customer OTP login and profile (no registration endpoint; no `User.create` anywhere in the code) |
| `category`, `subcategory`, `subsubcategory` | Three-level product taxonomy |
| `product`, `productCategoryLink`, `specification` | Physical product catalog |
| `cart`, `address`, `checkout` | Cart and checkout of products |
| `order`, `payment`, `refund` | Orders, payment records, returns/exchanges |
| `dashboard` | Seller overview, inventory, sales report |
| `advertisement`, `recentlyViewed` | Seller product ads; customer view history |
| `shared/utils` | `categoryPath`, `generateOTP`, `generateToken`, `slugify` |

### 1.3 External integrations

`package.json` dependencies are `bcryptjs`, `cors`, `dotenv`, `express`, `jsonwebtoken`, `mongoose`, `multer`. There is no HTTP client, no payment gateway SDK, no email/SMS library, and no outbound URL in any source file.

---

## 2. Reuse of existing e-commerce infrastructure

A = reusable unchanged, B = reusable with extension, C = unsuitable.

| Infrastructure | Class | Finding |
|---|---|---|
| Customer authentication (`user/middleware/userAuthMiddleware.js`: `protect`, `optionalUserAuth`) | **A** | Typed JWT (`type: "user"`), sets `req.user`. Works for any customer-facing travel route |
| Customer profile (`GET /api/user/profile`) | **A** | Name, email, phone are enough as booking contact |
| Seller authentication (`seller/middleware/authMiddleware.js`: `protect`) | **A** (if sellers manage travel inventory) | Typed JWT (`type: "seller"`). Whether a seller *should* manage travel inventory is a product decision (section 9) |
| Response shape `{success, message, data}`, 404 handler | **A** | Follow the same convention |
| `shared/utils/slugify.js`, `generateToken.js`, `generateOTP.js` | **A** | |
| Regex escaping and exact, case-insensitive matching used in product browse | **B** | The helper `escapeRegex` is private to `productController.js`. Travel needs its own copy or a shared util; do not edit the product controller for this |
| Upload pattern (multer disk storage under `uploads/`, jpg/png/webp only) | **B** | The three existing upload middlewares are each bound to a folder and to `req.seller`. Travel needs its own middleware writing to a new `uploads/travel/` folder |
| Address (`address/models/address.js`) | **C** for booking; A for billing | A postal delivery address (flat number, pincode, district, address type). Travel bookings need traveller details, not a delivery address |
| Categories (`Category`/`Subcategory`/`SubSubcategory`) | **C** (recommended) | See section 3.2 |
| Product, ProductCategoryLink, Specification | **C** | See section 3.1 |
| Cart (`cart/models/cart.js`) | **C** | Items are `productId` + `quantity`, validated against product stock |
| Checkout (`checkout/controllers/checkoutController.js`) | **C** | Requires an owned `addressId`, loads every `Product`, decrements `Product.stock`, creates one Order per seller |
| Order (`order/models/order.js`) | **C** | See section 7 |
| Payment (`payment/models/payment.js`) | **B, but not recommended now** | See section 7 |
| Refund (`refund/models/refund.js`) | **C** | Requires `orderId` and `productId`; type is `return` or `exchange`; reasons are physical-goods reasons |
| Advertisement (`advertisement/models/advertisement.js`) | **C** | Requires `productId`, `categoryId`, `subcategoryId`; `adType` is limited to three sale types; seller-only listing, no public read endpoint exists |
| Dashboard / sales report (`dashboard/controllers/dashboardController.js`) | **C** | Every statistic is computed from Product, Order, Payment and Refund by `sellerId`. Travel must not write to those collections, or the verified dashboard numbers change |
| RecentlyViewed | **C** | References `Product` |

---

## 3. Domain boundary

### 3.1 Product must not carry travel inventory

`product/models/product.js` describes a stocked physical item. The mismatch is structural:

| Product field / rule | Travel need |
|---|---|
| `categoryId`, `subcategoryId` required; `subSubCategoryId` by `categoryLevel` | A flight belongs to a route and date, not a category leaf |
| `stock` (one number, decremented at checkout) | Seats per departure, rooms per night, vehicles per day |
| `price`, `actualPrice`, `discountPrice` (one price) | Fare per class, per night, per day, per traveller |
| `size`, `color`, `brand`, `returnStatus` | Not applicable |
| No date, origin, destination, duration fields | All required for search |
| Dashboard counts every Product as inventory, low stock, etc. | Travel rows would corrupt seller inventory statistics |
| Public browse `GET /api/products` returns any active product | Travel rows would appear in product listings and search |

Extending Product (adding optional travel fields) has the same problems and also puts every Phase 21 and Phase 22 assertion on product shape at risk. ProductCategoryLink only makes sense for a Product.

**Conclusion: dedicated travel-domain models in a new `travel/` folder, mounted under new route prefixes. No existing model, controller or route file needs to change except `app.js` (new `require` and `app.use` lines), which needs your explicit approval when the time comes.**

### 3.2 The travel menu should not be stored in the Category tree

The landing menu looks like a hierarchy but is not one. Its entries are filters of different kinds on the same inventory:

| Menu entry (Flights) | What it actually is |
|---|---|
| Domestic Flights, International Flights | Route scope |
| One Way, Round Trip, Multi City | Trip type (a search mode, not an attribute of a flight) |
| Business Class, Economy Class | Cabin class |

The same is true elsewhere (Tatkal vs General is a booking quota; AC vs Sleeper is a coach type). A flight is simultaneously domestic, one-way-searchable and economy, so it cannot sit under one leaf.

Storing the menu in `Category` would also have side effects in the current code:

- `GET /api/categories` is public and unfiltered, so "Travel Booking" would appear in every product category list.
- `POST /api/products` would accept a physical product under a travel leaf.
- Category, subcategory and sub-subcategory create/update/delete are open to any authenticated seller.
- Slugs are globally unique per collection.

**Recommended:** a static travel taxonomy defined in code (one constants file in the travel module), served read-only. Each entry carries the search filter it stands for, for example `{ vertical: "flights", label: "Business Class", filter: { cabinClass: "business" } }`. This needs no seed and touches no existing collection.

---

## 4. Data model proposal (minimum)

Four models. Nothing here is implemented.

| Layer | Model | Purpose |
|---|---|---|
| Landing / discovery | *(none — static taxonomy constant)* | Menu groups and entries with their filter mapping |
| Searchable inventory | **TravelListing** | One collection for all seven verticals, discriminated by `vertical` |
| Searchable inventory | **TravelPlace** *(optional, can be deferred)* | Canonical cities/airports/stations so "from" and "to" match reliably and "popular destinations" has an image and name |
| Booking transaction | **TravelBooking** | One booking by one customer of one listing, with traveller details and a price snapshot |
| Payment | *(fields on TravelBooking for now)* | `paymentMethod`, `paymentStatus`, `paidAt`; see section 7 |

### 4.1 TravelListing

One collection with Mongoose discriminators (shared base fields plus a validated, vertical-specific part). This gives one landing query, one booking reference and one management API, while each vertical keeps strict validation.

Common fields:

| Field | Note |
|---|---|
| `vertical` | `flight`, `hotel`, `holidayPackage`, `bus`, `train`, `carRental`, `insurance` |
| `title` | Display name |
| `providerName` | Airline, hotel brand, bus operator, insurer — a plain string; no Provider model until one is needed |
| `ownerId` + owner type | Who manages it (section 9) |
| `basePrice`, `discountPrice`, `currency`, `priceUnit` | `priceUnit`: `perTraveller`, `perNight`, `perDay`, `perPerson`, `perTravellerPerDay` |
| `images`, `description`, `status` | `status`: `active` / `inactive` |
| `isFeatured` | For "trending"/"popular" sections, set by the manager |
| timestamps | For "latest launches" |

Vertical-specific fields:

| Vertical | Fields |
|---|---|
| Flight | origin, destination, `scope` (domestic/international), departure and arrival date-time, `cabinClass`, flight number, `seatsAvailable` |
| Hotel | city, property type (luxury, budget, resort, villa, apartment, hostel, homestay), room type, max guests per room, `roomsAvailable`, free-cancellation flag |
| Holiday package | destination, departure city, start date, `durationNights`, package type (family, honeymoon, adventure, group, weekend), scope, `slotsAvailable`, inclusions |
| Bus | origin, destination, departure and arrival date-time, bus type (AC, non-AC, sleeper, seater, Volvo), `seatsAvailable` |
| Train | origin, destination, departure and arrival date-time, train name/number, class (first, sleeper, AC), quota (general, tatkal), `seatsAvailable` |
| Car rental | pickup city, vehicle name, vehicle category (SUV, luxury, bike…), service type (self-drive, chauffeur, airport transfer), `unitsAvailable` |
| Insurance | plan name, scope, plan type (family, student…), coverage amount, benefits list, min/max trip days |

Models deliberately **not** proposed now: separate Flight/Hotel/Bus/Train collections, Provider/Operator, Schedule, Seat map, Room-night calendar, Fare rules, Traveller (embedded in the booking instead), Coupon, Review.

### 4.2 Availability

The minimum that is honest for a mock catalog: one capacity number per listing, decremented with the same guarded atomic `$inc` pattern the checkout already uses, and restored on cancellation.

Known limit: hotel rooms and rental cars are really available *per date*. A single counter treats a hotel listing as a fixed pool regardless of dates. That is acceptable for a mock; a per-date calendar is a later, separate decision.

### 4.3 TravelBooking

| Field | Note |
|---|---|
| `bookingReference` | Generated, human-readable, unique |
| `customerId` | `User` |
| `listingId`, `vertical` | Reference plus a snapshot of title, provider, route/city and dates, so the booking survives listing edits |
| Search parameters used | Travel date(s), check-in/out, rental days, class |
| `travellers[]` | Embedded: name, age, gender (section 5 lists what is unspecified) |
| `contact` | Name, email, phone |
| `units`, `unitPrice`, `totalAmount` | Price snapshot |
| `bookingStatus` | `pending`, `confirmed`, `cancelled` |
| `paymentMethod`, `paymentStatus`, `paidAt` | Section 7 |

---

## 5. Search contracts

"Figma" = stated in the request as visible. "Inferred" = needed for the backend to work. "Undecided" = needs a product decision.

### Flights

| | Fields |
|---|---|
| Figma inputs | from, to, date, travellers, class, domestic/international |
| Inferred inputs | pagination, sort (price), exact-date match |
| Figma outputs | route, fare, offers |
| Inferred outputs | listing id, airline, flight number, departure/arrival time, duration, seats left |
| Undecided | Round trip and multi-city behaviour (one request or several?), return date, child/infant fares, stops, baggage, date flexibility, how "offers" are defined |

### Hotels

| | Fields |
|---|---|
| Figma inputs | city or hotel name, check-in, check-out, guests, rooms |
| Inferred inputs | property-type filter (from the landing menu), price range, pagination |
| Figma outputs | name, nightly price, cancellation and review concepts |
| Inferred outputs | listing id, city, property type, images, nights × price total, rooms left |
| Undecided | Room types per hotel, per-date availability, taxes, review source (no review system exists), cancellation policy rules, amenities |

### Holiday packages

| | Fields |
|---|---|
| Figma inputs | destination, departure, duration, travellers |
| Inferred inputs | package type and scope (from the menu), price range |
| Figma outputs | package price, trending packages |
| Inferred outputs | listing id, start date, nights, inclusions, slots left |
| Undecided | Whether "departure" is a city or a date, fixed vs flexible dates, per-person vs per-package price, itinerary detail |

### Bus

| | Fields |
|---|---|
| Figma inputs | from, to, journey date |
| Inferred inputs | bus type filter, operator filter, sort |
| Figma outputs | route, operator, bus type, price |
| Inferred outputs | listing id, departure/arrival time, seats left |
| Undecided | Seat selection, boarding/dropping points |

### Train

| | Fields |
|---|---|
| Figma inputs | from, to, date, class |
| Inferred inputs | quota (general/tatkal, from the menu) |
| Figma outputs | train route, price; PNR concepts |
| Inferred outputs | listing id, train name/number, departure/arrival time, seats left |
| Undecided | PNR: a real PNR status comes only from the railway system. In a mock it can only be this system's own booking reference. Also tatkal rules, waiting lists, berth preference |

### Car rental

| | Fields |
|---|---|
| Figma inputs | pickup location, pickup date, rental duration, vehicle/category |
| Inferred inputs | service type (self-drive, chauffeur, airport transfer) |
| Figma outputs | vehicle, daily price |
| Inferred outputs | listing id, days × price total, units left |
| Undecided | Drop location, pickup time, driver's licence capture, deposit, per-km limits; whether bike rentals share the model |

### Travel insurance

| | Fields |
|---|---|
| Figma inputs | destination, start date, end date, travellers |
| Inferred inputs | scope and plan type (from the menu) |
| Figma outputs | plans, per-traveller/day price, coverage/benefits |
| Inferred outputs | listing id, computed total (price × travellers × days) |
| Undecided | Traveller ages (insurance pricing normally depends on age), policy document, eligibility rules |

---

## 6. Real booking versus mock catalog

**The repository contains no external travel provider integration of any kind:** no flight/GDS, hotel, railway, bus, car-rental or insurance provider API, no HTTP client library, no provider credentials in configuration, and no payment gateway.

**Figma alone does not provide real-time availability, real fares or real booking capability.** Every listing, price and seat count would be data that this system stores itself.

| A. Safe to build internally (mock catalog + workflow) | B. Requires an external provider or regulated partner |
|---|---|
| Travel menu / taxonomy endpoint | Live flight schedules, fares, seat availability, ticket issue |
| Managing listings for all seven verticals | Live hotel inventory and rates |
| Search and filter per vertical over stored listings | Railway search, booking and genuine PNR status |
| Landing sections (featured, latest, popular routes) from stored listings | Bus operator inventory and seat maps |
| Booking record with traveller details and a booking reference | Car-rental fleet availability |
| Capacity decrement and restore | Issuing a real insurance policy (regulated product) |
| Customer "my bookings" list/detail and cancel (status only) | Online payment capture, real refunds |
| Payment recorded as `pending`, as today | Visa processing; e-ticket, SMS or email delivery |

No provider integration is proposed or invented here.

---

## 7. Payment and order reuse

### 7.1 Order — do not reuse

| Order rule | Effect on a travel booking |
|---|---|
| `items[].productId` required, ref `Product` | No product exists for a booking |
| `sellerId` required | Travel owner may not be a seller |
| `deliveryAddress` required, 9 required postal fields | A booking has no delivery |
| `orderStatus`: pending / confirmed / delivered / cancelled | "delivered" is meaningless |
| Created only by checkout, from the cart, after product stock decrement | Different flow entirely |
| Read by dashboard overview and sales report, customer orders, returns | Travel rows would change verified totals and could be "returned" as goods |

### 7.2 Payment — reusable only with a schema change, not recommended yet

- `orderId` and `sellerId` are both required. A travel payment has neither, so the model would need those rules relaxed plus a new booking reference.
- The dashboard sums `Payment` by `sellerId` for revenue and joins `Payment` to `Order` by `orderId` for the sales report. Travel rows with a `sellerId` would enter seller revenue; rows without an `orderId` are a new shape those queries were never tested with.
- Changing `payment.js` puts the Phase 17, 21 and 22 checkout evidence at risk for no present benefit.

### 7.3 The existing payment limitation applies equally

There is no payment route or controller. Checkout creates a `pending` Payment and nothing in the system ever moves it to `completed`; `paidAt` stays null. Travel bookings would have the same limit: no real payment can be taken.

### 7.4 Recommendation

**Dedicated `TravelBooking` carrying its own `paymentMethod`, `paymentStatus` (`pending` by default) and `paidAt`.** No write to Order, Payment, Cart or Refund.

When a real gateway is chosen, the choice between a unified Payment collection and a separate travel payment record can be made then, with the dashboard impact tested. That decision should wait for Boopalan.

Other points:

- No cart. Travel is book-one-thing-now; the existing cart cannot hold dated, traveller-specific items.
- No shipping address. Collect contact details and travellers instead.
- Cancellation is a status change plus capacity restore. Refund of money cannot be implemented without real payment.

---

## 8. Landing page

| Landing element | Category | Backend needed? |
|---|---|---|
| Hero text, section headings, icons, layout | Static / frontend | No |
| "Browse travel categories" (9 groups and their entries) | Navigation | One read-only endpoint serving the static taxonomy, each entry with its vertical and filter. Could also live entirely in the frontend; the endpoint keeps labels and filters in one place |
| Activities & Experiences, Visa Services | Navigation only | Menu entries only. They have no dedicated page in the described Figma, so no inventory or search. Marked `available: false` (or similar) so the frontend can decide |
| "Latest launches" | Dynamic listings | Listing query sorted newest first |
| Trending stays / trending packages / popular routes | Dynamic listings | Listing query filtered by `isFeatured` (and vertical). "Popular" by real demand is not possible without booking history |
| Promotional offer / banner | Promotional | Undecided. The existing Advertisement model is product-bound and has no public read endpoint (public banner discovery is already on the deferred list). Default: frontend-static for now |
| Top brand / deal presentation | Provider / deals | Derivable from listings: distinct `providerName`, and listings with a discount. No Brand model. "Top" ranking rules are undecided |

**Minimum landing backend: two read-only public endpoints** — the taxonomy, and a listing feed with `vertical`, `featured`, `hasDiscount`, `sort` and `limit` parameters. One aggregated "landing" endpoint is an optional convenience, not a requirement.

---

## 9. Authorization and roles

Roles that exist in the code: **seller** (JWT `type: "seller"`) and **user/customer** (JWT `type: "user"`). The `role` strings on both models are never checked.

| Candidate manager of travel inventory | Exists? | Finding |
|---|---|---|
| Seller | Yes | Works technically. But onboarding (business info, KYC, bank) is for goods sellers, and any seller could then list flights |
| Admin | **No** | No admin model, token type, middleware or route. Even category management is open to any seller |
| Travel provider / operator | **No** | Nothing exists |

**Gap: there is no role suited to curating platform-wide travel inventory.** Options, without inventing one:

1. Seller-owned listings (`ownerId` = seller), reusing seller `protect`. Smallest change, mirrors Product. Recommended default for advance work.
2. No management API at all in the first stages; inventory entered by an approved, non-destructive, insert-only fixture script. Avoids the role question entirely.
3. A new admin or provider role. Largest change; needs Boopalan.

The listing model should store an owner id and owner type so that option 1 or 2 can later move to option 3 without a data migration.

Customer side: public search and detail (optionally `optionalUserAuth`), customer `protect` for creating and reading bookings, always scoped to `req.user._id`.

---

## 10. Phased implementation plan

Derived from the findings: one listing collection and one booking collection serve all seven verticals, so the foundation is built once and verticals are added as data shapes, not as separate systems.

| Stage | Scope | Touches existing code? |
|---|---|---|
| **0 — Decisions** | Confirm items in section 12, at least: mock catalog, owner role, payment as pending | No |
| **1 — Foundation and landing** | `travel/` module skeleton; static taxonomy and its endpoint; `TravelListing` base model; listing feed endpoint; public detail | `app.js` only (new mount lines, on approval) |
| **2 — First vertical end to end: Flights** | Flight fields and validation; management API or fixture; flight search (one-way first); detail. Flights exercise route + date + class + capacity, which Bus and Train reuse | No |
| **3 — Bus and Train** | Same route/date shape as flights with different attributes; search for each | No |
| **4 — Hotels and Car rentals** | Stay/duration shape (city, date range, units × days pricing) | No |
| **5 — Holiday packages and Insurance** | Package and plan shapes; computed pricing | No |
| **6 — Booking** | `TravelBooking`; create with travellers and contact; guarded capacity decrement; my bookings list/detail; cancel with capacity restore; payment recorded as pending | No |
| **7 — Automated validation** | Newman suite per stage, in the established pattern (guards, gates, baselines, no cleanup); plus a regression check that product, order, payment and dashboard counts are unchanged | No |

Each stage would follow the existing routine: audit, preparation, your approval, your run. Booking is placed after the verticals because it is the part most likely to change when requirements are confirmed.

---

## 11. Preservation

| What | How it stays safe |
|---|---|
| Electronics and Appliance hierarchies | No write to `categories`, `subcategories`, `subsubcategories`. Travel taxonomy is code, not data. `CATEGORY_SEED_SCRIPT.js` is never run |
| Phase 21 and Phase 22 product fixtures, links, advertisements, specifications | No change to `product`, `productCategoryLink`, `advertisement` or `specification` models, controllers or routes |
| Existing orders and payments (including the Phase 21 E2E order and pending payment) | Travel never writes to `orders`, `payments`, `carts`, `refunds` |
| Seller and customer accounts | Auth middleware reused unchanged; no new accounts created; `Seller` and `User` schemas untouched |
| Seller dashboard figures | Dashboard reads only Product, Order, Payment, Refund, Advertisement, ProductCategoryLink — none are written by travel |
| Uploaded media | New `uploads/travel/` folder; existing folders untouched |
| Postman/Newman evidence | New file names only (`travel-*`); no existing collection, environment or report overwritten or rerun |
| Database | Only new collections are created. No migration, no index change on existing collections, no reseeding |
| Existing routes | New prefixes only (for example `/api/travel/...`, `/api/user/travel/...`, `/api/seller/travel/...`); no existing path changes behaviour |

One caution for route design: `/api/user/...` and `/api/seller/...` already hold several routers. New travel routers must be mounted on distinct sub-paths and checked against existing parameterised routes before approval.

---

## 12. Risks and open decisions

| # | Question | Why it matters | Recommended default | Safe to proceed before Boopalan confirms? |
|---|---|---|---|---|
| 1 | Real external booking providers, or internal catalog? | Decides whether availability, fares and tickets are real | Internal mock catalog; no provider | **Yes** for catalog and search. Real integration: no |
| 2 | Is Travel Booking officially in scope, and which verticals first? | Advance work may be discarded or reordered | Build the shared foundation and Flights first | **Yes**, limited to the foundation |
| 3 | Who creates and manages travel listings? | No admin or provider role exists | Seller-owned, with owner type stored for later change; or fixture-only | **Yes** with fixture-only or seller-owned; a new role: no |
| 4 | Payment flow | No gateway exists; payments never complete today | Record payment as `pending` on the booking | **Yes** as pending-only. Real payment: no |
| 5 | Unified Payment collection or separate travel payment? | Affects dashboard revenue and existing evidence | Keep payment fields on TravelBooking for now | **Yes**; unification must wait |
| 6 | Cancellation and refunds | Rules (deadlines, fees) are undefined; no money moves | Cancel = status change + capacity restore; no refund logic | Cancel status: **yes**. Fees and refunds: no |
| 7 | Inventory and availability model | Per-date availability for hotels and cars is a much larger design | Single capacity counter per listing | **Yes**, stated as a mock limitation |
| 8 | Traveller / passenger details | Required fields differ by vertical (ID for flights and trains, age for insurance, licence for self-drive) | Name, age, gender per traveller, plus booking contact | Partly: minimal set **yes**; ID documents: no |
| 9 | Round trip and multi-city flights | Changes the search and booking contract | One-way search only at first | **Yes** for one-way; the rest: no |
| 10 | PNR for trains | A real PNR cannot be produced or checked | Use this system's booking reference; no PNR status lookup | **Yes** as booking reference only |
| 11 | Ratings and reviews | No review system exists; already deferred for products | Not implemented; no rating fields returned | **Yes** (by omission) |
| 12 | Promotional banner / offers | Advertisement is product-bound; public banner discovery is deferred | Frontend-static | **Yes** (by omission) |
| 13 | "Trending", "popular", "top brands" rules | No demand data exists | Manager-set `isFeatured` flag; brands from distinct provider names | **Yes**, flagged as placeholder logic |
| 14 | Visa Services and Activities & Experiences | In the menu but no dedicated page described | Menu entries only, marked not available | **Yes** (menu only) |
| 15 | Travel menu in code or in the database? | Database categories leak into product flows | Static taxonomy in code | **Yes** |
| 16 | Places: free text or a managed list of cities/airports/stations? | Free text makes "from/to" matching unreliable | Start with normalised strings, exact case-insensitive match; add TravelPlace if needed | **Yes** |
| 17 | Taxes, fees, currency | Affects every total | INR, no taxes or fees | **Yes**, flagged |
| 18 | Bike rentals under Car Rentals | Different vehicle class | Same model, `vehicleCategory: bike` | **Yes** |
| 19 | Customer registration | No endpoint creates a `User`; only OTP login for existing users | Out of scope; reuse existing test customer | **Yes** (unchanged) |
| 20 | Change to `app.js` | Standing rule: stop and report before modifying it | Add only `require` and `app.use` lines for travel routers, on explicit approval | Needs **your** approval at Stage 1 |

---

## Summary

| | |
|---|---|
| **A. GO / NO-GO** | **GO** for an isolated internal catalog, search and mock booking workflow. **NO-GO** for real availability, ticketing, payment or refunds |
| **B. What exists** | No travel code at all. Only a non-matching "Travel Booking" entry inside the destructive `CATEGORY_SEED_SCRIPT.js`, which must not be run |
| **C. Reusable** | Customer and seller auth middleware, profile, response conventions, slug/token utilities, upload and search patterns (copied, not shared). Not reusable: Product, categories, cart, checkout, Order, Refund, Advertisement, dashboard |
| **D. Architecture** | New `travel/` module: static taxonomy in code, one `TravelListing` collection with per-vertical validation, one `TravelBooking` collection. Optional `TravelPlace` later |
| **E. Landing minimum** | Two public read-only endpoints: taxonomy, and a listing feed (featured / latest / discounted by vertical). Banner stays frontend-static |
| **F. Integration gaps** | No provider, HTTP client, payment gateway, or messaging of any kind. Figma does not supply real-time data |
| **G. Booking / payment** | Dedicated `TravelBooking` with its own pending payment fields. No reuse of Order, Cart or Refund; Payment unchanged |
| **H. Stages** | 0 decisions → 1 foundation and landing → 2 Flights → 3 Bus and Train → 4 Hotels and Car rentals → 5 Packages and Insurance → 6 Booking → 7 Newman validation |
| **I. Must wait for Boopalan** | Real providers; payment gateway and payment unification; refund and cancellation rules; admin or provider role; per-date availability; ID documents; round trip and multi-city; reviews; banners; Visa and Activities scope |
| **J. Safest advance work** | Stage 1 (taxonomy, listing base model, landing feed) and Stage 2 limited to one-way flight search over fixture data. These are read-mostly, isolated, and cheap to change if requirements move |
