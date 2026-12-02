import {
  DIRECTIONS,
  ROUGH_TERRAIN_COST,
  findWormholeExit,
  isInsideGrid,
  turnLeft,
  turnRight,
} from './rover.js';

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
  // Aliens appear from level 3 onwards, capped at 3
  let alienCount = 0;
  if (level >= 8) {
    alienCount = 3;
  } else if (level >= 5) {
    alienCount = 2;
  } else if (level >= 3) {
    alienCount = 1;
  }
  // Loose-stone patches appear from level 5 onwards (3 to 5 patches)
  let hazardCount = 0;
  if (level >= 9) {
    hazardCount = 5;
  } else if (level >= 7) {
    hazardCount = 4;
  } else if (level >= 5) {
    hazardCount = 3;
  }
  // A linked wormhole pair appears from level 7 onwards
  const wormholeCount = level >= 7 ? 1 : 0;

  return { level, gridSize, obstacleCount, alienCount, hazardCount, wormholeCount, minSteps };
}

function buildBlockedCellSet(obstacles) {
  const blocked = new Set();
  for (const obstacle of obstacles) {
    blocked.add(`${obstacle.x},${obstacle.y}`);
    if (obstacle.hasAlien) {
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          blocked.add(`${obstacle.x + dx},${obstacle.y + dy}`);
        }
      }
    }
  }
  return blocked;
}

export function findShortestGridSteps({ gridSize, start, goal, obstacles = [] }) {
  const blockedSet = buildBlockedCellSet(obstacles);
  if (blockedSet.has(`${start.x},${start.y}`) || blockedSet.has(`${goal.x},${goal.y}`)) {
    return null;
  }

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

      if (isInsideGrid(nx, ny, gridSize) && !blockedSet.has(key) && !visited.has(key)) {
        visited.add(key);
        queue.push({ x: nx, y: ny, dist: dist + 1 });
      }
    }
  }

  return null;
}

export function findOptimalCommands({
  gridSize,
  start,
  goal,
  obstacles = [],
  hazards = [],
  wormholes = [],
}) {
  const blockedSet = buildBlockedCellSet(obstacles);
  if (blockedSet.has(`${start.x},${start.y}`) || blockedSet.has(`${goal.x},${goal.y}`)) {
    return null;
  }

  const hazardSet = new Set(hazards.map((h) => `${h.x},${h.y}`));
  const startKey = `${start.x},${start.y},${start.dir}`;
  const bestDist = new Map([[startKey, 0]]);
  // Weighted shortest path (Dijkstra) factoring in loose-stone penalties and safe wormhole shortcuts
  const frontier = [{ x: start.x, y: start.y, dir: start.dir, dist: 0 }];

  while (frontier.length > 0) {
    let minIdx = 0;
    for (let i = 1; i < frontier.length; i += 1) {
      if (frontier[i].dist < frontier[minIdx].dist) {
        minIdx = i;
      }
    }
    const [current] = frontier.splice(minIdx, 1);
    const currentKey = `${current.x},${current.y},${current.dir}`;

    if (current.dist > (bestDist.get(currentKey) ?? Infinity)) {
      continue;
    }

    if (current.x === goal.x && current.y === goal.y) {
      return current.dist;
    }

    const delta = DELTAS[current.dir];
    const candidates = [
      { x: current.x, y: current.y, dir: turnLeft(current.dir), isTurn: true },
      { x: current.x, y: current.y, dir: turnRight(current.dir), isTurn: true },
      { x: current.x + delta.dx, y: current.y + delta.dy, dir: current.dir, isTurn: false },
      { x: current.x - delta.dx, y: current.y - delta.dy, dir: current.dir, isTurn: false },
    ];

    for (const next of candidates) {
      const cellKey = `${next.x},${next.y}`;
      if (!isInsideGrid(next.x, next.y, gridSize) || blockedSet.has(cellKey)) {
        continue;
      }

      let destX = next.x;
      let destY = next.y;
      let moveCost = 1;

      if (!next.isTurn) {
        const wormholeExit = findWormholeExit(next.x, next.y, wormholes);
        if (wormholeExit) {
          // Do not route through a wormhole whose exit drops into an alien zone
          if (blockedSet.has(`${wormholeExit.x},${wormholeExit.y}`)) {
            continue;
          }
          destX = wormholeExit.x;
          destY = wormholeExit.y;
        } else if (hazardSet.has(cellKey)) {
          moveCost = ROUGH_TERRAIN_COST;
        }
      }

      const nextDist = current.dist + moveCost;
      const stateKey = `${destX},${destY},${next.dir}`;

      if (nextDist < (bestDist.get(stateKey) ?? Infinity)) {
        bestDist.set(stateKey, nextDist);
        frontier.push({ x: destX, y: destY, dir: next.dir, dist: nextDist });
      }
    }
  }

  return null;
}

function randomInt(max, rng) {
  return Math.floor(rng() * max);
}

function isSafeDistanceFrom(a, b, minChebyshev) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) >= minChebyshev;
}

function pickHazards({ gridSize, start, goal, obstacles, hazardCount, rng }) {
  if (hazardCount <= 0) return [];

  const blocked = buildBlockedCellSet(obstacles);
  blocked.add(`${start.x},${start.y}`);
  blocked.add(`${goal.x},${goal.y}`);

  const openCells = [];
  for (let y = 0; y < gridSize; y += 1) {
    for (let x = 0; x < gridSize; x += 1) {
      if (!blocked.has(`${x},${y}`)) {
        openCells.push({ x, y });
      }
    }
  }

  for (let i = openCells.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1, rng);
    [openCells[i], openCells[j]] = [openCells[j], openCells[i]];
  }

  return openCells.slice(0, hazardCount);
}

