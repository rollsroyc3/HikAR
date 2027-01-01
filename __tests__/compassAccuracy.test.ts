import {
  compassAccuracyFromSample,
  compassAccuracyLabel,
  isCompassAccuracyAlert,
  magneticFieldMicroTesla,
} from '../src/sensors/compassAccuracy';

describe('compass accuracy alert state', () => {
  it('treats a normal Earth field as good accuracy', () => {
    expect(magneticFieldMicroTesla(20, 30, 20)).toBeCloseTo(41.23, 1);
    expect(compassAccuracyFromSample({ x: 20, y: 30, z: 20 })).toBe('high');
    expect(isCompassAccuracyAlert('high')).toBe(false);
    expect(compassAccuracyLabel('high')).toBe('Good');
  });

  it('alerts when the field is outside 25–65 µT or the sensor reports low accuracy', () => {
    expect(compassAccuracyFromSample({ x: 2, y: 2, z: 2 })).toBe('low');
    expect(compassAccuracyFromSample({ x: 80, y: 10, z: 10 })).toBe('low');
    expect(
      compassAccuracyFromSample({ x: 20, y: 30, z: 20, sensorAccuracy: 'unreliable' }),
    ).toBe('low');
    expect(isCompassAccuracyAlert('low')).toBe(true);
    expect(compassAccuracyLabel('low')).toBe('Low');
  });
});
