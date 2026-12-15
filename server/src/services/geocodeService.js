/**
 * Geocoding via OpenStreetMap Nominatim — turns a place search ("Indiranagar,
 * Bengaluru") into candidate areas with bounding boxes. Includes a small built-in
 * fallback list (so search still works offline) and a from-center bbox helper.
 */

import axios from 'axios';
import { env } from '../config/env.js';
import { bboxFromCenter } from '../utils/geo.js';

const FALLBACK_PLACES = [
  { name: 'Bengaluru, Karnataka, India', lat: 12.9716, lon: 77.5946 },
  { name: 'Indiranagar, Bengaluru', lat: 12.9719, lon: 77.6412 },
  { name: 'Koramangala, Bengaluru', lat: 12.9352, lon: 77.6245 },
  { name: 'MG Road, Bengaluru', lat: 12.9757, lon: 77.6050 },
  { name: 'Connaught Place, New Delhi', lat: 28.6315, lon: 77.2167 },
  { name: 'Bandra, Mumbai', lat: 19.0596, lon: 72.8295 },
];

function toCandidate(lat, lon, name, bbox) {
  return {
    name,
    center: { lat, lon },
    bbox: bbox || bboxFromCenter({ lat, lon }, 700),
  };
}

/**
 * @returns {{ results:Array, source:'nominatim'|'fallback', warning?:string }}
 */
export async function searchPlaces(query) {
  const q = (query || '').trim();
  if (!q) return { results: [], source: 'fallback' };

  try {
    const res = await axios.get(`${env.NOMINATIM_URL}/search`, {
      params: { q, format: 'jsonv2', limit: 6, addressdetails: 0 },
      headers: { 'User-Agent': env.OSM_USER_AGENT },
      timeout: 12000,
    });
    const results = (res.data || []).map((r) => {
      const bb = r.boundingbox?.map(Number); // [south, north, west, east]
      const bbox = bb && bb.length === 4
        ? { south: bb[0], north: bb[1], west: bb[2], east: bb[3] }
        : undefined;
      return toCandidate(+r.lat, +r.lon, r.display_name, bbox);
    });
    if (results.length) return { results, source: 'nominatim' };
    throw new Error('no results');
  } catch (err) {
    const lower = q.toLowerCase();
    const matched = FALLBACK_PLACES.filter((p) => p.name.toLowerCase().includes(lower));
    const list = (matched.length ? matched : FALLBACK_PLACES).map((p) => toCandidate(p.lat, p.lon, p.name));
    return {
      results: list,
      source: 'fallback',
      warning: 'Live place search (Nominatim) unavailable — showing built-in sample locations.',
    };
  }
}
