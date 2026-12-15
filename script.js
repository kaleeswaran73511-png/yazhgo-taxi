/* ==========================================================================
   YAZHGO TAXI — CLIENT-SIDE BOOKING ENGINE
   - Uses shared/pricing.js (window.YAZHGO_PRICING) as single source of truth
   - Uses runtime env-config.js (window.__YAZHGO_CONFIG__) for API_BASE_URL
   - India (Asia/Kolkata) local date handling
   - Strict validation, duplicate submission guard, and honest API errors
   ========================================================================== */

const RUNTIME_CONFIG = window.__YAZHGO_CONFIG__ || {};
const API_BASE_URL = (
  RUNTIME_CONFIG.API_BASE_URL ||
  (window.location.hostname.includes('github.io') || window.location.hostname.includes('vercel.app')
    ? 'https://yazhgo-taxi.onrender.com'
    : '')
).replace(/\/+$/, '');

const BUSINESS_WHATSAPP = RUNTIME_CONFIG.WHATSAPP_NUMBER || '919489038346';
const PRICING = window.YAZHGO_PRICING;

// Application State
const appState = {
  activeCategory: 'outstation', // 'local' | 'outstation' | 'luxury'
  tripMode: 'one-way',          // 'one-way' | 'round-trip'
  selectedVehicle: 'sedan',     // 'sedan' | 'suv' | 'crysta'
  isSubmitting: false
};

document.addEventListener('DOMContentLoaded', () => {
  initLucide();
  initDateDefaultsIST();
  initMobileMenuEvents();
  initDateListeners();
  calculateFareEstimate();
});

function initLucide() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

// ---------- India (Asia/Kolkata) Local Date & Time Helpers ----------
function getTodayIST() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

