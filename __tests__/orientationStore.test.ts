import {
  getOrientationSnapshot,
  publishOrientation,
  resetOrientationSnapshot,
  subscribeOrientation,
} from '../src/sensors/orientationStore';

describe('orientation store', () => {
  beforeEach(() => {
    resetOrientationSnapshot();
  });

  it('ignores sub-deadband heading jitter and notifies listeners for real changes', () => {
    const listener = jest.fn();
    const unsubscribe = subscribeOrientation(listener);

    publishOrientation({
      headingDeg: 0.04,
      pitchDeg: 0.02,
      magneticHeadingDeg: 0.04,
      accuracy: 'unavailable',
    });
    expect(listener).not.toHaveBeenCalled();
    expect(getOrientationSnapshot().headingDeg).toBe(0);

    publishOrientation({
      headingDeg: 12,
      pitchDeg: 1,
      magneticHeadingDeg: 18.5,
      accuracy: 'medium',
    });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getOrientationSnapshot().headingDeg).toBe(12);

    unsubscribe();
  });
});
