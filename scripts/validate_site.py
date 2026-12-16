#!/usr/bin/env python3
"""Static SEO/sitemap guardrails for the FlightInfo static site."""
from pathlib import Path
import json
import re
from urllib.parse import urlsplit, urljoin, unquote
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://flightinfo-xsfp.onrender.com"
SOCIAL_IMAGE = BASE + "/assets/flightinfo-social.svg"
SITEMAP = ROOT / "sitemap.xml"
ROBOTS = ROOT / "robots.txt"
EXPECTED = {
    "/", "/about.html", "/airports.html", "/airlines.html",
    "/travel-tools.html", "/data-sources.html", "/editorial-policy.html",
    "/contact.html", "/privacy.html", "/terms.html", "/disclaimer.html",
    "/hi/", "/corrections.html", "/live-tracking.html",
}
OG_REQUIRED = ("og:title", "og:description", "og:url", "og:image")
TWITTER_REQUIRED = ("twitter:card", "twitter:title", "twitter:description", "twitter:image")

class MetadataParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonicals = []
        self.descriptions = []
        self.open_graph = {}
        self.twitter = {}
    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "link" and values.get("rel", "").lower() == "canonical":
            self.canonicals.append(values.get("href", ""))
        if tag == "meta" and values.get("name", "").lower() == "description":
            self.descriptions.append(values.get("content", ""))
        if tag == "meta" and values.get("property", "").lower().startswith("og:"):
            self.open_graph.setdefault(values["property"].lower(), []).append(values.get("content", ""))
        if tag == "meta" and values.get("name", "").lower().startswith("twitter:"):
            self.twitter.setdefault(values["name"].lower(), []).append(values.get("content", ""))

class LinkParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.hrefs = []
        self.anchors = set()
    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if values.get("id"):
            self.anchors.add(values["id"])
        if tag == "a" and values.get("name"):
            self.anchors.add(values["name"])
        if tag == "a" and values.get("href") is not None:
            self.hrefs.append(values["href"])

def fail(message):
    print(f"FAIL: {message}")
    sys.exit(1)

if not SITEMAP.is_file() or not ROBOTS.is_file():
    fail("sitemap.xml and robots.txt must both exist")

try:
    root = ET.parse(SITEMAP).getroot()
except ET.ParseError as exc:
    fail(f"sitemap.xml is not valid XML: {exc}")

ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
urls = [node.text.strip() for node in root.findall("sm:url/sm:loc", ns) if node.text]
if not urls:
    fail("sitemap has no <loc> entries")
if len(urls) != len(set(urls)):
    fail("sitemap contains duplicate URLs")

paths = set()
for url in urls:
    parts = urlsplit(url)
    if parts.scheme != "https" or parts.netloc != "flightinfo-xsfp.onrender.com":
        fail(f"unexpected sitemap origin: {url}")
    if parts.query or parts.fragment:
        fail(f"sitemap URL must not contain query or fragment: {url}")
    paths.add(parts.path or "/")

missing = EXPECTED - paths
if missing:
    fail("missing expected sitemap URLs: " + ", ".join(sorted(missing)))

page_texts = {}
link_parsers = {}
for path in sorted(paths):
    relative = "index.html" if path == "/" else ("hi/index.html" if path == "/hi/" else path.lstrip("/"))
    page = ROOT / relative
    if not page.is_file():
        fail(f"sitemap entry has no local page: {path} -> {relative}")
    page_text = page.read_text(encoding="utf-8")
    page_texts[path] = (relative, page_text)
    link_parser = LinkParser()
    link_parser.feed(page_text)
    link_parsers[path] = link_parser
    parser = MetadataParser()
    parser.feed(page_text)
    expected_canonical = BASE + path
    if parser.canonicals != [expected_canonical]:
        fail(f"{relative}: expected one canonical {expected_canonical}, found {parser.canonicals}")
    if len(parser.descriptions) != 1 or len(parser.descriptions[0].strip()) < 50:
        fail(f"{relative}: expected one useful meta description (at least 50 characters)")
    for key in OG_REQUIRED:
        values = parser.open_graph.get(key, [])
        if len(values) != 1 or not values[0].strip():
            fail(f"{relative}: expected exactly one non-empty {key}")
    if parser.open_graph.get("og:url") != [expected_canonical]:
        fail(f"{relative}: og:url must match the canonical URL")
    if parser.open_graph.get("og:image") != [SOCIAL_IMAGE]:
        fail(f"{relative}: og:image must use the approved social image")
    for key in TWITTER_REQUIRED:
        values = parser.twitter.get(key, [])
        if len(values) != 1 or not values[0].strip():
            fail(f"{relative}: expected exactly one non-empty {key}")
    if parser.twitter.get("twitter:image") != [SOCIAL_IMAGE]:
        fail(f"{relative}: twitter:image must use the approved social image")

