import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Slider from '@react-native-community/slider';
import {
  dateAtMinutes,
  daySkyEvents,
  formatLocalTime,
  minutesSinceMidnight,
} from '../../geo/astro';

interface SkyTimeScrubberProps {
  latitude: number;
  longitude: number;
  day: Date;
  minutes: number;
  onChangeMinutes: (minutes: number) => void;
}

export function SkyTimeScrubber({
  latitude,
  longitude,
  day,
  minutes,
  onChangeMinutes,
}: SkyTimeScrubberProps) {
  const events = daySkyEvents(latitude, longitude, day);
  const preview = dateAtMinutes(day, minutes);
  const chips: Array<{ id: string; label: string; minutes: number | null }> = [
    { id: 'now', label: 'Now', minutes: minutesSinceMidnight(new Date()) },
    {
      id: 'sunrise',
      label: 'Sunrise',
      minutes: events.sunrise ? minutesSinceMidnight(events.sunrise) : null,
    },
    {
      id: 'golden',
      label: 'Golden hr',
      minutes: events.goldenHourEvening
        ? minutesSinceMidnight(events.goldenHourEvening)
        : events.goldenHourMorning
          ? minutesSinceMidnight(events.goldenHourMorning)
          : null,
    },
    {
      id: 'sunset',
      label: 'Sunset',
      minutes: events.sunset ? minutesSinceMidnight(events.sunset) : null,
    },
  ];

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text style={styles.time}>{formatLocalTime(preview)}</Text>
        <Slider
          style={styles.slider}
          minimumValue={0}
          maximumValue={24 * 60 - 1}
          value={minutes}
          onValueChange={onChangeMinutes}
          minimumTrackTintColor="#F0B429"
          maximumTrackTintColor="rgba(255,255,255,0.22)"
        />
      </View>
      <View style={styles.chips}>
        {chips.map((chip) => (
          <Pressable
            key={chip.id}
            disabled={chip.minutes == null}
            onPress={() => {
              if (chip.minutes != null) {
                onChangeMinutes(chip.minutes);
              }
            }}
            style={styles.chip}
          >
            <Text style={styles.chipText}>{chip.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: 'rgba(8,10,8,0.72)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingTop: 4,
    paddingBottom: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  time: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 11,
    minWidth: 62,
    fontVariant: ['tabular-nums'],
  },
  slider: {
    flex: 1,
    height: 18,
  },
  chips: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
    marginTop: 2,
  },
  chip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  chipText: {
    color: '#F0B429',
    fontWeight: '700',
    fontSize: 10,
  },
});
