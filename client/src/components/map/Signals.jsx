/**
 * Signals — a traffic-signal pole at every intersection with two glowing lights:
 * the upper light shows the North–South phase, the lower one the East–West
 * phase. Colours are updated every animation frame from the live snapshot.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { SIGNAL_COLORS } from './sceneConstants.js';

export default function Signals({ network, curRef }) {
  // store.current[nodeId] = { ns: material, ew: material }
  const store = useRef({});
  network.nodes.forEach((n) => {
    if (!store.current[n.id]) store.current[n.id] = {};
  });

  useFrame(() => {
    const snap = curRef.current;
    if (!snap || !snap.signals) return;
    for (const sig of snap.signals) {
      const slot = store.current[sig.nodeId];
      if (!slot) continue;
      if (slot.ns) {
        slot.ns.color.set(SIGNAL_COLORS[sig.ns]);
        slot.ns.emissive.set(SIGNAL_COLORS[sig.ns]);
      }
      if (slot.ew) {
        slot.ew.color.set(SIGNAL_COLORS[sig.ew]);
        slot.ew.emissive.set(SIGNAL_COLORS[sig.ew]);
      }
    }
  });

  return (
    <group>
      {network.nodes.map((n) => (
        <group key={n.id} position={[n.x + 8.5, 0, n.z + 8.5]}>
          {/* pole */}
          <mesh position={[0, 3, 0]} castShadow>
            <cylinderGeometry args={[0.25, 0.25, 6, 8]} />
            <meshStandardMaterial color="#2b2533" roughness={0.6} metalness={0.5} />
          </mesh>
          {/* housing */}
          <mesh position={[0, 6.1, 0]}>
            <boxGeometry args={[1.4, 2.6, 1.4]} />
            <meshStandardMaterial color="#15121b" roughness={0.8} />
          </mesh>
          {/* NS light (upper) */}
          <mesh position={[0, 6.7, 0.75]}>
            <sphereGeometry args={[0.46, 16, 16]} />
            <meshStandardMaterial
              ref={(m) => { if (m) store.current[n.id].ns = m; }}
              emissiveIntensity={1.3}
              toneMapped={false}
            />
          </mesh>
          {/* EW light (lower) */}
          <mesh position={[0, 5.5, 0.75]}>
            <sphereGeometry args={[0.46, 16, 16]} />
            <meshStandardMaterial
              ref={(m) => { if (m) store.current[n.id].ew = m; }}
              emissiveIntensity={1.3}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}
