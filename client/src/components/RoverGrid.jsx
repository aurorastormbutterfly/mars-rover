import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import styles from './RoverGrid.module.scss';

const DIR_ANGLES = { N: 0, E: 90, S: 180, W: 270 };
const STEP_MS = 260;

function appendAlienHead(group, r, yOffset = 0) {
  // Antennae
  group
    .append('line')
    .attr('x1', -r * 0.2)
    .attr('y1', yOffset - r * 0.25)
    .attr('x2', -r * 0.44)
    .attr('y2', yOffset - r * 0.72)
    .attr('stroke', '#67d487')
    .attr('stroke-width', 1.5)
    .attr('stroke-linecap', 'round');

  group
    .append('circle')
    .attr('cx', -r * 0.44)
    .attr('cy', yOffset - r * 0.75)
    .attr('r', Math.max(1.8, r * 0.14))
    .attr('fill', '#b8fad0');

  group
    .append('line')
    .attr('x1', r * 0.2)
    .attr('y1', yOffset - r * 0.25)
    .attr('x2', r * 0.44)
    .attr('y2', yOffset - r * 0.72)
    .attr('stroke', '#67d487')
    .attr('stroke-width', 1.5)
    .attr('stroke-linecap', 'round');

  group
    .append('circle')
    .attr('cx', r * 0.44)
    .attr('cy', yOffset - r * 0.75)
    .attr('r', Math.max(1.8, r * 0.14))
    .attr('fill', '#b8fad0');

  // Head
  group
    .append('ellipse')
    .attr('cx', 0)
    .attr('cy', yOffset)
    .attr('rx', r * 0.48)
    .attr('ry', r * 0.38)
    .attr('fill', '#67d487')
    .attr('stroke', '#2b7042')
    .attr('stroke-width', 1.2);

  // Curious eyes
  group
    .append('circle')
    .attr('cx', -r * 0.18)
    .attr('cy', yOffset - r * 0.02)
    .attr('r', Math.max(1.8, r * 0.13))
    .attr('fill', '#142118');

  group
    .append('circle')
    .attr('cx', r * 0.18)
    .attr('cy', yOffset - r * 0.02)
    .attr('r', Math.max(1.8, r * 0.13))
    .attr('fill', '#142118');

  // Eye highlights
  group
    .append('circle')
    .attr('cx', -r * 0.21)
    .attr('cy', yOffset - r * 0.06)
    .attr('r', Math.max(0.8, r * 0.045))
    .attr('fill', '#f4fff7');

  group
    .append('circle')
    .attr('cx', r * 0.15)
    .attr('cy', yOffset - r * 0.06)
    .attr('r', Math.max(0.8, r * 0.045))
    .attr('fill', '#f4fff7');
}

