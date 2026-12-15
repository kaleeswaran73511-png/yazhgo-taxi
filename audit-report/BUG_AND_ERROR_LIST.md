# BUG AND ERROR LIST — YAZHGO TAXI

Total Confirmed Issues: **11** (P0: 2, P1: 2, P2: 4, P3: 3)

---

## Confirmed Bugs

### BUG-001
| Field | Details |
| :--- | :--- |
| **Bug ID** | BUG-001 |
| **Priority** | **P0 — Critical** |
| **Category** | Backend / Deployment |
| **File** | `server.js`, `db.js` (Render Environment) |
| **Line** | `server.js:158-167`, `db.js:56-66` |
| **Problem** | Production Render backend returns `HTTP 503` on `/api/health` because PostgreSQL `DATABASE_URL` is not configured or unreachable. |
| **Evidence** | Live request `GET https://yazhgo-taxi.onrender.com/api/health` returned `HTTP 503 Server Unavailable`, while `GET /api/vehicles` returned `HTTP 200`. |
| **Impact** | Every customer booking enquiry submitted via `Submit Booking Enquiry` fails with a 503 database error. |
| **Fix recommendation** | Provision PostgreSQL (Supabase/Neon/Render Postgres), set `DATABASE_URL` and `DATABASE_SSL=true` in Render Environment Variables, and verify `/api/health` returns `200 {"status":"ok","database":"connected"}`. |

### BUG-002
| Field | Details |
| :--- | :--- |
| **Bug ID** | BUG-002 |
| **Priority** | **P0 — Critical** |
| **Category** | Backend / Security / Deployment |
| **File** | `server.js` (Render Environment) |
| **Line** | `server.js:35-62` |
| **Problem** | Render CORS headers do not allow requests from `https://yazhgo-taxi.vercel.app`. |
| **Evidence** | Live `GET https://yazhgo-taxi.onrender.com/api/health` with `Origin: https://yazhgo-taxi.vercel.app` returned empty `Access-Control-Allow-Origin`. |
| **Impact** | Browser `fetch()` calls from Vercel to Render are blocked by CORS policy. |
| **Fix recommendation** | Set `ALLOWED_ORIGIN=https://yazhgo-taxi.vercel.app,https://kaleeswaran73511-png.github.io` in Render Environment Variables and redeploy. |

### BUG-003
| Field | Details |
| :--- | :--- |
| **Bug ID** | BUG-003 |
| **Priority** | **P1 — High** |
| **Category** | Frontend / Booking |
| **File** | `public/index.html`, `index.html` |
| **Line** | `public/index.html:285` |
| **Problem** | HTML5 `pattern="[6-9][0-9]{9}"` + `maxlength="10"` rejects phone numbers pasted with spaces or `+91` before `script.js` `validateBookingInputs()` can strip spaces. |
| **Evidence** | `<input type="tel" id="custPhone" pattern="[6-9][0-9]{9}" maxlength="10" required>` triggers native browser validation error before `onsubmit` fires. |
| **Impact** | Mobile users who autofill `+91 98765 43210` get blocked by native browser tooltip or truncated at 10 characters. |
| **Fix recommendation** | Normalize `custPhone` on `input`/`blur` (strip `+91`, spaces, hyphens) in `script.js` and relax `maxlength` to `15` while keeping JS validation `/^[6-9][0-9]{9}$/`. |

### BUG-004
| Field | Details |
| :--- | :--- |
| **Bug ID** | BUG-004 |
| **Priority** | **P1 — High** |
| **Category** | Booking / Validation |
| **File** | `public/script.js`, `public/index.html` |
| **Line** | `public/script.js:231-241`, `public/index.html:245-261` |
| **Problem** | `onPassengerChange()` auto-switches `sedan` -> `suv` at `>= 5` passengers, but customers can manually switch `vehicleSelect` back to `sedan` while keeping `7` passengers, and `server.js` accepts `7` passengers in a 4-seater `sedan`. |
| **Evidence** | `server.js:187` only checks `passengers >= 1 && passengers <= 12`, ignoring `vehicles.VEHICLES[key].maxPassengers` (`4` for `sedan`). |
| **Impact** | Customers can submit an enquiry for 7 passengers in a 4-seater Sedan without a capacity warning. |
| **Fix recommendation** | Enforce or warn against exceeding `VEHICLES[vehicleKey].maxPassengers` in `validateBookingInputs()` and `POST /api/bookings`. |

### BUG-005
| Field | Details |
| :--- | :--- |
| **Bug ID** | BUG-005 |
| **Priority** | **P2 — Medium** |
| **Category** | Frontend / UI |
| **File** | `public/index.html` |
| **Line** | `public/index.html:824-826, 872-874` |
| **Problem** | Footer social icons (Facebook, Instagram, Twitter) and legal links (`Privacy Policy`, `Terms of Service`, `Tariff Policy`) all use `href="#"`. Also `Tariff Policy` text is outdated after per-km rate removal. |
| **Evidence** | `Select-String -Pattern 'href="#"'` confirmed 6 placeholder links in footer. |
| **Impact** | Clicking these links jumps the user back to the top of the page; `Tariff Policy` contradicts the WhatsApp fare-discussion workflow. |
| **Fix recommendation** | Point social links to real profiles (or remove unconfigured ones), create simple modal/pages for Privacy & Terms, and remove `Tariff Policy`. |

