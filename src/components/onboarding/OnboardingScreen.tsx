import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import emblem from '../../../assets/brand/emblem.png';
import { bottomOverlayPadding } from '../../layout/safeArea';
import { CategoryIcon } from '../icons/CategoryIcon';

interface OnboardingScreenProps {
  fromSettings: boolean;
  onContinue: () => void;
}

const ROWS = [
  {
    category: 'overlook' as const,
    title: 'Point & scan',
    body: 'Pan around to see nearby landmarks on the horizon. HikAR starts with landmarks in sight; switch to All nearby anytime.',
  },
  {
    category: 'trailhead' as const,
    title: 'Tap markers & clusters',
    body: 'See distance, elevation difference, and details, or flip to the map view in one tap.',
  },
  {
    category: 'junction' as const,
    title: 'Align if the compass drifts',
    body: 'Tap Align and drag a known landmark onto what you see.',
  },
];

export function OnboardingScreen({ fromSettings, onContinue }: OnboardingScreenProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: Math.max(insets.top, 16) + 8,
          paddingBottom: bottomOverlayPadding(insets.bottom, 12),
        },
      ]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Image source={emblem} style={styles.emblem} />
        <Text style={styles.wordmark}>HikAR</Text>
        <Text style={styles.tagline}>
          Point your camera to spot arches, overlooks & trailheads — 100% offline.
        </Text>

        <View style={styles.card}>
          {ROWS.map((row) => (
            <View key={row.title} style={styles.row}>
              <View style={styles.iconWrap}>
                <CategoryIcon category={row.category} size={18} />
              </View>
              <View style={styles.rowCopy}>
                <Text style={styles.rowTitle}>{row.title}</Text>
                <Text style={styles.rowBody}>{row.body}</Text>
              </View>
            </View>
          ))}
        </View>

        <Text style={styles.permissions}>
          HikAR will ask for Camera for the live viewfinder, and Location for
          distance, elevation, and horizon bearing. Location stays on your device
          and works offline.
        </Text>
      </ScrollView>

      <Pressable style={styles.cta} onPress={onContinue}>
        <Text style={styles.ctaText}>{fromSettings ? 'Got it' : 'Get Started'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#10140f',
    paddingHorizontal: 20,
  },
  content: {
    paddingBottom: 16,
  },
  emblem: {
    width: 72,
    height: 72,
    alignSelf: 'center',
    borderRadius: 16,
  },
  wordmark: {
    marginTop: 10,
    color: '#ffffff',
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
  },
  tagline: {
    marginTop: 8,
    color: 'rgba(255,255,255,0.78)',
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  card: {
    marginTop: 18,
    backgroundColor: '#1b2618',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 12,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(240,180,41,0.12)',
  },
  rowCopy: {
    flex: 1,
  },
  rowTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  rowBody: {
    marginTop: 3,
    color: 'rgba(255,255,255,0.72)',
    fontSize: 13,
    lineHeight: 18,
  },
  permissions: {
    marginTop: 14,
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    lineHeight: 18,
  },
  cta: {
    marginTop: 12,
    backgroundColor: '#F0B429',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  ctaText: {
    color: '#1a1404',
    fontSize: 16,
    fontWeight: '800',
  },
});
