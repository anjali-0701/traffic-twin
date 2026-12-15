import { useRef, useState, Suspense, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment } from '@react-three/drei';
import { Flame, Video, Maximize2, Compass, MousePointerClick } from 'lucide-react';
import { useSim } from '../context/SimContext.jsx';
import TwinScene from '../components/three/TwinScene.jsx';
import { SourceBadge, LevelBadge } from '../components/ui.jsx';
import { fmt } from '../lib/format.js';

export default function Twin3D() {
  const { network, metrics, latestRef, prevRef, signalStateRef, selected, setSelected } = useSim();
  const [heatmap, setHeatmap] = useState(true);
  const [view, setView] = useState('perspective');
  const controlsRef = useRef();
  const cameraRef = useRef();
  const wrapRef = useRef();

  const linkStats = metrics?.linkStats || {};
  const extent = network ? Math.max(network.bbox ? 400 : 400, estimateExtent(network)) : 400;

  useEffect(() => {
    const cam = cameraRef.current; const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const d = extent;
    if (view === 'top') cam.position.set(0, d * 1.3, 0.001);
    else if (view === 'chase') cam.position.set(d * 0.25, d * 0.25, d * 0.25);
    else cam.position.set(d * 0.6, d * 0.5, d * 0.6);
    ctrl.target.set(0, 0, 0);
    ctrl.update();
  }, [view, extent]);

  const fullscreen = () => {
    const el = wrapRef.current;
    if (!document.fullscreenElement) el?.requestFullscreen?.();
    else document.exitFullscreen?.();
  };

  const selLink = selected.linkId && network?.links.find((l) => l.id === selected.linkId);
  const selNode = selected.nodeId && network?.nodes.find((n) => n.id === selected.nodeId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold">3D Digital Twin</h1>
          <p className="text-sm text-muted flex items-center gap-2">
            Live reconstruction of <SourceBadge source={network?.meta?.source} /> {network?.meta?.area || 'the network'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border border-black/10 bg-black/5 p-1 text-xs">
            {['perspective', 'top', 'chase'].map((v) => (
              <button key={v} onClick={() => setView(v)}
                className={`rounded-lg px-2.5 py-1.5 capitalize transition ${view === v ? 'bg-violet-grad text-white' : 'text-muted hover:text-warm'}`}>
                {v}
              </button>
            ))}
          </div>
          <button onClick={() => setHeatmap((h) => !h)} className={`btn-ghost ${heatmap ? 'text-gold' : ''}`}><Flame size={15} /> Heatmap</button>
          <button onClick={fullscreen} className="btn-ghost"><Maximize2 size={15} /></button>
        </div>
      </div>

      <div ref={wrapRef} className="relative overflow-hidden rounded-2xl border border-black/10 bg-[#EDEFF9]" style={{ height: '72vh' }}>
        <Canvas dpr={[1, 1.8]} camera={{ position: [250, 200, 250], fov: 45, near: 0.5, far: 8000 }}
          onCreated={({ camera }) => { cameraRef.current = camera; }}
          gl={{ antialias: true }}>
          <color attach="background" args={['#EEF2FF']} />
          <fog attach="fog" args={['#EEF2FF', extent * 1.5, extent * 4]} />
          <ambientLight intensity={0.6} />
          <directionalLight position={[extent, extent * 1.2, extent * 0.5]} intensity={1.15} color="#FFD27A" castShadow />
          <directionalLight position={[-extent, extent, -extent]} intensity={0.5} color="#4F8CFF" />
          <pointLight position={[0, extent * 0.5, 0]} intensity={extent * extent * 0.08} color="#8B5CF6" distance={extent * 4} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
            <planeGeometry args={[extent * 8, extent * 8]} />
            <meshStandardMaterial color="#DCE2F5" roughness={1} />
          </mesh>
          <gridHelper args={[extent * 6, 60, '#c9cfe8', '#dde2f3']} position={[0, -0.04, 0]} />
          <Suspense fallback={null}>
            <TwinScene
              network={network} linkStats={linkStats}
              latestRef={latestRef} prevRef={prevRef} signalStateRef={signalStateRef}
              showHeatmap={heatmap} selected={selected} onSelect={setSelected}
            />
            <Environment preset="city" />
          </Suspense>
          <OrbitControls ref={controlsRef} makeDefault enableDamping dampingFactor={0.08}
            maxPolarAngle={Math.PI / 2.05} minDistance={15} maxDistance={extent * 5} />
        </Canvas>

        {/* overlay HUD */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-2">
          <div className="glass rounded-xl px-3 py-2 text-xs">
            <div className="flex items-center gap-4">
              <span><span className="text-muted">Vehicles</span> <span className="font-mono">{fmt(metrics?.vehicles)}</span></span>
              <span><span className="text-muted">Speed</span> <span className="font-mono">{fmt(metrics?.avgSpeedKmh, 1)}</span> km/h</span>
              <span><span className="text-muted">Congestion</span> <span className="font-mono">{metrics ? Math.round(metrics.congestionIndex * 100) : '—'}%</span></span>
            </div>
          </div>
          {!network && <div className="glass rounded-xl px-3 py-2 text-xs text-muted">Loading network…</div>}
        </div>
        <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-3 text-[11px] text-muted">
          <span className="flex items-center gap-1"><MousePointerClick size={12} /> click an intersection to inspect</span>
          <span className="flex items-center gap-1"><Compass size={12} /> drag to orbit</span>
        </div>
        {(selLink || selNode) && (
          <div className="absolute bottom-3 right-3 w-64 glass rounded-xl p-3 text-xs">
            {selNode && <>
              <div className="mb-1 font-medium text-warm">Intersection {selNode.id}</div>
              <div className="text-muted">{selNode.signalized ? 'Signalised' : 'Unsignalised'} · {fmt(selNode.lat, 5)}, {fmt(selNode.lon, 5)}</div>
            </>}
            {selLink && <>
              <div className="mb-1 font-medium text-warm">{selLink.name || selLink.roadClass}</div>
              <div className="mb-2 text-muted">{selLink.lanes} lane(s) · {fmt(selLink.length)} m · {selLink.oneway ? 'one-way' : 'two-way'}</div>
              <LevelBadge level={linkStats[selLink.id]?.level || 'empty'} />
            </>}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
        <span className="font-medium text-warm">Legend:</span>
        {['smooth', 'moderate', 'heavy', 'critical'].map((l) => <LevelBadge key={l} level={l} />)}
        <span className="ml-2">Vehicles are the live simulation; road geometry is the loaded network. Signals glow by phase.</span>
      </div>
    </div>
  );
}

function estimateExtent(network) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const n of network.nodes) { minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x); minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y); }
  return Math.max(maxX - minX, maxY - minY) || 400;
}