### BUG-006
| Field | Details |
| :--- | :--- |
| **Bug ID** | BUG-006 |
| **Priority** | **P2 — Medium** |
| **Category** | Frontend / UI |
| **File** | `public/index.html` |
| **Line** | `public/index.html:115, 968-981` |
| **Problem** | Hero "Watch Video" button opens `#videoModal` displaying a static photo (`images/sunset-drive.jpg`) whose play button only triggers a toast `"Video preview loaded — live streaming coming soon!"`. |
| **Evidence** | `public/index.html:976` inline `onclick`. |
| **Impact** | Clicking "Watch Video" fails to play an actual video, reducing perceived polish. |
| **Fix recommendation** | Embed a real promotional video or remove the "Watch Video" button until a video is available. |

### BUG-007
| Field | Details |
| :--- | :--- |
| **Bug ID** | BUG-007 |
| **Priority** | **P2 — Medium** |
| **Category** | Performance / Repository Hygiene |
| **File** | `public/models/*`, `public/js/*`, `models/*`, `js/*` |
| **Line** | N/A (filesystem) |
| **Problem** | ~6.1 MB of unused 3D `.glb` models and `three.min.js` remain inside `public/`, increasing Vercel upload/bundle size unnecessarily. |
| **Evidence** | `models/` (5.37 MB) + `js/` (726 KB) have zero references in `index.html`, `style.css`, or `script.js`. |
| **Impact** | Slower Vercel deployments and wasted repository storage. |
| **Fix recommendation** | Archive or remove unused `models/`, `js/`, `public/models/`, `public/js/`, and `bookings.json` after user approval. |

### BUG-008
| Field | Details |
| :--- | :--- |
| **Bug ID** | BUG-008 |
| **Priority** | **P2 — Medium** |
| **Category** | Deployment / Maintainability |
| **File** | Root (`index.html`, `style.css`, `script.js`, `images/`) vs `public/` |
| **Line** | N/A |
| **Problem** | Frontend files are duplicated between repo root (for GitHub Pages root deployment) and `public/` (for Vercel & Express). Any edit to one without syncing to the other causes drift. |
| **Evidence** | Identical files maintained in both root and `public/`. |
| **Impact** | High risk of out-of-sync deployments between GitHub Pages and Vercel. |
| **Fix recommendation** | Add a simple sync step to `npm run build:frontend` or configure GitHub Pages to deploy from `/public` via GitHub Actions. |

### BUG-009
| Field | Details |
| :--- | :--- |
| **Bug ID** | BUG-009 |
| **Priority** | **P3 — Low** |
| **Category** | SEO / Browser Console |
| **File** | `public/index.html`, `public/` |
| **Line** | `public/index.html:1-25` |
| **Problem** | No `<link rel="icon">`, `favicon.ico`, `robots.txt`, or `sitemap.xml` exists in `public/`. |
| **Evidence** | Directory listing of `public/` and `<head>` inspection. |
| **Impact** | Browsers log a 404 request for `/favicon.ico` on page load; search engines lack sitemap/robots directives. |
| **Fix recommendation** | Add a lightweight SVG/PNG favicon, `robots.txt`, and `sitemap.xml` in `public/`. |

### BUG-010
| Field | Details |
| :--- | :--- |
| **Bug ID** | BUG-010 |
| **Priority** | **P3 — Low** |
| **Category** | Performance |
| **File** | `public/images/place-*.jpg`, `public/images/swift.png`, `public/images/suv.png` |
| **Line** | N/A |
| **Problem** | 8 destination poster images are 427–601 KB each (~4.2 MB total), `swift.png` is 451 KB, and unused `suv.png` is 991 KB. |
| **Evidence** | `Get-ChildItem public\images` size audit. |
| **Impact** | Slower mobile image downloads when scrolling Destinations and Fleet carousels. |
| **Fix recommendation** | Convert `place-*.jpg` and `swift.png` to compressed WebP (~60–120 KB each) and remove unused `suv.png`. |

### BUG-011
| Field | Details |
| :--- | :--- |
| **Bug ID** | BUG-011 |
| **Priority** | **P3 — Low** |
| **Category** | Backend / Dead Code |
| **File** | `server.js`, `auth.js`, `db.js` |
| **Line** | `server.js:244-312` |
| **Problem** | `/api/admin/*` endpoints remain in `server.js` even though `admin.html` and `admin.js` were removed at user request. |
| **Evidence** | `server.js` defines `/api/admin/login`, `/api/admin/bookings`, while no frontend admin UI exists. |
| **Impact** | Harmless (protected by `requireAdminAuth` and rate limiting), but unused until an admin UI is intentionally added in Stage 3. |
| **Fix recommendation** | Keep protected or disable via feature flag until Stage 3 Admin Dashboard is planned.
