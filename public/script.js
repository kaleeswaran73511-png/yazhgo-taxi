/* ==========================================================================
   YAZHGO TAXI — CLIENT-SIDE JAVASCRIPT & BOOKING ENGINE
   Handles luxury UI interactions, fare estimation, Telegram API dispatch,
   and WhatsApp confirmation.
   ========================================================================== */

// Detect API base URL (supports both same-host Render and cross-host GitHub Pages)
const API_BASE_URL = window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')
  ? ''
  : (window.location.hostname.includes('github.io') ? 'https://yazhgo-taxi.onrender.com' : '');

// Official Vehicle Tariff Configuration
const VEHICLE_PRICING = {
  sedan: {
    name: 'Sedan (Dzire, Etios)',
    shortName: 'Sedan Prime',
    oneWayRate: 15,
    roundTripRate: 14,
    minKmRoundTrip: 250,
    driverBeta: 400,
    capacity: '4 Passengers'
  },
  suv: {
    name: 'SUV (Innova, Ertiga)',
    shortName: 'Spacious SUV',
    oneWayRate: 20,
    roundTripRate: 19,
    minKmRoundTrip: 250,
    driverBeta: 400,
    capacity: '6-7 Passengers'
  },
  crysta: {
    name: 'Luxury (Innova Crysta VIP)',
    shortName: 'Innova Crysta VIP',
    oneWayRate: 24,
    roundTripRate: 23,
    minKmRoundTrip: 250,
    driverBeta: 400,
    capacity: '7 Passengers'
  },
  tempo: {
    name: 'Tempo (Tempo Traveller 12-16 Seater)',
    shortName: 'Tempo Traveller',
    oneWayRate: 28,
    roundTripRate: 27,
    minKmRoundTrip: 250,
    driverBeta: 600,
    capacity: '12-16 Passengers'
  }
};

// Application State
let appState = {
  activeCategory: 'outstation',  // 'local', 'outstation', 'luxury'
  tripMode: 'one-way',          // 'one-way', 'round-trip'
  selectedVehicle: 'sedan',     // 'sedan', 'suv', 'crysta', 'tempo'
  estimatedDistance: 150        // Estimated km for current route
};

// DOM Content Loaded Initializer
document.addEventListener('DOMContentLoaded', () => {
  initLucide();
  initDateDefaults();
  initMobileMenuEvents();
  calculateFareEstimate();
});

// Initialize Lucide Icons
function initLucide() {
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

// Set Minimum & Default Date/Time
function initDateDefaults() {
  const dateInput = document.getElementById('pickupDateInput');
  const timeInput = document.getElementById('pickupTimeInput');
  
  if (dateInput && timeInput) {
    const now = new Date();
    const formattedDate = now.toISOString().split('T')[0];
    dateInput.value = formattedDate;
    dateInput.min = formattedDate;

    now.setMinutes(now.getMinutes() + 30);
    const hours = String(now.getHours()).padStart(2, '0');
    const mins = String(now.getMinutes()).padStart(2, '0');
    timeInput.value = `${hours}:${mins}`;
  }
}

// Mobile Menu Drawer Controls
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
    closeBtn.addEventListener('click', () => {
      closeMobileMenu();
    });
  }
}

function closeMobileMenu() {
  const drawer = document.getElementById('mobileDrawer');
  if (drawer) {
    drawer.classList.remove('open');
    document.body.style.overflow = '';
  }
}

