import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, StyleSheet, Text, View } from 'react-native';
import { HotUpdater, getUpdateSource } from '@hot-updater/react-native';

// Define your update source once
const updateSource = getUpdateSource(
  "https://cmxrtqsvsrxusycrfzyi.supabase.co/functions/v1/update-server",
  { updateStrategy: "appVersion" } // or "fingerprint"
);

function App() {
  const [isUpdating, setIsUpdating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);
  const hasAutoCheckedRef = useRef(false);

  // Subscribe to native progress events so we can reflect progress in the button
  useEffect(() => {
    const unsubscribe = HotUpdater.addListener('onProgress', ({ progress }) => {
      setProgress(progress);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const handleManualUpdate = async () => {
    try {
      setIsUpdating(true);
      setProgress(0);

      // Returns either `null` (no update) or an update object
      const update = await HotUpdater.checkForUpdate({ source: updateSource });

      if (update) {
        Alert.alert(
          'Update Available',
          'A new version is available. Would you like to install it?',
          [
            { text: 'Cancel', style: 'cancel', onPress: () => setIsUpdating(false) },
            {
              text: 'Update',
              onPress: async () => {
                try {
                  setIsDownloading(true);
                  const result = await HotUpdater.runUpdateProcess({
                    source: updateSource,
                    // We'll manually reload so users on non-force updates can choose
                    reloadOnForceUpdate: false,
                  });

                  setIsDownloading(false);
                  setIsUpdating(false);

                  if (result.status === 'UP_TO_DATE') {
                    Alert.alert('No Updates', 'You are already on the latest version.');
                    return;
                  }

                  if (result.shouldForceUpdate) {
                    // Apply immediately for force updates
                    await HotUpdater.reload();
                    return;
                  }

                  // Non-force update: let the user reload now or later
                  Alert.alert(
                    'Update Downloaded',
                    'Restart the app to apply the update.',
                    [
                      { text: 'Later', style: 'cancel' },
                      {
                        text: 'Reload Now',
                        onPress: async () => {
                          await HotUpdater.reload();
                        },
                      },
                    ],
                  );
                } catch (e) {
                  setIsDownloading(false);
                  setIsUpdating(false);
                  console.error('Update process error:', e);
                  Alert.alert('Update Failed', 'Could not download and apply the update.');
                }
              },
            },
          ]
        );
      } else {
        // Alert.alert('No Updates', 'You are already on the latest version.');
        setIsUpdating(false);
      }
    } catch (err) {
      console.error('Manual update error:', err);
      Alert.alert('Update Failed', 'Something went wrong while checking for updates.');
      setIsUpdating(false);
    }
  };

  // Auto-check for updates on mount and prompt the user if available
  useEffect(() => {
    if (hasAutoCheckedRef.current) return;
    hasAutoCheckedRef.current = true;
    void handleManualUpdate();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.text}>Sample OTA Implementation</Text>

      {(isUpdating || isDownloading) && (
        <View style={{backgroundColor: 'black'}}>
          <Text style={styles.overlayText}>
            {isDownloading && 'Updating...'}
          </Text>
          {isDownloading && progress > 0 && (
            <Text style={styles.overlayText}>{Math.round(progress * 100)}%</Text>
          )}
        </View>
      )}
    </View>
  );
}

// Wrap your app with HotUpdater to enable automatic (force) updates
export default HotUpdater.wrap({
  source: updateSource,
  fallbackComponent: ({ progress, status }) => (
    <View style={styles.overlay}>
      <Text style={styles.overlayText}>
        {status === 'UPDATING' ? 'Updating...' : 'Checking for force update...'}
      </Text>
      {progress > 0 && (
        <Text style={styles.overlayText}>{Math.round(progress * 100)}%</Text>
      )}
    </View>
  ),
})(App);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'black',

  },
  text: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 20,
  },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  overlayText: {
    color: 'white',
    fontSize: 20,
    fontWeight: 'bold',
  },
});
