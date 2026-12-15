/**
 * RoadNetwork — converts raw OpenStreetMap elements (nodes + highway ways) into
 * a connected, directed, metric road network ready for simulation and routing.
 *
 * Pipeline (see §18 of the spec):
 *   1. index node coordinates
 *   2. keep only drivable highway ways
 *   3. split ways into segments at junction nodes (nodes shared by >1 way or endpoints)
 *   4. project geometry to local metres
 *   5. create DIRECTED links (one per drivable direction; respects oneway)
 *   6. identify intersections, interpret signals, compute turn successors
 *   7. keep the largest weakly-connected component (connectivity validation)
 *   8. build the routing Graph (nodes=intersections, edges=links, weight=free-flow time)
 *
 * A "link" is one drivable direction of a road between two intersections — the unit
 * the simulator drives vehicles along (distance 0..length over `points`).
 */

import { createProjection, polylineLength, bboxCenter } from '../utils/geo.js';
import { Graph } from './Graph.js';

const DRIVABLE = new Set([
  'motorway', 'trunk', 'primary', 'secondary', 'tertiary',
  'unclassified', 'residential', 'service', 'living_street', 'road',
  'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link',
]);

// [defaultLanes, defaultSpeedKmh, tier] — tier: higher = more major
const CLASS_DEFAULTS = {
  motorway: [3, 90, 6], motorway_link: [1, 50, 6],
  trunk: [2, 70, 5], trunk_link: [1, 40, 5],
  primary: [2, 60, 4], primary_link: [1, 40, 4],
  secondary: [2, 50, 3], secondary_link: [1, 35, 3],
  tertiary: [1, 40, 2], tertiary_link: [1, 30, 2],
  unclassified: [1, 40, 1], residential: [1, 30, 1], living_street: [1, 15, 1],
  service: [1, 20, 0], road: [1, 40, 1],
};

function classDefaults(hw) {
  return CLASS_DEFAULTS[hw] || [1, 40, 1];
}

function parseMaxspeedKmh(tag, fallbackKmh) {
  if (!tag) return fallbackKmh;
  const s = String(tag).toLowerCase().trim();
  if (s === 'none') return 130;
  const mphMatch = s.match(/([\d.]+)\s*mph/);
  if (mphMatch) return parseFloat(mphMatch[1]) * 1.60934;
  const kmhMatch = s.match(/([\d.]+)/);
  if (kmhMatch) return parseFloat(kmhMatch[1]);
  return fallbackKmh;
}

function parseLanes(tag, oneway, fallback) {
  const n = parseInt(tag, 10);
  if (Number.isFinite(n) && n > 0) {
    // OSM `lanes` counts both directions on a two-way road.
    return oneway ? n : Math.max(1, Math.floor(n / 2));
  }
  return fallback;
}

function bearing(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x); // radians, local plane
}

export class RoadNetwork {
  constructor() {
    this.projection = null;
    this.bbox = null;
    /** @type {Map<string, Node>} */
    this.nodes = new Map();
    /** @type {Map<string, Link>} */
    this.links = new Map();
    /** @type {Graph} */
    this.graph = new Graph();
    this.meta = { source: 'unknown', area: null, builtAt: null, stats: {} };
  }

  get intersections() {
    return [...this.nodes.values()].filter((n) => n.isIntersection);
  }

