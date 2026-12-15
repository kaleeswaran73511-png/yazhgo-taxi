/* ==========================================================================
   YAZHGO TAXI — CLIENT-SIDE BOOKING ENQUIRY ENGINE
   - Uses shared/vehicles.js (window.YAZHGO_VEHICLES) for vehicle metadata
   - Uses runtime env-config.js (window.__YAZHGO_CONFIG__) for API_BASE_URL
   - India (Asia/Kolkata) local date handling
   - Collects booking enquiries & opens WhatsApp to discuss fare directly
   ========================================================================== */

const RUNTIME_CONFIG = window.__YAZHGO_CONFIG__ || {};
const API_BASE_URL = (
  RUNTIME_CONFIG.API_BASE_URL ||
  (window.location.hostname.includes('github.io') || window.location.hostname.includes('vercel.app')
    ? 'https://yazhgo-taxi.onrender.com'
    : '')
).replace(/\/+$/, '');

const BUSINESS_WHATSAPP = RUNTIME_CONFIG.WHATSAPP_NUMBER || '919489038346';
const VEHICLES_META = window.YAZHGO_VEHICLES;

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
  initHeroArrivalPlayback();
});

function initHeroArrivalPlayback() {
  const stage = document.getElementById('heroArrivalStage');
  const video = document.getElementById('heroArrivalVideo');
  if (!stage || !video) return;

  const showStaticFallback = () => {
    try {
      video.pause();
    } catch (_) {
      // ignore
    }
    stage.classList.add('is-static');
  };

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);

  if (prefersReduced || saveData) {
    showStaticFallback();
    return;
  }

  try {
    if (sessionStorage.getItem('yazhgo_hero_arrival_played') === '1') {
      showStaticFallback();
      return;
    }
  } catch (_) {
    // ignore storage access errors
  }

  video.addEventListener('error', showStaticFallback, { once: true });
  video.addEventListener('ended', () => {
    try {
      sessionStorage.setItem('yazhgo_hero_arrival_played', '1');
    } catch (_) {
      // ignore
    }
  }, { once: true });

  const playPromise = video.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => {
      showStaticFallback();
    });
  }
}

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

  if (cat === 'local') {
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

  const bookSec = document.getElementById('book');
  if (bookSec) bookSec.scrollIntoView({ behavior: 'smooth' });
  showToast(`Route selected: ${pickup} → ${drop}. Enter your contact details to enquire.`, 'info');
}

function selectDestination(city) {
  switchCategory('outstation');
  setDrop(city);

  const bookSec = document.getElementById('book');
  if (bookSec) bookSec.scrollIntoView({ behavior: 'smooth' });
  showToast(`Destination set to ${city}. Enter pickup & contact details to enquire.`, 'info');
}

// ---------- Passenger & Vehicle Selection ----------
function onPassengerChange() {
  const pax = parseInt(document.getElementById('passengerSelect').value, 10);
  const vSelect = document.getElementById('vehicleSelect');

  if (pax >= 5 && vSelect && vSelect.value === 'sedan') {
    vSelect.value = 'suv';
    appState.selectedVehicle = 'suv';
    showToast('Switched vehicle preference to SUV for 5–7 passengers.', 'info');
  }
}

function onVehicleSelectChange() {
  const vSelect = document.getElementById('vehicleSelect');
  if (vSelect) {
    appState.selectedVehicle = vSelect.value;
    const pax = parseInt(document.getElementById('passengerSelect')?.value || '1', 10);
    const meta = VEHICLES_META.VEHICLES[vSelect.value];
    if (meta && pax > meta.maxPassengers) {
      showToast(`${meta.shortName} supports up to ${meta.maxPassengers} passengers. Please adjust passengers or choose SUV/Crysta.`, 'error');
    }
  }
}

function selectFleetAndScroll(vehType) {
  const vSelect = document.getElementById('vehicleSelect');
  if (vSelect && VEHICLES_META.VEHICLES[vehType]) {
    vSelect.value = vehType;
    appState.selectedVehicle = vehType;
  }

  const bookSec = document.getElementById('book');
  if (bookSec) bookSec.scrollIntoView({ behavior: 'smooth' });
  showToast(`Selected ${VEHICLES_META.VEHICLES[vehType].shortName}. Complete your enquiry details below.`, 'success');
}

function scrollToBookingOutstation() {
  switchCategory('outstation');
  const bookSec = document.getElementById('book');
  if (bookSec) bookSec.scrollIntoView({ behavior: 'smooth' });
}

// ---------- Booking Enquiry Validation & Submission ----------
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