export default function RoverGrid({
  board,
  simulation,
  runId,
  roverPos,
  onStep,
  onAnimationEnd,
}) {
  const svgRef = useRef(null);
  const onStepRef = useRef(onStep);
  const onAnimationEndRef = useRef(onAnimationEnd);

  onStepRef.current = onStep;
  onAnimationEndRef.current = onAnimationEnd;

  // Effect 1: Draw static board (grid cells, coordinates, obstacles, start A, goal B, rover)
  useEffect(() => {
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const margin = 28;
    const boardPx = 440;
    const totalSize = boardPx + margin * 2;
    const cellSize = boardPx / board.gridSize;

    svg.attr('viewBox', `0 0 ${totalSize} ${totalSize}`);

    const root = svg
      .append('g')
      .attr('transform', `translate(${margin}, ${margin})`);

    // Axis indices along top (X) and left (Y)
    const indices = d3.range(board.gridSize);

    root
      .selectAll('text.col-label')
      .data(indices)
      .join('text')
      .attr('class', 'col-label')
      .attr('x', (d) => d * cellSize + cellSize / 2)
      .attr('y', -10)
      .attr('text-anchor', 'middle')
      .attr('fill', '#8e837c')
      .attr('font-size', 11)
      .attr('font-family', 'monospace')
      .text((d) => d);

    root
      .selectAll('text.row-label')
      .data(indices)
      .join('text')
      .attr('class', 'row-label')
      .attr('x', -12)
      .attr('y', (d) => d * cellSize + cellSize / 2 + 4)
      .attr('text-anchor', 'middle')
      .attr('fill', '#8e837c')
      .attr('font-size', 11)
      .attr('font-family', 'monospace')
      .text((d) => d);

    // Grid cells
    const cells = [];
    for (let y = 0; y < board.gridSize; y += 1) {
      for (let x = 0; x < board.gridSize; x += 1) {
        cells.push({ x, y });
      }
    }

    root
      .selectAll('rect.cell')
      .data(cells)
      .join('rect')
      .attr('class', 'cell')
      .attr('x', (d) => d.x * cellSize + 1.5)
      .attr('y', (d) => d.y * cellSize + 1.5)
      .attr('width', cellSize - 3)
      .attr('height', cellSize - 3)
      .attr('rx', 6)
      .attr('fill', (d) => ((d.x + d.y) % 2 === 0 ? '#231c21' : '#1e181d'))
      .attr('stroke', '#362c34')
      .attr('stroke-width', 1);

    // Loose-stone terrain patches (passable, but slow the rover down to 3 moves)
    const hazardGroups = root
      .selectAll('g.hazard-stones')
      .data(board.hazards || [])
      .join('g')
      .attr('class', 'hazard-stones')
      .attr(
        'transform',
        (d) => `translate(${d.x * cellSize + cellSize / 2}, ${d.y * cellSize + cellSize / 2})`
      );

    hazardGroups
      .append('rect')
      .attr('x', -cellSize / 2 + 3.5)
      .attr('y', -cellSize / 2 + 3.5)
      .attr('width', cellSize - 7)
      .attr('height', cellSize - 7)
      .attr('rx', 5)
      .attr('fill', 'rgba(244, 185, 66, 0.08)')
      .attr('stroke', 'rgba(244, 185, 66, 0.28)')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3 3');

    const p = cellSize * 0.12;
    const pebbles = [
      { cx: -p * 1.5, cy: -p * 1.1, rx: p * 0.95, ry: p * 0.68, rot: -18, fill: '#a68a73' },
      { cx: p * 1.3, cy: -p * 1.2, rx: p * 0.78, ry: p * 0.58, rot: 22, fill: '#876f5e' },
      { cx: -p * 0.1, cy: p * 0.1, rx: p * 1.05, ry: p * 0.72, rot: 8, fill: '#bfa084' },
      { cx: -p * 1.4, cy: p * 1.35, rx: p * 0.82, ry: p * 0.55, rot: 14, fill: '#755f51' },
      { cx: p * 1.45, cy: p * 1.15, rx: p * 0.92, ry: p * 0.62, rot: -12, fill: '#9c806a' },
    ];

    pebbles.forEach((stone) => {
      hazardGroups
        .append('ellipse')
        .attr('cx', stone.cx)
        .attr('cy', stone.cy)
        .attr('rx', stone.rx)
        .attr('ry', stone.ry)
        .attr('transform', `rotate(${stone.rot} ${stone.cx} ${stone.cy})`)
        .attr('fill', stone.fill)
        .attr('stroke', '#3d302a')
        .attr('stroke-width', 0.9);
    });

    // Paired wormhole portals (two-way teleport shortcut)
    const wormholeEnds = (board.wormholes || []).flatMap((portal) => [portal.a, portal.b]);
    const wormholeGroups = root
      .selectAll('g.wormhole-portal')
      .data(wormholeEnds)
      .join('g')
      .attr('class', 'wormhole-portal')
      .attr(
        'transform',
        (d) => `translate(${d.x * cellSize + cellSize / 2}, ${d.y * cellSize + cellSize / 2})`
      );

    const wr = cellSize * 0.35;
    wormholeGroups
      .append('circle')
      .attr('r', wr)
      .attr('fill', 'rgba(167, 112, 239, 0.16)')
      .attr('stroke', '#a770ef')
      .attr('stroke-width', 1.8)
      .attr('stroke-dasharray', '5 3');

    wormholeGroups
      .append('circle')
      .attr('r', wr * 0.68)
      .attr('fill', 'rgba(139, 224, 255, 0.1)')
      .attr('stroke', '#c79bf7')
      .attr('stroke-width', 1.4)
      .attr('stroke-dasharray', '8 4');

    wormholeGroups
      .append('path')
      .attr(
        'd',
        `M ${-wr * 0.42},0 C ${-wr * 0.2},${-wr * 0.55} ${wr * 0.2},${wr * 0.55} ${wr * 0.42},0`
      )
      .attr('fill', 'none')
      .attr('stroke', '#8be0ff')
      .attr('stroke-width', 1.6)
      .attr('stroke-linecap', 'round');

    wormholeGroups
      .append('circle')
      .attr('r', Math.max(2.4, wr * 0.22))
      .attr('fill', '#e8d5ff');

    // Start pad (A)
    const startCx = board.start.x * cellSize + cellSize / 2;
    const startCy = board.start.y * cellSize + cellSize / 2;

    root
      .append('rect')
      .attr('x', board.start.x * cellSize + 5)
      .attr('y', board.start.y * cellSize + 5)
      .attr('width', cellSize - 10)
      .attr('height', cellSize - 10)
      .attr('rx', 6)
      .attr('fill', 'rgba(232, 111, 58, 0.14)')
      .attr('stroke', '#e86f3a')
      .attr('stroke-dasharray', '4 3')
      .attr('stroke-width', 1.5);

    root
      .append('text')
      .attr('x', board.start.x * cellSize + 11)
      .attr('y', board.start.y * cellSize + 17)
      .attr('fill', '#e86f3a')
      .attr('font-size', 11)
      .attr('font-weight', 700)
      .attr('font-family', 'monospace')
      .text('A');

    // Goal beacon (B)
    const goalCx = board.goal.x * cellSize + cellSize / 2;
    const goalCy = board.goal.y * cellSize + cellSize / 2;

    const goalGroup = root
      .append('g')
      .attr('transform', `translate(${goalCx}, ${goalCy})`);

    goalGroup
      .append('circle')
      .attr('r', cellSize * 0.34)
      .attr('fill', 'rgba(56, 178, 123, 0.18)')
      .attr('stroke', '#38b27b')
      .attr('stroke-width', 2);

    goalGroup
      .append('circle')
      .attr('r', cellSize * 0.18)
      .attr('fill', '#38b27b');

    goalGroup
      .append('text')
      .attr('y', 4)
      .attr('text-anchor', 'middle')
      .attr('fill', '#101b16')
      .attr('font-size', Math.max(10, cellSize * 0.22))
      .attr('font-weight', 800)
      .attr('font-family', 'monospace')
      .text('B');

    // Obstacles (Martian rocks/craters, with curious aliens peeking behind alien rocks)
    const rockGroups = root
      .selectAll('g.obstacle')
      .data(board.obstacles)
      .join('g')
      .attr('class', (d) => (d.hasAlien ? 'obstacle obstacle-alien' : 'obstacle'))
      .attr('data-obstacle-key', (d) => `${d.x},${d.y}`)
      .attr(
        'transform',
        (d) => `translate(${d.x * cellSize + cellSize / 2}, ${d.y * cellSize + cellSize / 2})`
      );

    const r = cellSize * 0.3;

    // Draw peeking aliens behind the rock polygon so they appear to hide behind it
    rockGroups
      .filter((d) => Boolean(d.hasAlien))
      .each(function drawPeeker(d) {
        const peeker = d3
          .select(this)
          .append('g')
          .attr('class', 'alien-peeker')
          .attr('data-alien-key', `${d.x},${d.y}`);
        appendAlienHead(peeker, r, -r * 0.72);
      });

    rockGroups
      .append('polygon')
      .attr(
        'points',
        `${-r},${r * 0.55} ${-r * 0.65},${-r * 0.7} ${r * 0.25},${-r * 0.9} ${r},${-r * 0.15} ${r * 0.7},${r * 0.8} ${-r * 0.2},${r * 0.9}`
      )
      .attr('fill', '#5c4540')
      .attr('stroke', '#8c6960')
      .attr('stroke-width', 1.5);

    rockGroups
      .append('circle')
      .attr('cx', -r * 0.18)
      .attr('cy', -r * 0.12)
      .attr('r', r * 0.22)
      .attr('fill', '#3e2d2a');

    // Layer for animated rover trail
    root
      .append('path')
      .attr('class', 'rover-trail')
      .attr('fill', 'none')
      .attr('stroke', '#f4b942')
      .attr('stroke-width', 3)
      .attr('stroke-linecap', 'round')
      .attr('stroke-linejoin', 'round')
      .attr('stroke-opacity', 0.55);

    // Layer for crash / interference indicator
    root.append('g').attr('class', 'crash-layer');

    // Rover SVG group
    const roverGroup = root
      .append('g')
      .attr('class', 'rover-sprite')
      .attr(
        'transform',
        `translate(${startCx}, ${startCy}) rotate(${DIR_ANGLES[board.start.dir]})`
      );

    const rv = cellSize * 0.28;
    // Wheels / solar wings
    roverGroup
      .append('rect')
      .attr('x', -rv * 1.15)
      .attr('y', -rv * 0.65)
      .attr('width', rv * 2.3)
      .attr('height', rv * 1.3)
      .attr('rx', 3)
      .attr('fill', '#303b4d')
      .attr('stroke', '#7090b8')
      .attr('stroke-width', 1.2);

    // Rover chassis
    roverGroup
      .append('rect')
      .attr('x', -rv * 0.68)
      .attr('y', -rv * 0.85)
      .attr('width', rv * 1.36)
      .attr('height', rv * 1.7)
      .attr('rx', 5)
      .attr('fill', '#f4eee8')
      .attr('stroke', '#e86f3a')
      .attr('stroke-width', 2);

    // Directional nose arrow (points North at 0 deg)
    roverGroup
      .append('polygon')
      .attr('points', `0,${-rv * 1.35} ${rv * 0.48},${-rv * 0.45} ${-rv * 0.48},${-rv * 0.45}`)
      .attr('fill', '#e86f3a');

    // Top layer for animated alien encounter pop-out
    root.append('g').attr('class', 'alien-encounter-layer');
  }, [board]);

  // Effect 2: Animate simulation steps using D3 transitions
  useEffect(() => {
    const svg = d3.select(svgRef.current);
    const rover = svg.select('g.rover-sprite');
    const trail = svg.select('path.rover-trail');
    const crashLayer = svg.select('g.crash-layer');
    const alienLayer = svg.select('g.alien-encounter-layer');

    if (rover.empty()) return undefined;

    const boardPx = 440;
    const cellSize = boardPx / board.gridSize;
    const r = cellSize * 0.3;
    const center = (coord) => coord * cellSize + cellSize / 2;

    const roverNode = rover.node();
    if (roverNode) {
      d3.interrupt(roverNode);
    }
    alienLayer.selectAll('*').each(function interruptAlien() {
      d3.interrupt(this);
    });
    alienLayer.selectAll('*').remove();
    svg.selectAll('g.alien-peeker').attr('opacity', 1);
    crashLayer.selectAll('*').remove();

    // Reset view when no simulation is active
    if (!simulation || !simulation.steps || simulation.steps.length <= 1) {
      trail.attr('d', null);
      rover.attr(
        'transform',
        `translate(${center(board.start.x)}, ${center(board.start.y)}) rotate(${DIR_ANGLES[board.start.dir]})`
      );
      return undefined;
    }

    let cancelled = false;
    const timeouts = [];
    let prevX = center(board.start.x);
    let prevY = center(board.start.y);
    const trailSegments = [[[prevX, prevY]]];
    const lineGen = d3.line();
    const renderSegments = (segs) =>
      segs
        .filter((seg) => seg.length > 0)
        .map((seg) => lineGen(seg))
        .join(' ');
    let currentAngle = DIR_ANGLES[board.start.dir];
    let prevTransform = `translate(${prevX}, ${prevY}) rotate(${currentAngle})`;

    trail.attr('d', renderSegments(trailSegments));

    let elapsedMs = 0;

    simulation.steps.slice(1).forEach((step, idx) => {
      const stepDuration = step.warpedFrom
        ? Math.round(STEP_MS * 1.65)
        : step.onHazard
          ? Math.round(STEP_MS * 1.9)
          : STEP_MS;
      const startDelay = elapsedMs;
      elapsedMs += stepDuration;

      const timer = setTimeout(() => {
        if (cancelled) return;

        if (step.command === 'L') currentAngle -= 90;
        if (step.command === 'R') currentAngle += 90;

        const tx = center(step.x);
        const ty = center(step.y);
        const fromX = prevX;
        const fromY = prevY;
        const fromTransform = prevTransform;
        const toTransform = `translate(${tx}, ${ty}) rotate(${currentAngle})`;

        if (step.warpedFrom) {
          const entryX = center(step.warpedFrom.x);
          const entryY = center(step.warpedFrom.y);
          const completedSegments = trailSegments.slice(0, -1).map((seg) => [...seg]);
          const activeBase = [...trailSegments[trailSegments.length - 1]];

          trailSegments[trailSegments.length - 1].push([entryX, entryY]);
          trailSegments.push([[tx, ty]]);
          prevX = tx;
          prevY = ty;
          prevTransform = toTransform;

          const intoX = d3.interpolateNumber(fromX, entryX);
          const intoY = d3.interpolateNumber(fromY, entryY);
          const angleSnapshot = currentAngle;

          crashLayer
            .append('circle')
            .attr('cx', entryX)
            .attr('cy', entryY)
            .attr('r', cellSize * 0.4)
            .attr('fill', 'none')
            .attr('stroke', '#c79bf7')
            .attr('stroke-width', 2)
            .attr('stroke-dasharray', '4 3');

          crashLayer
            .append('circle')
            .attr('cx', tx)
            .attr('cy', ty)
            .attr('r', cellSize * 0.4)
            .attr('fill', 'none')
            .attr('stroke', '#8be0ff')
            .attr('stroke-width', 2)
            .attr('stroke-dasharray', '4 3');

          rover
            .transition(
              d3.transition().duration(stepDuration - 30).ease(d3.easeCubicInOut)
            )
            .attrTween('transform', () => (t) => {
              if (t < 0.5) {
                const u = t * 2;
                const cx = intoX(u);
                const cy = intoY(u);
                trail.attr('d', renderSegments([...completedSegments, [...activeBase, [cx, cy]]]));
                const scale = 1 - 0.85 * u;
                const spin = angleSnapshot + 180 * u;
                return `translate(${cx}, ${cy}) rotate(${spin}) scale(${scale})`;
              }
              const u = (t - 0.5) * 2;
              trail.attr(
                'd',
                renderSegments([...completedSegments, [...activeBase, [entryX, entryY]], [[tx, ty]]])
              );
              const scale = 0.15 + 0.85 * u;
              const spin = angleSnapshot - 180 * (1 - u);
              return `translate(${tx}, ${ty}) rotate(${spin}) scale(${scale})`;
            });
        } else {
          const completedSegments = trailSegments.slice(0, -1).map((seg) => [...seg]);
          const activeBase = [...trailSegments[trailSegments.length - 1]];

          trailSegments[trailSegments.length - 1].push([tx, ty]);
          prevX = tx;
          prevY = ty;
          prevTransform = toTransform;

          const interpTransform = d3.interpolateString(fromTransform, toTransform);
          const interpX = d3.interpolateNumber(fromX, tx);
          const interpY = d3.interpolateNumber(fromY, ty);

          rover
            .transition(
              d3.transition().duration(stepDuration - 30).ease(d3.easeCubicInOut)
            )
            .attrTween('transform', () => (t) => {
              trail.attr(
                'd',
                renderSegments([...completedSegments, [...activeBase, [interpX(t), interpY(t)]]])
              );
              return interpTransform(t);
            });
        }

        if (step.onHazard) {
          crashLayer
            .append('circle')
            .attr('cx', tx)
            .attr('cy', ty)
            .attr('r', cellSize * 0.36)
            .attr('fill', 'rgba(244, 185, 66, 0.1)')
            .attr('stroke', '#f4b942')
            .attr('stroke-width', 1.8)
            .attr('stroke-dasharray', '3 3');

          crashLayer
            .append('text')
            .attr('x', step.x * cellSize + cellSize - 6)
            .attr('y', step.y * cellSize + 13)
            .attr('text-anchor', 'end')
            .attr('fill', '#f4b942')
            .attr('font-size', 10)
            .attr('font-weight', 700)
            .attr('font-family', 'monospace')
            .text('+3');
        }

        if (step.status === 'hit_obstacle' && step.obstacleAt) {
          crashLayer
            .append('rect')
            .attr('class', 'collision-highlight')
            .attr('x', step.obstacleAt.x * cellSize + 1.5)
            .attr('y', step.obstacleAt.y * cellSize + 1.5)
            .attr('width', cellSize - 3)
            .attr('height', cellSize - 3)
            .attr('rx', 6)
            .attr('fill', 'rgba(224, 82, 82, 0.28)')
            .attr('stroke', '#e05252')
            .attr('stroke-width', 2.5);
        } else if (step.status === 'out_of_bounds') {
          crashLayer
            .append('circle')
            .attr('cx', tx)
            .attr('cy', ty)
            .attr('r', cellSize * 0.4)
            .attr('fill', 'none')
            .attr('stroke', '#e05252')
            .attr('stroke-width', 3)
            .attr('opacity', 0.95);
        }

        if (step.status === 'alien_encounter' && step.alienAt) {
          const alienKey = `${step.alienAt.x},${step.alienAt.y}`;
          svg.select(`g.alien-peeker[data-alien-key="${alienKey}"]`).attr('opacity', 0);

          const startAx = center(step.alienAt.x);
          const startAy = center(step.alienAt.y);
          // Hop out from behind the rock to just beside the rover
          const targetAx = startAx + (tx - startAx) * 0.62;
          const targetAy = startAy + (ty - startAy) * 0.62;

          crashLayer
            .append('circle')
            .attr('cx', tx)
            .attr('cy', ty)
            .attr('r', cellSize * 0.42)
            .attr('fill', 'rgba(103, 212, 135, 0.12)')
            .attr('stroke', '#67d487')
            .attr('stroke-width', 2.5)
            .attr('stroke-dasharray', '4 3');

          const alienActor = alienLayer
            .append('g')
            .attr('class', 'alien-actor')
            .attr('transform', `translate(${startAx}, ${startAy})`);

          // Small green body below head when popping out
          alienActor
            .append('ellipse')
            .attr('cx', 0)
            .attr('cy', r * 0.35)
            .attr('rx', r * 0.34)
            .attr('ry', r * 0.32)
            .attr('fill', '#4fb870')
            .attr('stroke', '#2b7042')
            .attr('stroke-width', 1.2);

          appendAlienHead(alienActor, r * 1.05, -r * 0.15);

          const hopX = d3.interpolateNumber(startAx, targetAx);
          const hopY = d3.interpolateNumber(startAy, targetAy);
          const hopHeight = cellSize * 0.28;

          const hopDelay = step.warpedFrom
            ? Math.floor(stepDuration * 0.62)
            : Math.floor(STEP_MS * 0.45);
          alienActor
            .transition(
              d3.transition().delay(hopDelay).duration(340).ease(d3.easeCubicOut)
            )
            .attrTween('transform', () => (t) => {
              const arc = -Math.sin(t * Math.PI) * hopHeight;
              const scale = 0.85 + 0.25 * Math.sin(t * Math.PI * 0.5);
              return `translate(${hopX(t)}, ${hopY(t) + arc}) scale(${scale})`;
            });
        }

        onStepRef.current?.(step);

        if (idx === simulation.steps.length - 2) {
          const endDelay = step.status === 'alien_encounter' ? stepDuration + 240 : stepDuration;
          const endTimer = setTimeout(() => {
            if (!cancelled) {
              onAnimationEndRef.current?.(simulation);
            }
          }, endDelay);
          timeouts.push(endTimer);
        }
      }, startDelay);

      timeouts.push(timer);
    });

    return () => {
      cancelled = true;
      timeouts.forEach(clearTimeout);
      if (roverNode) {
        d3.interrupt(roverNode);
      }
      alienLayer.selectAll('*').each(function interruptAlien() {
        d3.interrupt(this);
      });
    };
  }, [board, simulation, runId]);

  return (
    <div className={styles.wrapper}>
      <svg
        ref={svgRef}
        className={styles.svg}
        role="img"
        aria-label={`Mars Rover Level ${board.level} grid`}
      />
      <div className={styles.meta}>
        <span>
          Rover: <strong className={styles.metaHighlight}>({roverPos.x}, {roverPos.y}) {roverPos.dir}</strong>
        </span>
        <span>
          Target B: <strong className={styles.metaHighlight}>({board.goal.x}, {board.goal.y})</strong>
        </span>
        <span>
          Optimal: <strong className={styles.metaHighlight}>{board.parMoves} moves</strong>
        </span>
      </div>
    </div>
  );
}
