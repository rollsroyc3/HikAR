// Settings Modal Component
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Switch,
} from 'react-native';
import { Colors } from '../../constants/colors';
import { POICategory, POIType, POI_CATEGORY_MAP } from '../../types';

// Distance options in meters (displayed in miles)
const DISTANCE_OPTIONS = [
  { meters: 805, label: '0.5 mi' },
  { meters: 1609, label: '1 mi' },
  { meters: 3219, label: '2 mi' },
  { meters: 8047, label: '5 mi' },
  { meters: 16093, label: '10 mi' },
  { meters: 24140, label: '15 mi' },
  { meters: 32187, label: '20 mi' },
];

export interface SettingsState {
  showCompass: boolean;
  showDebug: boolean;
  mockLocation: boolean; // Use mock location at Red River Gorge
  maxRenderDistance: number; // Distance in meters to render markers
  enabledCategories: Set<POICategory>;
  enabledTypes: Set<POIType>;
}

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  settings: SettingsState;
  onSettingsChange: (settings: SettingsState) => void;
}

const CATEGORY_LABELS: Record<POICategory, string> = {
  attraction: 'Attractions',
  trail: 'Trails',
  facility: 'Facilities',
  safety: 'Safety',
  business: 'Businesses',
};

const CATEGORY_ICONS: Record<POICategory, string> = {
  attraction: '🏔️',
  trail: '🥾',
  facility: '🏕️',
  safety: '⚠️',
  business: '🏪',
};

const CATEGORY_COLORS: Record<POICategory, string> = {
  attraction: '#FF6B00',
  trail: '#28A745',
  facility: '#007BFF',
  safety: '#DC3545',
  business: '#FFC107',
};

const TYPE_LABELS: Record<POIType, string> = {
  viewpoint: 'Viewpoints',
  summit: 'Summits',
  arch: 'Arches',
  waterfall: 'Waterfalls',
  cave: 'Caves',
  climbing: 'Climbing Areas',
  trailhead: 'Trailheads',
  junction: 'Trail Junctions',
  parking: 'Parking',
  restroom: 'Restrooms',
  shelter: 'Shelters',
  campsite: 'Campsites',
  picnic: 'Picnic Areas',
  ranger_station: 'Ranger Stations',
  hazard: 'Hazards',
  water_source: 'Water Sources',
  restaurant: 'Restaurants',
  shop: 'Shops',
  store: 'Stores',
};

const CATEGORY_TYPES: Record<POICategory, POIType[]> = {
  attraction: ['viewpoint', 'summit', 'arch', 'waterfall', 'cave', 'climbing'],
  trail: ['trailhead', 'junction'],
  facility: ['parking', 'restroom', 'shelter', 'campsite', 'picnic', 'ranger_station'],
  safety: ['hazard', 'water_source'],
  business: ['restaurant', 'shop', 'store'],
};

