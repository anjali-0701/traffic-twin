/**
 * incidentManager.js
 * -----------------------------------------------------------------------------
 * Creates and tracks traffic incidents and exposes how they affect the road.
 *
 * Supported incident types:
 *   - accident   : a crash blocks a road segment (vehicles queue behind it)
 *   - closure    : a road segment is fully closed (routing avoids it, no entry)
 *   - breakdown  : a stalled vehicle sits in the lane (vehicles queue behind it)
 *   - surge      : a city-wide demand spike (more vehicles spawn for a while)
 *
 * The engine queries this manager every tick:
 *   isEdgeClosed(edgeId)      -> should routing/entry avoid this segment?
 *   obstaclesOn(edgeId)       -> stationary blockages to treat as stopped cars
 *   surgeMultiplier()         -> extra spawn demand from active surges
 */

let counter = 0;
const nextId = () => `inc_${Date.now().toString(36)}_${(counter += 1)}`;

const LABELS = {
  accident: 'Road accident',
  closure: 'Road closure',
  breakdown: 'Vehicle breakdown',
  surge: 'Traffic surge',
};

export class IncidentManager {
  constructor(network) {
    this.network = network;
    this.active = []; // list of incident objects
  }

  /**
   * Add an incident.
   * @param {object} spec  { type, edgeId?, duration?, severity? }
   * @param {number} simTime current simulation time (seconds)
   */
  add(spec, simTime) {
    const type = spec.type;
    if (!LABELS[type]) throw new Error(`Unknown incident type: ${type}`);

    const incident = {
      id: nextId(),
      type,
      label: LABELS[type],
      createdAt: simTime,
      duration: Number.isFinite(spec.duration) ? spec.duration : null, // null = manual clear
      severity: spec.severity || 'medium',
      edgeId: spec.edgeId || null,
    };

    // Give blockage-type incidents a fixed position along the road so the
    // marker and the queue stay put for the incident's lifetime.
    if (type === 'accident' || type === 'breakdown' || type === 'closure') {
      const edge = this.network._edgeIndex.get(spec.edgeId);
      if (!edge) throw new Error(`Incident target edge not found: ${spec.edgeId}`);
      incident.sPos = edge.length * 0.55;
      const t = incident.sPos / edge.length;
      incident.x = edge.ax + (edge.bx - edge.ax) * t;
      incident.z = edge.az + (edge.bz - edge.az) * t;
    }
    if (type === 'surge') {
      incident.multiplier = spec.severity === 'high' ? 1.8 : 1.4;
      if (incident.duration == null) incident.duration = 90; // surges auto-expire
    }

    this.active.push(incident);
    return incident;
  }

  remove(id) {
    const before = this.active.length;
    this.active = this.active.filter((i) => i.id !== id);
    return this.active.length < before;
  }

  clearAll() {
    this.active = [];
  }

  /** Expire incidents whose duration has elapsed. */
  update(simTime) {
    this.active = this.active.filter(
      (i) => i.duration == null || simTime - i.createdAt < i.duration
    );
  }

  isEdgeClosed(edgeId) {
    return this.active.some((i) => i.type === 'closure' && i.edgeId === edgeId);
  }

  /** Stationary blockages on an edge, as {s, length} obstacles. */
  obstaclesOn(edgeId) {
    const out = [];
    for (const i of this.active) {
      if ((i.type === 'accident' || i.type === 'breakdown') && i.edgeId === edgeId) {
        out.push({ s: i.sPos, length: i.type === 'accident' ? 7 : 5 });
      }
    }
    return out;
  }

  /** Combined spawn multiplier from all active surges (1 = no surge). */
  surgeMultiplier() {
    return this.active
      .filter((i) => i.type === 'surge')
      .reduce((m, i) => m * i.multiplier, 1);
  }

  /** Serialisable list for the client (includes marker geometry). */
  snapshot(simTime) {
    return this.active.map((i) => ({
      id: i.id,
      type: i.type,
      label: i.label,
      severity: i.severity,
      edgeId: i.edgeId,
      x: i.x ?? null,
      z: i.z ?? null,
      ageSec: Math.round(simTime - i.createdAt),
      remainingSec: i.duration == null ? null : Math.max(0, Math.round(i.duration - (simTime - i.createdAt))),
    }));
  }
}
