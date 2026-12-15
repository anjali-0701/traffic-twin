/**
 * Roads — renders the road surfaces, intersection pads and lane centre-lines
 * from the static network geometry. Purely visual; it never changes at runtime.
 */
import { useMemo } from 'react';
import { GRID_LANE } from './sceneConstants.js';

export default function Roads({ network }) {
  const { roads, pads } = useMemo(() => {
    const nodeById = new Map(network.nodes.map((n) => [n.id, n]));
    const seen = new Set();
    const roads = [];
    for (const e of network.edges) {
      const key = [e.from, e.to].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      const a = nodeById.get(e.from);
      const b = nodeById.get(e.to);
      const cx = (a.x + b.x) / 2;
      const cz = (a.z + b.z) / 2;
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const angle = Math.atan2(b.x - a.x, b.z - a.z);
      roads.push({ key, cx, cz, len, angle, axis: e.axis });
    }
    const pads = network.nodes.map((n) => ({ id: n.id, x: n.x, z: n.z }));
    return { roads, pads };
  }, [network]);

  const roadW = GRID_LANE * 2 + 3;
  const padSize = roadW + 4;

  return (
    <group>
      {/* road surfaces */}
      {roads.map((r) => (
        <group key={r.key} position={[r.cx, 0, r.cz]} rotation={[0, r.angle, 0]}>
          <mesh receiveShadow position={[0, 0.02, 0]}>
            <boxGeometry args={[roadW, 0.08, r.len]} />
            <meshStandardMaterial color="#3a3347" roughness={0.85} metalness={0.05} />
          </mesh>
          {/* glowing centre line */}
          <mesh position={[0, 0.07, 0]}>
            <boxGeometry args={[0.35, 0.02, r.len - 10]} />
            <meshStandardMaterial
              color="#d1a45b"
              emissive="#d1a45b"
              emissiveIntensity={0.6}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}

      {/* intersection pads */}
      {pads.map((p) => (
        <mesh key={p.id} position={[p.x, 0.03, p.z]} receiveShadow>
          <boxGeometry args={[padSize, 0.1, padSize]} />
          <meshStandardMaterial color="#443c52" roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}