# Validate relative links and in-page anchors among sitemap pages.
for source_path, link_parser in link_parsers.items():
    source_relative = page_texts[source_path][0]
    for href in link_parser.hrefs:
        if not href or href.startswith("#"):
            target_url = urljoin(BASE + source_path, href) if href else BASE + source_path
        else:
            target_url = urljoin(BASE + source_path, href)
        parts = urlsplit(target_url)
        if parts.scheme not in ("http", "https") or parts.netloc != "flightinfo-xsfp.onrender.com":
            continue
        target_path = unquote(parts.path or "/")
        if target_path.endswith("/"):
            target_relative = target_path.lstrip("/") + "index.html" if target_path != "/" else "index.html"
        else:
            target_relative = target_path.lstrip("/") or "index.html"
        target_file = ROOT / target_relative
        if not target_file.is_file():
            fail(f"{source_relative}: broken internal link {href!r} -> {target_relative}")
        if parts.fragment and target_path in link_parsers:
            fragment = unquote(parts.fragment)
            if fragment not in link_parsers[target_path].anchors:
                fail(f"{source_relative}: missing anchor {href!r} -> #{fragment}")

airport_page = (ROOT / "airports.html").read_text(encoding="utf-8")
if 'id="airportSearch"' not in airport_page or 'assets/airports.js' not in airport_page:
    fail("airport directory search control/script is not wired")
if not (ROOT / "assets/airports.js").is_file():
    fail("assets/airports.js is missing")
for target in ("aera.gov.in/uploads/public-notice/17472091322756.pdf", "airindia.com/in/en/travel-information/airport-information.html"):
    if target not in airport_page:
        fail(f"airport directory is missing its official classification or code source: {target}")
if not (ROOT / "assets/site-nav.js").is_file():
    fail("assets/site-nav.js is missing")
home_page = (ROOT / "index.html").read_text(encoding="utf-8")
if 'id="mainNavigation"' not in home_page or 'aria-controls="mainNavigation"' not in home_page:
    fail("homepage navigation button must control its labelled navigation landmark")
if "assets/site-nav.js" not in home_page:
    fail("homepage must use the shared accessible navigation script")
if "const menu=$(\"#menuToggle\")" in (ROOT / "assets/app.js").read_text(encoding="utf-8"):
    fail("homepage must not register a duplicate menu toggle handler")
shared_nav_pages = [
    "about.html", "contact.html", "corrections.html", "data-sources.html",
    "editorial-policy.html", "privacy.html", "terms.html", "disclaimer.html",
    "travel-tools.html", "live-tracking.html", "airlines.html", "airports.html",
    "hi/index.html",
]
for relative in shared_nav_pages:
    page_text = (ROOT / relative).read_text(encoding="utf-8")
    script_path = "../assets/site-nav.js" if relative == "hi/index.html" else "assets/site-nav.js"
    if script_path not in page_text:
        fail(f"{relative}: shared responsive navigation script is not included")
stylesheet = (ROOT / "assets/styles.css").read_text(encoding="utf-8")
if ".desktop-nav.open{display:flex}" not in stylesheet or ".menu-btn{display:block}" not in stylesheet:
    fail("mobile navigation CSS rules are missing")
if ":focus-visible" not in stylesheet:
    fail("visible keyboard focus styles are missing")
nav_script = (ROOT / "assets/site-nav.js").read_text(encoding="utf-8")
for required in ('aria-controls', 'aria-expanded', 'event.key === "Escape"', 'event.target?.closest?.("a")'):
    if required not in nav_script:
        fail(f"shared navigation is missing keyboard/accessibility behavior: {required}")

airport_codes = re.findall(r'<span class="airport-code"[^>]*>([A-Z]{3})</span>', airport_page)
if not airport_codes:
    fail("airport directory contains no IATA codes")
