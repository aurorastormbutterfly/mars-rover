import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import styles from './RoverGrid.module.scss';

const DIR_ANGLES = { N: 0, E: 90, S: 180, W: 270 };
const STEP_MS = 260;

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

    // Obstacles (Martian rocks/craters)
    const rockGroups = root
      .selectAll('g.obstacle')
      .data(board.obstacles)
      .join('g')
      .attr('class', 'obstacle')
      .attr(
        'transform',
        (d) => `translate(${d.x * cellSize + cellSize / 2}, ${d.y * cellSize + cellSize / 2})`
      );

    const r = cellSize * 0.3;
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

    // Layer for crash indicator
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
  }, [board]);

  // Effect 2: Animate simulation steps using D3 transitions
  useEffect(() => {
    const svg = d3.select(svgRef.current);
    const rover = svg.select('g.rover-sprite');
    const trail = svg.select('path.rover-trail');
    const crashLayer = svg.select('g.crash-layer');

    if (rover.empty()) return undefined;

    const boardPx = 440;
    const cellSize = boardPx / board.gridSize;
    const center = (coord) => coord * cellSize + cellSize / 2;

    const roverNode = rover.node();
    if (roverNode) {
      d3.interrupt(roverNode);
    }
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
    const visitedPoints = [[prevX, prevY]];
    const lineGen = d3.line();
    let currentAngle = DIR_ANGLES[board.start.dir];
    let prevTransform = `translate(${prevX}, ${prevY}) rotate(${currentAngle})`;

    trail.attr('d', lineGen(visitedPoints));

    simulation.steps.slice(1).forEach((step, idx) => {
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
        const basePoints = [...visitedPoints];

        visitedPoints.push([tx, ty]);
        prevX = tx;
        prevY = ty;
        prevTransform = toTransform;

        const interpTransform = d3.interpolateString(fromTransform, toTransform);
        const interpX = d3.interpolateNumber(fromX, tx);
        const interpY = d3.interpolateNumber(fromY, ty);

        rover
          .transition(
            d3.transition().duration(STEP_MS - 30).ease(d3.easeCubicInOut)
          )
          .attrTween('transform', () => (t) => {
            trail.attr('d', lineGen([...basePoints, [interpX(t), interpY(t)]]));
            return interpTransform(t);
          });

        if (step.status === 'hit_obstacle' || step.status === 'out_of_bounds') {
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

        onStepRef.current?.(step);

        if (idx === simulation.steps.length - 2) {
          const endTimer = setTimeout(() => {
            if (!cancelled) {
              onAnimationEndRef.current?.(simulation);
            }
          }, STEP_MS);
          timeouts.push(endTimer);
        }
      }, idx * STEP_MS);

      timeouts.push(timer);
    });

    return () => {
      cancelled = true;
      timeouts.forEach(clearTimeout);
      if (roverNode) {
        d3.interrupt(roverNode);
      }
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
          Optimal: <strong className={styles.metaHighlight}>{board.parMoves} cmds</strong>
        </span>
      </div>
    </div>
  );
}