function getDefaultTimeIST() {
  const future = new Date(Date.now() + 30 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(future);

  const hour = parts.find((p) => p.type === 'hour')?.value || '10';
  const minute = parts.find((p) => p.type === 'minute')?.value || '00';
  return `${hour === '24' ? '00' : hour}:${minute}`;
}

function initDateDefaultsIST() {
  const today = getTodayIST();
  const dateInput = document.getElementById('pickupDateInput');
  const timeInput = document.getElementById('pickupTimeInput');
  const returnInput = document.getElementById('returnDateInput');

  if (dateInput) {
    dateInput.min = today;
    dateInput.value = today;
  }
  if (returnInput) {
    returnInput.min = today;
  }
  if (timeInput) {
    timeInput.value = getDefaultTimeIST();
  }
}

function initDateListeners() {
  const dateInput = document.getElementById('pickupDateInput');
  const returnInput = document.getElementById('returnDateInput');
  if (dateInput && returnInput) {
    dateInput.addEventListener('change', () => {
      const minRet = dateInput.value || getTodayIST();
      returnInput.min = minRet;
      if (returnInput.value && returnInput.value < minRet) {
        returnInput.value = minRet;
      }
    });
  }
}

// ---------- Mobile Navigation Drawer ----------
function initMobileMenuEvents() {
  const toggleBtn = document.getElementById('mobileToggle');
  const closeBtn = document.getElementById('drawerClose');
  const drawer = document.getElementById('mobileDrawer');

  if (toggleBtn && drawer) {
    toggleBtn.addEventListener('click', () => {
      drawer.classList.add('open');
      document.body.style.overflow = 'hidden';
    });
  }
  if (closeBtn && drawer) {
    closeBtn.addEventListener('click', closeMobileMenu);
  }
}

function closeMobileMenu() {
  const drawer = document.getElementById('mobileDrawer');
  if (drawer) {
    drawer.classList.remove('open');
    document.body.style.overflow = '';
  }
}

// ---------- Category Tabs & Trip Mode ----------
function switchCategory(cat) {
  appState.activeCategory = cat;

  document.querySelectorAll('#categoryTabs .cat-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.cat === cat);
  });

  const tripModeWrap = document.getElementById('tripModeWrap');
  const returnWrap = document.getElementById('returnDateWrap');
  const returnInput = document.getElementById('returnDateInput');
  const pickupInput = document.getElementById('pickupInput');
  const dropInput = document.getElementById('dropInput');
  const dropQuickTags = document.getElementById('dropQuickTags');
  const vehicleSelect = document.getElementById('vehicleSelect');
  const distanceInput = document.getElementById('distanceInput');

  if (cat === 'local') {
    // Reset round-trip state when switching to local
    appState.tripMode = 'one-way';
    const oneWayRadio = document.querySelector('input[name="tripMode"][value="one-way"]');
    if (oneWayRadio) oneWayRadio.checked = true;
    if (tripModeWrap) tripModeWrap.style.display = 'none';
    if (returnWrap) returnWrap.style.display = 'none';
    if (returnInput) {
      returnInput.value = '';
      returnInput.required = false;
    }

    if (pickupInput) pickupInput.placeholder = 'Enter pickup area / street (e.g. T. Nagar)';
    if (dropInput) dropInput.placeholder = 'Enter local destination (e.g. OMR, Marina)';
    if (distanceInput && (!distanceInput.value || Number(distanceInput.value) > 80)) {
      distanceInput.value = '25';
    }
    if (dropQuickTags) {
      dropQuickTags.innerHTML = `
        <button type="button" class="pill-tag" onclick="setDrop('Marina Beach')">Marina Beach</button>
        <button type="button" class="pill-tag" onclick="setDrop('T. Nagar')">T. Nagar</button>
        <button type="button" class="pill-tag" onclick="setDrop('OMR IT Corridor')">OMR</button>
        <button type="button" class="pill-tag" onclick="setDrop('Velachery')">Velachery</button>
      `;
    }
  } else {
    if (tripModeWrap) tripModeWrap.style.display = 'flex';
    updateTripMode();

    if (cat === 'luxury') {
      if (pickupInput) pickupInput.placeholder = 'Enter hotel, office, or residence address';
      if (dropInput) dropInput.placeholder = 'Enter destination or intercity route';
      if (vehicleSelect) vehicleSelect.value = 'crysta';
      appState.selectedVehicle = 'crysta';
    } else {
      if (pickupInput) pickupInput.placeholder = 'Enter pickup location';
      if (dropInput) dropInput.placeholder = 'Enter drop location';
    }

    if (dropQuickTags) {
      dropQuickTags.innerHTML = `
        <button type="button" class="pill-tag" onclick="setDrop('Pondicherry')">Pondicherry</button>
        <button type="button" class="pill-tag" onclick="setDrop('Bangalore')">Bangalore</button>
        <button type="button" class="pill-tag" onclick="setDrop('Coimbatore')">Coimbatore</button>
        <button type="button" class="pill-tag" onclick="setDrop('Madurai')">Madurai</button>
        <button type="button" class="pill-tag" onclick="setDrop('Tirupati')">Tirupati</button>
      `;
    }
  }

  calculateFareEstimate();
}

function updateTripMode() {
  const modeRadio = document.querySelector('input[name="tripMode"]:checked');
  appState.tripMode = appState.activeCategory === 'local'
    ? 'one-way'
    : (modeRadio ? modeRadio.value : 'one-way');

  const returnWrap = document.getElementById('returnDateWrap');
  const returnInput = document.getElementById('returnDateInput');
  const pickupDateInput = document.getElementById('pickupDateInput');

  if (appState.tripMode === 'round-trip') {
    if (returnWrap) returnWrap.style.display = 'block';
    if (returnInput) {
      returnInput.required = true;
      const minDate = (pickupDateInput && pickupDateInput.value) || getTodayIST();
      returnInput.min = minDate;
      if (!returnInput.value || returnInput.value < minDate) {
        returnInput.value = minDate;
      }
    }
  } else {
    if (returnWrap) returnWrap.style.display = 'none';
    if (returnInput) {
      returnInput.required = false;
      returnInput.value = '';
    }
  }

  calculateFareEstimate();
}

// ---------- Quick Location & Destination Fillers ----------
function setPickup(location) {
  const input = document.getElementById('pickupInput');
  if (input) {
    input.value = location;
    showToast(`Pickup set: ${location}`, 'info');
  }
}

function setDrop(location) {
  const input = document.getElementById('dropInput');
  if (input) {
    input.value = location;
    showToast(`Drop set: ${location}`, 'info');
  }
}

