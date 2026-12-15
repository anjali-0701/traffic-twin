/**
 * Geographic utilities.
 *
 * The simulation runs in a flat local metric plane (x east, y north, in metres).
 * Latitude/longitude are NEVER treated as Cartesian distances — we project them
 * onto a local tangent plane using an equirectangular (plate carrée) projection
 * anchored at a reference point. For city-scale areas (a few km) the distortion
 * of this projection is well under 1%, which is more than adequate for a traffic
 * digital twin and far cheaper than a full UTM transform.
 *
 * projection.toLocal({lat,lon})  -> { x, y }   (metres from the reference point)
 * projection.toGeo({x,y})        -> { lat, lon }
 */

export const EARTH_RADIUS_M = 6378137; // WGS-84 equatorial radius
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

/**
 * Great-circle distance between two lat/lon points, in metres (haversine).
 */
export function haversineMeters(a, b) {
  const dLat = (b.lat - a.lat) * DEG2RAD;
  const dLon = (b.lon - a.lon) * DEG2RAD;
  const lat1 = a.lat * DEG2RAD;
  const lat2 = b.lat * DEG2RAD;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Create a projection anchored at a reference lat/lon. The reference should be
 * the centre of the area of interest to minimise distortion.
 */
export function createProjection(refLat, refLon) {
  const lat0 = refLat * DEG2RAD;
  const lon0 = refLon * DEG2RAD;
  const cosLat0 = Math.cos(lat0);

  return {
    ref: { lat: refLat, lon: refLon },
    toLocal({ lat, lon }) {
      const x = EARTH_RADIUS_M * (lon * DEG2RAD - lon0) * cosLat0;
      const y = EARTH_RADIUS_M * (lat * DEG2RAD - lat0);
      return { x, y };
    },
    toGeo({ x, y }) {
      const lat = (y / EARTH_RADIUS_M + lat0) * RAD2DEG;
      const lon = (x / (EARTH_RADIUS_M * cosLat0) + lon0) * RAD2DEG;
      return { lat, lon };
    },
  };
}

/** Euclidean distance in the local metric plane. */
export function dist2d(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Length of a polyline [{x,y}, ...] in metres. */
export function polylineLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += dist2d(points[i - 1], points[i]);
  }
  return total;
}

/**
 * Bounding box helpers for OSM/Overpass queries. A bbox is {south, west, north, east}.
 */
export function bboxCenter(bbox) {
  return { lat: (bbox.south + bbox.north) / 2, lon: (bbox.west + bbox.east) / 2 };
}

export function bboxFromCenter(center, radiusMeters) {
  const dLat = (radiusMeters / EARTH_RADIUS_M) * RAD2DEG;
  const dLon =
    (radiusMeters / (EARTH_RADIUS_M * Math.cos(center.lat * DEG2RAD))) * RAD2DEG;
  return {
    south: center.lat - dLat,
    north: center.lat + dLat,
    west: center.lon - dLon,
    east: center.lon + dLon,
  };
}

/** Approximate area of a bbox in km². */
export function bboxAreaKm2(bbox) {
  const nw = { lat: bbox.north, lon: bbox.west };
  const ne = { lat: bbox.north, lon: bbox.east };
  const sw = { lat: bbox.south, lon: bbox.west };
  const width = haversineMeters(nw, ne);
  const height = haversineMeters(nw, sw);
  return (width * height) / 1e6;
}

export { DEG2RAD, RAD2DEG };
