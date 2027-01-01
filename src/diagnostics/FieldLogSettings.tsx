import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import * as Sharing from 'expo-sharing';
import { AppSettings } from '../storage/settings';
import {
  deleteAllFieldSessions,
  exportSessionZip,
  listFieldSessions,
} from './fieldLog';
import { FieldSessionInfo } from './fieldLogWriter';

export function FieldLogSettings({
  settings,
  onChange,
}: {
  settings: AppSettings;
  onChange: (settings: AppSettings) => void;
}) {
  const [sessions, setSessions] = useState<FieldSessionInfo[]>([]);

  const refresh = () => {
    listFieldSessions()
      .then(setSessions)
      .catch(() => setSessions([]));
  };

  useEffect(() => {
    refresh();
  }, [settings.fieldLogs]);

  return (
    <View>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.label}>Field logs</Text>
          <Text style={styles.hint}>
            Offline session logs, marks, and crash capture for trail testing
          </Text>
        </View>
        <Switch
          value={settings.fieldLogs}
          onValueChange={(fieldLogs) => onChange({ ...settings, fieldLogs })}
        />
      </View>
      {settings.fieldLogs && (
        <View style={styles.list}>
          <Text style={styles.heading}>Field logs</Text>
          {sessions.length === 0 ? (
            <Text style={styles.hint}>No sessions yet.</Text>
          ) : (
            sessions.map((session) => (
              <View key={session.id} style={styles.session}>
                <Text style={styles.sessionTitle}>
                  {new Date(session.startedAt).toLocaleString()}
                </Text>
                <Text style={styles.hint}>
                  {Math.round(session.durationMs / 1000)}s ·{' '}
                  {(session.sizeBytes / 1024).toFixed(1)} KB
                </Text>
                <Pressable
                  onPress={() => {
                    exportSessionZip(session)
                      .then(async (zipPath) => {
                        if (!zipPath) {
                          return;
                        }
                        const uri = zipPath.startsWith('file://')
                          ? zipPath
                          : `file://${zipPath}`;
                        if (await Sharing.isAvailableAsync()) {
                          await Sharing.shareAsync(uri, {
                            mimeType: 'application/zip',
                            dialogTitle: 'Share field log',
                          });
                        }
                      })
                      .catch(() => undefined);
                  }}
                >
                  <Text style={styles.share}>Share</Text>
                </Pressable>
              </View>
            ))
          )}
          <Pressable
            onPress={() => {
              deleteAllFieldSessions()
                .then(refresh)
                .catch(() => undefined);
            }}
          >
            <Text style={styles.delete}>Delete all</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 12,
  },
  label: {
    color: '#fff',
    fontWeight: '700',
  },
  hint: {
    color: 'rgba(255,255,255,0.55)',
    marginTop: 2,
  },
  list: {
    marginTop: 10,
    gap: 8,
  },
  heading: {
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '700',
  },
  session: {
    paddingVertical: 6,
  },
  sessionTitle: {
    color: '#fff',
    fontWeight: '600',
  },
  share: {
    color: '#F0B429',
    fontWeight: '700',
    marginTop: 4,
  },
  delete: {
    color: '#FCA5A5',
    fontWeight: '700',
    marginTop: 6,
  },
});
