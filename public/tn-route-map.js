/* ==========================================================================
   YAZHGO TAXI — ACCURATE TAMIL NADU 38-DISTRICT ROUTE NETWORK MAP
   - Uses Leaflet + authentic 38-district GeoJSON (data/tamilnadu-districts.geojson)
   - Places 16 destinations at exact lat/lng coordinates with real thumbnails
   - Displays 12 illustrative intercity route connections (clearly labelled)
   ========================================================================== */
(function () {
  'use strict';

  const TN_DESTINATIONS = [
    {
      id: 'chennai',
      name: 'Chennai',
      district: 'Chennai',
      lat: 13.0827,
      lng: 80.2707,
      img: 'images/place-chennai.jpg',
      labelDir: 'left',
      desc: 'Tamil Nadu’s coastal capital hub — Marina Beach, Chennai Airport (MAA), and Central Station.',
      routes: ['Salem', 'Tiruchirappalli', 'Madurai', 'Coimbatore']
    },
    {
      id: 'vellore',
      name: 'Vellore',
      district: 'Vellore',
      lat: 12.9165,
      lng: 79.1325,
      img: 'images/dest-vellore.jpg',
      labelDir: 'top',
      desc: 'Historic fort city famous for Vellore Fort, CMC Hospital, and Golden Temple at Sripuram.',
      routes: ['Chennai', 'Hosur', 'Salem']
    },
    {
      id: 'hosur',
      name: 'Hosur',
      district: 'Krishnagiri',
      lat: 12.7409,
      lng: 77.8253,
      img: 'images/dest-hosur.jpg',
      labelDir: 'left',
      desc: 'Thriving industrial gateway on the Tamil Nadu–Karnataka border near Bangalore.',
      routes: ['Vellore', 'Salem']
    },
    {
      id: 'yercaud',
      name: 'Yercaud',
      district: 'Salem',
      lat: 11.7753,
      lng: 78.2090,
      img: 'images/dest-yercaud.jpg',
      labelDir: 'top',
      desc: 'Serene Shevaroy Hills getaway known for coffee estates, Emerald Lake, and misty viewpoints.',
      routes: ['Salem']
    },
    {
      id: 'salem',
      name: 'Salem',
      district: 'Salem',
      lat: 11.6643,
      lng: 78.1460,
      img: 'images/dest-salem.jpg',
      labelDir: 'bottom',
      desc: 'Major central junction connecting Chennai, Bangalore, Yercaud, Erode, and Madurai.',
      routes: ['Chennai', 'Erode', 'Madurai', 'Yercaud']
    },
    {
      id: 'erode',
      name: 'Erode',
      district: 'Erode',
      lat: 11.3410,
      lng: 77.7172,
      img: 'images/dest-erode.jpg',
      labelDir: 'left',
      desc: 'Cauvery riverfront commercial city known as the Turmeric City and textile hub.',
      routes: ['Salem', 'Coimbatore']
    },
    {
      id: 'ooty',
      name: 'Ooty',
      district: 'The Nilgiris',
      lat: 11.4102,
      lng: 76.6950,
      img: 'images/place-ooty.jpg',
      labelDir: 'top',
      desc: 'Queen of Hill Stations in the Nilgiris — tea gardens, Ooty Lake, and heritage mountain rail.',
      routes: ['Coimbatore']
    },
    {
      id: 'coimbatore',
      name: 'Coimbatore',
      district: 'Coimbatore',
      lat: 11.0168,
      lng: 76.9558,
      img: 'images/place-coimbatore.jpg',
      labelDir: 'bottom',
      desc: 'Western Tamil Nadu’s industrial hub and primary gateway to Ooty, Coonoor, and Isha Yoga.',
      routes: ['Chennai', 'Ooty', 'Erode']
    },
    {
      id: 'kumbakonam',
      name: 'Kumbakonam',
      district: 'Thanjavur',
      lat: 10.9602,
      lng: 79.3845,
      img: 'images/dest-kumbakonam.jpg',
      labelDir: 'right',
      desc: 'Temple town in the Cauvery delta celebrated for ancient Chola temples and filter coffee.',
      routes: ['Tiruchirappalli', 'Thanjavur']
    },
    {
      id: 'thanjavur',
      name: 'Thanjavur',
      district: 'Thanjavur',
      lat: 10.7870,
      lng: 79.1378,
      img: 'images/place-thanjavur.jpg',
      labelDir: 'bottom',
      desc: 'Cultural capital of the Cholas — home to the UNESCO Brihadeeswarar Big Temple.',
      routes: ['Tiruchirappalli', 'Kumbakonam']
    },
    {
      id: 'trichy',
      name: 'Tiruchirappalli',
      district: 'Tiruchirappalli',
      lat: 10.7905,
      lng: 78.7047,
      img: 'images/place-trichy.jpg',
      labelDir: 'left',
      desc: 'Heart of Tamil Nadu featuring the iconic Rockfort Temple and Srirangam Ranganathaswamy.',
      routes: ['Chennai', 'Thanjavur', 'Kumbakonam']
    },
    {
      id: 'kodaikanal',
      name: 'Kodaikanal',
      district: 'Dindigul',
      lat: 10.2381,
      lng: 77.4892,
      img: 'images/dest-kodaikanal.jpg',
      labelDir: 'left',
      desc: 'Princess of Hill Stations in the Palani Hills — Kodaikanal Lake, Coaker’s Walk, and pine forests.',
      routes: ['Madurai', 'Coimbatore']
    },
    {
      id: 'madurai',
      name: 'Madurai',
      district: 'Madurai',
      lat: 9.9252,
      lng: 78.1198,
      img: 'images/place-madurai.jpg',
      labelDir: 'left',
      desc: 'Ancient temple city on the Vaigai River, renowned for Meenakshi Amman Temple.',
      routes: ['Chennai', 'Salem', 'Rameswaram', 'Kanyakumari']
    },
    {
      id: 'rameswaram',
      name: 'Rameswaram',
      district: 'Ramanathapuram',
      lat: 9.2881,
      lng: 79.3129,
      img: 'images/place-rameswaram.jpg',
      labelDir: 'right',
      desc: 'Sacred island pilgrimage destination linked by the iconic Pamban Bridge and Dhanushkodi.',
      routes: ['Madurai']
    },
    {
      id: 'tirunelveli',
      name: 'Tirunelveli',
      district: 'Tirunelveli',
      lat: 8.7139,
      lng: 77.7567,
      img: 'images/dest-tirunelveli.jpg',
      labelDir: 'right',
      desc: 'Southern Tamil Nadu hub famous for Nellaiappar Temple, Tamirabarani river, and halwa.',
      routes: ['Madurai', 'Kanyakumari']
    },
    {
      id: 'kanyakumari',
      name: 'Kanyakumari',
      district: 'Kanniyakumari',
      lat: 8.0883,
      lng: 77.5385,
      img: 'images/place-kanyakumari.jpg',
      labelDir: 'right',
      desc: 'Southernmost tip of mainland India where three seas meet — Vivekananda Rock & sunrise views.',
      routes: ['Madurai', 'Tirunelveli']
    }
  ];

  // Illustrative intercity taxi network connections
  const ROUTE_CONNECTIONS = [
    ['Chennai', 'Salem'],
    ['Chennai', 'Tiruchirappalli'],
    ['Chennai', 'Madurai'],
    ['Chennai', 'Coimbatore'],
    ['Coimbatore', 'Ooty'],
    ['Salem', 'Erode'],
    ['Salem', 'Madurai'],
    ['Tiruchirappalli', 'Thanjavur'],
    ['Madurai', 'Rameswaram'],
    ['Madurai', 'Kanyakumari'],
    ['Tiruchirappalli', 'Kumbakonam'],
    ['Salem', 'Yercaud']
  ];

  let tnMap = null;
  let routeLayerGroup = [];
  let markerMap = {};
  let activeDestination = null;

  document.addEventListener('DOMContentLoaded', () => {
    renderMobileCityStrip();
    initTamilNaduMap();
  });

  function getDestByName(name) {
    return TN_DESTINATIONS.find((d) => d.name.toLowerCase() === String(name).toLowerCase());
  }

  function showMapFallback(reason) {
    const mapEl = document.getElementById('tnRouteMap');
    const fallbackEl = document.getElementById('tnMapFallback');
    if (mapEl) mapEl.style.display = 'none';
    if (fallbackEl) {
      fallbackEl.style.display = 'flex';
      const msgEl = fallbackEl.querySelector('p');
      if (msgEl && reason) msgEl.textContent = reason;
    }
  }

  async function initTamilNaduMap() {
    const mapContainer = document.getElementById('tnRouteMap');
    if (!mapContainer) return;

    if (typeof window.L === 'undefined') {
      showMapFallback('Interactive map library could not load. Use the destination buttons below to select your city.');
      return;
    }

    try {
      const isMobile = window.innerWidth <= 768;
      tnMap = L.map('tnRouteMap', {
        center: [10.85, 78.35],
        zoom: isMobile ? 6 : 7,
        minZoom: 6,
        maxZoom: 12,
        zoomControl: true,
        scrollWheelZoom: false,
        dragging: !isMobile,
        tap: true,
        attributionControl: true
      });

      // Dark luxury basemap (CartoDB Dark Matter)
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 19
      }).addTo(tnMap);

      // Load authentic 38-district Tamil Nadu GeoJSON
      const geoRes = await fetch('data/tamilnadu-districts.geojson');
      if (!geoRes.ok) throw new Error(`HTTP ${geoRes.status} loading Tamil Nadu boundary data`);
      const geoData = await geoRes.json();

      const districtLayer = L.geoJSON(geoData, {
        style: {
          color: '#C5A059',
          weight: isMobile ? 0.95 : 1.15,
          opacity: 0.65,
          fillColor: '#1E251C',
          fillOpacity: 0.74
        },
        onEachFeature: (feature, layer) => {
          const dtName = feature?.properties?.dtname || 'Tamil Nadu District';
          layer.bindTooltip(dtName, {
            sticky: true,
            direction: 'top',
            className: 'tn-district-tooltip'
          });
          layer.on('mouseover', () => {
            layer.setStyle({ fillColor: '#2D372A', fillOpacity: 0.88, weight: 1.8, color: '#E2BF76' });
          });
          layer.on('mouseout', () => {
            districtLayer.resetStyle(layer);
          });
        }
      }).addTo(tnMap);

      const fitTamilNadu = () => {
        if (!tnMap) return;
        const pad = window.innerWidth <= 768 ? [8, 8] : [14, 14];
        tnMap.fitBounds(districtLayer.getBounds(), { padding: pad });
      };
      fitTamilNadu();

      // Add a compact Pan Lock/Unlock toggle button on mobile so page scrolling stays effortless
      if (isMobile) {
        const PanControl = L.Control.extend({
          options: { position: 'topright' },
          onAdd: function () {
            const btn = L.DomUtil.create('button', 'tn-pan-toggle-btn');
            btn.type = 'button';
            btn.textContent = 'Pan Map: Off';
            L.DomEvent.disableClickPropagation(btn);
            btn.onclick = () => {
              if (tnMap.dragging.enabled()) {
                tnMap.dragging.disable();
                btn.textContent = 'Pan Map: Off';
                btn.classList.remove('active');
              } else {
                tnMap.dragging.enable();
                btn.textContent = 'Pan Map: On';
                btn.classList.add('active');
              }
            };
            return btn;
          }
        });
        tnMap.addControl(new PanControl());
      }

      // Draw illustrative intercity route connections
      drawRouteConnections();

      // Add 16 destination thumbnail markers at exact coordinates
      addDestinationMarkers();

      // Adjust label visibility on zoom
      tnMap.on('zoomend', updateZoomLabelClass);
      updateZoomLabelClass();

      window.addEventListener('resize', () => {
        if (tnMap) {
          tnMap.invalidateSize();
          fitTamilNadu();
        }
      });

      setTimeout(() => {
        if (tnMap) {
          tnMap.invalidateSize();
          fitTamilNadu();
        }
      }, 250);
    } catch (err) {
      console.error('[TN Map] Initialization failed:', err);
      showMapFallback('Unable to load Tamil Nadu district boundaries right now. Please select a destination below.');
    }
  }

  function updateZoomLabelClass() {
    if (!tnMap) return;
    const container = document.getElementById('tnRouteMap');
    if (!container) return;
    const z = tnMap.getZoom();
    container.classList.toggle('tn-map-zoomed-in', z >= 8);
  }

  function drawRouteConnections() {
    ROUTE_CONNECTIONS.forEach(([fromName, toName]) => {
      const from = getDestByName(fromName);
      const to = getDestByName(toName);
      if (!from || !to) return;

      const line = L.polyline(
        [
          [from.lat, from.lng],
          [to.lat, to.lng]
        ],
        {
          color: '#C5A059',
          weight: 2,
          opacity: 0.65,
          dashArray: '6, 6',
          className: 'tn-animated-route-line'
        }
      ).addTo(tnMap);

      routeLayerGroup.push({ from: from.name, to: to.name, line });
    });
  }

  function addDestinationMarkers() {
    const isMobile = window.innerWidth <= 768;
    const size = isMobile ? 26 : 36;
    const half = Math.round(size / 2);

    TN_DESTINATIONS.forEach((dest) => {
      const iconHtml = `
        <div class="tn-thumb-marker dir-${dest.labelDir}" data-city="${dest.id}">
          <span class="tn-pin-dot"></span>
          <div class="tn-thumb-frame">
            <img src="${dest.img}" alt="${dest.name}" loading="lazy" />
          </div>
          <span class="tn-city-label">${dest.name}</span>
        </div>
      `;

      const icon = L.divIcon({
        className: 'tn-leaflet-div-icon',
        html: iconHtml,
        iconSize: [size, size],
        iconAnchor: [half, half]
      });

      const marker = L.marker([dest.lat, dest.lng], { icon, title: dest.name }).addTo(tnMap);
      markerMap[dest.name] = marker;

      marker.on('mouseover', () => highlightDestinationRoutes(dest.name, true));
      marker.on('mouseout', () => highlightDestinationRoutes(dest.name, false));
      marker.on('click', () => openDestinationDetail(dest));
    });
  }

  function highlightDestinationRoutes(cityName, isHover) {
    routeLayerGroup.forEach(({ from, to, line }) => {
      const isConnected = from === cityName || to === cityName;
      if (isHover) {
        if (isConnected) {
          line.setStyle({ color: '#F5D284', weight: 3.5, opacity: 1 });
          line.bringToFront();
        } else {
          line.setStyle({ opacity: 0.22, weight: 1.5 });
        }
      } else {
        line.setStyle({ color: '#C5A059', weight: 2, opacity: 0.65 });
      }
    });
  }

  function openDestinationDetail(dest) {
    activeDestination = dest;
    const card = document.getElementById('tnMapDetailCard');
    if (!card) return;

    document.getElementById('tnDetailImg').src = dest.img;
    document.getElementById('tnDetailImg').alt = dest.name;
    document.getElementById('tnDetailTitle').textContent = dest.name;
    document.getElementById('tnDetailDistrict').textContent = `${dest.district} District • ${dest.lat.toFixed(2)}°N, ${dest.lng.toFixed(2)}°E`;
    document.getElementById('tnDetailDesc').textContent = dest.desc;

    const routesWrap = document.getElementById('tnDetailRoutes');
    routesWrap.innerHTML = dest.routes
      .map(
        (target) =>
          `<button type="button" class="tn-route-chip" onclick="window.tnSelectRoute('${dest.name}', '${target}')">${dest.name} &harr; ${target}</button>`
      )
      .join('');

    card.style.display = 'block';
    highlightDestinationRoutes(dest.name, true);
    if (window.lucide) window.lucide.createIcons();
  }

  function closeDestinationDetail() {
    const card = document.getElementById('tnMapDetailCard');
    if (card) card.style.display = 'none';
    if (activeDestination) {
      highlightDestinationRoutes(activeDestination.name, false);
      activeDestination = null;
    }
  }

  function renderMobileCityStrip() {
    const strip = document.getElementById('tnMobileCityList');
    if (!strip) return;

    strip.innerHTML = TN_DESTINATIONS.map(
      (dest) => `
      <button type="button" class="tn-city-chip" onclick="window.tnFocusDestination('${dest.name}')">
        <img src="${dest.img}" alt="${dest.name}" loading="lazy">
        <span>${dest.name}</span>
      </button>
    `
    ).join('');
  }

  // Expose interactive handlers globally
  window.tnCloseDetail = closeDestinationDetail;

  window.tnFocusDestination = function (cityName) {
    const dest = getDestByName(cityName);
    if (!dest) return;
    if (tnMap) {
      tnMap.setView([dest.lat, dest.lng], 8, { animate: true });
    }
    openDestinationDetail(dest);
  };

  window.tnSetAsPickup = function () {
    if (!activeDestination) return;
    if (typeof window.setPickup === 'function') window.setPickup(activeDestination.name);
    document.getElementById('book')?.scrollIntoView({ behavior: 'smooth' });
  };

  window.tnSetAsDrop = function () {
    if (!activeDestination) return;
    if (typeof window.setDrop === 'function') window.setDrop(activeDestination.name);
    document.getElementById('book')?.scrollIntoView({ behavior: 'smooth' });
  };

  window.tnBookFromActive = function () {
    if (!activeDestination) return;
    if (typeof window.setDrop === 'function') window.setDrop(activeDestination.name);
    if (typeof window.switchCategory === 'function') window.switchCategory('outstation');
    document.getElementById('bookingForm')?.scrollIntoView({ behavior: 'smooth' });
  };

  window.tnSelectRoute = function (fromCity, toCity) {
    if (typeof window.setQuickRoute === 'function') {
      window.setQuickRoute(fromCity, toCity);
    }
  };
})();
