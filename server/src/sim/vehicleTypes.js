/**
 * Vehicle category definitions. `len` is bumper-to-bumper length (m); `speedFactor`
 * scales the road's free-flow speed; `weight` is the default spawn mix; `accel`/`decel`
 * tune IDM per class (heavier vehicles accelerate/brake more gently).
 */
export const VEHICLE_TYPES = {
  car: { len: 4.5, speedFactor: 1.0, weight: 62, accel: 1.6, decel: 2.2 },
  motorcycle: { len: 2.2, speedFactor: 1.1, weight: 18, accel: 2.2, decel: 2.6 },
  bus: { len: 12.0, speedFactor: 0.82, weight: 8, accel: 0.9, decel: 1.6 },
  truck: { len: 9.0, speedFactor: 0.78, weight: 10, accel: 0.8, decel: 1.5 },
  auto: { len: 3.2, speedFactor: 0.9, weight: 2, accel: 1.4, decel: 2.0 }, // auto-rickshaw
};

export const EMERGENCY_TYPE = {
  len: 5.5, speedFactor: 1.25, accel: 2.0, decel: 3.0,
};

export const TYPE_LIST = Object.keys(VEHICLE_TYPES);
