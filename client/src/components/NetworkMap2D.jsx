import { useMemo, useRef, useState, useEffect } from 'react';
import { LEVEL_COLORS } from '../lib/format.js';

/**
 * Schematic 2D map of the road network rendered from the SAME projected geometry
 * the 3D twin uses (so the two stay perfectly synchronised). Links are coloured by
 * live congestion level; nodes/links are selectable. Supports wheel-zoom + drag-pan
 * via the SVG viewBox. This is a vector schematic of the real OSM geometry — not a
 * slippy-tile basemap.
 */
export default function NetworkMap2D({
  network, linkStats = {}, selected = {}, onSelect, signalStates, height = 520, showNodes = true, routeLinks = null,
}) {
  const svgRef = useRef(null);
  const drag = useRef(null);

  // world points with y flipped for screen space
  const { links, nodes, bounds } = useMemo(() => {
    if (!network) return { links: [], nodes: [], bounds: null };
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const nodesById = new Map(network.nodes.map((n) => [n.id, n]));
    for (const n of network.nodes) {
      minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x);
      minY = Math.min(minY, -n.y); maxY = Math.max(maxY, -n.y);
    }
    const links = network.links.map((l) => ({
      ...l,
      d: l.points.map(([x, y]) => `${x.toFixed(1)},${(-y).toFixed(1)}`),
    }));
    return { links, nodes: network.nodes, bounds: { minX, minY, maxX, maxY, nodesById } };
  }, [network]);

  const [vb, setVb] = useState(null);
  useEffect(() => {
    if (!bounds) return;
    const pad = 40;
    setVb({ x: bounds.minX - pad, y: bounds.minY - pad, w: (bounds.maxX - bounds.minX) + pad * 2, h: (bounds.maxY - bounds.minY) + pad * 2 });
  }, [bounds]);

  if (!network || !vb) {
    return <div className="grid place-items-center rounded-2xl border border-black/10 bg-black/5" style={{ height }}>
      <span className="text-sm text-muted">No network loaded</span>
    </div>;
  }

  const routeSet = routeLinks ? new Set(routeLinks) : null;

  const onWheel = (e) => {
    e.preventDefault();
    const scale = e.deltaY > 0 ? 1.12 : 0.89;
    const rect = svgRef.current.getBoundingClientRect();
    const mx = vb.x + ((e.clientX - rect.left) / rect.width) * vb.w;
    const my = vb.y + ((e.clientY - rect.top) / rect.height) * vb.h;
    const nw = Math.max(60, Math.min(60000, vb.w * scale));
    const nh = nw * (vb.h / vb.w);
    setVb({ x: mx - (mx - vb.x) * (nw / vb.w), y: my - (my - vb.y) * (nh / vb.h), w: nw, h: nh });
  };
  const onDown = (e) => { drag.current = { x: e.clientX, y: e.clientY, vb }; };
  const onMove = (e) => {
    if (!drag.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const dx = ((e.clientX - drag.current.x) / rect.width) * drag.current.vb.w;
    const dy = ((e.clientY - drag.current.y) / rect.height) * drag.current.vb.h;
    setVb({ ...drag.current.vb, x: drag.current.vb.x - dx, y: drag.current.vb.y - dy });
  };
  const onUp = () => { drag.current = null; };

  const strokeW = (l) => Math.max(1.2, (l.lanes || 1) * (1 + l.tier * 0.25)) * (vb.w / 1800);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-black/10 bg-[#EDEFF9]" style={{ height }}>
      <svg
        ref={svgRef} width="100%" height="100%" viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        onWheel={onWheel} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp}
        style={{ cursor: drag.current ? 'grabbing' : 'grab', touchAction: 'none' }}
      >
        {/* links */}
        {links.map((l) => {
          const stat = linkStats[l.id];
          const level = stat?.level || 'empty';
          const isSel = selected.linkId === l.id;
          const inRoute = routeSet?.has(l.id);
          const color = inRoute ? '#E5C58B' : LEVEL_COLORS[level];
          return (
            <polyline
              key={l.id}
              points={l.d.join(' ')}
              fill="none"
              stroke={isSel ? '#A78BFA' : color}
              strokeWidth={(isSel || inRoute ? strokeW(l) * 1.8 : strokeW(l))}
              strokeOpacity={level === 'empty' && !inRoute && !isSel ? 0.5 : 0.95}
              strokeLinecap="round" strokeLinejoin="round"
              style={{ cursor: 'pointer' }}
              onClick={(e) => { e.stopPropagation(); onSelect?.({ linkId: l.id, nodeId: null }); }}
            >
              <title>{l.name || l.roadClass} · {level}{stat ? ` · ${stat.count} veh` : ''}</title>
            </polyline>
          );
        })}
        {/* nodes */}
        {showNodes && nodes.filter((n) => n.isIntersection).map((n) => {
          const isSel = selected.nodeId === n.id;
          const sigStates = signalStates?.get?.(n.id);
          let sigColor = null;
          if (sigStates) {
            const vals = Object.values(sigStates);
            sigColor = vals.includes('green') ? '#49C9B0' : vals.includes('yellow') ? '#E5C58B' : '#C8384F';
          }
          const r = Math.max(2.5, vb.w / 420);
          return (
            <circle
              key={n.id} cx={n.x} cy={-n.y} r={isSel ? r * 1.8 : r}
              fill={sigColor || (n.signalized ? '#7546A6' : '#4a4152')}
              stroke={isSel ? '#A78BFA' : 'rgba(0,0,0,0.5)'} strokeWidth={isSel ? r * 0.6 : r * 0.25}
              style={{ cursor: 'pointer' }}
              onClick={(e) => { e.stopPropagation(); onSelect?.({ nodeId: n.id, linkId: null }); }}
            >
              <title>{n.signalized ? 'Signalised intersection' : 'Intersection'} {n.id}</title>
            </circle>
          );
        })}
      </svg>
      <div className="pointer-events-none absolute bottom-2 right-3 text-[10px] text-muted">scroll to zoom · drag to pan</div>
    </div>
  );
}
