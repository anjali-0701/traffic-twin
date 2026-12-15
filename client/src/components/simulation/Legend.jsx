/** Legend — plain-language key for the colours seen in the 3D city. */
const ROWS = [
  ['#8b6fc0', 'Car (also teal motorcycle, gold bus, blue truck)'],
  ['#e2574c', 'Red vehicle = stopped or queued'],
  ['#49c9b0', 'Green signal — go'],
  ['#e0c07a', 'Yellow signal — about to stop'],
  ['#e2574c', 'Red signal — stop'],
  ['#d1a45b', 'Glowing marker — incident on that road'],
];

export default function Legend() {
  return (
    <div>
      {ROWS.map(([c, t], i) => (
        <div key={i} className="legend-row">
          <span className="legend-swatch" style={{ background: c }} />
          {t}
        </div>
      ))}
    </div>
  );
}
