/**
 * IncidentMarkers — a glowing, pulsing beacon on any road incident that has a
 * location (accident / closure / breakdown). City-wide surges have no location
 * and are shown in the UI instead.
 */
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { INCIDENT_COLORS } from './sceneConstants.js';

function Beacon({ incident }) {
  const ring = useRef();
  useFrame((state) => {
    if (!ring.current) return;
    const s = 1 + Math.sin(state.clock.elapsedTime * 4) * 0.25;
    ring.current.scale.set(s, 1, s);
  });
  const color = INCIDENT_COLORS[incident.type] || '#e2574c';
  return (
    <group position={[incident.x, 0, incident.z]}>
      <mesh position={[0, 4, 0]}>
        <coneGeometry args={[1.6, 4, 4]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.1} toneMapped={false} />
      </mesh>
      <mesh ref={ring} position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3, 4.2, 32]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9} transparent opacity={0.6} toneMapped={false} />
      </mesh>
    </group>
  );
}

export default function IncidentMarkers({ incidents }) {
  return (
    <group>
      {incidents
        .filter((i) => i.x != null && i.z != null)
        .map((i) => (
          <Beacon key={i.id} incident={i} />
        ))}
    </group>
  );
}
