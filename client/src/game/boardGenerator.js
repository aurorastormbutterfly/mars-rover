import { DIRECTIONS, isInsideGrid, turnLeft, turnRight } from './rover.js';

export const MAX_LEVEL = 10;

const CARDINAL_STEPS = [
  { dx: 0, dy: -1 },
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
];

const DELTAS = {
  N: { dx: 0, dy: -1 },
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
};

export function getLevelConfig(rawLevel) {
  const level = Math.max(1, Math.min(MAX_LEVEL, Math.floor(Number(rawLevel) || 1)));
  // Grid grows gently from 6x6 (level 1) up to 10x10 (levels 9-10)
  const gridSize = Math.min(10, 6 + Math.floor((level - 1) / 2));
  // Obstacle ratio scales from 12% to ~26%
  const obstacleRatio = 0.12 + (level - 1) * 0.016;
  const obstacleCount = Math.floor(gridSize * gridSize * obstacleRatio);
  // Start and goal are always at least 4 grid steps apart, growing with level
  const minSteps = Math.min(gridSize + 2, 4 + Math.floor((level - 1) / 2));

  return { level, gridSize, obstacleCount, minSteps };
}

export function findShortestGridSteps({ gridSize, start, goal, obstacles = [] }) {
  const obstacleSet = new Set(obstacles.map((o) => `${o.x},${o.y}`));
  const visited = new Set([`${start.x},${start.y}`]);
  const queue = [{ x: start.x, y: start.y, dist: 0 }];

  while (queue.length > 0) {
    const { x, y, dist } = queue.shift();
    if (x === goal.x && y === goal.y) {
      return dist;
    }

    for (const { dx, dy } of CARDINAL_STEPS) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;

      if (isInsideGrid(nx, ny, gridSize) && !obstacleSet.has(key) && !visited.has(key)) {
        visited.add(key);
        queue.push({ x: nx, y: ny, dist: dist + 1 });
      }
    }
  }

  return null;
}

export function findOptimalCommands({ gridSize, start, goal, obstacles = [] }) {
  const obstacleSet = new Set(obstacles.map((o) => `${o.x},${o.y}`));
  const startKey = `${start.x},${start.y},${start.dir}`;
  const visited = new Set([startKey]);
  const queue = [{ x: start.x, y: start.y, dir: start.dir, dist: 0 }];

  while (queue.length > 0) {
    const { x, y, dir, dist } = queue.shift();
    if (x === goal.x && y === goal.y) {
      return dist;
    }

    const delta = DELTAS[dir];
    const candidates = [
      { x, y, dir: turnLeft(dir) },
      { x, y, dir: turnRight(dir) },
      { x: x + delta.dx, y: y + delta.dy, dir },
      { x: x - delta.dx, y: y - delta.dy, dir },
    ];

    for (const next of candidates) {
      const cellKey = `${next.x},${next.y}`;
      const stateKey = `${next.x},${next.y},${next.dir}`;
      if (
        isInsideGrid(next.x, next.y, gridSize) &&
        !obstacleSet.has(cellKey) &&
        !visited.has(stateKey)
      ) {
        visited.add(stateKey);
        queue.push({ ...next, dist: dist + 1 });
      }
    }
  }

  return null;
}

function randomInt(max, rng) {
  return Math.floor(rng() * max);
}

export function generateBoard(rawLevel, rng = Math.random) {
  const { level, gridSize, obstacleCount, minSteps } = getLevelConfig(rawLevel);

  // Retry random generation until we get a solvable board with >= minSteps separation
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const start = {
      x: randomInt(gridSize, rng),
      y: randomInt(gridSize, rng),
      dir: DIRECTIONS[0], // Always start facing North so turning is intuitive
    };

    const goal = {
      x: randomInt(gridSize, rng),
      y: randomInt(gridSize, rng),
    };

    const manhattan = Math.abs(start.x - goal.x) + Math.abs(start.y - goal.y);
    if (manhattan < minSteps) {
      continue;
    }

    const occupied = new Set([`${start.x},${start.y}`, `${goal.x},${goal.y}`]);
    const obstacles = [];
    let guard = 0;

    while (obstacles.length < obstacleCount && guard < gridSize * gridSize * 4) {
      guard += 1;
      const ox = randomInt(gridSize, rng);
      const oy = randomInt(gridSize, rng);
      const key = `${ox},${oy}`;
      if (!occupied.has(key)) {
        occupied.add(key);
        obstacles.push({ x: ox, y: oy });
      }
    }

    const shortestSteps = findShortestGridSteps({ gridSize, start, goal, obstacles });
    if (shortestSteps !== null && shortestSteps >= minSteps) {
      const parMoves = findOptimalCommands({ gridSize, start, goal, obstacles });
      return {
        level,
        gridSize,
        start,
        goal,
        obstacles,
        minSteps: shortestSteps,
        parMoves,
      };
    }
  }

  // Deterministic fallback guaranteed to satisfy >= 4 steps
  const start = { x: 0, y: gridSize - 1, dir: 'N' };
  const goal = { x: gridSize - 1, y: 0 };
  const obstacles = [{ x: Math.floor(gridSize / 2), y: Math.floor(gridSize / 2) }];
  return {
    level,
    gridSize,
    start,
    goal,
    obstacles,
    minSteps: findShortestGridSteps({ gridSize, start, goal, obstacles }),
    parMoves: findOptimalCommands({ gridSize, start, goal, obstacles }),
  };
}
