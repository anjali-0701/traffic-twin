/**
 * Vehicles — renders all moving vehicles as instanced 3D meshes (one instanced
 * mesh per vehicle type, for performance with ~140 vehicles).
 *
 * Smoothness: the server streams ~20 snapshots/sec. Each animation frame we
 * INTERPOLATE every vehicle between its previous and current snapshot position
 * (matched by id), so motion looks continuous at 60 fps instead of stepping.
 *
 * Colour: each type has a base colour; a stopped/queued vehicle is tinted red so
 * congestion and queues are visible at a glance (see the on-screen legend).
 */
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { VEHICLE_VISUALS } from './sceneConstants.js';

const TYPES = Object.keys(VEHICLE_VISUALS);
const MAX = 240; // instance budget per type
const STOP_COLOR = new THREE.Color('#e2574c');

// shortest-path angle interpolation
function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export default function Vehicles({ curRef, prevRef, tCurRef, tPrevRef }) {
  const meshes = { car: useRef(), motorcycle: useRef(), bus: useRef(), truck: useRef() };
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);
  const lastCur = useRef(null);

  // per-type bookkeeping: id -> instance index, free index pool, and the
  // resolved entries to draw each frame
  const book = useRef(
    Object.fromEntries(TYPES.map((t) => [t, { idToIndex: new Map(), free: [], next: 0, entries: [] }]))
  );

  // Hide every instance at mount (scale 0) and initialise instance colours.
  useEffect(() => {
    TYPES.forEach((type) => {
      const mesh = meshes[type].current;
      if (!mesh) return;
      const base = new THREE.Color(VEHICLE_VISUALS[type].color);
      dummy.position.set(0, -100, 0);
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      for (let i = 0; i < MAX; i += 1) {
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, base);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });
    dummy.scale.set(1, 1, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconcile id<->index assignments whenever a new snapshot arrives.
  function reconcile(cur, prev) {
    const prevById = new Map();
    if (prev && prev.vehicles) for (const v of prev.vehicles) prevById.set(v.id, v);

    const byType = Object.fromEntries(TYPES.map((t) => [t, []]));
    for (const v of cur.vehicles) (byType[v.type] || byType.car).push(v);

    for (const type of TYPES) {
      const b = book.current[type];
      const list = byType[type];
      const present = new Set(list.map((v) => v.id));

      // free vehicles that left
      for (const [id, idx] of b.idToIndex) {
        if (!present.has(id)) {
          b.idToIndex.delete(id);
          b.free.push(idx);
          hideInstance(type, idx);
        }
      }
      // assign newcomers
      const entries = [];
      for (const v of list) {
        let idx = b.idToIndex.get(v.id);
        if (idx === undefined) {
          idx = b.free.length ? b.free.pop() : b.next < MAX ? b.next++ : null;
          if (idx === null) continue; // over budget (shouldn't happen)
          b.idToIndex.set(v.id, idx);
        }
        const p = prevById.get(v.id) || v;
        entries.push({ idx, cx: v.x, cz: v.z, ch: v.h, px: p.x, pz: p.z, ph: p.h, stop: v.wait });
      }
      b.entries = entries;
    }
  }

  function hideInstance(type, idx) {
    const mesh = meshes[type].current;
    if (!mesh) return;
    dummy.position.set(0, -100, 0);
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(idx, dummy.matrix);
    dummy.scale.set(1, 1, 1);
    mesh.instanceMatrix.needsUpdate = true;
  }

  useFrame(() => {
    const cur = curRef.current;
    if (!cur) return;
    if (cur !== lastCur.current) {
      reconcile(cur, prevRef.current);
      lastCur.current = cur;
    }

    const interval = Math.max(16, tCurRef.current - tPrevRef.current);
    const alpha = Math.min(1, (performance.now() - tCurRef.current) / interval);

    for (const type of TYPES) {
      const mesh = meshes[type].current;
      const b = book.current[type];
      if (!mesh || b.entries.length === 0) continue;
      const [, hgt] = VEHICLE_VISUALS[type].size;
      const base = VEHICLE_VISUALS[type].color;
      let colorDirty = false;

      for (const e of b.entries) {
        const x = e.px + (e.cx - e.px) * alpha;
        const z = e.pz + (e.cz - e.pz) * alpha;
        const h = lerpAngle(e.ph, e.ch, alpha);
        dummy.position.set(x, hgt / 2 + 0.2, z);
        dummy.rotation.set(0, h, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(e.idx, dummy.matrix);

        // tint stopped vehicles toward red (queue visualisation)
        tmpColor.set(e.stop ? STOP_COLOR : base);
        mesh.setColorAt(e.idx, tmpColor);
        colorDirty = true;
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (colorDirty && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group>
      {TYPES.map((type) => {
        const [w, h, l] = VEHICLE_VISUALS[type].size;
        return (
          <instancedMesh
            key={type}
            ref={meshes[type]}
            args={[undefined, undefined, MAX]}
            castShadow
            frustumCulled={false}
          >
            <boxGeometry args={[w, h, l]} />
            <meshStandardMaterial roughness={0.45} metalness={0.4} />
          </instancedMesh>
        );
      })}
    </group>
  );
}
