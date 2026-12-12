import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, validate } from '../middleware/common.js';
import { protect } from '../middleware/auth.js';
import { searchPlaces } from '../services/geocodeService.js';
import { fetchRoadElements } from '../services/overpassService.js';
import { RoadNetwork } from '../core/RoadNetwork.js';
import { simManager } from '../sim/SimulationManager.js';
import { GeographicArea } from '../models/GeographicArea.js';
import { dbReady } from '../config/db.js';

const router = Router();

// GET /api/geo/search?q=...
router.get('/search', asyncHandler(async (req, res) => {
  const { results, source, warning } = await searchPlaces(req.query.q || '');
  res.json({ results, source, warning });
}));

const bboxSchema = z.object({
  south: z.number(), west: z.number(), north: z.number(), east: z.number(),
}).refine((b) => b.south < b.north && b.west < b.east, 'invalid bbox ordering');

const extractSchema = z.object({
  bbox: bboxSchema,
  areaName: z.string().max(160).optional(),
  forceSample: z.boolean().optional(),
  densityFactor: z.number().min(0).max(3).optional(),
});

// POST /api/geo/extract  — fetch OSM roads, build the network, load it into the live sim
router.post('/extract', validate(extractSchema), asyncHandler(async (req, res) => {
  const { bbox, areaName, forceSample, densityFactor } = req.body;
  const osm = await fetchRoadElements(bbox, { areaName, forceSample });
  const net = RoadNetwork.build(osm.elements, {
    bbox: osm.bbox || bbox, source: osm.source, areaName: osm.areaName || areaName,
  });
  if (net.links.size === 0) {
    return res.status(422).json({ error: 'No usable road network could be built for this area.' });
  }
  simManager.loadNetwork(net, { densityFactor });
  res.json({
    network: net.toClientJSON(),
    source: osm.source,
    warning: osm.warning,
    attribution: osm.attribution,
    cached: osm.cached || false,
    apiError: osm.apiError || false,
  });
}));

// --- saved areas (require DB + auth) --------------------------------------

function requireDb(res) {
  if (!dbReady()) { res.status(503).json({ error: 'Database unavailable — saving areas requires MongoDB.' }); return false; }
  return true;
}

const saveSchema = z.object({
  name: z.string().min(1).max(160),
  query: z.string().optional(),
  source: z.enum(['overpass', 'sample']),
  bbox: bboxSchema,
  center: z.object({ lat: z.number(), lon: z.number() }).optional(),
  network: z.any(),
});

// POST /api/geo/areas  — save the current/built network
router.post('/areas', protect, validate(saveSchema), asyncHandler(async (req, res) => {
  if (!requireDb(res)) return;
  const net = req.body.network;
  const area = await GeographicArea.create({
    owner: req.user._id,
    name: req.body.name,
    query: req.body.query || '',
    source: req.body.source,
    bbox: req.body.bbox,
    center: req.body.center || net?.meta?.center,
    stats: net?.meta?.stats,
    network: net,
  });
  res.status(201).json({ area: { id: area._id, name: area.name, stats: area.stats, source: area.source, createdAt: area.createdAt } });
}));

// GET /api/geo/areas  — list the user's saved areas
router.get('/areas', protect, asyncHandler(async (req, res) => {
  if (!requireDb(res)) return;
  const areas = await GeographicArea.find({ owner: req.user._id }).select('name query source bbox center stats createdAt').sort('-createdAt');
  res.json({ areas });
}));

// POST /api/geo/areas/:id/load  — load a saved area into the live sim
router.post('/areas/:id/load', protect, asyncHandler(async (req, res) => {
  if (!requireDb(res)) return;
  const area = await GeographicArea.findOne({ _id: req.params.id, owner: req.user._id });
  if (!area) return res.status(404).json({ error: 'Area not found' });
  // rebuild a live RoadNetwork from the stored geometry
  const net = RoadNetwork.fromClientJSON
    ? RoadNetwork.fromClientJSON(area.network)
    : rebuildFromStored(area.network);
  simManager.loadNetwork(net);
  res.json({ network: area.network, source: area.source });
}));

router.delete('/areas/:id', protect, asyncHandler(async (req, res) => {
  if (!requireDb(res)) return;
  await GeographicArea.deleteOne({ _id: req.params.id, owner: req.user._id });
  res.json({ ok: true });
}));

// Rebuild a RoadNetwork instance from stored client JSON (geometry round-trip).
function rebuildFromStored(json) {
  // The stored JSON carries node lat/lon and link geometry; reconstruct OSM-like
  // elements so it flows through the identical build pipeline.
  const elements = [];
  for (const n of json.nodes) {
    elements.push({ type: 'node', id: n.id, lat: n.lat, lon: n.lon, tags: n.signalized ? { highway: 'traffic_signals' } : {} });
  }
  // group links by wayId-ish: we don't retain wayId in client JSON, so emit each
  // link as its own 2-node way preserving lanes/class/oneway.
  let wid = 9_000_000;
  for (const l of json.links) {
    elements.push({
      type: 'way', id: wid++, nodes: [l.from, l.to],
      tags: {
        highway: l.roadClass, name: l.name || undefined,
        lanes: String(l.oneway ? l.lanes : l.lanes * 2),
        oneway: l.oneway ? 'yes' : undefined,
      },
    });
  }
  return RoadNetwork.build(elements, { bbox: json.bbox, source: json.meta?.source || 'overpass', areaName: json.meta?.area });
}

export default router;
