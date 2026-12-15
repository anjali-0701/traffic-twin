/**
 * Buildings — decorative city blocks generated on the server. "Lit" buildings
 * get a faint emissive glow to suggest windows at night. Static geometry.
 */
export default function Buildings({ network }) {
  return (
    <group>
      {network.buildings.map((b) => (
        <mesh key={b.id} position={[b.x, b.h / 2, b.z]} castShadow receiveShadow>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial
            color={b.color}
            roughness={0.7}
            metalness={0.25}
            emissive={b.lit ? '#7546a6' : '#000000'}
            emissiveIntensity={b.lit ? 0.18 : 0}
          />
        </mesh>
      ))}
    </group>
  );
}
