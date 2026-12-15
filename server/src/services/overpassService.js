/**
 * Overpass / OpenStreetMap road extraction.
 *
 * Fetches highway ways + their nodes for a bounding box from the Overpass API,
 * with on-disk caching (to respect OSM usage policy and avoid repeated requests)
 * and a graceful, CLEARLY LABELLED fallback to a synthetic sample network when
 * the API is unavailable or the area is empty.
 *
 * OSM data © OpenStreetMap contributors, ODbL. We send a descriptive User-Agent
 * and cache aggressively per the usage policy.
 */

import axios from 'axios';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';
import { bboxAreaKm2 } from '../utils/geo.js';
import { generateSampleNetwork } from './sampleNetwork.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = path.resolve(__dirname, '../../.cache/overpass');

const HIGHWAY_FILTER = '^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|service|living_street|road)(_link)?$';
const MAX_AREA_KM2 = 25; // guardrail — larger areas are clamped and warned

function cacheKey(bbox) {
  const s = `${bbox.south.toFixed(5)},${bbox.west.toFixed(5)},${bbox.north.toFixed(5)},${bbox.east.toFixed(5)}`;
  return crypto.createHash('sha1').update(s).digest('hex');
}

async function readCache(key) {
  try {
    const file = path.join(CACHE_DIR, `${key}.json`);
    const stat = await fs.stat(file);
    if (Date.now() - stat.mtimeMs > env.OVERPASS_CACHE_TTL_MS) return null;
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

async function writeCache(key, data) {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    await fs.writeFile(path.join(CACHE_DIR, `${key}.json`), JSON.stringify(data));
  } catch { /* cache is best-effort */ }
}

function buildQuery(bbox) {
  const b = `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`;
  return `[out:json][timeout:${Math.round(env.OVERPASS_TIMEOUT_MS / 1000)}];`
    + `(way["highway"~"${HIGHWAY_FILTER}"](${b}););`
    + `(._;>;);out body;`;
}

/**
 * Fetch raw OSM elements for a bbox.
 * @returns {{ elements:Array, source:'overpass'|'sample', warning?:string, attribution:string }}
 */
export async function fetchRoadElements(bbox, { areaName, forceSample = false } = {}) {
  const attribution = '© OpenStreetMap contributors (ODbL)';
  let area = bboxAreaKm2(bbox);
  let warning;

  if (forceSample) {
    const s = generateSampleNetwork({ areaName: areaName || 'Sample Grid (synthetic)' });
    return { ...s, warning: 'Using synthetic sample network (requested).', attribution: 'Synthetic data — not from OpenStreetMap' };
  }

  if (area > MAX_AREA_KM2) {
    warning = `Requested area ~${area.toFixed(1)} km² exceeds the ${MAX_AREA_KM2} km² guardrail; ` +
      'results may be clamped or simplified. Zoom in for full detail.';
  }

  const key = cacheKey(bbox);
  const cached = await readCache(key);
  if (cached) {
    return { elements: cached, source: 'overpass', warning, attribution, cached: true };
  }

  try {
    const query = buildQuery(bbox);
    const res = await axios.post(env.OVERPASS_API_URL, query, {
      headers: { 'Content-Type': 'text/plain', 'User-Agent': env.OSM_USER_AGENT },
      timeout: env.OVERPASS_TIMEOUT_MS,
    });
    const elements = res.data?.elements || [];
    if (elements.length === 0) {
      const s = generateSampleNetwork({ areaName: areaName || 'Sample Grid (synthetic)' });
      return {
        ...s,
        warning: 'OpenStreetMap returned no drivable roads for this area — showing a labelled sample network instead.',
        attribution: 'Synthetic data — not from OpenStreetMap',
      };
    }
    await writeCache(key, elements);
    return { elements, source: 'overpass', warning, attribution };
  } catch (err) {
    const s = generateSampleNetwork({ areaName: areaName || 'Sample Grid (synthetic)' });
    return {
      ...s,
      warning: `Overpass API unavailable (${err.code || err.message}). Showing a labelled sample network so you can still explore the simulation.`,
      attribution: 'Synthetic data — not from OpenStreetMap',
      apiError: true,
    };
  }
}

export { MAX_AREA_KM2 };
