import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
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
      const fullUrl = `${apiBaseUrl}/api/upload/voice`;
      console.log('[AudioService] Full upload URL:', fullUrl);
      console.log('[AudioService] apiBaseUrl received:', apiBaseUrl);
      console.log('[AudioService] uri:', uri);
      console.log('[AudioService] duration:', duration);
      
      // Skip file existence check — just attempt upload directly
      const formData = new FormData();
      const filename = `voice_${Date.now()}.m4a`;
      const fileObj: any = {
        uri: Platform.OS === 'android' ? uri : uri.replace('file://', ''),
        name: filename,
        type: 'audio/m4a',
      };

      formData.append('audio', fileObj);
      formData.append('duration', String(duration));

      console.log('[AudioService] Uploading to:', fullUrl);
      const response = await fetch(fullUrl, {
        method: 'POST',
        body: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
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

      console.log('[AudioService] Upload successful:', result.audioUrl);
      return { audioUrl: result.audioUrl };
    } catch (error) {
      console.error('[AudioService] Upload failed:', error);
      throw error;
    }
  }
}

export const audioService = new AudioService();
