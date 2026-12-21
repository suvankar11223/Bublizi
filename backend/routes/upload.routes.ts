import express from 'express';
import multer from 'multer';
import { v2 as cloudinary } from 'cloudinary';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { isSupportedVoiceAudio } from '../utils/audioValidation.js';
import { validateFileUpload } from '../middleware/validation.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Configure multer for memory storage
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 }, // 10MB, exactly one file
  fileFilter: (_req, file, callback) => {
    const supportedTypes = new Set(['audio/mp4', 'audio/m4a', 'audio/x-m4a', 'audio/webm']);
    if (!supportedTypes.has(file.mimetype.toLowerCase())) {
      callback(null, false);
      return;
    }
    callback(null, true);
  },
});

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Log Cloudinary config status on startup
console.log('[Upload] Cloudinary config:', {
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME ? '✅ set' : '❌ missing',
  api_key: process.env.CLOUDINARY_API_KEY ? '✅ set' : '❌ missing',
  api_secret: process.env.CLOUDINARY_API_SECRET ? '✅ set' : '❌ missing',
});

// Upload voice message
router.post('/voice', authenticateToken, upload.single('audio'), validateFileUpload, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, msg: 'No audio file provided' });
    }

    const duration = Number(req.body.duration);
    if (!Number.isSafeInteger(duration) || duration < 1 || duration > 3600) {
      return res.status(400).json({
        success: false,
        msg: 'Invalid audio duration',
      });
    }

    if (
      !process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET
    ) {
      console.error('[Upload] Cloudinary is not configured');
      return res.status(503).json({
        success: false,
        msg: 'Voice uploads are temporarily unavailable',
      });
    }

    if (!isSupportedVoiceAudio(req.file.mimetype, req.file.buffer)) {
      return res.status(400).json({
        success: false,
        msg: 'Unsupported voice recording format',
      });
    }

    // Cloudinary stores audio assets under resource_type=video.
    // Resolve only after both the input stream and Cloudinary upload finish.
    try {
      const result = await new Promise<any>((resolve, reject) => {
        const destination = cloudinary.uploader.upload_stream(
          {
            resource_type: 'video',
            folder: 'chatzi/voice-messages',
          },
          (error, uploadResult) => {
            if (error) {
              reject(error);
            } else if (!uploadResult?.secure_url) {
              reject(new Error('Cloudinary returned no secure URL'));
            } else {
              resolve(uploadResult);
            }
          },
        );

        pipeline(Readable.from([req.file!.buffer]), destination).catch(reject);
      });

      return res.status(201).json({
        success: true,
        audioUrl: result.secure_url,
        duration,
      });
    } catch (uploadError: any) {
      console.error('[Upload] Cloudinary voice upload failed:', uploadError.message);
      return res.status(502).json({
        success: false,
        msg: 'Voice upload provider failed. Please try again.',
      });
    }
  } catch (error) {
    console.error('[Upload] Voice upload request failed:', error);
    if (!res.headersSent) {
      res.status(500).json({ success: false, msg: 'Voice upload failed. Please try again.' });
    }
  }
});

export default router;