function pickWormholes({ gridSize, start, goal, obstacles, hazards, wormholeCount, rng }) {
  if (wormholeCount <= 0) return [];

  const blockedWithAliens = buildBlockedCellSet(obstacles);
  const occupied = new Set([
    `${start.x},${start.y}`,
    `${goal.x},${goal.y}`,
    ...obstacles.map((o) => `${o.x},${o.y}`),
    ...hazards.map((h) => `${h.x},${h.y}`),
  ]);

  const safeCells = [];
  const allUnoccupied = [];
  for (let y = 0; y < gridSize; y += 1) {
    for (let x = 0; x < gridSize; x += 1) {
      const key = `${x},${y}`;
      if (occupied.has(key)) continue;
      const cell = { x, y };
      allUnoccupied.push(cell);
      if (!blockedWithAliens.has(key)) {
        safeCells.push(cell);
      }
    }
  }

  for (let i = safeCells.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1, rng);
    [safeCells[i], safeCells[j]] = [safeCells[j], safeCells[i]];
  }
  for (let i = allUnoccupied.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1, rng);
    [allUnoccupied[i], allUnoccupied[j]] = [allUnoccupied[j], allUnoccupied[i]];
  }

  // At least one portal end is always on a safe tile; the partner end may occasionally sit in an alien zone
  for (const first of safeCells) {
    const partner = allUnoccupied.find(
      (cell) =>
        Math.abs(cell.x - first.x) + Math.abs(cell.y - first.y) >= 3 &&
        (cell.x !== first.x || cell.y !== first.y)
    );
    if (partner) {
      return [{ a: first, b: partner }];
    }
  }

  return [];
}

export function generateBoard(rawLevel, rng = Math.random) {
  const { level, gridSize, obstacleCount, alienCount, hazardCount, wormholeCount, minSteps } =
    getLevelConfig(rawLevel);

  // Retry random generation until a solvable board with >= minSteps separation is found
  for (let attempt = 0; attempt < 400; attempt += 1) {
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

    if (alienCount > 0) {
      const eligibleIndices = [];
      for (let i = 0; i < obstacles.length; i += 1) {
        if (
          isSafeDistanceFrom(obstacles[i], start, 2) &&
          isSafeDistanceFrom(obstacles[i], goal, 2)
        ) {
          eligibleIndices.push(i);
        }
      }

      if (eligibleIndices.length < alienCount) {
        continue;
      }

      // Fisher-Yates shuffle on eligible rock indices
      for (let i = eligibleIndices.length - 1; i > 0; i -= 1) {
        const j = randomInt(i + 1, rng);
        [eligibleIndices[i], eligibleIndices[j]] = [eligibleIndices[j], eligibleIndices[i]];
      }

      for (let k = 0; k < alienCount; k += 1) {
        obstacles[eligibleIndices[k]] = { ...obstacles[eligibleIndices[k]], hasAlien: true };
      }
    }

    const shortestSteps = findShortestGridSteps({ gridSize, start, goal, obstacles });
    if (shortestSteps !== null && shortestSteps >= minSteps) {
      const hazards = pickHazards({ gridSize, start, goal, obstacles, hazardCount, rng });
      if (hazards.length < hazardCount) {
        continue;
      }
      const wormholes = pickWormholes({
        gridSize,
        start,
        goal,
        obstacles,
        hazards,
        wormholeCount,
        rng,
      });
      if (wormholes.length < wormholeCount) {
        continue;
      }
      const parMoves = findOptimalCommands({
        gridSize,
        start,
        goal,
        obstacles,
        hazards,
        wormholes,
      });
      if (parMoves === null || parMoves < 4) {
        continue;
      }
      return {
        level,
        gridSize,
        start,
        goal,
        obstacles,
        hazards,
        wormholes,
        minSteps: shortestSteps,
        parMoves,
      };
    }
  }

  // Deterministic fallback guaranteed to satisfy >= 4 steps and alien buffer
  const start = { x: 0, y: gridSize - 1, dir: 'N' };
  const goal = { x: gridSize - 1, y: 0 };
  const fallbackCandidates = [
    { x: 0, y: 0 },
    { x: gridSize - 1, y: gridSize - 1 },
    { x: Math.floor(gridSize / 2), y: Math.floor(gridSize / 2) },
  ];
  const obstacles =
    alienCount > 0
      ? fallbackCandidates.slice(0, alienCount).map((pos) => ({ ...pos, hasAlien: true }))
      : [{ x: Math.floor(gridSize / 2), y: Math.floor(gridSize / 2) }];
  const hazards = pickHazards({ gridSize, start, goal, obstacles, hazardCount, rng: () => 0.5 });
  const wormholes = pickWormholes({
    gridSize,
    start,
    goal,
    obstacles,
    hazards,
    wormholeCount,
    rng: () => 0.5,
  });

  return {
    level,
    gridSize,
    start,
    goal,
    obstacles,
    hazards,
    wormholes,
    minSteps: findShortestGridSteps({ gridSize, start, goal, obstacles }),
    parMoves: findOptimalCommands({ gridSize, start, goal, obstacles, hazards, wormholes }),
  };
}
