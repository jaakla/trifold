// Tests for the landcheck JS library: node --test landcheck/tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { LandCheck } from "../js/landcheck.mjs";

const lc = await LandCheck.fromFile();
const fixtureUrl = new URL("./points.json", import.meta.url);
const points = JSON.parse(await readFile(fixtureUrl, "utf8"));

test("stats", () => {
  const s = lc.stats;
  assert.equal(s.level, 10);
  assert.ok(s.hasFractions);
  assert.ok(s.coastalCells > 100_000);
  assert.ok(s.interiorCells > 1_000_000);
});

test("known points", () => {
  assert.ok(lc.isLand(24.7536, 59.437));     // Tallinn
  assert.ok(lc.isLand(-0.1276, 51.5072));    // London
  assert.ok(!lc.isLand(-30, 30));            // mid-Atlantic
  assert.ok(!lc.isLand(0, 89.99));           // Arctic ocean
  assert.ok(lc.isLand(0, -89.99));           // Antarctica
});

test("result semantics", () => {
  const sea = lc.check(-30, 30);
  assert.deepEqual(sea, { land: false, kind: "sea", confidence: 1, landFraction: 0, cell: null, refined: false });
  const coast = lc.check(0, -89.99);
  assert.equal(coast.kind, "coast");
  assert.ok(coast.landFraction > 0 && coast.landFraction < 1);
  assert.equal(coast.confidence, Math.max(coast.landFraction, 1 - coast.landFraction));
});

test("input validation", () => {
  assert.throws(() => lc.check(181, 0), RangeError);
  assert.throws(() => lc.check(0, 91), RangeError);
});

test("refined fixture parity with Python", async (t) => {
  const tflrUrl = new URL("../data/coastal_osm_L10.tflr", import.meta.url);
  const refinedUrl = new URL("./refined_points.json", import.meta.url);
  let refinedPoints, lcRefined;
  try {
    refinedPoints = JSON.parse(await readFile(refinedUrl, "utf8"));
    lcRefined = await LandCheck.fromFile(); // isolated: shared lc stays unrefined
    await lcRefined.loadRefinement(tflrUrl.pathname);
  } catch {
    t.skip("coastal refinement dataset not built");
    return;
  }
  for (const p of refinedPoints) {
    const r = lcRefined.check(p.lon, p.lat);
    assert.equal(r.land, p.land);
    assert.equal(r.kind, p.kind);
    assert.equal(r.refined, p.refined);
    assert.equal(r.cell, p.cell);
    assert.equal(Math.round(r.confidence * 1e6) / 1e6, p.confidence);
  }
});

test("refinement overrides base land near Tallinn", async () => {
  const refined = await LandCheck.fromFile();
  const tflrUrl = new URL("../data/coastal_osm_L10.tflr", import.meta.url);
  await refined.loadRefinement(tflrUrl.pathname);
  const result = refined.check(24.8156, 59.4756);
  assert.equal(result.kind, "coast");
  assert.equal(result.refined, true);
  assert.equal(result.land, false);
  assert.equal(result.cell, "TFAVKGZ");
});

test("polyline sea to land", () => {
  // mid-Atlantic into the Iberian peninsula: starts at sea, reaches land
  const coords = [[-30.0, 40.0], [0.0, 40.0]];
  const res = lc.checkPolyline(coords, { stepKm: 50 });
  assert.equal(res.segments[0].land, false);
  assert.ok(["sea", "coast"].includes(res.segments[0].kind));
  assert.ok(res.segments.some((s) => s.land));
  // consecutive segments alternate land/sea (merge by identity, not kind)
  for (let i = 1; i < res.segments.length; i++)
    assert.notEqual(res.segments[i].land, res.segments[i - 1].land);
  const fracSum = res.segments.reduce((a, s) => a + s.fraction, 0);
  assert.ok(Math.abs(fracSum - 1) < 1e-9);
  assert.ok(Math.abs(res.stats.landKm + res.stats.seaKm - res.totalDistanceKm) < 1e-6);
});

test("isLandPolyline returns segments", () => {
  const coords = [[-30.0, 40.0], [0.0, 40.0]];
  const segs = lc.isLandPolyline(coords, { stepKm: 50 });
  assert.deepEqual(segs, lc.checkPolyline(coords, { stepKm: 50 }).segments);
});

test("polyline all sea", () => {
  const res = lc.checkPolyline([[-30.0, 30.0], [-29.5, 30.0]], { stepKm: 3.5 });
  assert.equal(res.segments.length, 1);
  assert.equal(res.segments[0].land, false);
  assert.equal(res.segments[0].fraction, 1);
});

test("polyline requires two vertices", () => {
  assert.throws(() => lc.checkPolyline([[0.0, 0.0]]), Error);
});

test("fixture parity with Python", () => {
  for (const p of points) {
    const r = lc.check(p.lon, p.lat);
    assert.equal(r.land, p.land, p.name);
    assert.equal(r.kind, p.kind, p.name);
    assert.equal(r.cell, p.cell, p.name);
    assert.equal(Math.round(r.confidence * 1e6) / 1e6, p.confidence, p.name);
    const frac = r.landFraction === null ? null : Math.round(r.landFraction * 1e6) / 1e6;
    assert.equal(frac, p.land_fraction, p.name);
  }
});

test("named coordinates match positional", () => {
  const lon = 24.7536, lat = 59.437;
  for (const point of [{ lon, lat }, { lng: lon, lat }]) {
    assert.deepEqual(lc.check(point), lc.check(lon, lat));
    assert.equal(lc.isLand(point), lc.isLand(lon, lat));
  }
  for (const bad of [{ lon }, { lat }, [lon, lat], { lon: "24", lat }]) {
    assert.throws(() => lc.check(bad), TypeError);
    assert.throws(() => lc.isLand(bad), TypeError);
  }
  assert.throws(() => lc.check({ lon: 181, lat: 0 }), RangeError);
});
