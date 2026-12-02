export const DIRECTIONS = ['N', 'E', 'S', 'W'];

const DELTAS = {
  N: { dx: 0, dy: -1 },
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
};

const VALID_COMMANDS = new Set(['F', 'B', 'L', 'R']);

const TERRAIN_TYPES = [
  'Red regolith flats',
  'Iron-rich basalt plain',
  'Dusty crater rim',
  'Sedimentary ridge',
];

export function parseCommands(input) {
  const cleaned = String(input ?? '')
    .toUpperCase()
    .replace(/\s+/g, '');

  if (cleaned.length === 0) {
    return { valid: true, commands: [], invalidChars: [] };
  }

  const chars = [...cleaned];
  const invalidChars = [...new Set(chars.filter((c) => !VALID_COMMANDS.has(c)))];

  if (invalidChars.length > 0) {
    return { valid: false, commands: [], invalidChars };
  }

  return { valid: true, commands: chars, invalidChars: [] };
}

export function turnLeft(dir) {
  const idx = DIRECTIONS.indexOf(dir);
  return DIRECTIONS[(idx + 3) % 4];
}

export function turnRight(dir) {
  const idx = DIRECTIONS.indexOf(dir);
  return DIRECTIONS[(idx + 1) % 4];
}

export function isInsideGrid(x, y, gridSize) {
  return x >= 0 && y >= 0 && x < gridSize && y < gridSize;
}

function countAdjacentObstacles(pos, obstacleSet) {
  let count = 0;
  for (const { dx, dy } of Object.values(DELTAS)) {
    if (obstacleSet.has(`${pos.x + dx},${pos.y + dy}`)) {
      count += 1;
    }
  }
  return count;
}

function buildScanReport({ position, goal, obstacleSet, reachedGoal, passedGoal }) {
  const distanceToTarget = Math.abs(position.x - goal.x) + Math.abs(position.y - goal.y);
  const terrainIndex = (position.x * 7 + position.y * 13) % TERRAIN_TYPES.length;

  return {
    coordinates: { x: position.x, y: position.y },
    heading: position.dir,
    beaconDetected: reachedGoal,
    overshotTarget: !reachedGoal && passedGoal,
    distanceToTarget,
    nearbyObstacles: countAdjacentObstacles(position, obstacleSet),
    terrain: reachedGoal ? 'Beacon B landing zone' : TERRAIN_TYPES[terrainIndex],
  };
}

export function simulateRoute({ gridSize, start, goal, obstacles = [], commands = [] }) {
  const obstacleSet = new Set(obstacles.map((o) => `${o.x},${o.y}`));
  let current = { x: start.x, y: start.y, dir: start.dir };

  const steps = [{ ...current, command: null, status: 'start' }];
  let moveCount = 0;
  let passedGoal = false;

  for (const command of commands) {
    moveCount += 1;

    if (command === 'L') {
      current = { ...current, dir: turnLeft(current.dir) };
      steps.push({ ...current, command, status: 'moved' });
      continue;
    }

    if (command === 'R') {
      current = { ...current, dir: turnRight(current.dir) };
      steps.push({ ...current, command, status: 'moved' });
      continue;
    }

    const delta = DELTAS[current.dir];
    const stepSign = command === 'F' ? 1 : -1;
    const nextX = current.x + delta.dx * stepSign;
    const nextY = current.y + delta.dy * stepSign;

    if (!isInsideGrid(nextX, nextY, gridSize)) {
      steps.push({ ...current, command, status: 'out_of_bounds' });
      return {
        steps,
        finalPosition: current,
        outcome: 'out_of_bounds',
        blockedAt: { x: nextX, y: nextY },
        moveCount,
        scanReport: null,
      };
    }

    if (obstacleSet.has(`${nextX},${nextY}`)) {
      steps.push({ ...current, command, status: 'hit_obstacle' });
      return {
        steps,
        finalPosition: current,
        outcome: 'hit_obstacle',
        blockedAt: { x: nextX, y: nextY },
        moveCount,
        scanReport: null,
      };
    }

    current = { ...current, x: nextX, y: nextY };
    if (current.x === goal.x && current.y === goal.y) {
      passedGoal = true;
    }

    steps.push({
      ...current,
      command,
      status: 'moved',
    });
  }

  const reachedGoal = current.x === goal.x && current.y === goal.y;
  if (steps.length > 1 && reachedGoal) {
    steps[steps.length - 1] = {
      ...steps[steps.length - 1],
      status: 'reached_goal',
    };
  }

  return {
    steps,
    finalPosition: current,
    outcome: reachedGoal ? 'reached_goal' : 'incomplete',
    blockedAt: null,
    moveCount,
    scanReport: buildScanReport({
      position: current,
      goal,
      obstacleSet,
      reachedGoal,
      passedGoal,
    }),
  };
}