function setQuickRoute(pickup, drop) {
  switchCategory('outstation');
  setPickup(pickup);
  setDrop(drop);

  const approxDistances = {
    Pondicherry: 150,
    Bangalore: 350,
    Ooty: 90,
    Madurai: 460,
    Rameswaram: 175,
    Vellore: 140
  };
  const matchedKey = Object.keys(approxDistances).find((k) => drop.includes(k));
  const distInput = document.getElementById('distanceInput');
  if (distInput && matchedKey) {
    distInput.value = String(approxDistances[matchedKey]);
    const helper = document.getElementById('distanceHelperText');
    if (helper) {
      helper.textContent = `Approximate route distance (${approxDistances[matchedKey]} km) pre-filled — adjust if your pickup/drop differs.`;
    }
  }

  const bookSec = document.getElementById('book');
  if (bookSec) bookSec.scrollIntoView({ behavior: 'smooth' });
  calculateFareEstimate();
}

function selectDestination(city, approxKm) {
  switchCategory('outstation');
  setDrop(city);

  const distInput = document.getElementById('distanceInput');
  if (distInput && approxKm) {
    distInput.value = String(approxKm);
    const helper = document.getElementById('distanceHelperText');
    if (helper) {
      helper.textContent = `Approximate route distance (${approxKm} km from Chennai) pre-filled — update km for your exact pickup city.`;
    }
  }

  calculateFareEstimate();
  const bookSec = document.getElementById('book');
  if (bookSec) bookSec.scrollIntoView({ behavior: 'smooth' });
  showToast(`Destination set to ${city}. Verify pickup & distance to confirm.`, 'info');
}

