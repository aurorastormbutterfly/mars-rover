export const DIRECTIONS = ['N', 'E', 'S', 'W'];
export const ROUGH_TERRAIN_COST = 3;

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

export const ALIEN_REPORTS = [
  'A curious Martian popped out and unscrewed the left rear wheel bolt.',
  'A curious alien emerged from behind the rock and pocketed the solar antenna.',
  'A tiny green hand reached out and left dusty smudges all over the camera lens.',
  'A curious Martian borrowed the soil sample scoop and wandered back behind the rock.',
  'An inquisitive alien unplugged the telemetry cable to inspect the blinking lights.',
  'A curious Martian swapped the compass sensor for a shiny pebble.',
];

export const OBSTACLE_REPORTS = [
  'Rover clipped a jagged basalt boulder, leaving a deep scratch along the front bumper.',
  'A chunk of loose Martian rock crumbled off and jammed the front wheel suspension.',
  'Hard impact against a ridge rock dented the chassis plate and rattled the mast camera.',
  'Red grit and rock shards wedged into the drive gears, forcing an emergency halt.',
  'The front fender caught a sharp crater outcrop and bent one of the solar wing brackets.',
  'A brittle boulder fractured on contact, scattering dust across the optical sensors.',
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

export function findTriggeredAlien(x, y, obstacles = []) {
  for (const obstacle of obstacles) {
    if (!obstacle.hasAlien) continue;
    const chebyshevDist = Math.max(Math.abs(x - obstacle.x), Math.abs(y - obstacle.y));
    if (chebyshevDist <= 1) {
      return obstacle;
    }
  }
  return null;
}

export function findWormholeExit(x, y, wormholes = []) {
  for (const portal of wormholes) {
    if (portal.a.x === x && portal.a.y === y) {
      return { x: portal.b.x, y: portal.b.y };
    }
    if (portal.b.x === x && portal.b.y === y) {
      return { x: portal.a.x, y: portal.a.y };
    }
  }
  return null;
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

function buildScanReport({
  position,
  goal,
  obstacleSet,
  reachedGoal,
  passedGoal,
  alienEncounter = null,
  obstacleCollision = null,
  hazardsCrossed = 0,
  hazardPenalty = 0,
  wormholesUsed = 0,
}) {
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
    alienEncounter,
    obstacleCollision,
    hazardsCrossed,
    hazardPenalty,
    wormholesUsed,
  };
}

export function simulateRoute({
  gridSize,
  start,
  goal,
  obstacles = [],
  hazards = [],
  wormholes = [],
  commands = [],
  rng = Math.random,
}) {
  const obstacleSet = new Set(obstacles.map((o) => `${o.x},${o.y}`));
  const hazardSet = new Set(hazards.map((h) => `${h.x},${h.y}`));
  let current = { x: start.x, y: start.y, dir: start.dir };

  const steps = [{ ...current, command: null, status: 'start', onHazard: false, moveCost: 0 }];
  let moveCount = 0;
  let hazardsCrossed = 0;
  let hazardPenalty = 0;
  let wormholesUsed = 0;
  let passedGoal = false;

  for (const command of commands) {
    moveCount += 1;

    if (command === 'L') {
      current = { ...current, dir: turnLeft(current.dir) };
      steps.push({ ...current, command, status: 'moved', onHazard: false, moveCost: 1 });
      continue;
    }

    if (command === 'R') {
      current = { ...current, dir: turnRight(current.dir) };
      steps.push({ ...current, command, status: 'moved', onHazard: false, moveCost: 1 });
      continue;
    }

    const delta = DELTAS[current.dir];
    const stepSign = command === 'F' ? 1 : -1;
    const nextX = current.x + delta.dx * stepSign;
    const nextY = current.y + delta.dy * stepSign;

    if (!isInsideGrid(nextX, nextY, gridSize)) {
      steps.push({ ...current, command, status: 'out_of_bounds', onHazard: false, moveCost: 1 });
      return {
        steps,
        finalPosition: current,
        outcome: 'out_of_bounds',
        blockedAt: { x: nextX, y: nextY },
        moveCount,
        hazardsCrossed,
        hazardPenalty,
        wormholesUsed,
        scanReport: null,
      };
    }

    if (obstacleSet.has(`${nextX},${nextY}`)) {
      const obstacleAt = { x: nextX, y: nextY };
      const reportIndex = Math.min(
        OBSTACLE_REPORTS.length - 1,
        Math.floor(rng() * OBSTACLE_REPORTS.length)
      );
      steps.push({
        ...current,
        command,
        status: 'hit_obstacle',
        obstacleAt,
        onHazard: false,
        moveCost: 1,
      });
      return {
        steps,
        finalPosition: current,
        outcome: 'hit_obstacle',
        blockedAt: obstacleAt,
        moveCount,
        hazardsCrossed,
        hazardPenalty,
        wormholesUsed,
        scanReport: buildScanReport({
          position: current,
          goal,
          obstacleSet,
          reachedGoal: false,
          passedGoal,
          hazardsCrossed,
          hazardPenalty,
          wormholesUsed,
          obstacleCollision: {
            obstacleAt,
            message: OBSTACLE_REPORTS[reportIndex],
          },
        }),
      };
    }

    current = { ...current, x: nextX, y: nextY };

    const entryAlien = findTriggeredAlien(current.x, current.y, obstacles);
    if (entryAlien) {
      const alienAt = { x: entryAlien.x, y: entryAlien.y };
      const reportIndex = Math.min(
        ALIEN_REPORTS.length - 1,
        Math.floor(rng() * ALIEN_REPORTS.length)
      );
      steps.push({
        ...current,
        command,
        status: 'alien_encounter',
        alienAt,
        onHazard: false,
        moveCost: 1,
      });
      return {
        steps,
        finalPosition: current,
        outcome: 'alien_encounter',
        blockedAt: alienAt,
        moveCount,
        hazardsCrossed,
        hazardPenalty,
        wormholesUsed,
        scanReport: buildScanReport({
          position: current,
          goal,
          obstacleSet,
          reachedGoal: false,
          passedGoal,
          hazardsCrossed,
          hazardPenalty,
          wormholesUsed,
          alienEncounter: {
            alienAt,
            message: ALIEN_REPORTS[reportIndex],
          },
        }),
      };
    }

    const wormholeExit = findWormholeExit(current.x, current.y, wormholes);
    let warpedFrom = null;
    if (wormholeExit) {
      warpedFrom = { x: current.x, y: current.y };
      current = { ...current, x: wormholeExit.x, y: wormholeExit.y };
      wormholesUsed += 1;

      const exitAlien = findTriggeredAlien(current.x, current.y, obstacles);
      if (exitAlien) {
        const alienAt = { x: exitAlien.x, y: exitAlien.y };
        const reportIndex = Math.min(
          ALIEN_REPORTS.length - 1,
          Math.floor(rng() * ALIEN_REPORTS.length)
        );
        steps.push({
          ...current,
          command,
          status: 'alien_encounter',
          alienAt,
          warpedFrom,
          onHazard: false,
          moveCost: 1,
        });
        return {
          steps,
          finalPosition: current,
          outcome: 'alien_encounter',
          blockedAt: alienAt,
          moveCount,
          hazardsCrossed,
          hazardPenalty,
          wormholesUsed,
          scanReport: buildScanReport({
            position: current,
            goal,
            obstacleSet,
            reachedGoal: false,
            passedGoal,
            hazardsCrossed,
            hazardPenalty,
            wormholesUsed,
            alienEncounter: {
              alienAt,
              message: `Wormhole drop-off landed inside an alien zone. ${ALIEN_REPORTS[reportIndex]}`,
            },
          }),
        };
      }
    }

    const onHazard = !warpedFrom && hazardSet.has(`${current.x},${current.y}`);
    const stepCost = onHazard ? ROUGH_TERRAIN_COST : 1;
    if (onHazard) {
      const extraMoves = ROUGH_TERRAIN_COST - 1;
      moveCount += extraMoves;
      hazardsCrossed += 1;
      hazardPenalty += extraMoves;
    }

    if (current.x === goal.x && current.y === goal.y) {
      passedGoal = true;
    }

    steps.push({
      ...current,
      command,
      status: 'moved',
      ...(warpedFrom ? { warpedFrom } : {}),
      onHazard,
      moveCost: stepCost,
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
    hazardsCrossed,
    hazardPenalty,
    wormholesUsed,
    scanReport: buildScanReport({
      position: current,
      goal,
      obstacleSet,
      reachedGoal,
      passedGoal,
      hazardsCrossed,
      hazardPenalty,
      wormholesUsed,
    }),
  };
}
