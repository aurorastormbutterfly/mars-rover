import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import ScanReport from './ScanReport.jsx';

describe('ScanReport', () => {
  it('renders nothing when no report is available', () => {
    const { container } = render(<ScanReport report={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('displays target confirmation and scan readings when landed on Beacon B', () => {
    render(
      <ScanReport
        report={{
          coordinates: { x: 4, y: 2 },
          heading: 'E',
          beaconDetected: true,
          overshotTarget: false,
          distanceToTarget: 0,
          nearbyObstacles: 2,
          terrain: 'Beacon B landing zone',
        }}
      />
    );

    expect(screen.getByText(/target confirmed/i)).toBeInTheDocument();
    expect(screen.getByText(/\(4, 2\)/)).toBeInTheDocument();
    expect(screen.getByText(/facing E/i)).toBeInTheDocument();
    expect(screen.getByText(/2 adjacent/i)).toBeInTheDocument();
  });

  it('displays mismatch and overshoot details when the rover passes the target', () => {
    render(
      <ScanReport
        report={{
          coordinates: { x: 5, y: 2 },
          heading: 'E',
          beaconDetected: false,
          overshotTarget: true,
          distanceToTarget: 1,
          nearbyObstacles: 0,
          terrain: 'Iron-rich basalt plain',
        }}
      />
    );

    expect(screen.getByText(/target mismatch/i)).toBeInTheDocument();
    expect(screen.getByText(/overshot/i)).toBeInTheDocument();
    expect(screen.getByText(/1 tile from Beacon B/i)).toBeInTheDocument();
    expect(screen.getByText(/\(5, 2\)/)).toBeInTheDocument();
  });

  it('displays alien interference badge and incident message on an alien encounter', () => {
    render(
      <ScanReport
        report={{
          coordinates: { x: 2, y: 3 },
          heading: 'E',
          beaconDetected: false,
          overshotTarget: false,
          distanceToTarget: 5,
          nearbyObstacles: 1,
          terrain: 'Dusty crater rim',
          alienEncounter: {
            alienAt: { x: 3, y: 3 },
            message: 'A curious Martian popped out and unscrewed the left rear wheel bolt.',
          },
        }}
      />
    );

    expect(screen.getByText(/alien interference/i)).toBeInTheDocument();
    expect(
      screen.getByText(/unscrewed the left rear wheel bolt/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/\(3, 3\)/)).toBeInTheDocument();
  });

  it('displays obstacle collision badge and crash details when hitting a rock', () => {
    render(
      <ScanReport
        report={{
          coordinates: { x: 2, y: 2 },
          heading: 'N',
          beaconDetected: false,
          overshotTarget: false,
          distanceToTarget: 2,
          nearbyObstacles: 1,
          terrain: 'Red regolith flats',
          obstacleCollision: {
            obstacleAt: { x: 2, y: 1 },
            message: 'A chunk of loose Martian rock crumbled off and jammed the front wheel suspension.',
          },
        }}
      />
    );

    expect(screen.getByText(/obstacle collision/i)).toBeInTheDocument();
    expect(
      screen.getByText(/jammed the front wheel suspension/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/\(2, 1\)/)).toBeInTheDocument();
  });

  it('shows loose-stone slowdown note when the rover crossed rough terrain', () => {
    render(
      <ScanReport
        report={{
          coordinates: { x: 4, y: 2 },
          heading: 'E',
          beaconDetected: true,
          overshotTarget: false,
          distanceToTarget: 0,
          nearbyObstacles: 0,
          terrain: 'Beacon B landing zone',
          hazardsCrossed: 2,
          hazardPenalty: 4,
        }}
      />
    );

    expect(screen.getByText(/2 loose-stone patches/i)).toBeInTheDocument();
    expect(screen.getByText(/\+4 extra moves/i)).toBeInTheDocument();
  });

  it('shows wormhole transit note when the rover used a wormhole shortcut', () => {
    render(
      <ScanReport
        report={{
          coordinates: { x: 5, y: 4 },
          heading: 'E',
          beaconDetected: true,
          overshotTarget: false,
          distanceToTarget: 0,
          nearbyObstacles: 0,
          terrain: 'Beacon B landing zone',
          wormholesUsed: 1,
        }}
      />
    );

    expect(screen.getByText(/wormhole/i)).toBeInTheDocument();
  });
});