// ---------- Optional Live Route Distance Lookup ----------
async function calculateRouteDistance() {
  const pickup = document.getElementById('pickupInput')?.value.trim();
  const drop = document.getElementById('dropInput')?.value.trim();
  const helper = document.getElementById('distanceHelperText');
  const btn = document.getElementById('calcRouteBtn');

  if (!pickup || !drop) {
    showToast('Enter both pickup and drop locations first.', 'error');
    return;
  }

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Checking...';
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/distance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pickup, drop })
    });
    const data = await res.json();

    if (res.ok && data.available && data.distanceKm) {
      const distInput = document.getElementById('distanceInput');
      if (distInput) distInput.value = String(data.distanceKm);
      if (helper) {
        helper.textContent = `Estimated route distance: ${data.distanceKm} km${data.durationText ? ` (${data.durationText})` : ''}.`;
      }
      calculateFareEstimate();
      showToast(`Route distance updated: ${data.distanceKm} km`, 'success');
    } else {
      if (helper) {
        helper.textContent = data.message || 'Live route service unavailable. Please enter your estimated distance in km.';
      }
      showToast(data.message || 'Live route service unavailable — please enter km manually.', 'info');
    }
  } catch {
    if (helper) {
      helper.textContent = 'Could not reach route distance service. Please enter your estimated distance in km.';
    }
    showToast('Distance service unavailable — please enter km manually.', 'info');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="compass"></i> Check Route`;
      initLucide();
    }
  }
}

// ---------- Passenger & Vehicle Selection ----------
function onPassengerChange() {
  const pax = parseInt(document.getElementById('passengerSelect').value, 10);
  const vSelect = document.getElementById('vehicleSelect');

  if (pax >= 5 && vSelect && vSelect.value === 'sedan') {
    vSelect.value = 'suv';
    appState.selectedVehicle = 'suv';
    showToast('Switched to SUV for 5–7 passengers.', 'info');
  }
  calculateFareEstimate();
}

function onVehicleSelectChange() {
  const vSelect = document.getElementById('vehicleSelect');
  if (vSelect) {
    appState.selectedVehicle = vSelect.value;
  }
  calculateFareEstimate();
}

function selectFleetAndScroll(vehType) {
  const vSelect = document.getElementById('vehicleSelect');
  if (vSelect && PRICING.VEHICLES[vehType]) {
    vSelect.value = vehType;
    appState.selectedVehicle = vehType;
  }

  const bookSec = document.getElementById('book');
  if (bookSec) bookSec.scrollIntoView({ behavior: 'smooth' });
  calculateFareEstimate();
  showToast(`Selected ${PRICING.VEHICLES[vehType].shortName}. Complete trip details to book.`, 'success');
}

function scrollToBookingOutstation() {
  switchCategory('outstation');
  const bookSec = document.getElementById('book');
  if (bookSec) bookSec.scrollIntoView({ behavior: 'smooth' });
}

// ---------- Fare Estimate Engine (Uses Shared Central Pricing) ----------
function calculateFareEstimate() {
  const distanceVal = document.getElementById('distanceInput')?.value;
  const result = PRICING.calculateFare({
    vehicle: appState.selectedVehicle,
    tripCategory: appState.activeCategory,
    tripMode: appState.tripMode,
    distanceKm: distanceVal
  });

  const fareTitle = document.getElementById('fareTypeTitle');
  const fareCalc = document.getElementById('fareRateCalc');
  const fareDisplay = document.getElementById('fareDisplayPrice');

  if (!result.valid) {
    if (fareTitle) fareTitle.textContent = 'Enter valid trip distance';
    if (fareCalc) fareCalc.textContent = result.error;
    if (fareDisplay) fareDisplay.textContent = '—';
    return result;
  }

  const modeLabel = result.tripMode === 'round-trip' ? 'Round Trip' : (result.tripCategory === 'local' ? 'Local Ride' : 'One-Way Drop');
  if (fareTitle) {
    fareTitle.textContent = `${result.vehicleShortName} • ${modeLabel}`;
  }

  if (fareCalc) {
    if (result.tripMode === 'round-trip') {
      fareCalc.textContent = result.minKmApplied
        ? `Min. ${result.billableKm} km coverage × ₹${result.appliedRate}/km (Actual: ${result.distanceKm} km)`
        : `${result.billableKm} km × ₹${result.appliedRate}/km`;
    } else {
      fareCalc.textContent = `${result.billableKm} km × ₹${result.appliedRate}/km`;
    }
  }

  if (fareDisplay) {
    fareDisplay.textContent = `₹${result.totalFare.toLocaleString('en-IN')}`;
  }

  return result;
}

// ---------- Booking Form Validation & Submission ----------
function showBookingError(msg) {
  const banner = document.getElementById('bookingErrorBanner');
  if (banner) {
    banner.textContent = msg;
    banner.style.display = 'block';
  }
}

function clearBookingError() {
  const banner = document.getElementById('bookingErrorBanner');
  if (banner) {
    banner.textContent = '';
    banner.style.display = 'none';
  }
}

function validateBookingInputs() {
  const pickup = document.getElementById('pickupInput').value.trim();
  const drop = document.getElementById('dropInput').value.trim();
  const pickupDate = document.getElementById('pickupDateInput').value;
  const pickupTime = document.getElementById('pickupTimeInput').value;
  const returnDate = document.getElementById('returnDateInput')?.value || '';
  const passengers = parseInt(document.getElementById('passengerSelect').value, 10);
  const distance = Number(document.getElementById('distanceInput').value);
  const name = document.getElementById('custName').value.trim();
  const phone = document.getElementById('custPhone').value.trim().replace(/\s+/g, '');

  const todayIST = getTodayIST();

  if (pickup.length < 2) return { ok: false, message: 'Please enter a valid pickup location.' };
  if (drop.length < 2) return { ok: false, message: 'Please enter a valid drop location.' };
  if (!pickupDate || pickupDate < todayIST) return { ok: false, message: 'Pickup date cannot be in the past.' };
  if (!pickupTime) return { ok: false, message: 'Please select a pickup time.' };

  if (appState.activeCategory !== 'local' && appState.tripMode === 'round-trip') {
    if (!returnDate) return { ok: false, message: 'Please select a return date for your round trip.' };
    if (returnDate < pickupDate) return { ok: false, message: 'Return date cannot be earlier than pickup date.' };
  }

  if (name.length < 2) return { ok: false, message: 'Please enter your full name (at least 2 characters).' };
  if (!/^[6-9][0-9]{9}$/.test(phone)) {
    return { ok: false, message: 'Please enter a valid 10-digit Indian mobile number (starting with 6–9).' };
  }

  const fareCheck = PRICING.calculateFare({
    vehicle: appState.selectedVehicle,
    tripCategory: appState.activeCategory,
    tripMode: appState.tripMode,
    distanceKm: distance
  });

  if (!fareCheck.valid) {
    return { ok: false, message: fareCheck.error };
  }

  return {
    ok: true,
    payload: {
      name,
      phone,
      pickup,
      drop,
      tripType: appState.activeCategory,
      tripMode: fareCheck.tripMode,
      pickupDate,
      pickupTime,
      returnDate: fareCheck.tripMode === 'round-trip' ? returnDate : '',
      passengers,
      vehicle: fareCheck.vehicleKey,
      distance: fareCheck.distanceKm
    },
    fareCheck
  };
}

async function handleBookingSubmit(event) {
  event.preventDefault();
  if (appState.isSubmitting) return;

  clearBookingError();
  const validation = validateBookingInputs();
  if (!validation.ok) {
    showBookingError(validation.message);
    showToast(validation.message, 'error');
    return;
  }

  const submitBtn = document.getElementById('bookingSubmitBtn');
  appState.isSubmitting = true;
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span>Saving Booking...</span> <i data-lucide="loader-2"></i>`;
    initLucide();
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validation.payload)
    });

    const data = await response.json().catch(() => null);

    if (!response.ok || !data || !data.success || !data.booking) {
      const errMsg = (data && data.message) || `Booking failed (HTTP ${response.status}). Please retry or book via WhatsApp.`;
      showBookingError(errMsg);
      showToast(errMsg, 'error');
      return;
    }

    const booking = data.booking;

    document.getElementById('modalCustomerName').textContent = booking.customerName;
    document.getElementById('modalTicketId').textContent = booking.bookingId;
    document.getElementById('modalTicketRoute').textContent = `${booking.pickup} → ${booking.drop}`;
    document.getElementById('modalTicketDateTime').textContent =
      `${booking.pickupDate} at ${booking.pickupTime}${booking.returnDate ? ` (Return: ${booking.returnDate})` : ''}`;
    document.getElementById('modalTicketVehicle').textContent = booking.vehicleName;
    document.getElementById('modalTicketMode').textContent =
      `${booking.tripMode === 'round-trip' ? 'Round Trip' : 'One-Way Drop'} • ${booking.billableKm} km billable`;
    document.getElementById('modalTicketFare').textContent =
      `₹${Number(booking.totalFare).toLocaleString('en-IN')} (₹${booking.appliedRate}/km)`;

    const statusDesc = document.getElementById('modalStatusDescription');
    if (statusDesc) {
      statusDesc.innerHTML = data.telegramNotified
        ? `Thank you, <strong>${escapeHtml(booking.customerName)}</strong>! Your booking is saved and our dispatch team has been notified on Telegram.`
        : `Thank you, <strong>${escapeHtml(booking.customerName)}</strong>! Your booking is saved (ID: <strong>${escapeHtml(booking.bookingId)}</strong>). Automated Telegram alert could not be delivered right now — you can also send details via WhatsApp below.`;
    }

    const waMsg = buildWhatsAppMessage({
      bookingId: booking.bookingId,
      name: booking.customerName,
      phone: booking.phone,
      pickup: booking.pickup,
      drop: booking.drop,
      tripMode: booking.tripMode,
      tripCategory: booking.tripCategory,
      pickupDate: booking.pickupDate,
      pickupTime: booking.pickupTime,
      returnDate: booking.returnDate,
      vehicleName: booking.vehicleName,
      distanceKm: booking.distanceKm,
      billableKm: booking.billableKm,
      appliedRate: booking.appliedRate,
      totalFare: booking.totalFare
    });

    const waBtn = document.getElementById('modalWhatsAppDispatchLink');
    if (waBtn) {
      waBtn.href = `https://wa.me/${BUSINESS_WHATSAPP}?text=${encodeURIComponent(waMsg)}`;
    }

    openModal('bookingSuccessModal');
    showToast('Booking confirmed and saved!', 'success');
  } catch (err) {
    console.error('Booking submission error:', err);
    const offlineMsg = 'Unable to connect to the booking server right now. Please check your connection and retry, or use Book via WhatsApp.';
    showBookingError(offlineMsg);
    showToast(offlineMsg, 'error');
  } finally {
    appState.isSubmitting = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<span>Confirm Booking</span> <i data-lucide="arrow-right"></i>`;
      initLucide();
    }
  }
}

function buildWhatsAppMessage(details) {
  const lines = [
    '*YazhGo Taxi — Booking Request*',
    details.bookingId ? `Booking ID: ${details.bookingId}` : null,
    `Customer: ${details.name}`,
    `Phone: ${details.phone}`,
    `Trip: ${String(details.tripCategory || '').toUpperCase()} (${details.tripMode})`,
    `Pickup: ${details.pickup}`,
    `Drop: ${details.drop}`,
    `Pickup Date/Time: ${details.pickupDate} at ${details.pickupTime}`,
    details.returnDate ? `Return Date: ${details.returnDate}` : null,
    `Vehicle: ${details.vehicleName}`,
    `Distance: ${details.distanceKm} km (Billable: ${details.billableKm} km)`,
    `Rate: ₹${details.appliedRate}/km`,
    `Estimated Total Fare: ₹${Number(details.totalFare).toLocaleString('en-IN')}`
  ].filter(Boolean);

  return lines.join('\n');
}

// ---------- WhatsApp Direct Handoff (Validated & Honest) ----------
function bookViaWhatsAppInstant() {
  clearBookingError();
  const validation = validateBookingInputs();
  if (!validation.ok) {
    showBookingError(validation.message);
    showToast(validation.message, 'error');
    return;
  }

  const p = validation.payload;
  const f = validation.fareCheck;
  const msg = buildWhatsAppMessage({
    name: p.name,
    phone: p.phone,
    pickup: p.pickup,
    drop: p.drop,
    tripMode: f.tripMode,
    tripCategory: f.tripCategory,
    pickupDate: p.pickupDate,
    pickupTime: p.pickupTime,
    returnDate: p.returnDate,
    vehicleName: f.vehicleName,
    distanceKm: f.distanceKm,
    billableKm: f.billableKm,
    appliedRate: f.appliedRate,
    totalFare: f.totalFare
  });

  showToast('Opening WhatsApp with your booking details...', 'info');
  window.open(`https://wa.me/${BUSINESS_WHATSAPP}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
}