function normalizeIndianPhone(rawPhone) {
  let digits = String(rawPhone || '').replace(/[^\d]/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits;
}

function resetBookingForm() {
  const form = document.getElementById('bookingForm');
  if (form) form.reset();

  clearBookingError();
  const statusBanner = document.getElementById('bookingStatusBanner');
  if (statusBanner) {
    statusBanner.textContent = '';
    statusBanner.style.display = 'none';
  }

  switchCategory('outstation');
  setTripMode('one-way');

  const vSelect = document.getElementById('vehicleSelect');
  if (vSelect) {
    vSelect.value = 'sedan';
    appState.selectedVehicle = 'sedan';
  }

  const today = getTodayIST();
  const dateInput = document.getElementById('pickupDateInput');
  if (dateInput) {
    dateInput.min = today;
    dateInput.value = today;
  }
  const returnDateInput = document.getElementById('returnDateInput');
  if (returnDateInput) {
    returnDateInput.min = today;
    returnDateInput.value = '';
  }

  const now = new Date();
  now.setMinutes(now.getMinutes() + 30);
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const timeInput = document.getElementById('pickupTimeInput');
  if (timeInput) timeInput.value = `${hh}:${mm}`;

  showToast('Booking form cleared.', 'info');
}

function validateBookingInputs() {
  const pickup = document.getElementById('pickupInput').value.trim();
  const drop = document.getElementById('dropInput').value.trim();
  const pickupDate = document.getElementById('pickupDateInput').value;
  const pickupTime = document.getElementById('pickupTimeInput').value;
  const returnDate = document.getElementById('returnDateInput')?.value || '';
  const passengers = parseInt(document.getElementById('passengerSelect').value, 10);
  const name = document.getElementById('custName').value.trim();
  const phoneInputEl = document.getElementById('custPhone');
  const phone = normalizeIndianPhone(phoneInputEl.value);
  const additionalRequirements = document.getElementById('additionalReqs')?.value.trim() || '';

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
    return { ok: false, message: 'Please enter a valid 10-digit Indian mobile number (with or without +91, starting with 6–9).' };
  }
  phoneInputEl.value = phone;

  const selection = VEHICLES_META.validateTripSelection({
    vehicle: appState.selectedVehicle,
    tripCategory: appState.activeCategory,
    tripMode: appState.tripMode
  });

  if (!selection.valid) {
    return { ok: false, message: selection.error };
  }

  const vehicleMeta = VEHICLES_META.VEHICLES[selection.vehicleKey];
  const maxPax = vehicleMeta ? vehicleMeta.maxPassengers : 7;
  if (passengers > maxPax) {
    return {
      ok: false,
      message: `${vehicleMeta.shortName} supports up to ${maxPax} passengers. Please select SUV or Innova Crysta for ${passengers} passengers.`
    };
  }

  return {
    ok: true,
    payload: {
      name,
      phone,
      pickup,
      drop,
      tripType: selection.tripCategory,
      tripMode: selection.tripMode,
      pickupDate,
      pickupTime,
      returnDate: selection.tripMode === 'round-trip' ? returnDate : '',
      passengers,
      vehicle: selection.vehicleKey,
      additionalRequirements
    },
    selection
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
  const statusBanner = document.getElementById('bookingStatusBanner');
  appState.isSubmitting = true;
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span>Submitting Enquiry...</span> <i data-lucide="loader-2"></i>`;
    initLucide();
  }
  if (statusBanner) {
    statusBanner.textContent = '';
    statusBanner.style.display = 'none';
  }

  const coldStartTimer = setTimeout(() => {
    if (statusBanner && appState.isSubmitting) {
      statusBanner.textContent = 'Connecting to YazhGo booking server (waking up server, please wait a few seconds)...';
      statusBanner.style.display = 'block';
    }
  }, 4500);

  try {
    const response = await fetch(`${API_BASE_URL}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validation.payload)
    });

    const data = await response.json().catch(() => null);

    if (!response.ok || !data || !data.success || !data.booking) {
      const errMsg = (data && data.message) || `Unable to submit enquiry (HTTP ${response.status}). Please retry or contact us on WhatsApp.`;
      showBookingError(errMsg);
      showToast(errMsg, 'error');
      return;
    }

    const booking = data.booking;
    const journeyLabel = booking.tripMode === 'round-trip' ? 'Round Trip' : (booking.tripCategory === 'local' ? 'Local Ride' : 'One Way');

    document.getElementById('modalCustomerName').textContent = booking.customerName;
    document.getElementById('modalTicketId').textContent = booking.bookingId;
    document.getElementById('modalTicketRoute').textContent = `${booking.pickup} → ${booking.drop}`;
    document.getElementById('modalTicketDateTime').textContent =
      `${booking.pickupDate} at ${booking.pickupTime}${booking.returnDate ? ` (Return: ${booking.returnDate})` : ''}`;
    document.getElementById('modalTicketVehicle').textContent = booking.vehicleName;
    document.getElementById('modalTicketMode').textContent =
      `${journeyLabel} • ${booking.passengers} Passenger${booking.passengers > 1 ? 's' : ''}`;

    const waUrl = buildWhatsAppUrl({
      bookingId: booking.bookingId,
      name: booking.customerName,
      phone: booking.phone,
      pickup: booking.pickup,
      drop: booking.drop,
      pickupDate: booking.pickupDate,
      pickupTime: booking.pickupTime,
      returnDate: booking.returnDate,
      tripMode: booking.tripMode,
      vehicleName: booking.vehicleName,
      passengers: booking.passengers,
      additionalRequirements: booking.additionalRequirements
    });

    const waBtn = document.getElementById('modalWhatsAppDispatchLink');
    const waFallback = document.getElementById('waFallbackNotice');
    if (waFallback) waFallback.style.display = 'none';
    if (waBtn) {
      waBtn.href = waUrl;
    }

    openModal('bookingSuccessModal');
    showToast('Booking enquiry saved! Click "Discuss Fare on WhatsApp" to continue.', 'success');
  } catch (err) {
    console.error('Booking enquiry submission error:', err);
    const offlineMsg = 'Unable to connect to the booking server right now. Please check your connection and retry, or click "Discuss Fare on WhatsApp".';
    showBookingError(offlineMsg);
    showToast(offlineMsg, 'error');
  } finally {
    clearTimeout(coldStartTimer);
    if (statusBanner) {
      statusBanner.textContent = '';
      statusBanner.style.display = 'none';
    }
    appState.isSubmitting = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<span>Submit Booking Enquiry</span> <i data-lucide="arrow-right"></i>`;
      initLucide();
    }
  }
}

function buildWhatsAppMessage(details) {
  const journeyLabel = details.tripMode === 'round-trip' ? 'Round Trip' : 'One Way';
  const lines = [
    'Hello YazhGo Taxi,',
    '',
    'I would like to enquire about a taxi booking.',
    '',
    details.bookingId ? `Reference ID: ${details.bookingId}` : null,
    `Customer Name: ${details.name}`,
    `Mobile Number: ${details.phone}`,
    `Pickup Location: ${details.pickup}`,
    `Drop Location: ${details.drop}`,
    `Travel Date: ${details.pickupDate}`,
    details.returnDate ? `Return Date: ${details.returnDate}` : null,
    `Pickup Time: ${details.pickupTime}`,
    `Journey Type: ${journeyLabel}`,
    `Vehicle Preference: ${details.vehicleName}`,
    `Passengers: ${details.passengers}`,
    `Additional Requirements: ${details.additionalRequirements || 'None'}`,
    '',
    'Please confirm vehicle availability and discuss the final fare and booking details.',
    '',
    'Thank you.'
  ].filter((line) => line !== null);

  return lines.join('\n');
}

function buildWhatsAppUrl(details) {
  const msg = buildWhatsAppMessage(details);
  return `https://wa.me/${BUSINESS_WHATSAPP}?text=${encodeURIComponent(msg)}`;
}

