import { PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import { VisionCamera } from 'react-native-vision-camera';

export async function hasCameraPermission(): Promise<boolean> {
  return VisionCamera.cameraPermissionStatus === 'authorized';
}

export async function hasLocationPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return false;
  }
  return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
}

export async function requestCameraPermission(): Promise<boolean> {
  if (await hasCameraPermission()) {
    return true;
  }
  return VisionCamera.requestCameraPermission();
}

export async function requestLocationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    if (await hasLocationPermission()) {
      return true;
    }
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      {
        title: 'Location for trail labels',
        message: 'HikAR uses GPS to place nearby arches, overlooks, and trailheads.',
        buttonPositive: 'Allow',
        buttonNegative: 'Deny',
      },
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  }
  Geolocation.requestAuthorization();
  return true;
}

export async function requestHikarPermissions(): Promise<void> {
  await requestCameraPermission();
  await requestLocationPermission();
}

export async function hasBothHikarPermissions(): Promise<boolean> {
  const camera = await hasCameraPermission();
  if (!camera) {
    return false;
  }
  if (Platform.OS === 'android') {
    return hasLocationPermission();
  }
  // iOS does not expose a cheap preflight here; treat a revisit as already
  // explained and let the live screen continue without a second prompt.
  return true;
}