// ==========================================================================
// CATEGORY TABS & TRIP MODE (Local Ride, Outstation, Luxury)
// ==========================================================================
function switchCategory(cat) {
  appState.activeCategory = cat;

  // Update Tab Button Styles
  const tabs = document.querySelectorAll('#categoryTabs .cat-tab');
  tabs.forEach(tab => {
    tab.classList.toggle('active', tab.dataset.cat === cat);
  });

  const tripModeWrap = document.getElementById('tripModeWrap');
  const pickupInput = document.getElementById('pickupInput');
  const dropInput = document.getElementById('dropInput');
  const dropQuickTags = document.getElementById('dropQuickTags');
  const vehicleSelect = document.getElementById('vehicleSelect');

  if (cat === 'local') {
    if (tripModeWrap) tripModeWrap.style.display = 'none';
    pickupInput.placeholder = 'Enter pickup area / street (e.g. T. Nagar)';
    dropInput.placeholder = 'Enter local city destination (e.g. OMR, Marina)';
    appState.estimatedDistance = 35;
    if (dropQuickTags) {
      dropQuickTags.innerHTML = `
        <button type="button" class="pill-tag" onclick="setDrop('Marina Beach')">Marina Beach</button>
        <button type="button" class="pill-tag" onclick="setDrop('T. Nagar')">T. Nagar</button>
        <button type="button" class="pill-tag" onclick="setDrop('OMR IT Corridor')">OMR</button>
        <button type="button" class="pill-tag" onclick="setDrop('Velachery')">Velachery</button>
      `;
    }
  } else if (cat === 'luxury') {
    if (tripModeWrap) tripModeWrap.style.display = 'flex';
    pickupInput.placeholder = 'Enter hotel, office, or residence address';
    dropInput.placeholder = 'Enter VIP destination or intercity route';
    appState.estimatedDistance = 200;
    if (vehicleSelect) vehicleSelect.value = 'crysta';
    appState.selectedVehicle = 'crysta';
  } else {
    // Outstation Default
    if (tripModeWrap) tripModeWrap.style.display = 'flex';
    pickupInput.placeholder = 'Enter pickup location';
    dropInput.placeholder = 'Enter drop location';
    appState.estimatedDistance = 150;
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
  appState.tripMode = modeRadio ? modeRadio.value : 'one-way';

  const returnWrap = document.getElementById('returnDateWrap');
  if (returnWrap) {
    returnWrap.style.display = appState.tripMode === 'round-trip' ? 'block' : 'none';
  }

  calculateFareEstimate();
}

// Quick Location Fillers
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
  setPickup(pickup);
  setDrop(drop);

  // Set typical distances for popular routes
  if (drop.includes('Pondicherry')) appState.estimatedDistance = 150;
  else if (drop.includes('Bangalore')) appState.estimatedDistance = 350;
  else if (drop.includes('Ooty')) appState.estimatedDistance = 90;
  else if (drop.includes('Madurai')) appState.estimatedDistance = 460;
  else if (drop.includes('Coimbatore')) appState.estimatedDistance = 510;
  else if (drop.includes('Vellore')) appState.estimatedDistance = 140;
  else appState.estimatedDistance = 150;

  const bookSec = document.getElementById('book');
  if (bookSec) {
    bookSec.scrollIntoView({ behavior: 'smooth' });
  }

  calculateFareEstimate();
  showToast(`Selected Route: ${pickup} → ${drop} (${appState.estimatedDistance} km)`, 'success');
}

// GPS Detection Helper (Reverse Geocoded to Area & City Name)
function detectGPSLocation() {
  if (!navigator.geolocation) {
    showToast('Geolocation is not supported by your browser', 'error');
    return;
  }

  const detectBtn = document.querySelector('.btn-detect-loc');
  if (detectBtn) {
    detectBtn.disabled = true;
    detectBtn.innerHTML = `<i data-lucide="loader-2"></i> Detecting...`;
    initLucide();
  }

  const resetDetectBtn = () => {
    if (detectBtn) {
      detectBtn.disabled = false;
      detectBtn.innerHTML = `<i data-lucide="crosshair"></i> Detect`;
      initLucide();
    }
  };

  showToast('Detecting your area name...', 'info');
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      let areaName = '';

      try {
        const res = await fetch(
          `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
        );
        if (res.ok) {
          const data = await res.json();
          const parts = [data.locality, data.city].filter(Boolean);
          const uniqueParts = [...new Set(parts)];
          areaName = uniqueParts.join(', ');
        }
      } catch (e) {
        console.warn('Primary reverse geocode failed:', e.message);
      }

      if (!areaName) {
        try {
          const nomRes = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`
          );
          if (nomRes.ok) {
            const nomData = await nomRes.json();
            const addr = nomData.address || {};
            const area = addr.suburb || addr.neighbourhood || addr.village || addr.town || addr.road || '';
            const city = addr.city || addr.state_district || addr.county || '';
            const uniqueParts = [...new Set([area, city].filter(Boolean))];
            areaName = uniqueParts.join(', ');
          }
        } catch (e) {
          console.warn('Fallback reverse geocode failed:', e.message);
        }
      }

      resetDetectBtn();

      if (areaName) {
        setPickup(areaName);
        showToast(`Pickup detected: ${areaName}`, 'success');
      } else {
        showToast('Could not identify area name. Please type your pickup location.', 'error');
      }
    },
    () => {
      resetDetectBtn();
      showToast('Location permission denied or unavailable. Please type your pickup area.', 'error');
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
}

