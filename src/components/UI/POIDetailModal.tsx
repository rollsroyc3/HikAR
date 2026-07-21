// POI Detail Modal Component
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import { PointOfInterest } from '../../types';
import { Colors, getPOIColor } from '../../constants/colors';
import { formatDistanceMiles } from '../../utils/location';
import { Linking } from 'react-native';

interface POIDetailModalProps {
  poi: PointOfInterest | null;
  visible: boolean;
  onClose: () => void;
}

const POIDetailModal: React.FC<POIDetailModalProps> = ({
  poi,
  visible,
  onClose,
}) => {
  if (!poi) return null;

  const markerColor = getPOIColor(poi.type);

  const getDifficultyLabel = (difficulty?: string) => {
    if (!difficulty) return null;
    const colors: Record<string, string> = {
      easy: Colors.success,
      moderate: Colors.warning,
      difficult: Colors.error,
    };
    return (
      <View style={[styles.badge, { backgroundColor: colors[difficulty] }]}>
        <Text style={styles.badgeText}>{difficulty.toUpperCase()}</Text>
      </View>
    );
  };

  const getTypeIcon = (type: string): string => {
    const icons: Record<string, string> = {
      viewpoint: '👁',
      trailhead: '🥾',
      summit: '⛰',
      waterfall: '💧',
      arch: '🌉',
      cave: '🕳',
      campsite: '⛺',
      parking: '🅿',
      restroom: '🚻',
      shelter: '🏠',
    };
    return icons[type] || '📍';
  };

  const openInMaps = () => {
    if (!poi) return;
    const { latitude, longitude } = poi.coordinates;
    const url = `https://maps.google.com/?q=${latitude},${longitude}`;
    Linking.openURL(url);
  };

  const openDirections = () => {
    if (!poi) return;
    const { latitude, longitude } = poi.coordinates;
    const url = `https://maps.google.com/maps/dir/?api=1&destination=${latitude},${longitude}&travelmode=walking`;
    Linking.openURL(url);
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
          <View style={[styles.header, { backgroundColor: markerColor }]}>
            <Text style={styles.icon}>{getTypeIcon(poi.type)}</Text>
            <View style={styles.headerText}>
              <Text style={styles.title}>{poi.name}</Text>
              <Text style={styles.type}>{poi.type.toUpperCase()}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Content */}
          <ScrollView style={styles.content}>
            {/* Distance and difficulty */}
            <View style={styles.stats}>
              {poi.distance && (
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>Distance</Text>
                  <Text style={styles.statValue}>
                    {formatDistanceMiles(poi.distance)}
                  </Text>
                </View>
              )}
              {poi.elevation && (
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>Elevation</Text>
                  <Text style={styles.statValue}>{poi.elevation} ft</Text>
                </View>
              )}
              {poi.difficulty && (
                <View style={styles.stat}>
                  <Text style={styles.statLabel}>Difficulty</Text>
                  {getDifficultyLabel(poi.difficulty)}
                </View>
              )}
            </View>

            {/* Description */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>About</Text>
              <Text style={styles.description}>{poi.description}</Text>
            </View>

            {/* Coordinates */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Coordinates</Text>
              <Text style={styles.coordinates}>
                {poi.coordinates.latitude.toFixed(6)},{' '}
                {poi.coordinates.longitude.toFixed(6)}
              </Text>
            </View>

            {/* Actions */}
            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.actionButton, { backgroundColor: Colors.primary }]}
                onPress={openDirections}
              >
                <Text style={styles.actionText}>🧭 Get Directions</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionButton, { backgroundColor: Colors.accent }]}
                onPress={openInMaps}
              >
                <Text style={styles.actionText}>📍 Open in Maps</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const { height } = Dimensions.get('window');

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: height * 0.7,
    minHeight: height * 0.4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  icon: {
    fontSize: 32,
    marginRight: 12,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.textLight,
  },
  type: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },
  closeButton: {
    padding: 8,
  },
  closeText: {
    fontSize: 20,
    color: Colors.textLight,
    fontWeight: 'bold',
  },
  content: {
    padding: 16,
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  stat: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.textPrimary,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: Colors.textLight,
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  coordinates: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontFamily: 'monospace',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 20,
  },
  actionButton: {
    flex: 1,
    marginHorizontal: 8,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  actionText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: Colors.textLight,
  },
});

export default POIDetailModal;
