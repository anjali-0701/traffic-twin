/**
 * Decor — static urban detail: pedestrian crossings at every intersection arm,
 * streetlights along the roads, and trees in the city blocks. All drawn with
 * instanced meshes so the extra detail costs almost nothing.
 */
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';

function Instances({ items, children, ...rest }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    items.forEach((it, i) => {
      o.position.set(it.x, it.y ?? 0, it.z);
      o.rotation.set(0, it.rot ?? 0, 0);
      o.scale.setScalar(it.s ?? 1);
      o.updateMatrix();
      ref.current.setMatrixAt(i, o.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [items]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, Math.max(1, items.length)]} frustumCulled={false} {...rest}>
      {children}
    </instancedMesh>
  );
}

export default function Decor({ network }) {
  const { stripes, poles, lamps, trunks, crowns } = useMemo(() => {
    const stripes = [];
    const poles = [];
    const lamps = [];
    // crossings: 4 arms per intersection, 5 stripes each
    for (const n of network.nodes) {
      for (const [dx, dz, rot] of [[11, 0, 0], [-11, 0, 0], [0, 11, Math.PI / 2], [0, -11, Math.PI / 2]]) {
        for (let k = -2; k <= 2; k += 1) {
          const off = k * 2;
          stripes.push({
            x: n.x + dx + (dz === 0 ? 0 : off),
            z: n.z + dz + (dx === 0 ? 0 : off),
            y: 0.12,
            rot,
          });
        }
      }
    }
    // streetlights along the middle of each block edge
    const sp = network.meta.spacing;
    for (const n of network.nodes) {
      for (const [dx, dz] of [[sp / 2, 8], [8, sp / 2]]) {
        poles.push({ x: n.x + dx, z: n.z + dz, y: 3.5 });
        lamps.push({ x: n.x + dx, z: n.z + dz, y: 7.2 });
      }
    }
    // trees at block corners
    const trunks = [];
    const crowns = [];
    for (const b of network.buildings) {
      if (b.h < 14) continue;
      const tx = b.x + b.w / 2 + 2.5;
      trunks.push({ x: tx, z: b.z, y: 1 });
      crowns.push({ x: tx, z: b.z, y: 3.4 });
    }
    return { stripes, poles, lamps, trunks, crowns };
  }, [network]);

  return (
    <group>
      <Instances items={stripes}>
        <boxGeometry args={[4, 0.04, 1]} />
        <meshStandardMaterial color="#e8e2ee" />
      </Instances>
      <Instances items={poles}>
        <cylinderGeometry args={[0.18, 0.18, 7, 6]} />
        <meshStandardMaterial color="#5a5068" metalness={0.5} />
      </Instances>
      <Instances items={lamps}>
        <sphereGeometry args={[0.7, 10, 10]} />
        <meshStandardMaterial color="#ffd9a0" emissive="#ffc46b" emissiveIntensity={1.6} toneMapped={false} />
      </Instances>
      <Instances items={trunks}>
        <cylinderGeometry args={[0.35, 0.45, 2, 6]} />
        <meshStandardMaterial color="#5b4636" />
      </Instances>
      <Instances items={crowns}>
        <icosahedronGeometry args={[2.2, 0]} />
        <meshStandardMaterial color="#2f8f78" roughness={0.9} />
      </Instances>
    </group>
  );
}