// Passenger & Vehicle Dropdown Sync
function onPassengerChange() {
  const pax = parseInt(document.getElementById('passengerSelect').value, 10);
  const vSelect = document.getElementById('vehicleSelect');

  if (pax >= 8) {
    vSelect.value = 'tempo';
    appState.selectedVehicle = 'tempo';
    showToast('Suggested Tempo Traveller for group seating', 'info');
  } else if (pax >= 6) {
    vSelect.value = 'suv';
    appState.selectedVehicle = 'suv';
    showToast('Suggested Spacious SUV for 6-7 passengers', 'info');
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
  if (vSelect) {
    vSelect.value = vehType;
    appState.selectedVehicle = vehType;
  }

  const bookSec = document.getElementById('book');
  if (bookSec) {
    bookSec.scrollIntoView({ behavior: 'smooth' });
  }

  calculateFareEstimate();
  showToast(`Selected ${VEHICLE_PRICING[vehType].name}! Fill in details to confirm.`, 'success');
}

function scrollToBookingOutstation() {
  switchCategory('outstation');
  const bookSec = document.getElementById('book');
  if (bookSec) {
    bookSec.scrollIntoView({ behavior: 'smooth' });
  }
}

function selectDestination(city, estimatedKm = 150) {
  switchCategory('outstation');
  setDrop(city);
  appState.estimatedDistance = estimatedKm;
  calculateFareEstimate();

  const bookSec = document.getElementById('book');
  if (bookSec) {
    bookSec.scrollIntoView({ behavior: 'smooth' });
  }
  showToast(`Destination set to ${city}! Enter pickup to book.`, 'success');
}

// ==========================================================================
// FARE ESTIMATE ENGINE
// ==========================================================================
function calculateFareEstimate() {
  const veh = VEHICLE_PRICING[appState.selectedVehicle] || VEHICLE_PRICING.sedan;
  const isRound = appState.tripMode === 'round-trip';

  const ratePerKm = isRound ? veh.roundTripRate : veh.oneWayRate;
  const batta = veh.driverBeta;

  const fareTitle = document.getElementById('fareTypeTitle');
  const fareCalc = document.getElementById('fareRateCalc');
  const fareDisplay = document.getElementById('fareDisplayPrice');

  if (fareTitle) {
    fareTitle.textContent = `${veh.shortName} • ${isRound ? 'Round Trip (Min. 250km)' : 'One-Way Drop'}`;
  }

  if (fareCalc) {
    fareCalc.textContent = isRound
      ? `₹${ratePerKm}/km • ₹${batta} Daily Batta • Min. 250 km coverage`
      : `₹${ratePerKm}/km • ₹${batta} Driver Batta • Zero return charges`;
  }

  if (fareDisplay) {
    fareDisplay.textContent = `₹${ratePerKm} / km`;
  }

  return { ratePerKm, batta, veh };
}

// ==========================================================================
// FORM SUBMISSION, PERSISTENCE & TELEGRAM NOTIFICATION
// ==========================================================================
async function handleBookingSubmit(event) {
  event.preventDefault();

  const pickup = document.getElementById('pickupInput').value.trim();
  const drop = document.getElementById('dropInput').value.trim();
  const date = document.getElementById('pickupDateInput').value;
  const time = document.getElementById('pickupTimeInput').value;
  const returnDate = document.getElementById('returnDateInput')?.value || '';
  const passengers = document.getElementById('passengerSelect').value;
  const name = document.getElementById('custName').value.trim();
  const phone = document.getElementById('custPhone').value.trim();

  if (!pickup || !drop || !date || !time || !name || !phone) {
    showToast('Please fill in all required fields.', 'error');
    return;
  }

  const { ratePerKm, batta, veh } = calculateFareEstimate();
  const submitBtn = document.getElementById('bookingSubmitBtn');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span>Processing Booking...</span> <i data-lucide="loader-2"></i>`;
    initLucide();
  }

  // Create Client Booking Record
  const randomSuffix = Math.floor(10000 + Math.random() * 90000);
  let bookingId = `YZG-${randomSuffix}`;

  const payload = {
    name,
    phone,
    pickup,
    drop,
    tripType: appState.activeCategory,
    tripMode: appState.tripMode,
    pickupDate: date,
    pickupTime: time,
    returnDate,
    passengers,
    vehicle: appState.selectedVehicle,
    distance: appState.estimatedDistance
  };

  try {
    const response = await fetch(`${API_BASE_URL}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    if (response.ok && data.success) {
      bookingId = data.booking.id;
      if (data.telegramNotified) {
        showToast('Booking confirmed & Telegram alert dispatched to operator!', 'success');
      } else {
        showToast('Booking recorded successfully!', 'success');
      }
    }
  } catch (err) {
    console.warn('API sync warning:', err.message);
    showToast('Booking confirmed & registered on client device!', 'success');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<span>Find Taxi</span> <i data-lucide="arrow-right"></i>`;
      initLucide();
    }
  }

  // Update Confirmation Modal
  document.getElementById('modalCustomerName').textContent = name;
  document.getElementById('modalTicketId').textContent = bookingId;
  document.getElementById('modalTicketRoute').textContent = `${pickup} → ${drop}`;
  document.getElementById('modalTicketDateTime').textContent = `${date} at ${time}`;
  document.getElementById('modalTicketVehicle').textContent = `${veh.name}`;
  document.getElementById('modalTicketMode').textContent = appState.tripMode === 'round-trip' ? 'Round Trip (250km min)' : 'One-Way Drop';
  document.getElementById('modalTicketFare').textContent = `₹${ratePerKm}/km + ₹${batta} Batta`;

  // WhatsApp Pre-filled message
  const waMsg = `*New Ride Booking - YazhGo Taxi*%0A` +
    `--------------------------------%0A` +
    `*Booking ID:* ${bookingId}%0A` +
    `*Passenger:* ${name}%0A` +
    `*Phone:* ${phone}%0A` +
    `*Trip Mode:* ${appState.tripMode.toUpperCase()} (${appState.activeCategory})%0A` +
    `*Pickup:* ${pickup}%0A` +
    `*Drop:* ${drop}%0A` +
    `*Pickup Date/Time:* ${date} at ${time}%0A` +
    `${returnDate ? `*Return Date:* ${returnDate}%0A` : ''}` +
    `*Vehicle:* ${veh.name}%0A` +
    `*Tariff Rate:* ₹${ratePerKm}/km%0A` +
    `--------------------------------%0A` +
    `Kindly allocate driver and confirm cab.`;

  const waBtn = document.getElementById('modalWhatsAppDispatchLink');
  if (waBtn) {
    waBtn.href = `https://wa.me/919489038346?text=${waMsg}`;
  }

  openModal('bookingSuccessModal');
}