if len(airport_codes) != 23:
    fail(f"airport directory must contain 23 selected entries, found {len(airport_codes)}")
for code in ("IXC", "TRV", "JAI", "GAU", "CCJ", "PAT", "ATQ", "VNS", "BBI"):
    if code not in airport_codes:
        fail(f"airport directory is missing additional verified airport code: {code}")
if len(airport_codes) != len(set(airport_codes)):
    fail("airport directory contains duplicate IATA codes")
if airport_page.count('class="airport-card"') != 23 or airport_page.count('class="airport-route-link"') != 23:
    fail("all 23 airport cards must provide an internal FlightInfo route-planning link")
for code in airport_codes:
    if f"index.html?from={code}#flight-tools" not in airport_page:
        fail(f"airport card {code} is missing its in-site prefilled route link")
if 'class="airport-source"' not in airport_page:
    fail("airport cards must retain official airport source links as secondary references")
schema_marker = '<script type="application/ld+json">';
schema_start = airport_page.find(schema_marker)
schema_end = airport_page.find("</script>", schema_start) if schema_start >= 0 else -1
if schema_start < 0 or schema_end < 0:
    fail("airport directory has no JSON-LD ItemList")
try:
    airport_schema = json.loads(airport_page[schema_start + len(schema_marker):schema_end])
except json.JSONDecodeError as exc:
    fail(f"airport directory JSON-LD is invalid: {exc}")
schema_items = airport_schema.get("itemListElement", [])
schema_codes = [
    item.get("item", {}).get("iataCode")
    for item in schema_items
    if isinstance(item, dict)
]
if airport_schema.get("numberOfItems") != len(airport_codes):
    fail("airport JSON-LD numberOfItems does not match visible airport cards")
if schema_codes != airport_codes:
    fail("airport JSON-LD IATA code sequence does not match visible airport cards")

robots_text = ROBOTS.read_text(encoding="utf-8")
if f"Sitemap: {BASE}/sitemap.xml" not in robots_text:
    fail("robots.txt sitemap declaration does not match production sitemap")

app_js = (ROOT / "assets/app.js").read_text(encoding="utf-8")
if "google.com" in app_js or "window.open(" in app_js:
    fail("homepage search must not redirect visitors to Google or external search providers")
for required in ("searchResults", "Live flight status is not available inside FlightInfo yet", "Live flight availability is not connected"):
    if required not in app_js:
        fail(f"homepage in-site search is missing expected behavior: {required}")
if 'id="searchResults"' not in home_page:
    fail("homepage must render its internal search results panel")
if 'new URLSearchParams(location.search)' not in app_js or 'originCode' not in app_js:
    fail("homepage route search must prefill an airport code from internal directory navigation")
hindi_page = (ROOT / "hi/index.html").read_text(encoding="utf-8")
if 'id="hiRouteForm"' not in hindi_page or "assets/hi-search.js" not in hindi_page:
    fail("Hindi landing page must include its in-site route search form and script")
if "बाहरी फ्लाइट सर्च सेवा में खुलेगी" in hindi_page or "Google Flights" in hindi_page:
    fail("Hindi landing page must not describe an external flight-search redirect")
if not (ROOT / "assets/hi-search.js").is_file():
    fail("Hindi in-site search script is missing")

airline_page = (ROOT / "airlines.html").read_text(encoding="utf-8")
for target in (
    "https://www.airindia.com/in/en/manage/flight-status.html",
    "https://www.goindigo.in/check-flight-status.html",
    "https://www.akasaair.com/manage-booking/flight-status",
    "Check the official website or app and select Flight Status",
    "official SpiceJet mobile app advertises real-time flight-status checks",
):
    if target not in airline_page:
        fail(f"airline directory is missing verified status link or disclosure: {target}")

source_page = (ROOT / "data-sources.html").read_text(encoding="utf-8")
if "https://opendatacommons.org/licenses/odbl/summary/" not in source_page:
    fail("data-sources page is missing the valid ODbL summary URL")
if "licenses/odbl///summary/" in source_page:
    fail("data-sources page contains a malformed ODbL summary URL")

for required in ("three watched-flight subscriptions per month", "120 lookups per month", "commercial use is allowed", "nothing is charged", "must never be placed in browser code", "not an integrated FlightInfo provider"):
    if required not in source_page:
        fail(f"data-sources page is missing FlightByte free-tier or integration limitation: {required}")

