/**
 * Scenario Lab — applies named scenarios by MUTATING REAL SIMULATION STATE
 * (demand, accidents, closures, signal modes, emergency vehicles). Effects then
 * propagate through the same physics (IDM + signals + spillback + rerouting), so
 * a scenario is never just a label or a colour change.
 */

export const SCENARIOS = {
  normal: { label: 'Normal Traffic', density: 0.5 },
  heavy: { label: 'Heavy Traffic', density: 1.4 },
  peak: { label: 'Peak Hour', density: 1.9 },
  surge: { label: 'Sudden Traffic Surge', density: 2.2 },
  accident: { label: 'Road Accident', density: 1.0 },
  closure: { label: 'Road Closure', density: 0.9 },
  signal_failure: { label: 'Traffic Signal Failure', density: 1.0 },
  emergency: { label: 'Emergency Vehicle', density: 0.9 },
  disruption: { label: 'Major Traffic Disruption', density: 1.6 },
};

/** Pick the busiest link (most vehicles) to make incidents visibly impactful. */
function busiestLink(engine) {
  const stats = engine.computeMetrics().linkStats;
  let best = null, bestCount = -1;
  for (const [id, s] of Object.entries(stats)) {
    const link = engine.network.links.get(id);
    if (!link) continue;
    if (s.count > bestCount) { bestCount = s.count; best = id; }
  }
  return best || [...engine.network.links.keys()][0];
}

function busiestSignalNode(engine) {
  let best = null, bestCount = -1;
  for (const nodeId of engine.signals.keys()) {
    const node = engine.network.nodes.get(nodeId);
    const count = node.incoming.reduce((s, lid) => {
      let c = 0; for (const v of engine.vehicles.values()) if (v.link === lid) c++; return s + c;
    }, 0);
    if (count > bestCount) { bestCount = count; best = nodeId; }
  }
  return best || [...engine.signals.keys()][0];
}

/**
 * @param {object} entry  SimulationManager entry { engine, ... }
 * @param {string} name   scenario key
 * @param {object} params optional overrides { linkId, nodeId }
 */
export function applyScenario(entry, name, params = {}) {
  const def = SCENARIOS[name];
  if (!def) return { ok: false, error: `unknown scenario ${name}` };
  const engine = entry.engine;
  const actions = [];

  // baseline reset of transient incidents when switching to a "clean" scenario
  if (['normal', 'heavy', 'peak', 'surge'].includes(name)) {
    engine.accidents.clear();
    for (const id of [...engine.closures]) engine.reopenLink(id);
    for (const nodeId of engine.signals.keys()) engine.setSignalFailure(nodeId, false);
  }

  engine.setDensity(def.density);
  actions.push(`demand set to ${def.density.toFixed(2)}x`);

  switch (name) {
    case 'surge': {
      // demand is raised sharply (above); congestion builds from real vehicle
      // interaction and spillback rather than being painted on.
      actions.push('demand surged; congestion builds from real vehicle interaction');
      break;
    }
    case 'accident': {
      const linkId = params.linkId || busiestLink(engine);
      engine.triggerAccident(linkId, { lane: 0, durationSec: params.durationSec || 120 });
      actions.push(`accident injected on ${linkId} (lane blocked, queues + propagation emerge)`);
      break;
    }
    case 'closure': {
      const linkId = params.linkId || busiestLink(engine);
      engine.closeLink(linkId);
      actions.push(`road ${linkId} closed; routing recomputed, vehicles rerouted`);
      break;
    }
    case 'signal_failure': {
      const nodeId = params.nodeId || busiestSignalNode(engine);
      engine.setSignalFailure(nodeId, true);
      actions.push(`signal ${nodeId} failed (safe all-stop fallback)`);
      break;
    }
    case 'emergency': {
      engine.spawnEmergency();
      actions.push('emergency vehicle dispatched with signal preemption + yielding');
      break;
    }
    case 'disruption': {
      const l1 = params.linkId || busiestLink(engine);
      engine.triggerAccident(l1, { lane: 0, durationSec: 150 });
      const l2 = busiestLink(engine);
      if (l2 !== l1) engine.closeLink(l2);
      engine.setSignalFailure(busiestSignalNode(engine), true);
      actions.push('compound disruption: accident + closure + signal failure');
      break;
    }
    default:
      break;
  }

  entry.scenario = name;
  return { ok: true, scenario: name, label: def.label, actions };
}