function openWhatsAppSafely(url) {
  const win = window.open(url, '_blank', 'noopener');
  if (!win) {
    const msg = `Could not open WhatsApp automatically (popup blocked). Please message us directly on WhatsApp at +${BUSINESS_WHATSAPP}.`;
    const waFallback = document.getElementById('waFallbackNotice');
    if (waFallback) {
      waFallback.textContent = msg;
      waFallback.style.display = 'block';
    }
    showBookingError(msg);
    showToast(msg, 'error');
    return false;
  }
  return true;
}

function handleWhatsAppLinkClick(event) {
  const href = event.currentTarget?.href;
  if (!href || href === '#') {
    event.preventDefault();
    return;
  }
  event.preventDefault();
  showToast('Opening WhatsApp to discuss your fare...', 'info');
  openWhatsAppSafely(href);
}

// ---------- Direct WhatsApp Enquiry Button (Validated, No Automatic Fare) ----------
function bookViaWhatsAppInstant() {
  clearBookingError();
  const validation = validateBookingInputs();
  if (!validation.ok) {
    showBookingError(validation.message);
    showToast(validation.message, 'error');
    return;
  }

  const p = validation.payload;
  const s = validation.selection;
  const url = buildWhatsAppUrl({
    name: p.name,
    phone: p.phone,
    pickup: p.pickup,
    drop: p.drop,
    pickupDate: p.pickupDate,
    pickupTime: p.pickupTime,
    returnDate: p.returnDate,
    tripMode: s.tripMode,
    vehicleName: s.vehicleName,
    passengers: p.passengers,
    additionalRequirements: p.additionalRequirements
  });

  showToast('Opening WhatsApp with your booking enquiry...', 'info');
  openWhatsAppSafely(url);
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
    `Hello YazhGo Taxi,\n\n` +
    `Customer Enquiry:\n` +
    `Name: ${name}\n` +
    `Contact: ${contact}\n` +
    `Message: ${message}`;

  showToast('Opening WhatsApp to send your enquiry...', 'info');
  if (openWhatsAppSafely(`https://wa.me/${BUSINESS_WHATSAPP}?text=${encodeURIComponent(waContactMsg)}`)) {
    event.target.reset();
  }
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
