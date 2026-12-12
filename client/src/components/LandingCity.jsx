import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/** A lightweight, self-contained animated 3D city preview for the landing hero. */
function Buildings() {
  const ref = useRef();
  const count = 120;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const data = useMemo(() => {
    const arr = [];
    const grid = 11;
    for (let i = 0; i < count; i++) {
      const gx = (i % grid) - grid / 2;
      const gz = Math.floor(i / grid) - grid / 2;
      arr.push({
        x: gx * 2.2 + (Math.random() - 0.5) * 0.4,
        z: gz * 2.2 + (Math.random() - 0.5) * 0.4,
        h: 0.6 + Math.random() * Math.random() * 6,
        phase: Math.random() * Math.PI * 2,
      });
    }
    return arr;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    data.forEach((b, i) => {
      const h = b.h * (0.85 + 0.15 * Math.sin(t * 0.8 + b.phase));
      dummy.position.set(b.x, h / 2, b.z);
      dummy.scale.set(1.1, h, 1.1);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[null, null, count]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#2a2233" emissive="#7546A6" emissiveIntensity={0.15} metalness={0.4} roughness={0.5} />
    </instancedMesh>
  );
}

function Traffic() {
  const ref = useRef();
  const count = 60;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const lanes = useMemo(() => Array.from({ length: count }, (_, i) => ({
    axis: i % 2, line: (Math.floor(i / 2) % 11 - 5) * 2.2,
    t: Math.random(), speed: 0.15 + Math.random() * 0.25, color: Math.random() > 0.5 ? '#A78BFA' : '#D1A45B',
  })), []);

  useFrame((_, delta) => {
    lanes.forEach((l, i) => {
      l.t = (l.t + l.speed * delta) % 1;
      const p = (l.t - 0.5) * 24;
      if (l.axis === 0) dummy.position.set(p, 0.3, l.line);
      else dummy.position.set(l.line, 0.3, p);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[null, null, count]}>
      <sphereGeometry args={[0.22, 8, 8]} />
      <meshStandardMaterial color="#A78BFA" emissive="#A78BFA" emissiveIntensity={1.2} />
    </instancedMesh>
  );
}

function Rig({ children }) {
  const group = useRef();
  useFrame(({ clock }) => {
    if (group.current) group.current.rotation.y = clock.getElapsedTime() * 0.08;
  });
  return <group ref={group}>{children}</group>;
}

export default function LandingCity() {
  return (
    <Canvas camera={{ position: [16, 14, 16], fov: 42 }} dpr={[1, 1.8]} gl={{ antialias: true, alpha: true }}>
      <ambientLight intensity={0.4} />
      <directionalLight position={[10, 20, 10]} intensity={1.1} color="#E5C58B" />
      <pointLight position={[-10, 8, -10]} intensity={60} color="#7546A6" />
      <fog attach="fog" args={['#111016', 24, 52]} />
      <Rig>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[60, 60]} />
          <meshStandardMaterial color="#15121b" metalness={0.3} roughness={0.8} />
        </mesh>
        <Buildings />
        <Traffic />
      </Rig>
    </Canvas>
  );
}
