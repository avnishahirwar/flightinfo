(()=> {
  const $ = id => document.getElementById(id);
  const button = $("loadAircraft");
  const status = $("status");
  const mapContainer = $("map");
  const dataPanel = document.querySelector(".tracker-data");
  const idleButtonLabel = button.textContent;
  const escapeHtml = value => String(value ?? "").replace(/[&<>"]/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"
  }[char]));
  const toNumber = value => {
    if (value === null || value === undefined || value === "") return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  };
  const formatAltitude = value => {
    if (value === "ground") return "Ground";
    const number = toNumber(value);
    return number === null ? "—" : Math.round(number).toLocaleString() + " ft";
  };
  const formatSpeed = value => {
    const number = toNumber(value);
    return number === null ? "—" : Math.round(number) + " kt";
  };
  const formatAge = value => {
    const number = toNumber(value);
    return number === null ? "—" : Math.max(0, Math.round(number)) + " s";
  };
  const validCoordinate = (value, minimum, maximum) => {
    const number = toNumber(value);
    return number !== null && number >= minimum && number <= maximum ? number : null;
  };
  const setStatus = message => { status.textContent = message; };

  let map = null;
  let markers = null;
  if (window.L && mapContainer) {
    try {
      map = window.L.map(mapContainer, { scrollWheelZoom: false }).setView([23.5, 78.5], 5);
      window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 12,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(map);
      markers = window.L.layerGroup().addTo(map);
    } catch (error) {
      map = null;
      markers = null;
      mapContainer.textContent = "The map could not be initialized. The aircraft table can still be used.";
    }
  } else if (mapContainer) {
    mapContainer.textContent = "Map library unavailable. The aircraft table can still be used.";
  }

  button.addEventListener("click", async () => {
    const controller = new AbortController();
    let timeoutId;
    const selectedRegion = $("region").value.split(",").map(Number);
    const [latitude, longitude] = selectedRegion;

    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    dataPanel.setAttribute("aria-busy", "true");
    button.textContent = "Loading…";
    setStatus("Requesting aircraft positions. The request will time out after 15 seconds.");
    $("aircraftRows").innerHTML = '<tr><td colspan="4" class="tracker-empty">Loading aircraft data…</td></tr>';

    try {
      if (selectedRegion.length !== 2 ||
          !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
          !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        throw new Error("Please choose a valid airport region.");
      }

      timeoutId = window.setTimeout(() => controller.abort(), 15000);
      const url = "https://api.bharatradar.com/v2/point/" +
        latitude + "/" + longitude + "/250";
      const response = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json" },
        mode: "cors",
        cache: "no-store",
        signal: controller.signal
      });

      if (!response.ok) {
        if (response.status === 429) {
          throw new Error("The free API request limit has been reached. Please try again later.");
        }
        throw new Error("The aircraft data provider returned HTTP " + response.status + ".");
      }

      const data = await response.json();
      if (!data || !Array.isArray(data.ac)) {
        throw new Error("The provider returned an unexpected response.");
      }

      if (markers) markers.clearLayers();
      const rows = [];
      for (const aircraft of data.ac) {
        const position = aircraft.lastPosition || {};
        const aircraftLatitude = validCoordinate(aircraft.lat ?? position.lat, -90, 90);
        const aircraftLongitude = validCoordinate(aircraft.lon ?? position.lon, -180, 180);
        if (aircraftLatitude === null || aircraftLongitude === null) continue;

        const callsign = String(aircraft.flight || aircraft.hex || "Unknown").trim();
        const safeCallsign = escapeHtml(callsign);
        const safeHex = escapeHtml(aircraft.hex || "");
        const altitude = formatAltitude(aircraft.alt_baro);
        const speed = formatSpeed(aircraft.gs);
        const age = formatAge(aircraft.seen_pos ?? position.seen_pos);

        if (markers) {
          window.L.circleMarker([aircraftLatitude, aircraftLongitude], {
            radius: 6,
            color: "#145dc8",
            weight: 2,
            fillColor: "#54c8e8",
            fillOpacity: 0.85
          }).bindPopup(
            "<strong>" + safeCallsign + "</strong><br>Altitude: " +
            escapeHtml(altitude) + "<br>Speed: " + escapeHtml(speed) +
            "<br>Last position: " + escapeHtml(age)
          ).addTo(markers);
        }

        rows.push(
          "<tr><td><b>" + safeCallsign + "</b><br><span style='color:#8998a8'>" +
          safeHex + "</span></td><td>" + escapeHtml(altitude) +
          "</td><td>" + escapeHtml(speed) + "</td><td>" + escapeHtml(age) + "</td></tr>"
        );
      }

      const mappedCount = rows.length;
      $("aircraftCount").textContent = mappedCount.toLocaleString();
      const responseTime = toNumber(data.now);
      $("updatedAt").textContent = new Date(
        (responseTime !== null && responseTime > 0 ? responseTime : Date.now() / 1000) * 1000
      ).toLocaleString();
      $("aircraftRows").innerHTML = mappedCount
        ? rows.join("")
        : '<tr><td colspan="4" class="tracker-empty">No aircraft with valid coordinates were returned for this region. Try another airport area.</td></tr>';

      if (map && markers && mappedCount > 0) {
        const bounds = window.L.featureGroup(markers.getLayers()).getBounds();
        if (bounds.isValid()) map.fitBounds(bounds.pad(0.15), { maxZoom: 8 });
      } else if (map) {
        map.setView([latitude, longitude], 6);
      }

      setStatus(
        "Received " + mappedCount + " mappable aircraft position(s). " +
        "The last-position age is shown for each aircraft."
      );
    } catch (error) {
      const message = error.name === "AbortError"
        ? "The data request timed out after 15 seconds. Please try again."
        : (error.message || "The aircraft data request failed.");
      $("aircraftRows").innerHTML =
        '<tr><td colspan="4" class="tracker-empty">' + escapeHtml(message) + "</td></tr>";
      setStatus("Data unavailable. " + message);
    } finally {
      if (timeoutId) window.clearTimeout(timeoutId);
      button.disabled = false;
      button.removeAttribute("aria-busy");
      dataPanel.setAttribute("aria-busy", "false");
      button.textContent = idleButtonLabel;
    }
  });
})();