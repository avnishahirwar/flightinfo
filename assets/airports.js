(()=> {
  const input = document.getElementById("airportSearch");
  const grid = document.getElementById("airportGrid");
  const status = document.getElementById("airportSearchStatus");
  const empty = document.getElementById("airportNoResults");
  if (!input || !grid || !status || !empty) return;

  const cards = Array.from(grid.querySelectorAll(".airport-card"));
  const total = cards.length;
  const normalize = value => String(value || "").normalize("NFKD").toLocaleLowerCase().replace(/[^\\p{L}\\p{N}]+/gu, " ").trim();

  function filterAirports() {
    const query = normalize(input.value);
    let visible = 0;
    for (const card of cards) {
      const matches = !query || normalize(card.textContent).includes(query);
      card.hidden = !matches;
      if (matches) visible++;
    }
    status.textContent = query
      ? `Showing ${visible} of ${total} airports.`
      : `Showing all ${total} airports.`;
    empty.hidden = visible !== 0;
  }

  input.addEventListener("input", filterAirports);
  filterAirports();
})();