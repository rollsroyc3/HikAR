// Modal to show all major trails and open in Google Maps
import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, FlatList, Dimensions, Linking } from 'react-native';
import { redRiverGorgeTrails, Trail } from '../../data/trails';
import { Colors } from '../../constants/colors';

interface TrailListModalProps {
  visible: boolean;
  onClose: () => void;
}

const openTrailInMaps = (trail: Trail) => {
  // Open Google Maps with walking directions from start to end
  const url = `https://maps.google.com/maps/dir/?api=1&origin=${trail.start.latitude},${trail.start.longitude}&destination=${trail.end.latitude},${trail.end.longitude}&travelmode=walking`;
  Linking.openURL(url);
};

const TrailListModal: React.FC<TrailListModalProps> = ({ visible, onClose }) => (
  <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
    <View style={styles.overlay}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Major Trails</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Text style={styles.closeText}>✕</Text>
          </TouchableOpacity>
        </View>
        <FlatList
          data={redRiverGorgeTrails}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.trailItem} onPress={() => openTrailInMaps(item)}>
              <Text style={styles.trailName}>{item.name}</Text>
              <Text style={styles.trailDesc}>{item.description}</Text>
              <Text style={styles.trailMeta}>{item.length} mi • {item.difficulty}</Text>
            </TouchableOpacity>
          )}
        />
      </View>
    </View>
  </Modal>
);

const { height } = Dimensions.get('window');
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  container: { backgroundColor: Colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: height * 0.7, minHeight: height * 0.4 },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  title: { fontSize: 20, fontWeight: 'bold', color: Colors.textPrimary, flex: 1 },
  closeButton: { padding: 8 },
  closeText: { fontSize: 20, color: Colors.textPrimary, fontWeight: 'bold' },
  trailItem: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#EEE' },
  trailName: { fontSize: 16, fontWeight: 'bold', color: Colors.primary },
  trailDesc: { fontSize: 13, color: Colors.textSecondary, marginVertical: 2 },
  trailMeta: { fontSize: 12, color: Colors.textSecondary },
});

export default TrailListModal;
