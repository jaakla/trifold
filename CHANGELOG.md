# Changelog

Packages are versioned independently. Python and npm releases of the same
application share a version number.

## countrycheck 0.2.0

**Behaviour changes**

- `iso2` in results is `None` (`null` in JavaScript) instead of `""` for the
  seven GADM `X*` codes that have no ISO 3166-1 entry: `XAD`, `XCA`, `XCL`,
  `XKO`, `XNC`, `XPI`, `XSP`. The raw `countries` table is unchanged. (#28)
- Cells wholly inside the Caspian Sea (`XCA`) have `kind='water'` instead of
  `'country'`. The country code is still `XCA`. (#28)

npm ranges such as `^0.1.1` do not include 0.2.0; use `countrycheck@^0.2.0`.

**Added**

- JavaScript `check` and `country` also accept `{ lon, lat }` or
  `{ lng, lat }`. (#29)

**Fixed**

- Python batch and polyline calls without the optional dependencies raise an
  `ImportError` naming `countrycheck[batch]`. (#30)

## landcheck 0.1.2

**Added**

- JavaScript `check` and `isLand` also accept `{ lon, lat }` or
  `{ lng, lat }`. (#29)

**Fixed**

- Python batch and polyline calls without the optional dependencies raise an
  `ImportError` naming `landcheck[batch]`. (#30)