  /**
   * Build a RoadNetwork from Overpass-style elements.
   * @param {Array} elements  Overpass elements (nodes with lat/lon, ways with nodes[]+tags)
   * @param {Object} opts     { bbox, source, areaName }
   */
  static build(elements, opts = {}) {
    const net = new RoadNetwork();
    const bbox = opts.bbox || RoadNetwork.#deriveBbox(elements);
    const center = bboxCenter(bbox);
    net.bbox = bbox;
    net.projection = createProjection(center.lat, center.lon);
    net.meta = {
      source: opts.source || 'overpass',
      area: opts.areaName || null,
      center,
      builtAt: new Date().toISOString(),
      stats: {},
    };

    // 1. index nodes
    const osmNodes = new Map();
    const ways = [];
    for (const el of elements) {
      if (el.type === 'node') osmNodes.set(String(el.id), el);
      else if (el.type === 'way' && el.tags && DRIVABLE.has(el.tags.highway) && Array.isArray(el.nodes)) {
        ways.push(el);
      }
    }

    // 2. count node usage to find junctions
    const usage = new Map();
    for (const w of ways) {
      for (const nid of w.nodes) usage.set(String(nid), (usage.get(String(nid)) || 0) + 1);
    }

    const ensureNode = (osmId) => {
      const id = String(osmId);
      if (net.nodes.has(id)) return net.nodes.get(id);
      const on = osmNodes.get(id);
      if (!on) return null;
      const geo = { lat: on.lat, lon: on.lon };
      const pos = net.projection.toLocal(geo);
      const signalized = on.tags?.highway === 'traffic_signals';
      const node = {
        id, geo, pos, signalized,
        isIntersection: false, // set later
        incoming: [], outgoing: [],
      };
      net.nodes.set(id, node);
      return node;
    };

    // 3+5. split ways into segments at junctions, create directed links
    let linkSeq = 0;
    for (const w of ways) {
      const tags = w.tags;
      const hw = tags.highway;
      const [defLanes, defSpeed, tier] = classDefaults(hw);
      const roundabout = tags.junction === 'roundabout' || tags.junction === 'circular';
      let oneway = false;
      let reversed = false;
      const ow = (tags.oneway || '').toLowerCase();
      if (ow === 'yes' || ow === 'true' || ow === '1') oneway = true;
      else if (ow === '-1' || ow === 'reverse') { oneway = true; reversed = true; }
      else if (hw === 'motorway' || hw === 'motorway_link' || roundabout) oneway = true;

      const speedMs = (parseMaxspeedKmh(tags.maxspeed, defSpeed)) / 3.6;
      const lanes = parseLanes(tags.lanes, oneway, defLanes);
      const name = tags.name || tags.ref || null;

      // break the way's node list into segments at junction nodes
      const wn = w.nodes.map(String).filter((id) => osmNodes.has(id));
      if (wn.length < 2) continue;
      let segStart = 0;
      for (let i = 1; i < wn.length; i++) {
        const atEnd = i === wn.length - 1;
        const isJunction = (usage.get(wn[i]) || 0) > 1 || atEnd;
        if (!isJunction) continue;
        const segNodeIds = wn.slice(segStart, i + 1);
        segStart = i;
        if (segNodeIds.length < 2) continue;

        const aNode = ensureNode(segNodeIds[0]);
        const bNode = ensureNode(segNodeIds[segNodeIds.length - 1]);
        if (!aNode || !bNode || aNode.id === bNode.id) continue;

        const geoPts = segNodeIds.map((nid) => osmNodes.get(nid)).filter(Boolean)
          .map((on) => ({ lat: on.lat, lon: on.lon }));
        const pts = geoPts.map((g) => net.projection.toLocal(g));
        const length = polylineLength(pts);
        if (length < 1) continue;

        const base = {
          wayId: String(w.id), roadClass: hw, tier, name,
          lanes, maxspeedMs: speedMs, oneway, geoPts,
        };

        // forward direction (respect reversed oneway)
        const fwdFrom = reversed ? bNode : aNode;
        const fwdTo = reversed ? aNode : bNode;
        const fwdPts = reversed ? [...pts].reverse() : pts;
        net.#addLink(`L${linkSeq++}`, fwdFrom, fwdTo, fwdPts, length, base);

        // backward direction if two-way
        if (!oneway) {
          net.#addLink(`L${linkSeq++}`, bNode, aNode, [...pts].reverse(), length, base);
        }
      }
    }

    // 7. keep the largest weakly-connected component
    net.#pruneToLargestComponent();

    // 6. classify intersections + signals, compute turn successors
    net.#classifyNodes();
    net.#computeSuccessors();
    net.#buildGraph();

    net.meta.stats = {
      nodes: net.nodes.size,
      links: net.links.size,
      intersections: net.intersections.length,
      signals: net.intersections.filter((n) => n.signalized).length,
      lengthKm: +([...net.links.values()].reduce((s, l) => s + l.length, 0) / 1000).toFixed(2),
    };
    return net;
  }

