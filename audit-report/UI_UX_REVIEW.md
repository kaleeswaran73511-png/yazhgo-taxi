# UI/UX REVIEW — YAZHGO TAXI

## 1. Visual Design & Brand Identity
- **Strengths:** Cohesive luxury editorial palette (Charcoal-Olive `#1B2019`, Warm Linen `#F5EFEB`, Crisp White `#FFFFFF`, Champagne Gold `#C5A059`), `Playfair Display` + `Plus Jakarta Sans` typography, and clear visual hierarchy.
- **Tamil Nadu Map:** Self-contained deep-navy 38-district SVG map with external photo callouts and leader lines looks clean and legible without cluttering the state outline.

---

## 2. Mobile & Tablet Usability
- **Strengths:**
  - Off-canvas slide-out mobile drawer (`#mobileDrawer`).
  - `16px` input font-size rule prevents iOS Safari auto-zoom.
  - Horizontal snap-scroll carousels for **Our Fleet** and **Popular Destinations** with `"Swipe to explore"` hints.
  - `44px+` touch targets on buttons and quick-city chips.
  - Fixed bottom-right **WhatsApp** & **Call Cab** quick action buttons.

---

## 3. Usability Issues Found
1. **Phone Input Friction (`public/index.html:285`):** `pattern="[6-9][0-9]{9}"` + `maxlength="10"` rejects `+91` or spaces pasted from mobile contacts before JS can clean them.
2. **Passenger-to-Vehicle Mismatch:** Users can select `7 Persons` and manually keep `Sedan` selected without a capacity warning.
3. **Dead Footer Links & Video Modal:** Social links (`href="#"`), `Privacy Policy`, `Terms of Service`, `Tariff Policy` (`href="#"`), and `Watch Video` ("coming soon" toast) create dead-end interactions.
4. **Booking Form Reset After Submission:** After submitting an enquiry and closing the modal, the form fields remain filled (helpful for editing, but a subtle "Clear Form" or "New Enquiry" action would improve repeat bookings).
