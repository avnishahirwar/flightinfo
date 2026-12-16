# FlightInfo

FlightInfo is an independent, India-first flight information and travel discovery website.

**Production:** https://flightinfo-xsfp.onrender.com/  
**Repository:** https://github.com/avnishahirwar/flightinfo

## What is currently available

- English homepage and Hindi landing page at `/hi/`.
- In-site route and airport lookup using a curated directory of 23 selected Indian airports.
- Airport directory with IATA codes and official airport/operator references.
- Airline directory linking to selected airline-owned websites and confirmed flight-status pages.
- Travel planning guide covering booking checks, baggage, documents, airport arrival, connections and status verification.
- Community ADS-B aircraft-position map for selected Indian regions, subject to provider coverage and rate limits.
- About, Contact, Data Sources, Editorial Policy, Corrections, Privacy, Terms and Disclaimer pages.
- Sitemap, robots.txt, llms.txt, page-specific metadata, structured data and Google AdSense site-level Auto Ads loader.

## Important product limitations

FlightInfo does not currently operate a licensed airline operational-status feed, live arrivals/departures board, confirmed delay/cancellation feed, ticket booking engine, seat inventory, alerts service or public B2B flight-data API. Local route search is a directory lookup; it does not return live flights, fares or availability. ADS-B positions are not airline operational status.

Do not publish invented flight times, fares, gates, terminals, cancellations, schedules or availability. Always identify the source, timestamp, coverage and limitations of any future data integration.

## Development and validation

This is a static HTML/CSS/JavaScript website served from the repository root by Render Static Site. No build dependencies are required.

The GitHub Actions workflow validates JavaScript syntax, regression tests, required files, page metadata, canonical URLs, sitemap structure, internal links and anchors, airport-directory/schema parity, mobile navigation, live-tracker behavior, AI crawler configuration and AdSense publisher configuration.

Run local checks with Node.js and Python 3:

```sh
node --check assets/app.js
node --check assets/live-tracking.js
node --check assets/airports.js
node --check assets/site-nav.js
node scripts/test_hindi_search.js
node scripts/test_live_tracking.js
node scripts/test_site_nav.js
python3 scripts/validate_site.py
```

## Data licensing and cost policy

Use only sources whose licence permits the intended display and commercial use. Review rate limits, attribution, retention, redistribution and share-alike requirements before integrating a feed. Never expose provider secrets in browser code or Git. No paid service, subscription or billing should be enabled without explicit approval.

## Deployment

The `main` branch is connected to the Render static-site service and auto-deploys on commit. A passing CI run is not the same as a production deployment; verify the Render deployment status for the exact main commit before reporting a release as live.
