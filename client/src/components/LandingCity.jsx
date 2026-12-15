import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Aurora palette for the city glow
const PALETTE = ['#4F8CFF', '#8B5CF6', '#F472B6', '#2DD4BF', '#FBBF24', '#A3E635', '#22D3EE', '#FB923C'];

/** A colourful, animated 3D city preview for the landing hero. */
function Buildings() {
  const ref = useRef();
  const count = 140;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);
  const data = useMemo(() => {
    const arr = [];
    const grid = 12;
    for (let i = 0; i < count; i++) {
      const gx = (i % grid) - grid / 2;
      const gz = Math.floor(i / grid) - grid / 2;
      arr.push({
        x: gx * 2.2 + (Math.random() - 0.5) * 0.4,
        z: gz * 2.2 + (Math.random() - 0.5) * 0.4,
        h: 0.6 + Math.random() * Math.random() * 7,
        phase: Math.random() * Math.PI * 2,
        color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      });
    }
    return arr;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    data.forEach((b, i) => {
      const h = b.h * (0.8 + 0.2 * Math.sin(t * 0.9 + b.phase));
      dummy.position.set(b.x, h / 2, b.z);
      dummy.scale.set(1.15, h, 1.15);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
      // pulse brightness so the skyline shimmers
      const glow = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.4 + b.phase));
      tmpColor.set(b.color).multiplyScalar(glow);
      ref.current.setColorAt(i, tmpColor);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[null, null, count]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial vertexColors toneMapped={false} metalness={0.5} roughness={0.35} />
    </instancedMesh>
  );
}

function Traffic() {
  const ref = useRef();
  const count = 80;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);
  const lanes = useMemo(() => Array.from({ length: count }, (_, i) => ({
    axis: i % 2, line: (Math.floor(i / 2) % 12 - 6) * 2.2,
    t: Math.random(), speed: 0.12 + Math.random() * 0.3,
    color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
  })), []);

  useFrame((_, delta) => {
    lanes.forEach((l, i) => {
      l.t = (l.t + l.speed * delta) % 1;
      const p = (l.t - 0.5) * 26;
      if (l.axis === 0) dummy.position.set(p, 0.35, l.line);
      else dummy.position.set(l.line, 0.35, p);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
      ref.current.setColorAt(i, tmpColor.set(l.color));
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[null, null, count]}>
      <sphereGeometry args={[0.26, 8, 8]} />
      <meshStandardMaterial vertexColors emissiveIntensity={1} toneMapped={false} />
    </instancedMesh>
  );
}

function Rig({ children }) {
  const group = useRef();
  useFrame(({ clock }) => {
    if (group.current) {
      group.current.rotation.y = clock.getElapsedTime() * 0.09;
      group.current.position.y = Math.sin(clock.getElapsedTime() * 0.5) * 0.3;
    }
  });
  return <group ref={group}>{children}</group>;
}

export default function LandingCity() {
  return (
    <Canvas camera={{ position: [16, 14, 16], fov: 42 }} dpr={[1, 1.8]} gl={{ antialias: true, alpha: true }}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[10, 20, 10]} intensity={1.1} color="#FFD27A" />
      <pointLight position={[-12, 9, -10]} intensity={90} color="#4F8CFF" />
      <pointLight position={[12, 7, 12]} intensity={80} color="#F472B6" />
      <pointLight position={[0, 6, -14]} intensity={60} color="#2DD4BF" />
      <fog attach="fog" args={['#0D0B1F', 26, 54]} />
      <Rig>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[60, 60]} />
          <meshStandardMaterial color="#140F2E" metalness={0.4} roughness={0.7} />
        </mesh>
        <Buildings />
        <Traffic />
      </Rig>
    </Canvas>
  );
}
