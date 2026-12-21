const VOICE_AUDIO_MIME_TYPES = new Set([
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/webm',
]);

/**
 * Expo HIGH_QUALITY recordings use an M4A/MP4 container on iOS and Android,
 * and WebM in browsers. Validate the declared MIME type and container
 * signature; MIME metadata alone can be spoofed.
 */
export function isSupportedVoiceAudio(
  mimetype: string,
  buffer: Buffer,
): boolean {
  const normalizedMimeType = mimetype.split(';', 1)[0].trim().toLowerCase();
  if (!VOICE_AUDIO_MIME_TYPES.has(normalizedMimeType)) {
    return false;
  }

  if (normalizedMimeType === 'audio/webm') {
    // EBML document signature used by WebM containers.
    return buffer.length >= 4 && buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
  }

  // ISO Base Media File Format files (including M4A) start with an ftyp box.
  return buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp';
}
