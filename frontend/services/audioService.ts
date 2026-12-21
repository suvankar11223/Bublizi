import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

class AudioService {
  private player: AudioPlayer | null = null;
  private playbackSubscription: { remove: () => void } | null = null;

  // ── PLAYBACK ──────────────────────────────────────────────────────

  async playAudio(
    url: string,
    onProgress?: (position: number, duration: number) => void,
    onFinish?: () => void
  ): Promise<void> {
    try {
      await this.stopAudio();

      const player = createAudioPlayer(
        { uri: url },
        { updateInterval: 250 }
      );
      this.player = player;

      this.playbackSubscription = player.addListener('playbackStatusUpdate', (status) => {
        if (!status.isLoaded) return;

        if (status.didJustFinish) {
          onFinish?.();
          return;
        }

        if (status.duration > 0) {
          onProgress?.(status.currentTime, status.duration);
        }
      });

      player.play();
    } catch (error) {
      console.error('[AudioService] Failed to play audio:', error);
      await this.stopAudio();
      throw error;
    }
  }

  async pauseAudio(): Promise<void> {
    this.player?.pause();
  }

  async resumeAudio(): Promise<void> {
    this.player?.play();
  }

  async stopAudio(): Promise<void> {
    const player = this.player;
    this.player = null;

    this.playbackSubscription?.remove();
    this.playbackSubscription = null;

    if (player) {
      try {
        player.remove();
      } catch (error) {
        console.error('[AudioService] Failed to release audio player:', error);
      }
    }
  }

  // ── UPLOAD ────────────────────────────────────────────────────────

  async uploadVoice(
    uri: string,
    duration: number,
    apiBaseUrl: string
  ): Promise<{ audioUrl: string }> {
    try {
      const normalizedApiUrl = apiBaseUrl.replace(/\/+$/, '');
      const fullUrl = `${normalizedApiUrl}/upload/voice`;
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        throw new Error('Authentication required. Please sign in again.');
      }

      const formData = new FormData();
      const recordingId = Date.now();

      if (Platform.OS === 'web') {
        // Expo's HIGH_QUALITY web preset records WebM, not M4A.
        const recordingResponse = await fetch(uri);
        if (!recordingResponse.ok) {
          throw new Error('Could not read the browser voice recording');
        }
        const recordingBlob = await recordingResponse.blob();
        if (recordingBlob.size === 0) {
          throw new Error('The browser voice recording is empty');
        }
        const webAudioBlob = recordingBlob.type
          ? recordingBlob
          : new Blob([recordingBlob], { type: 'audio/webm' });
        formData.append('audio', webAudioBlob, `voice_${recordingId}.webm`);
      } else {
        const fileObj: any = {
          uri,
          name: `voice_${recordingId}.m4a`,
          type: 'audio/m4a',
        };
        formData.append('audio', fileObj);
      }

      formData.append('duration', String(duration));

      const response = await fetch(fullUrl, {
        method: 'POST',
        body: formData,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Upload failed: ${errorText}`);
      }

      const result = await response.json();
      if (!result.success) {
        throw new Error(`Upload failed: ${JSON.stringify(result)}`);
      }

      if (typeof result.audioUrl !== 'string' || !result.audioUrl.trim()) {
        throw new Error('Upload succeeded but the server returned no audio URL');
      }

      return { audioUrl: result.audioUrl };
    } catch (error) {
      console.error('[AudioService] Upload failed:', error);
      throw error;
    }
  }
}

export const audioService = new AudioService();