const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  onClose,
  settings,
  onSettingsChange,
}) => {
  const [showCalibration, setShowCalibration] = useState(false);

  // Find closest distance option index
  const getCurrentDistanceIndex = () => {
    let closest = 0;
    let minDiff = Math.abs(DISTANCE_OPTIONS[0].meters - settings.maxRenderDistance);
    for (let i = 1; i < DISTANCE_OPTIONS.length; i++) {
      const diff = Math.abs(DISTANCE_OPTIONS[i].meters - settings.maxRenderDistance);
      if (diff < minDiff) {
        minDiff = diff;
        closest = i;
      }
    }
    return closest;
  };

  const currentIndex = getCurrentDistanceIndex();

  const toggleCategory = (category: POICategory) => {
    const newCategories = new Set(settings.enabledCategories);
    const newTypes = new Set(settings.enabledTypes);
    
    if (newCategories.has(category)) {
      newCategories.delete(category);
      // Also disable all types in this category
      CATEGORY_TYPES[category].forEach(type => newTypes.delete(type));
    } else {
      newCategories.add(category);
      // Enable all types in this category
      CATEGORY_TYPES[category].forEach(type => newTypes.add(type));
    }
    
    onSettingsChange({
      ...settings,
      enabledCategories: newCategories,
      enabledTypes: newTypes,
    });
  };

  const toggleType = (type: POIType) => {
    const newTypes = new Set(settings.enabledTypes);
    const category = POI_CATEGORY_MAP[type];
    
    if (newTypes.has(type)) {
      newTypes.delete(type);
    } else {
      newTypes.add(type);
    }
    
    // Update category based on whether any types are enabled
    const newCategories = new Set(settings.enabledCategories);
    const categoryTypes = CATEGORY_TYPES[category];
    const anyEnabled = categoryTypes.some(t => newTypes.has(t));
    
    if (anyEnabled && !newCategories.has(category)) {
      newCategories.add(category);
    } else if (!anyEnabled && newCategories.has(category)) {
      newCategories.delete(category);
    }
    
    onSettingsChange({
      ...settings,
      enabledCategories: newCategories,
      enabledTypes: newTypes,
    });
  };

  const toggleSetting = (key: 'showCompass' | 'showDebug') => {
    onSettingsChange({
      ...settings,
      [key]: !settings[key],
    });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Settings</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.content} nestedScrollEnabled={true}>
            {/* Display Options */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Display</Text>
              
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Show Compass</Text>
                <Switch
                  value={settings.showCompass}
                  onValueChange={() => toggleSetting('showCompass')}
                  trackColor={{ false: '#ddd', true: '#666' }}
                  thumbColor={settings.showCompass ? '#333' : '#999'}
                />
              </View>
              
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Show Debug Info</Text>
                <Switch
                  value={settings.showDebug}
                  onValueChange={() => toggleSetting('showDebug')}
                  trackColor={{ false: '#ddd', true: '#666' }}
                  thumbColor={settings.showDebug ? '#333' : '#999'}
                />
              </View>

              <View style={styles.toggleRow}>
                <View>
                  <Text style={styles.toggleLabel}>Mock Location</Text>
                  <Text style={styles.toggleSubLabel}>Red River Gorge, KY</Text>
                </View>
                <Switch
                  value={settings.mockLocation}
                  onValueChange={() => onSettingsChange({ ...settings, mockLocation: !settings.mockLocation })}
                  trackColor={{ false: '#ddd', true: '#666' }}
                  thumbColor={settings.mockLocation ? '#333' : '#999'}
                />
              </View>

              <TouchableOpacity
                style={styles.calibrateButton}
                onPress={() => setShowCalibration(true)}
              >
                <Text style={styles.calibrateButtonText}>Calibrate Compass</Text>
              </TouchableOpacity>

              {/* Distance Selector */}
              <View style={styles.sliderContainer}>
                <Text style={styles.toggleLabel}>Marker Distance</Text>
                <View style={styles.distanceStepper}>
                  <TouchableOpacity
                    style={[styles.stepperButton, currentIndex === 0 && styles.stepperButtonDisabled]}
                    onPress={() => {
                      if (currentIndex > 0) {
                        onSettingsChange({ ...settings, maxRenderDistance: DISTANCE_OPTIONS[currentIndex - 1].meters });
                      }
                    }}
                    disabled={currentIndex === 0}
                  >
                    <Text style={[styles.stepperButtonText, currentIndex === 0 && styles.stepperButtonTextDisabled]}>−</Text>
                  </TouchableOpacity>
                  <View style={styles.distanceDisplay}>
                    <Text style={styles.distanceValue}>{DISTANCE_OPTIONS[currentIndex].label}</Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.stepperButton, currentIndex === DISTANCE_OPTIONS.length - 1 && styles.stepperButtonDisabled]}
                    onPress={() => {
                      if (currentIndex < DISTANCE_OPTIONS.length - 1) {
                        onSettingsChange({ ...settings, maxRenderDistance: DISTANCE_OPTIONS[currentIndex + 1].meters });
                      }
                    }}
                    disabled={currentIndex === DISTANCE_OPTIONS.length - 1}
                  >
                    <Text style={[styles.stepperButtonText, currentIndex === DISTANCE_OPTIONS.length - 1 && styles.stepperButtonTextDisabled]}>+</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Categories */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>POI Categories</Text>
              
              {(Object.keys(CATEGORY_LABELS) as POICategory[]).map(category => (
                <View key={category}>
                  {/* Category toggle */}
                  <View style={styles.categoryRow}>
                    <TouchableOpacity
                      style={styles.categoryHeader}
                      onPress={() => toggleCategory(category)}
                    >
                      <View style={styles.categoryLabelRow}>
                        <View style={[styles.categoryIcon, { backgroundColor: CATEGORY_COLORS[category] }]}>
                          <Text style={styles.categoryIconText}>{CATEGORY_ICONS[category]}</Text>
                        </View>
                        <Text style={styles.categoryLabel}>
                          {CATEGORY_LABELS[category]}
                        </Text>
                      </View>
                    </TouchableOpacity>
                    <Switch
                      value={settings.enabledCategories.has(category)}
                      onValueChange={() => toggleCategory(category)}
                      trackColor={{ false: '#ddd', true: CATEGORY_COLORS[category] }}
                      thumbColor="#fff"
                    />
                  </View>
                  
                  {/* Subtypes */}
                  {settings.enabledCategories.has(category) && (
                    <View style={styles.subtypes}>
                      {CATEGORY_TYPES[category].map(type => (
                        <View key={type} style={styles.subtypeRow}>
                          <Text style={styles.subtypeLabel}>
                            {TYPE_LABELS[type]}
                          </Text>
                          <Switch
                            value={settings.enabledTypes.has(type)}
                            onValueChange={() => toggleType(type)}
                            trackColor={{ false: '#ddd', true: CATEGORY_COLORS[category] }}
                            thumbColor="#fff"
                          />
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      </View>

      {/* Calibration Instructions Modal */}
      <Modal
        visible={showCalibration}
        animationType="fade"
        transparent
        onRequestClose={() => setShowCalibration(false)}
      >
        <View style={styles.calibrationOverlay}>
          <View style={styles.calibrationContainer}>
            <Text style={styles.calibrationTitle}>Compass Calibration</Text>
            
            <View style={styles.calibrationIconContainer}>
              <Text style={styles.calibrationIcon}>∞</Text>
            </View>
            
            <Text style={styles.calibrationInstructions}>
              Move your phone in a figure-8 pattern several times.
            </Text>
            <Text style={styles.calibrationInstructions}>
              This helps your device's sensors recalibrate for accurate compass readings.
            </Text>
            
            <View style={styles.calibrationTips}>
              <Text style={styles.calibrationTipTitle}>Tips:</Text>
              <Text style={styles.calibrationTip}>• Keep away from metal objects</Text>
              <Text style={styles.calibrationTip}>• Remove phone case if magnetic</Text>
              <Text style={styles.calibrationTip}>• Tilt and rotate in all directions</Text>
            </View>
            
            <TouchableOpacity
              style={styles.calibrationDoneButton}
              onPress={() => setShowCalibration(false)}
            >
              <Text style={styles.calibrationDoneText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.textPrimary,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeText: {
    fontSize: 18,
    color: Colors.textPrimary,
    fontWeight: 'bold',
  },
  content: {
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  toggleLabel: {
    fontSize: 16,
    color: Colors.textPrimary,
  },
  toggleSubLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  categoryHeader: {
    flex: 1,
  },
  categoryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  categoryIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  categoryIconText: {
    fontSize: 18,
  },
  categoryLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  subtypes: {
    paddingLeft: 20,
    backgroundColor: 'rgba(0,0,0,0.02)',
  },
  subtypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  subtypeLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  calibrateButton: {
    marginTop: 16,
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
  },
  calibrateButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  sliderContainer: {
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  distanceStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  stepperButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepperButtonDisabled: {
    backgroundColor: '#ccc',
  },
  stepperButtonText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    lineHeight: 32,
  },
  stepperButtonTextDisabled: {
    color: '#999',
  },
  distanceDisplay: {
    paddingHorizontal: 24,
    minWidth: 100,
    alignItems: 'center',
  },
  distanceValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: Colors.textPrimary,
  },
  calibrationOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  calibrationContainer: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
  },
  calibrationTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: Colors.textPrimary,
    marginBottom: 20,
  },
  calibrationIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  calibrationIcon: {
    fontSize: 60,
    color: '#fff',
    fontWeight: 'bold',
  },
  calibrationInstructions: {
    fontSize: 16,
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 22,
  },
  calibrationTips: {
    marginTop: 16,
    backgroundColor: 'rgba(0,0,0,0.05)',
    borderRadius: 8,
    padding: 12,
    width: '100%',
  },
  calibrationTipTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  calibrationTip: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  calibrationDoneButton: {
    marginTop: 20,
    backgroundColor: Colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 40,
    borderRadius: 8,
  },
  calibrationDoneText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default SettingsModal;
