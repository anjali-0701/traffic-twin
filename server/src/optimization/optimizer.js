/**
 * optimizer.js
 * -----------------------------------------------------------------------------
 * Smart traffic-signal timing.
 *
 * The rule is deliberately simple and fully explainable (no "black box" AI):
 * when an intersection is about to give an axis a green light, it grants just
 * enough green time to discharge the vehicles queued on that axis — within safe
 * minimum/maximum bounds.
 *
 *   greenTime(axis) = clamp( MIN_GREEN + DISCHARGE_PER_VEH * queue(axis),
 *                            MIN_GREEN, MAX_GREEN )
 *
 * Why this works: an approach with no one waiting gets only the minimum green
 * and the signal moves on quickly, so the busy direction is not held at red for
 * a fixed 12s while an empty direction keeps its light. This "queue-responsive"
 * (actuated) control is a standard idea in adaptive traffic signals — practical,
 * repeatable and easy to defend in a viva.
 */

import { SIGNAL } from '../simulation/constants.js';

/**
 * Decide the green duration (seconds) for the axis that is about to go green,
 * and produce a plain-language explanation of the decision.
 *
 * @param {'NS'|'EW'} axis        the axis receiving green
 * @param {number} nsQueue        vehicles waiting on the North–South approaches
 * @param {number} ewQueue        vehicles waiting on the East–West approaches
 */
export function allocateGreen(axis, nsQueue, ewQueue) {
  const demandThis = axis === 'NS' ? nsQueue : ewQueue;
  const demandOther = axis === 'NS' ? ewQueue : nsQueue;

  const { MIN_GREEN, MAX_GREEN, DISCHARGE_PER_VEH } = SIGNAL;
  const green = Math.max(
    MIN_GREEN,
    Math.min(MAX_GREEN, Math.round(MIN_GREEN + DISCHARGE_PER_VEH * demandThis))
  );

  const thisName = axis === 'NS' ? 'North–South' : 'East–West';
  const otherName = axis === 'NS' ? 'East–West' : 'North–South';

  let reason;
  if (demandThis === 0) {
    reason =
      `No vehicles waiting ${thisName} — minimum green of ${green}s, then hand over ` +
      `to ${otherName} quickly.`;
  } else {
    reason =
      `${demandThis} vehicle(s) queued ${thisName} (vs ${demandOther} ${otherName}). ` +
      `Green set to ${green}s to clear the ${thisName} queue.`;
  }

  return { green, reason };
}
