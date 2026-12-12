/**
 * Sample road network generator.
 *
 * Produces OpenStreetMap-shaped elements (nodes + highway ways) for a synthetic
 * grid, used as a CLEARLY LABELLED fallback when the Overpass API is unavailable
 * and as the fixture for deterministic tests. Anything built from this is tagged
 * `source: "sample"` so the UI never presents it as real geographic data.
 *
 * The grid is laid out in metres around a reference lat/lon and converted back to
 * lat/lon so it flows through the exact same pipeline as real OSM data.
 */

import { createProjection } from '../utils/geo.js';

const BENGALURU = { lat: 12.9716, lon: 77.5946 };

/**
 * @param {object} opts
 *   rows, cols   grid dimensions (intersections)
 *   spacing      metres between intersections
 *   center       {lat,lon} reference (default Bengaluru)
 * @returns {{ elements: Array, bbox: object, source: 'sample', areaName: string }}
 */
export function generateSampleNetwork(opts = {}) {
  const rows = opts.rows ?? 6;
  const cols = opts.cols ?? 7;
  const spacing = opts.spacing ?? 160;
  const center = opts.center ?? BENGALURU;
  const proj = createProjection(center.lat, center.lon);

  const elements = [];
  const nodeId = (r, c) => 1_000_000 + r * cols + c;

  const width = (cols - 1) * spacing;
  const height = (rows - 1) * spacing;

  // nodes
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * spacing - width / 2;
      const y = r * spacing - height / 2;
      const geo = proj.toGeo({ x, y });
      const isMajorJunction = r % 2 === 1 && c % 2 === 1;
      elements.push({
        type: 'node', id: nodeId(r, c), lat: geo.lat, lon: geo.lon,
        tags: isMajorJunction ? { highway: 'traffic_signals' } : {},
      });
    }
  }

  let wayId = 2_000_000;
  // horizontal roads (one per row), classified so some are arterial
  for (let r = 0; r < rows; r++) {
    const nodes = [];
    for (let c = 0; c < cols; c++) nodes.push(nodeId(r, c));
    const major = r % 2 === 0;
    elements.push({
      type: 'way', id: wayId++, nodes,
      tags: {
        highway: major ? 'secondary' : 'residential',
        name: `${major ? 'Avenue' : 'Cross'} ${r + 1}`,
        lanes: major ? '4' : '2',
        maxspeed: major ? '50' : '30',
      },
    });
  }
  // vertical roads (one per column)
  for (let c = 0; c < cols; c++) {
    const nodes = [];
    for (let r = 0; r < rows; r++) nodes.push(nodeId(r, c));
    const major = c % 2 === 0;
    const oneway = c === cols - 1; // make the last column one-way to exercise that path
    elements.push({
      type: 'way', id: wayId++, nodes,
      tags: {
        highway: major ? 'primary' : 'residential',
        name: `${major ? 'Main Road' : 'Lane'} ${c + 1}`,
        lanes: major ? '4' : '2',
        maxspeed: major ? '60' : '30',
        ...(oneway ? { oneway: 'yes' } : {}),
      },
    });
  }

  const nw = proj.toGeo({ x: -width / 2, y: height / 2 });
  const se = proj.toGeo({ x: width / 2, y: -height / 2 });
  const bbox = { south: se.lat, west: nw.lon, north: nw.lat, east: se.lon };

  return {
    elements,
    bbox,
    source: 'sample',
    areaName: opts.areaName || 'Sample Grid (synthetic)',
  };
}