// ---------- Contact Form (Honest WhatsApp Handoff) ----------
function handleContactSubmit(event) {
  event.preventDefault();
  const name = document.getElementById('contactName').value.trim();
  const contact = document.getElementById('contactEmail').value.trim();
  const message = document.getElementById('contactMessage').value.trim();

  if (name.length < 2 || !contact || message.length < 4) {
    showToast('Please fill in your name, contact info, and message.', 'error');
    return;
  }

  const waContactMsg =
    `*Customer Enquiry — YazhGo Taxi*\n` +
    `Name: ${name}\n` +
    `Contact: ${contact}\n` +
    `Message: ${message}`;

  showToast('Opening WhatsApp to send your enquiry...', 'info');
  window.open(`https://wa.me/${BUSINESS_WHATSAPP}?text=${encodeURIComponent(waContactMsg)}`, '_blank', 'noopener');
  event.target.reset();
}

// ---------- Modal & Toast Utilities ----------
function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    initLucide();
  }
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.style.display = 'none';
    document.body.style.overflow = '';
  }
}

function openVideoModal() {
  openModal('videoModal');
}

function openAboutModal() {
  const aboutSec = document.getElementById('about');
  if (aboutSec) aboutSec.scrollIntoView({ behavior: 'smooth' });
  showToast('YazhGo Taxi: Serving 100+ cities across South India.', 'info');
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;

  let iconName = 'info';
  if (type === 'success') iconName = 'check-circle';
  if (type === 'error') iconName = 'alert-circle';

  toast.innerHTML = `<i data-lucide="${iconName}"></i> <span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);
  initLucide();

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(15px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

window.addEventListener('click', (e) => {
  if (e.target.classList && e.target.classList.contains('modal-backdrop')) {
    e.target.style.display = 'none';
    document.body.style.overflow = '';
  }
});
