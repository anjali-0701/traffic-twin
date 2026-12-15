/**
 * constants.js
 * -----------------------------------------------------------------------------
 * Central tuning values for the traffic simulation.
 *
 * World units are treated as metres and the clock as real seconds, so speeds
 * come out in m/s and are converted to km/h only for display. Keeping every
 * "magic number" here makes the simulation easy to tune and easy to explain.
 */

// ── City layout ──────────────────────────────────────────────────────────────
export const GRID = {
  COLS: 6, // intersections across (x axis)
  ROWS: 5, // intersections down   (z axis)
  SPACING: 70, // metres between neighbouring intersections
  LANE_WIDTH: 4, // metres per lane
  LANES_PER_DIR: 1, // lanes in each travel direction on a road
};

// ── Vehicle types ────────────────────────────────────────────────────────────
// freeFlow = desired cruising speed (m/s). length = metres (used for spacing).
export const VEHICLE_TYPES = {
  car: { freeFlow: 14, length: 4.4, accel: 2.2, brake: 3.5, weight: 0.6 },
  motorcycle: { freeFlow: 16, length: 2.2, accel: 3.0, brake: 4.0, weight: 0.15 },
  bus: { freeFlow: 11, length: 10, accel: 1.2, brake: 2.5, weight: 0.1 },
  truck: { freeFlow: 10, length: 8, accel: 1.0, brake: 2.2, weight: 0.15 },
};

// ── Car-following (simplified Intelligent Driver Model) ──────────────────────
export const IDM = {
  MIN_GAP: 2.5, // s0: standstill distance to the vehicle ahead (m)
  TIME_HEADWAY: 1.4, // T: desired time gap (s)
  DELTA: 4, // acceleration exponent
  STOP_SPEED: 0.4, // below this a vehicle is considered "stopped/queued" (m/s)
};

// ── Traffic signals ──────────────────────────────────────────────────────────
export const SIGNAL = {
  MIN_GREEN: 6, // seconds
  MAX_GREEN: 26, // seconds
  DEFAULT_GREEN: 12, // seconds (fixed-time / manual baseline)
  YELLOW: 3, // seconds
  ALL_RED: 1, // seconds of safety clearance between phases
  STOP_ZONE: 16, // how far before the stop line a red light starts braking (m)
  DISCHARGE_PER_VEH: 2.2, // seconds of green needed to clear one queued vehicle
};

// ── Traffic volume presets (target number of active vehicles) ────────────────
export const VOLUME_PRESETS = {
  low: { target: 45, spawnPerSec: 1.0, label: 'Low' },
  medium: { target: 85, spawnPerSec: 1.8, label: 'Medium' },
  high: { target: 140, spawnPerSec: 2.8, label: 'High' },
};

// ── Simulation loop ──────────────────────────────────────────────────────────
export const SIM = {
  DEFAULT_SPEED: 1, // real-time multiplier
  MIN_SPEED: 0.25,
  MAX_SPEED: 4,
  HISTORY_SECONDS: 180, // how much metric history to keep (seconds, sim time)
  HISTORY_SAMPLE: 1, // sample metrics every N sim-seconds
  MAX_DT: 0.1, // clamp a single step so a lag spike can't teleport vehicles
};

// Congestion bands keyed off the ratio (avgSpeed / freeFlow).
export const CONGESTION_BANDS = [
  { max: 0.25, level: 'Severe', color: '#e2574c' },
  { max: 0.45, level: 'Heavy', color: '#D1A45B' },
  { max: 0.65, level: 'Moderate', color: '#e0c07a' },
  { max: 0.85, level: 'Light', color: '#49C9B0' },
  { max: Infinity, level: 'Free flow', color: '#49C9B0' },
];