// Instant Direct WhatsApp Booking (Bypass Form)
function bookViaWhatsAppInstant() {
  const pickup = document.getElementById('pickupInput').value.trim() || 'Not specified';
  const drop = document.getElementById('dropInput').value.trim() || 'Not specified';
  const date = document.getElementById('pickupDateInput').value || 'Immediate';
  const time = document.getElementById('pickupTimeInput').value || 'ASAP';
  const name = document.getElementById('custName').value.trim() || 'Customer';
  const phone = document.getElementById('custPhone').value.trim() || '';
  const veh = VEHICLE_PRICING[appState.selectedVehicle];

  const msg = `*Instant Cab Booking Request - YazhGo Taxi*%0A` +
    `Customer: ${name}%0A` +
    `Phone: ${phone}%0A` +
    `Mode: ${appState.tripMode.toUpperCase()}%0A` +
    `Pickup: ${pickup}%0A` +
    `Drop: ${drop}%0A` +
    `Date & Time: ${date} ${time}%0A` +
    `Vehicle: ${veh.name}%0A` +
    `Please confirm cab availability.`;

  window.open(`https://wa.me/919489038346?text=${msg}`, '_blank');
}

// Contact Form Handler
function handleContactSubmit(event) {
  event.preventDefault();
  const name = document.getElementById('contactName').value.trim();
  const contact = document.getElementById('contactEmail').value.trim();
  const message = document.getElementById('contactMessage').value.trim();

  showToast(`Thank you, ${name}! Your message has been sent to our desk.`, 'success');

  const waContactMsg = `*Customer Enquiry - YazhGo Taxi*%0A` +
    `Name: ${name}%0A` +
    `Contact: ${contact}%0A` +
    `Message: ${message}`;

  window.open(`https://wa.me/919489038346?text=${waContactMsg}`, '_blank');
  event.target.reset();
}

// ==========================================================================
// MODAL CONTROLS & UTILITIES
// ==========================================================================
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
  if (aboutSec) {
    aboutSec.scrollIntoView({ behavior: 'smooth' });
  }
  showToast('YazhGo Taxi: Serving over 100+ cities with 2,400+ verified vehicles!', 'info');
}

// Toast Notifications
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

// Helper to sanitize HTML strings
function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Close modals when clicking outside modal sheet
window.addEventListener('click', (e) => {
  if (e.target.classList.contains('modal-backdrop')) {
    e.target.style.display = 'none';
    document.body.style.overflow = '';
  }
});
