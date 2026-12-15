/**
 * CityScene — the 3D digital-twin viewport.
 *
 * Assembles the ground, lighting, camera controls and every scene layer
 * (roads, buildings, signals, vehicles, incident beacons). All live data is
 * passed in via refs/props because React Three Fiber does not share React
 * context across the Canvas boundary.
 *
 * Camera: an angled aerial/isometric view with orbit, zoom and pan.
 */
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import Roads from './Roads.jsx';
import Buildings from './Buildings.jsx';
import Signals from './Signals.jsx';
import Vehicles from './Vehicles.jsx';
import IncidentMarkers from './IncidentMarkers.jsx';
import Decor from './Decor.jsx';

function Ground() {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
      <planeGeometry args={[1400, 1400]} />
      <meshStandardMaterial color="#17131d" roughness={1} metalness={0} />
    </mesh>
  );
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.9} />
      <hemisphereLight args={['#6a5a8a', '#0a0810', 0.5]} />
      <directionalLight
        position={[180, 260, 160]}
        intensity={1.15}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-260}
        shadow-camera-right={260}
        shadow-camera-top={260}
        shadow-camera-bottom={-260}
        shadow-camera-near={1}
        shadow-camera-far={700}
      />
      {/* coloured accent fills for the Obsidian Luxe mood */}
      <pointLight position={[-220, 90, -160]} intensity={0.6} color="#7546a6" distance={600} />
      <pointLight position={[220, 80, 180]} intensity={0.5} color="#49c9b0" distance={600} />
    </>
  );
}

export default function CityScene({ network, curRef, prevRef, tCurRef, tPrevRef, incidents = [] }) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.8]}
      camera={{ position: [230, 200, 250], fov: 42, near: 1, far: 2000 }}
      gl={{ antialias: true }}
    >
      <color attach="background" args={['#0b0a0f']} />
      <fog attach="fog" args={['#0b0a0f', 420, 1100]} />

      <Lights />
      <Ground />
      <Roads network={network} />
      <Buildings network={network} />
      <Decor network={network} />
      <Signals network={network} curRef={curRef} />
      <Vehicles curRef={curRef} prevRef={prevRef} tCurRef={tCurRef} tPrevRef={tPrevRef} />
      <IncidentMarkers incidents={incidents} />

      <OrbitControls
        enableDamping
        dampingFactor={0.08}
        minDistance={120}
        maxDistance={820}
        maxPolarAngle={Math.PI / 2.15}
        target={[0, 0, 0]}
      />
    </Canvas>
  );
}
