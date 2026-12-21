const VOICE_AUDIO_MIME_TYPES = new Set([
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
]);

/**
 * Bublizi records voice notes as an MPEG-4 audio container (.m4a).
 * Validate both the client-supplied MIME type and the ISO-BMFF ftyp signature;
 * MIME metadata alone can be spoofed.
 */
export function isSupportedVoiceAudio(
  mimetype: string,
  buffer: Buffer,
): boolean {
  if (!VOICE_AUDIO_MIME_TYPES.has(mimetype.toLowerCase())) {
    return false;
  }

  // ISO Base Media File Format files (including M4A) start with an ftyp box.
  return buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp';
}
