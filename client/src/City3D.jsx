// ===========================================================================
//  THE 3D CITY  (draws the roads, cars and traffic lights using Three.js)
//
//  We use @react-three/fiber, which lets us write 3D objects like normal React.
//  <mesh> = one 3D object, <boxGeometry> = its shape, <meshStandardMaterial> = its look.
// ===========================================================================

import { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { LINES, EDGE } from "./traffic.js";

const MAX_CARS = 250;         // we make this many car boxes and reuse them
const BUILDING_COLORS = ["#4F8CFF", "#8B5CF6", "#F472B6", "#2DD4BF", "#FBBF24", "#A3E635"];

// The grey roads (they never move, so we just draw them once).
function Roads() {
  return (
    <group>
      {LINES.map((z, i) => (
        <mesh key={"h" + i} position={[0, 0.01, z]}>
          <boxGeometry args={[EDGE * 2, 0.1, 6]} />
          <meshStandardMaterial color="#2a2450" />
        </mesh>
      ))}
      {LINES.map((x, i) => (
        <mesh key={"v" + i} position={[x, 0.01, 0]}>
          <boxGeometry args={[6, 0.1, EDGE * 2]} />
          <meshStandardMaterial color="#2a2450" />
        </mesh>
      ))}
    </group>
  );
}

// Colourful buildings in the empty blocks between the roads (just for looks).
function Buildings() {
  const buildings = useMemo(() => {
    const list = [];
    for (let i = 0; i < 60; i++) {
      list.push({
        x: Math.random() * EDGE * 2 - EDGE,
        z: Math.random() * EDGE * 2 - EDGE,
        h: 3 + Math.random() * 12,
        color: BUILDING_COLORS[Math.floor(Math.random() * BUILDING_COLORS.length)],
      });
    }
    // don't put buildings on top of the roads
    return list.filter((b) => !LINES.some((l) => Math.abs(b.x - l) < 4 || Math.abs(b.z - l) < 4));
  }, []);

  return (
    <group>
      {buildings.map((b, i) => (
        <mesh key={i} position={[b.x, b.h / 2, b.z]}>
          <boxGeometry args={[3.5, b.h, 3.5]} />
          <meshStandardMaterial color={b.color} metalness={0.3} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

// The cars and traffic lights. These move, so we update them every frame.
function Movers({ sim }) {
  const carRefs = useRef([]);
  const lights = useMemo(() => sim.getLights(), [sim]);
  const lightRefs = useRef([]);

  useFrame((state, dt) => {
    sim.update(Math.min(dt, 0.05));     // move the simulation forward

    // move each car box to match the simulation
    const cars = sim.getCars();
    for (let i = 0; i < MAX_CARS; i++) {
      const mesh = carRefs.current[i];
      if (!mesh) continue;
      if (i < cars.length) {
        const c = cars[i];
        mesh.visible = true;
        mesh.position.set(c.x, 0.7, c.z);
        mesh.rotation.y = c.horizontal ? 0 : Math.PI / 2;  // point the car the right way
        mesh.material.color.set(c.color);
      } else {
        mesh.visible = false;           // hide the car boxes we are not using
      }
    }

    // colour the traffic lights: green if that direction can go, red if not
    const green = "#22c55e", red = "#ef4444";
    for (let i = 0; i < lights.length; i++) {
      const pair = lightRefs.current[i];
      if (!pair) continue;
      pair.h.material.color.set(sim.phase === "h" ? green : red);  // light for across traffic
      pair.v.material.color.set(sim.phase === "v" ? green : red);  // light for up/down traffic
    }
  });

  return (
    <group>
      {/* the car boxes (made once, reused) */}
      {Array.from({ length: MAX_CARS }).map((_, i) => (
        <mesh key={i} ref={(el) => (carRefs.current[i] = el)} visible={false}>
          <boxGeometry args={[3, 1.4, 1.8]} />
          <meshStandardMaterial />
        </mesh>
      ))}

      {/* two small lights at every crossing */}
      {lights.map((p, i) => (
        <group key={i} position={[p.x, 2.5, p.z]}>
          <mesh ref={(el) => (lightRefs.current[i] = { ...(lightRefs.current[i] || {}), h: el })} position={[2.5, 0, 0]}>
            <sphereGeometry args={[0.7, 12, 12]} />
            <meshStandardMaterial emissive="#000" />
          </mesh>
          <mesh ref={(el) => (lightRefs.current[i] = { ...(lightRefs.current[i] || {}), v: el })} position={[0, 0, 2.5]}>
            <sphereGeometry args={[0.7, 12, 12]} />
            <meshStandardMaterial emissive="#000" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// Put it all together inside a 3D canvas.
export default function City3D({ sim, height = "70vh" }) {
  return (
    <div style={{ height, width: "100%", borderRadius: 16, overflow: "hidden", background: "#0D0B1F" }}>
      <Canvas camera={{ position: [70, 60, 70], fov: 45 }}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[50, 80, 30]} intensity={1.6} color="#FFD27A" />
        <directionalLight position={[-40, 50, -40]} intensity={0.7} color="#4F8CFF" />
        {/* the ground */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]}>
          <planeGeometry args={[220, 220]} />
          <meshStandardMaterial color="#140F2E" />
        </mesh>
        <Roads />
        <Buildings />
        <Movers sim={sim} />
        {/* let the user drag to rotate and scroll to zoom */}
        <OrbitControls enablePan={false} maxPolarAngle={Math.PI / 2.1} />
      </Canvas>
    </div>
  );
}