  #addLink(id, fromNode, toNode, points, length, base) {
    const link = {
      id,
      from: fromNode.id,
      to: toNode.id,
      points, // [{x,y}] in travel direction
      length,
      successors: [],
      ...base,
    };
    this.links.set(id, link);
    fromNode.outgoing.push(id);
    toNode.incoming.push(id);
  }

  #pruneToLargestComponent() {
    // reflect current links into a temporary graph for component analysis
    const g = new Graph();
    for (const n of this.nodes.values()) g.addNode(n.id, n.pos);
    for (const l of this.links.values()) g.addEdge(l.id, l.from, l.to, l.length);
    const comps = g.weaklyConnectedComponents();
    if (comps.length <= 1) return;
    const keep = comps[0];
    for (const [id, link] of [...this.links]) {
      if (!keep.has(link.from) || !keep.has(link.to)) this.links.delete(id);
    }
    for (const [id] of [...this.nodes]) if (!keep.has(id)) this.nodes.delete(id);
    // rebuild incoming/outgoing
    for (const n of this.nodes.values()) { n.incoming = []; n.outgoing = []; }
    for (const l of this.links.values()) {
      this.nodes.get(l.from)?.outgoing.push(l.id);
      this.nodes.get(l.to)?.incoming.push(l.id);
    }
  }

  #classifyNodes() {
    for (const n of this.nodes.values()) {
      const degree = n.incoming.length + n.outgoing.length;
      // distinct neighbours (ignoring direction) — a true junction has >=3
      const neighbours = new Set();
      for (const lid of n.outgoing) neighbours.add(this.links.get(lid).to);
      for (const lid of n.incoming) neighbours.add(this.links.get(lid).from);
      n.degree = degree;
      n.isIntersection = neighbours.size >= 3;
      // Signalize: OSM-tagged signals, or a major junction (>=3 ways, a major road present).
      if (!n.signalized && n.isIntersection) {
        const maxTier = Math.max(
          0,
          ...n.incoming.map((lid) => this.links.get(lid).tier),
          ...n.outgoing.map((lid) => this.links.get(lid).tier),
        );
        if (neighbours.size >= 3 && maxTier >= 3) n.signalized = true;
      }
    }
  }

  #computeSuccessors() {
    // For each link arriving at node N, successors are links leaving N, excluding
    // an immediate U-turn back along the same physical way (unless it is the only exit).
    for (const link of this.links.values()) {
      const node = this.nodes.get(link.to);
      if (!node) continue;
      const exits = node.outgoing.map((id) => this.links.get(id));
      let allowed = exits.filter((e) => e.wayId !== link.wayId || e.to !== link.from);
      if (allowed.length === 0) allowed = exits; // dead-end: U-turn permitted
      link.successors = allowed.map((e) => e.id);
    }
  }

  #buildGraph() {
    const g = new Graph();
    for (const n of this.nodes.values()) g.addNode(n.id, n.pos);
    for (const l of this.links.values()) {
      const freeFlowTime = l.length / Math.max(2, l.maxspeedMs); // seconds
      g.addEdge(l.id, l.from, l.to, freeFlowTime);
    }
    this.graph = g;
  }

  static #deriveBbox(elements) {
    let south = Infinity, west = Infinity, north = -Infinity, east = -Infinity;
    for (const el of elements) {
      if (el.type === 'node') {
        south = Math.min(south, el.lat); north = Math.max(north, el.lat);
        west = Math.min(west, el.lon); east = Math.max(east, el.lon);
      }
    }
    if (!Number.isFinite(south)) return { south: 0, west: 0, north: 0, east: 0 };
    return { south, west, north, east };
  }

  /** Serializable snapshot of the static network for the client (geometry only). */
  toClientJSON() {
    return {
      meta: this.meta,
      bbox: this.bbox,
      ref: this.projection?.ref,
      nodes: [...this.nodes.values()].map((n) => ({
        id: n.id, x: +n.pos.x.toFixed(2), y: +n.pos.y.toFixed(2),
        lat: n.geo.lat, lon: n.geo.lon,
        isIntersection: n.isIntersection, signalized: n.signalized,
      })),
      links: [...this.links.values()].map((l) => ({
        id: l.id, from: l.from, to: l.to, lanes: l.lanes, roadClass: l.roadClass,
        tier: l.tier, oneway: l.oneway, name: l.name,
        length: +l.length.toFixed(1), maxspeedMs: +l.maxspeedMs.toFixed(1),
        points: l.points.map((p) => [+p.x.toFixed(2), +p.y.toFixed(2)]),
      })),
    };
  }
}

export default RoadNetwork;

/**
 * @typedef {Object} Node
 * @property {string} id
 * @property {{lat:number,lon:number}} geo
 * @property {{x:number,y:number}} pos
 * @property {boolean} signalized
 * @property {boolean} isIntersection
 * @property {string[]} incoming  link ids
 * @property {string[]} outgoing  link ids
 *
 * @typedef {Object} Link
 * @property {string} id
 * @property {string} from  node id
 * @property {string} to    node id
 * @property {Array<{x:number,y:number}>} points
 * @property {number} length  metres
 * @property {number} lanes
 * @property {string} roadClass
 * @property {number} maxspeedMs
 * @property {boolean} oneway
 * @property {string[]} successors  link ids reachable after this link
 */
