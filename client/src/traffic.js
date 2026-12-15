// ===========================================================================
//  THE TRAFFIC SIMULATION  (runs in the browser)
//
//  The city is a simple grid of roads. Cars drive along the roads and STOP at
//  red traffic lights, then go when the light turns green. If a car reaches the
//  edge of the city it comes back from the other side.
//
//  This file is just the "brain" (the maths). The 3D drawing is in City3D.jsx.
// ===========================================================================

// Where the roads cross each other. 4 roads each way, spaced 22 apart.
const LINES = [-33, -11, 11, 33];
const EDGE = 50;              // the city goes from -50 to +50
const COLORS = ["#4F8CFF", "#F472B6", "#2DD4BF", "#FBBF24", "#A3E635", "#FB923C"];

// pick a random item from a list
function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

export class Simulation {
  constructor() {
    this.cars = [];
    this.phase = "h";         // "h" = horizontal roads are green, "v" = vertical are green
    this.timer = 0;
    this.greenTime = 5;       // seconds each direction stays green
    this.setCarCount(30);     // start with 30 cars
  }

  // Make one new car on a random road, going a random direction.
  addCar() {
    const horizontal = Math.random() < 0.5;
    this.cars.push({
      horizontal,                 // true = drives left/right, false = up/down
      lane: pick(LINES),          // which road it is on
      pos: Math.random() * 2 * EDGE - EDGE,  // position along the road
      dir: Math.random() < 0.5 ? 1 : -1,     // forward or backward
      speed: 9 + Math.random() * 4,          // how fast
      color: pick(COLORS),
    });
  }

  removeCar() {
    this.cars.pop();
  }

  // Set the total number of cars (used by the slider in the app).
  setCarCount(n) {
    while (this.cars.length < n) this.addCar();
    while (this.cars.length > n) this.removeCar();
  }

  // Is the light red for this car right now?
  isRed(car) {
    // horizontal cars go only in phase "h"; vertical cars go only in phase "v"
    return car.horizontal ? this.phase !== "h" : this.phase !== "v";
  }

  // Move everything forward by dt seconds. Called about 60 times per second.
  update(dt) {
    // 1) switch the traffic lights on a timer
    this.timer += dt;
    if (this.timer > this.greenTime) {
      this.timer = 0;
      this.phase = this.phase === "h" ? "v" : "h";
    }

    // 2) move each car
    for (const car of this.cars) {
      if (this.shouldStop(car)) continue;     // stopped at a red light or behind a car
      car.pos += car.dir * car.speed * dt;
      // if it drives off the edge, bring it back from the other side
      if (car.pos > EDGE) car.pos = -EDGE;
      if (car.pos < -EDGE) car.pos = EDGE;
    }
  }

  // Decide if a car must stop (red light ahead, or a car close in front).
  shouldStop(car) {
    // --- red light check: find the next crossing ahead ---
    if (this.isRed(car)) {
      for (const line of LINES) {
        const distance = (line - car.pos) * car.dir;   // how far ahead the crossing is
        if (distance > 0.5 && distance < 5) return true; // close and in front -> stop
      }
    }
    // --- car-in-front check: don't crash into the car ahead ---
    for (const other of this.cars) {
      if (other === car) continue;
      if (other.horizontal !== car.horizontal) continue; // different type of road
      if (other.lane !== car.lane || other.dir !== car.dir) continue; // not same lane
      const gap = (other.pos - car.pos) * car.dir;       // distance to the car ahead
      if (gap > 0 && gap < 5) return true;               // too close -> stop
    }
    return false;
  }

  // Turn each car into an x/z position for the 3D view.
  getCars() {
    return this.cars.map((car) => ({
      x: car.horizontal ? car.pos : car.lane,
      z: car.horizontal ? car.lane : car.pos,
      horizontal: car.horizontal,
      dir: car.dir,
      color: car.color,
      stopped: this.shouldStop(car),
    }));
  }

  // The crossing points, so the app can draw traffic lights there.
  getLights() {
    const lights = [];
    for (const x of LINES) {
      for (const z of LINES) {
        lights.push({ x, z, phase: this.phase });
      }
    }
    return lights;
  }

  // Simple numbers for the dashboard / info boxes.
  stats() {
    let moving = 0;
    for (const car of this.cars) if (!this.shouldStop(car)) moving++;
    return {
      total: this.cars.length,
      moving,
      waiting: this.cars.length - moving,
      phase: this.phase,
    };
  }
}

export { LINES, EDGE };
