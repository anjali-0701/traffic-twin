/** Shared constants + colours for the 3D scene (kept in one place). */
export const GRID_LANE = 4; // metres per lane (matches server GRID.LANE_WIDTH)

// Vehicle visual dimensions [width, height, length] and base colour per type.
export const VEHICLE_VISUALS = {
  car: { size: [2.4, 1.7, 5], color: '#8b6fc0' },
  motorcycle: { size: [1.1, 1.5, 2.6], color: '#49c9b0' },
  bus: { size: [2.6, 3, 10], color: '#d1a45b' },
  truck: { size: [2.5, 2.8, 8], color: '#6fa0c0' },
};

export const SIGNAL_COLORS = {
  green: '#49c9b0',
  yellow: '#e0c07a',
  red: '#e2574c',
};

export const INCIDENT_COLORS = {
  accident: '#e2574c',
  closure: '#d1a45b',
  breakdown: '#e0c07a',
  surge: '#7546a6',
};
