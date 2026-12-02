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
});
