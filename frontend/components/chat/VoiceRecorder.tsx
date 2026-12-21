import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet,
  Pressable, Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import { colors, spacingX, spacingY, radius } from '@/constants/theme';

interface Props {
  onVoiceSend: (uri: string, duration: number) => void;
  onCancel: () => void;
  isRecording: boolean;
  onRecordingChange: (recording: boolean) => void;
}

export function VoiceRecorder({ onVoiceSend, onCancel, isRecording, onRecordingChange }: Props) {
  const isCancelledRef = useRef(false);
  const releaseRequestedRef = useRef(false);
  const startInFlightRef = useRef(false);
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recordingStartTimeRef = useRef(0);
  const [recordingSecs, setRecordingSecs] = useState(0);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isStartedRef = useRef(false); // ← track if recording actually started

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const startRecording = async () => {
    if (isStartedRef.current || startInFlightRef.current) return; // prevent duplicate async starts
    startInFlightRef.current = true;
    releaseRequestedRef.current = false;

    try {
      // Haptics are optional; a device-level haptics failure must not block recording.
      try {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } catch (hapticsError) {
        console.warn('[VoiceRecorder] Haptics unavailable:', hapticsError);
      }
      if (releaseRequestedRef.current) return;

      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (releaseRequestedRef.current) return;
      if (!permission.granted) {
        throw new Error('Audio recording permission not granted');
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      if (releaseRequestedRef.current) {
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        return;
      }

      await audioRecorder.prepareToRecordAsync();
      if (releaseRequestedRef.current) {
        try {
          await audioRecorder.stop();
        } catch {
          // The recorder may only be prepared, not started.
        }
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        return;
      }
      audioRecorder.record();
      recordingStartTimeRef.current = Date.now();
      
      isStartedRef.current = true;
      onRecordingChange(true);
      isCancelledRef.current = false;
      setRecordingSecs(0);

      Animated.loop(
        Animated.sequence([
          Animated.timing(scaleAnim, { toValue: 1.3, duration: 600, useNativeDriver: true }),
          Animated.timing(scaleAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      ).start();

      timerRef.current = setInterval(() => {
        setRecordingSecs(s => s + 1);
      }, 1000);
    } catch (err) {
      console.error('[VoiceRecorder] Start recording error:', err);
      isStartedRef.current = false;
      onRecordingChange(false);

      // Restore the shared audio session even if preparation failed after
      // switching the device into recording mode.
      try {
        await audioRecorder.stop();
      } catch {
        // The recorder may not have started; there is nothing to stop.
      }
      try {
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      } catch (resetError) {
        console.error('[VoiceRecorder] Failed to restore playback audio mode:', resetError);
      }
    } finally {
      startInFlightRef.current = false;
    }
  };

  const stopRecording = async () => {
    // Don't stop if recording hasn't actually started yet
    if (!isStartedRef.current) return;

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    scaleAnim.stopAnimation();
    Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true }).start();

    isStartedRef.current = false;
    onRecordingChange(false);

    const cancelled = isCancelledRef.current;

    try {
      await audioRecorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });

      const uri = audioRecorder.uri;
      const duration = Math.floor((Date.now() - recordingStartTimeRef.current) / 1000);

      if (cancelled || !uri || duration < 1) {
        onCancel();
        return;
      }

      onVoiceSend(uri, duration);
    } catch (err) {
      console.error('[VoiceRecorder] Stop recording error:', err);
      onCancel();
    } finally {
      isCancelledRef.current = false;
    }
  };

  const handleCancel = async () => {
    isCancelledRef.current = true;
    await stopRecording();
  };

  return (
    <View style={styles.container}>
      {isRecording && (
        <Pressable onPress={handleCancel} style={styles.recordingBar}>
          <View style={styles.redDot} />
          <Text style={styles.timer}>{formatTime(recordingSecs)}</Text>
          <Text style={styles.slideHint}>✕ Tap to cancel</Text>
        </Pressable>
      )}

      <Pressable
        onPressIn={startRecording}   // start on press down
        onPressOut={() => {
          releaseRequestedRef.current = true;
          void stopRecording();
        }}   // stop on release — NOT onPress
        delayLongPress={0}
      >
        <Animated.View style={[
          styles.micButton,
          isRecording && styles.micButtonActive,
          { transform: [{ scale: scaleAnim }] }
        ]}>
          <Ionicons
            name={isRecording ? 'stop' : 'mic-outline'}
            size={28}
            color={isRecording ? '#fff' : colors.primary}
          />
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  recordingBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff3f3',
    borderRadius: radius._20,
    paddingHorizontal: spacingX._12,
    paddingVertical: spacingY._8,
    marginRight: spacingX._8,
  },
  redDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FF3B30',
    marginRight: spacingX._8,
  },
  timer: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FF3B30',
    marginRight: spacingX._8,
  },
  slideHint: {
    fontSize: 13,
    color: colors.neutral500
  },
  micButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  micButtonActive: {
    backgroundColor: '#FF3B30',
  },
});