tracking_js = (ROOT / "assets/live-tracking.js").read_text(encoding="utf-8")
for required in ("new AbortController()", "window.setTimeout(() => controller.abort(), 15000)", "window.clearTimeout(timeoutId)", "validCoordinate", "removeAttribute(\"aria-busy\")"):
    if required not in tracking_js:
        fail(f"live tracking script is missing reliability/accessibility behavior: {required}")
tracking_page = (ROOT / "live-tracking.html").read_text(encoding="utf-8")
for required in ('role="status"', 'aria-atomic="true"', 'aria-controls="map aircraftRows"', 'aria-busy="false"', 'role="region"', "POSITIONS MAPPED"):
    if required not in tracking_page:
        fail(f"live tracking page is missing accessible status or result semantics: {required}")

llms_file = ROOT / "llms.txt"
if not llms_file.is_file():
    fail("root llms.txt discovery file is missing")
llms_text = llms_file.read_text(encoding="utf-8")
for required in ("FlightInfo", "https://flightinfo-xsfp.onrender.com/hi/", "https://flightinfo-xsfp.onrender.com/airports.html", "does not return live flights", "23 selected airports", "https://flightinfo-xsfp.onrender.com/sitemap.xml"):
    if required not in llms_text:
        fail(f"llms.txt is missing required discovery or factual limitation: {required}")
robots_text = ROBOTS.read_text(encoding="utf-8")
for agent in ("OAI-SearchBot", "GPTBot", "Claude-SearchBot", "ClaudeBot", "Google-Extended", "Applebot", "Applebot-Extended", "meta-webindexer", "meta-externalagent", "Bingbot"):
    if f"User-agent: {agent}" not in robots_text:
        fail(f"robots.txt does not explicitly allow {agent}")


# Validate Google AdSense publisher setup across every published HTML page.
ADSENSE_CLIENT = "ca-pub-7201974268016404"
ADSENSE_LINE = "google.com, pub-7201974268016404, DIRECT, f08c47fec0942fa0"
ads_file = ROOT / "ads.txt"
if not ads_file.is_file() or ads_file.read_text(encoding="utf-8").strip() != ADSENSE_LINE:
    fail("ads.txt must contain the exact authorised Google publisher declaration")
for relative in (
    "index.html", "about.html", "airlines.html", "airports.html", "contact.html",
    "corrections.html", "data-sources.html", "disclaimer.html", "editorial-policy.html",
    "hi/index.html", "live-tracking.html", "privacy.html", "terms.html", "travel-tools.html",
):
    page = (ROOT / relative).read_text(encoding="utf-8")
    if page.count("pagead2.googlesyndication.com/pagead/js/adsbygoogle.js") != 1:
        fail(f"{relative}: expected exactly one AdSense loader")
    if ADSENSE_CLIENT not in page:
        fail(f"{relative}: AdSense loader has the wrong publisher ID")
if "Google AdSense code" not in (ROOT / "privacy.html").read_text(encoding="utf-8"):
    fail("privacy policy must disclose Google AdSense and advertising cookies")


# Protect the substantive, original traveller guide and its structured FAQ content.
travel = (ROOT / "travel-tools.html").read_text(encoding="utf-8")
travel_text = re.sub(r"<[^>]+>", " ", travel)
travel_words = re.findall(r"\b[\w’'-]+\b", travel_text)
if len(travel_words) < 1200:
    fail(f"travel-tools.html has only {len(travel_words)} words; keep the original guide substantive")
for section in ("before-booking", "fare-check", "baggage", "documents", "airport-day", "connections", "status", "disruption", "faq"):
    if f'id="{section}"' not in travel:
        fail(f"travel-tools.html is missing its {section} section")
if '"@type":"FAQPage"' not in travel or '"@type":"Article"' not in travel:
    fail("travel-tools.html is missing Article and FAQPage structured data")
if "currently operate a verified airline operational-status feed" not in travel or "<strong>not</strong>" not in travel:
    fail("travel-tools.html must disclose that operational flight status is not provided")
    fail("travel-tools.html must disclose that operational flight status is not provided")

print(f"PASS: {len(paths)} unique production URLs; canonical, description, Open Graph, Twitter metadata, airport search and robots sitemap verified.")
