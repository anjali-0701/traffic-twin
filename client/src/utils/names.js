// Friendly names: intersection n_2_3 -> "C4" (column letter + row number).
export function nodeName(nodeId) {
  const [, c, r] = nodeId.split('_');
  return `${String.fromCharCode(65 + Number(c))}${Number(r) + 1}`;
}

// Road segment edge id "n_1_2__n_2_2" -> "B3 → C3".
export function edgeName(edgeId) {
  const [a, b] = edgeId.split('__');
  return `${nodeName(a)} → ${nodeName(b)}`;
}
