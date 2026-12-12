/**
 * Directed weighted graph for road routing.
 *
 * Nodes are intersections / endpoints (string ids). Edges are directed road
 * segments carrying an id and a mutable `weight` (travel time or distance) plus
 * a `blocked` flag used by closures/accidents so routing can avoid them without
 * mutating the underlying network geometry.
 *
 * Provides Dijkstra and A* (with a straight-line time heuristic). Uses a binary
 * min-heap so routing stays fast on city-scale networks.
 */

class MinHeap {
  constructor() {
    this.a = [];
  }
  get size() {
    return this.a.length;
  }
  push(item) {
    const a = this.a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].priority <= a[i].priority) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      const n = a.length;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let s = i;
        if (l < n && a[l].priority < a[s].priority) s = l;
        if (r < n && a[r].priority < a[s].priority) s = r;
        if (s === i) break;
        [a[s], a[i]] = [a[i], a[s]];
        i = s;
      }
    }
    return top;
  }
}

export class Graph {
  constructor() {
    /** @type {Map<string, {x:number,y:number}>} nodeId -> position (metres) */
    this.nodes = new Map();
    /** @type {Map<string, Array<{edgeId:string, to:string, weight:number, blocked:boolean}>>} */
    this.adj = new Map();
    /** @type {Map<string, {id:string, from:string, to:string}>} */
    this.edges = new Map();
  }

  addNode(id, pos) {
    this.nodes.set(id, pos);
    if (!this.adj.has(id)) this.adj.set(id, []);
  }

  addEdge(id, from, to, weight) {
    if (!this.adj.has(from)) this.adj.set(from, []);
    const ref = { edgeId: id, to, weight, blocked: false };
    this.adj.get(from).push(ref);
    this.edges.set(id, { id, from, to, ref });
  }

  setWeight(edgeId, weight) {
    const e = this.edges.get(edgeId);
    if (e) e.ref.weight = weight;
  }

  setBlocked(edgeId, blocked) {
    const e = this.edges.get(edgeId);
    if (e) e.ref.blocked = blocked;
  }

  /**
   * Dijkstra from `start` to `goal`. Returns { nodes:[ids], edges:[edgeIds], cost }
   * or null if unreachable. `avoidBlocked` (default true) skips blocked edges.
   */
  dijkstra(start, goal, { avoidBlocked = true } = {}) {
    return this.search(start, goal, { avoidBlocked, heuristic: null });
  }

  /**
   * A* using a straight-line lower-bound heuristic. `speedForHeuristic` (m/s)
   * converts distance to a time lower bound so it stays admissible when weights
   * are travel times. Falls back to distance units if no speed given.
   */
  astar(start, goal, { avoidBlocked = true, speedForHeuristic = 0 } = {}) {
    const goalPos = this.nodes.get(goal);
    const heuristic = goalPos
      ? (nodeId) => {
          const p = this.nodes.get(nodeId);
          if (!p) return 0;
          const d = Math.hypot(p.x - goalPos.x, p.y - goalPos.y);
          return speedForHeuristic > 0 ? d / speedForHeuristic : d;
        }
      : null;
    return this.search(start, goal, { avoidBlocked, heuristic });
  }

  search(start, goal, { avoidBlocked, heuristic }) {
    if (!this.adj.has(start) || !this.nodes.has(goal)) return null;
    const dist = new Map([[start, 0]]);
    const prev = new Map(); // nodeId -> { node, edgeId }
    const visited = new Set();
    const heap = new MinHeap();
    heap.push({ node: start, priority: heuristic ? heuristic(start) : 0 });

    while (heap.size) {
      const { node } = heap.pop();
      if (visited.has(node)) continue;
      visited.add(node);
      if (node === goal) break;

      const d = dist.get(node);
      for (const e of this.adj.get(node) || []) {
        // Adjacency entries are the mutable ref objects themselves ({edgeId,to,weight,blocked}).
        if (avoidBlocked && e.blocked) continue;
        const nd = d + e.weight;
        if (nd < (dist.get(e.to) ?? Infinity)) {
          dist.set(e.to, nd);
          prev.set(e.to, { node, edgeId: e.edgeId });
          heap.push({ node: e.to, priority: nd + (heuristic ? heuristic(e.to) : 0) });
        }
      }
    }

    if (!prev.has(goal) && start !== goal) return null;
    const nodes = [goal];
    const edges = [];
    let cur = goal;
    while (cur !== start) {
      const step = prev.get(cur);
      if (!step) return null;
      edges.unshift(step.edgeId);
      nodes.unshift(step.node);
      cur = step.node;
    }
    return { nodes, edges, cost: dist.get(goal) };
  }

  /**
   * Weakly-connected components (treating edges as undirected), used to validate
   * connectivity and to keep only the largest connected chunk of a messy OSM
   * extract. Returns an array of Sets of node ids, largest first.
   */
  weaklyConnectedComponents() {
    const undirected = new Map();
    const add = (a, b) => {
      if (!undirected.has(a)) undirected.set(a, new Set());
      undirected.get(a).add(b);
    };
    for (const id of this.nodes.keys()) if (!undirected.has(id)) undirected.set(id, new Set());
    for (const [from, list] of this.adj) {
      for (const e of list) {
        add(from, e.to);
        add(e.to, from);
      }
    }
    const seen = new Set();
    const comps = [];
    for (const start of undirected.keys()) {
      if (seen.has(start)) continue;
      const comp = new Set();
      const stack = [start];
      seen.add(start);
      while (stack.length) {
        const n = stack.pop();
        comp.add(n);
        for (const nb of undirected.get(n) || []) {
          if (!seen.has(nb)) {
            seen.add(nb);
            stack.push(nb);
          }
        }
      }
      comps.push(comp);
    }
    comps.sort((a, b) => b.size - a.size);
    return comps;
  }
}

export default Graph;
