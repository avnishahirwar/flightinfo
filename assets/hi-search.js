(() => {
  const form = document.getElementById("hiRouteForm");
  const fromInput = document.getElementById("hiFrom");
  const toInput = document.getElementById("hiTo");
  const output = document.getElementById("hiSearchResults");
  if (!form || !fromInput || !toInput || !output) return;
  const airports = [
    ["DEL","Delhi","Indira Gandhi International Airport"],["BOM","Mumbai","Chhatrapati Shivaji Maharaj International Airport"],
    ["BLR","Bengaluru","Kempegowda International Airport"],["HYD","Hyderabad","Rajiv Gandhi International Airport"],
    ["MAA","Chennai","Chennai International Airport"],["COK","Kochi","Cochin International Airport"],
    ["CCU","Kolkata","Netaji Subhas Chandra Bose International Airport"],["GOX","North Goa","Manohar International Airport"],
    ["GOI","South Goa","Goa International Airport (Dabolim)"],["AMD","Ahmedabad","Sardar Vallabhbhai Patel International Airport"],
    ["PNQ","Pune","Pune Airport"],["LKO","Lucknow","Chaudhary Charan Singh International Airport"],
    ["BHO","Bhopal","Raja Bhoj Airport"],["IDR","Indore","Devi Ahilya Bai Holkar Airport"],
    ["IXC","Chandigarh","Shaheed Bhagat Singh International Airport"],["TRV","Thiruvananthapuram","Trivandrum International Airport"],
    ["JAI","Jaipur","Jaipur International Airport"],["GAU","Guwahati","Lokpriya Gopinath Bordoloi International Airport"],
    ["CCJ","Kozhikode","Calicut International Airport"],["PAT","Patna","Jay Prakash Narayan International Airport"],
    ["ATQ","Amritsar","Guru Ram Dass Jee International Airport"],["VNS","Varanasi","Lal Bahadur Shastri International Airport"],
    ["BBI","Bhubaneswar","Biju Patnaik International Airport"]
  ];
  const normalize = value => String(value || "").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  const findAirport = value => airports.find(item => normalize(item.join(" ")).includes(normalize(value)));
  form.addEventListener("submit", event => {
    event.preventDefault();
    const from = findAirport(fromInput.value);
    const to = findAirport(toInput.value);
    let html;
    if (!from || !to) {
      html = "<h3>एयरपोर्ट नहीं मिला</h3><p>कृपया सूची में उपलब्ध शहर या IATA कोड दर्ज करें।</p><p><a href=\"../airports.html\">23 एयरपोर्ट की डायरेक्टरी देखें →</a></p>";
    } else if (from[0] === to[0]) {
      html = "<h3>अलग-अलग एयरपोर्ट चुनें</h3><p>प्रस्थान और गंतव्य के लिए अलग एयरपोर्ट दर्ज करें।</p>";
    } else {
      html = "<h3>" + escapeHtml(from[1]) + " (" + from[0] + ") → " + escapeHtml(to[1]) + " (" + to[0] + ")</h3>"
        + "<p>" + escapeHtml(from[2]) + " से " + escapeHtml(to[2]) + " तक का मार्ग चुना गया है।</p>"
        + "<div class=\"result-notice\"><b>लाइव फ्लाइट उपलब्धता अभी जुड़ी नहीं है।</b><p>FlightInfo अभी वास्तविक शेड्यूल, किराया, सीट, देरी या कैंसलेशन की पुष्टि नहीं कर सकता। कोई फ्लाइट या कीमत अनुमान से नहीं दिखाई जाती। यात्रा से पहले एयरलाइन से पुष्टि करें।</p></div>"
        + "<p><a href=\"../airports.html\">एयरपोर्ट की जानकारी देखें →</a></p>";
    }
    output.innerHTML = html;
    output.hidden = false;
  });
})();