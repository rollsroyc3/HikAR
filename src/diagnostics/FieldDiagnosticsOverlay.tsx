import React, { useEffect, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  Vibration,
  View,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';
import {
  clearCrashNotice,
  previousSessionCrashed,
  saveMark,
} from './fieldLog';
import { currentLogFs } from './fieldLog';
import { joinPath } from './logFs';
import { noteAnimationFrame, isFpsMonitorRunning } from './sensorProbe';

interface FieldDiagnosticsOverlayProps {
  enabled: boolean;
  captureTarget: React.RefObject<View | null>;
  screen: string;
  bottomOffset: number;
}

export function FieldDiagnosticsOverlay({
  enabled,
  captureTarget,
  screen,
  bottomOffset,
}: FieldDiagnosticsOverlayProps) {
  const [toast, setToast] = useState<string | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState('');
  const pendingShot = useRef<string | null>(null);
  const cameraCaptured = screen !== 'camera';

  useEffect(() => {
    if (!enabled) {
      return;
    }
    let frame = 0;
    const loop = (now: number) => {
      if (isFpsMonitorRunning()) {
        noteAnimationFrame(now);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    if (previousSessionCrashed()) {
      setToast('Previous session crashed, log saved.');
      clearCrashNotice();
    }
    return () => cancelAnimationFrame(frame);
  }, [enabled]);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!enabled) {
    return null;
  }

  const finishMark = async (nextNote: string) => {
    await saveMark({
      note: nextNote,
      screenshotPath: pendingShot.current,
      cameraCaptured,
    });
    pendingShot.current = null;
    setNote('');
    setNoteOpen(false);
    setToast('Moment saved.');
  };

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Pressable
        accessibilityLabel="Mark moment"
        onPress={() => {
          Vibration.vibrate(24);
          (async () => {
            let shot: string | null = null;
            try {
              if (captureTarget.current) {
                shot = await captureRef(captureTarget, {
                  format: 'jpg',
                  quality: 0.7,
                  result: 'tmpfile',
                });
                const fs = currentLogFs();
                if (fs && shot) {
                  const dest = joinPath(
                    fs.documentDir(),
                    'field-logs',
                    `shot-${Date.now()}.jpg`,
                  );
                  // Keep the temp capture path; export reads the mark JSON which stores this path.
                  pendingShot.current = shot;
                  void dest;
                } else {
                  pendingShot.current = shot;
                }
              }
            } catch {
              pendingShot.current = null;
            }
            setNoteOpen(true);
          })().catch(() => undefined);
        }}
        style={[styles.fab, { bottom: bottomOffset }]}
      >
        <Text style={styles.fabText}>⚑</Text>
      </Pressable>

      {noteOpen && (
        <View style={styles.noteCard}>
          <Text style={styles.noteTitle}>Moment note</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Optional note"
            placeholderTextColor="rgba(255,255,255,0.4)"
            style={styles.noteInput}
          />
          <Pressable onPress={() => finishMark(note).catch(() => undefined)}>
            <Text style={styles.noteSave}>Save</Text>
          </Pressable>
          <Pressable
            onPress={() => finishMark(note).catch(() => undefined)}
            style={styles.noteDismiss}
          >
            <Text style={styles.noteDismissText}>Dismiss</Text>
          </Pressable>
        </View>
      )}

      {toast && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(10,12,10,0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  fabText: {
    color: '#F0B429',
    fontSize: 18,
  },
  noteCard: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 120,
    backgroundColor: 'rgba(16,20,15,0.96)',
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  noteTitle: {
    color: '#fff',
    fontWeight: '700',
  },
  noteInput: {
    color: '#fff',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  noteSave: {
    color: '#F0B429',
    fontWeight: '700',
  },
  noteDismiss: {
    alignSelf: 'flex-start',
  },
  noteDismissText: {
    color: 'rgba(255,255,255,0.7)',
  },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 88,
    backgroundColor: 'rgba(0,0,0,0.72)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  toastText: {
    color: '#fff',
    fontWeight: '600',
  },
});
