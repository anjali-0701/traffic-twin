import { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { LEVEL_COLORS, VEHICLE_COLORS } from '../../lib/format.js';

const LANE_W = 3.2;
const VEHICLE_DIMS = {
  car: [4.5, 1.5, 2.0], motorcycle: [2.2, 1.3, 1.0], bus: [12, 3.2, 2.6],
  truck: [9, 3.4, 2.6], auto: [3.2, 2.0, 1.6], emergency: [5.5, 2.2, 2.2],
};

/** World (x,y metres, y=north) -> three (x, 0, -y). */
function w2t(x, y) { return [x, -y]; }

// ---- roads ---------------------------------------------------------------
function Roads({ network }) {
  const geom = useMemo(() => {
    const positions = [];
    for (const l of network.links) {
      const width = Math.max(l.lanes * LANE_W, 5) + 1.5;
      const hw = width / 2;
      for (let i = 1; i < l.points.length; i++) {
        const [x0, y0] = l.points[i - 1];
        const [x1, y1] = l.points[i];
        const [ax, az] = w2t(x0, y0);
        const [bx, bz] = w2t(x1, y1);
        const dx = bx - ax, dz = bz - az;
        const len = Math.hypot(dx, dz) || 1;
        const nx = (-dz / len) * hw, nz = (dx / len) * hw; // perpendicular
        // quad: a+n, a-n, b-n, b+n
        const p = [
          [ax + nx, az + nz], [ax - nx, az - nz], [bx - nx, bz - nz], [bx + nx, bz + nz],
        ];
        // two triangles
        positions.push(p[0][0], 0.02, p[0][1], p[1][0], 0.02, p[1][1], p[2][0], 0.02, p[2][1]);
        positions.push(p[0][0], 0.02, p[0][1], p[2][0], 0.02, p[2][1], p[3][0], 0.02, p[3][1]);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.computeVertexNormals();
    return g;
  }, [network]);

  useEffect(() => () => geom.dispose(), [geom]);

  return (
    <mesh geometry={geom}>
      <meshStandardMaterial color="#2a2450" roughness={0.85} metalness={0.15} polygonOffset polygonOffsetFactor={-1} />
    </mesh>
  );
}

// ---- heatmap overlay -----------------------------------------------------
function Heatmap({ network, linkStats }) {
  return (
    <group>
      {network.links.map((l) => {
        const level = linkStats?.[l.id]?.level;
        if (!level || level === 'empty') return null;
        const pts = l.points.map(([x, y]) => { const [tx, tz] = w2t(x, y); return [tx, 0.5, tz]; });
        return <Line key={l.id} points={pts} color={LEVEL_COLORS[level]} lineWidth={Math.max(2, l.lanes)} transparent opacity={0.85} />;
      })}
    </group>
  );
}

// ---- signals -------------------------------------------------------------
function Signals({ network, signalStateRef }) {
  const nodes = useMemo(() => network.nodes.filter((n) => n.signalized), [network]);
  const ref = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  useFrame(() => {
    if (!ref.current) return;
    const states = signalStateRef?.current;
    nodes.forEach((n, i) => {
      const [tx, tz] = w2t(n.x, n.y);
      dummy.position.set(tx, 3.2, tz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
      const st = states?.get?.(n.id);
      let c = '#7546A6';
      if (st) { const v = Object.values(st); c = v.includes('green') ? '#49C9B0' : v.includes('yellow') ? '#E5C58B' : '#C8384F'; }
      ref.current.setColorAt(i, color.set(c));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  });

  if (!nodes.length) return null;
  return (
    <instancedMesh ref={ref} args={[null, null, nodes.length]}>
      <sphereGeometry args={[1.3, 10, 10]} />
      <meshStandardMaterial emissiveIntensity={1.4} emissive="#ffffff" toneMapped={false} />
    </instancedMesh>
  );
}

// ---- vehicles (interpolated instancing) ----------------------------------
function Vehicles({ latestRef, prevRef, max = 4000, onPick }) {
  const ref = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const latest = latestRef.current;
    const prev = prevRef.current;
    if (!latest || latest.vehicles.size === 0) { mesh.count = 0; mesh.instanceMatrix.needsUpdate = true; return; }

    const now = performance.now();
    const span = Math.max(30, latest.t - prev.t);
    const renderT = now - 90; // small buffer for smoothness
    let alpha = (renderT - prev.t) / span;
    alpha = Math.max(0, Math.min(1, alpha));

    let i = 0;
    latest.vehicles.forEach((lv, id) => {
      if (i >= max) return;
      const pv = prev.vehicles.get(id) || lv;
      // shortest-arc heading interpolation
      let dh = lv.h - pv.h;
      while (dh > Math.PI) dh -= 2 * Math.PI;
      while (dh < -Math.PI) dh += 2 * Math.PI;
      const h = pv.h + dh * alpha;
      const x = pv.x + (lv.x - pv.x) * alpha;
      const y = pv.y + (lv.y - pv.y) * alpha;
      const [tx, tz] = w2t(x, y);
      const dims = VEHICLE_DIMS[lv.type] || VEHICLE_DIMS.car;
      dummy.position.set(tx, dims[1] / 2, tz);
      dummy.rotation.set(0, h, 0);
      dummy.scale.set(dims[0], dims[1], dims[2]);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, color.set(VEHICLE_COLORS[lv.type] || VEHICLE_COLORS.car));
      i++;
    });
    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[null, null, max]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.35} metalness={0.5} toneMapped={false} />
    </instancedMesh>
  );
}

// ---- intersection pickers (clickable) ------------------------------------
function IntersectionPickers({ network, selected, onSelect }) {
  const nodes = useMemo(() => network.nodes.filter((n) => n.isIntersection), [network]);
  return (
    <group>
      {nodes.map((n) => {
        const [tx, tz] = w2t(n.x, n.y);
        const isSel = selected?.nodeId === n.id;
        return (
          <mesh key={n.id} position={[tx, 0.6, tz]}
            onClick={(e) => { e.stopPropagation(); onSelect?.({ nodeId: n.id, linkId: null }); }}>
            <cylinderGeometry args={[isSel ? 3.2 : 2.2, isSel ? 3.2 : 2.2, 0.4, 16]} />
            <meshStandardMaterial color={isSel ? '#A78BFA' : '#2f2738'} emissive={isSel ? '#A78BFA' : '#000'} emissiveIntensity={isSel ? 0.6 : 0} transparent opacity={isSel ? 0.9 : 0.5} />
          </mesh>
        );
      })}
    </group>
  );
}

function SelectedRoad({ network, selected }) {
  const link = selected?.linkId && network.links.find((l) => l.id === selected.linkId);
  if (!link) return null;
  const pts = link.points.map(([x, y]) => { const [tx, tz] = w2t(x, y); return [tx, 0.6, tz]; });
  return <Line points={pts} color="#A78BFA" lineWidth={4} />;
}

export default function TwinScene({ network, linkStats, latestRef, prevRef, signalStateRef, showHeatmap, selected, onSelect }) {
  const center = useMemo(() => {
    if (!network) return [0, 0];
    let sx = 0, sy = 0;
    for (const n of network.nodes) { sx += n.x; sy += n.y; }
    const [cx, cz] = w2t(sx / network.nodes.length, sy / network.nodes.length);
    return [cx, cz];
  }, [network]);

  if (!network) return null;
  return (
    <group position={[-center[0], 0, -center[1]]}>
      <Roads network={network} />
      <IntersectionPickers network={network} selected={selected} onSelect={onSelect} />
      <SelectedRoad network={network} selected={selected} />
      {showHeatmap && <Heatmap network={network} linkStats={linkStats} />}
      <Signals network={network} signalStateRef={signalStateRef} />
      <Vehicles latestRef={latestRef} prevRef={prevRef} />
    </group>
  );
}
