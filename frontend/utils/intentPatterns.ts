import type { ExtractedEntities, IntentType } from '../types/suggestions';

export interface IntentPattern {
  type: IntentType;
  keywords: string[];
  minConfidence: number;
}

export const INTENT_PATTERNS: IntentPattern[] = [
  { type: 'dinner_invite', keywords: ['dinner', 'lunch', 'coffee', 'restaurant', 'eat together', 'grab a bite'], minConfidence: 0.25 },
  { type: 'meeting_schedule', keywords: ['meeting', 'meet', 'schedule', 'sync', 'call', 'appointment'], minConfidence: 0.25 },
  { type: 'location_request', keywords: ['where are you', 'location', 'address', 'share your location', 'send location'], minConfidence: 0.3 },
  { type: 'plan_confirmation', keywords: ['confirm', 'are we still', 'sounds good', 'works for me', 'see you then'], minConfidence: 0.25 },
  { type: 'task_assignment', keywords: ['please send', 'can you', 'need you to', 'finish', 'upload', 'prepare'], minConfidence: 0.25 },
  { type: 'reminder_needed', keywords: ['remind me', 'reminder', 'dont forget', "don't forget", 'remember to'], minConfidence: 0.3 },
  { type: 'decision_pending', keywords: ['decide', 'which one', 'choose', 'your preference', 'what do you think'], minConfidence: 0.25 },
  { type: 'follow_up_needed', keywords: ['follow up', 'any update', 'checking in', 'let me know', 'get back to me'], minConfidence: 0.25 },
  { type: 'event_coordination', keywords: ['birthday', 'party', 'event', 'venue', 'invitation', 'celebration'], minConfidence: 0.25 },
  { type: 'urgent_response', keywords: ['urgent', 'asap', 'immediately', 'right now', 'emergency', 'time sensitive'], minConfidence: 0.3 },
];

export function scoreIntent(text: string, pattern: IntentPattern): number {
  const normalized = text.toLowerCase().replace(/[^a-z0-9\s']/g, ' ');
  const matches = pattern.keywords.filter((keyword) => normalized.includes(keyword.toLowerCase()));
  if (matches.length === 0) return 0;
  const coverage = matches.length / Math.max(pattern.keywords.length, 1);
  const strongestMatch = Math.max(...matches.map((keyword) => keyword.length >= 8 ? 0.72 : 0.55));
  return Math.min(0.98, strongestMatch + Math.min(0.2, coverage * 0.2));
}

export function extractEntities(text: string): ExtractedEntities {
  const dates = [...new Set(text.match(/\b(?:today|tomorrow|tonight|this weekend|next week|next month|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?)\b/gi) || [])];
  const timeWords = [...new Set(text.match(/\b(?:morning|afternoon|evening|tonight|noon|midnight|\d{1,2}(?::\d{2})?\s?(?:am|pm))\b/gi) || [])];
  const people = [...new Set([...text.matchAll(/@([\w.-]{2,40})/g)].map((match) => match[1]))];
  const places = [...new Set([...text.matchAll(/\b(?:at|in|near)\s+([A-Z][\w'-]*(?:\s+[A-Z][\w'-]*){0,2})/g)].map((match) => match[1]))];
  const topics = [...new Set([...text.matchAll(/#([\w-]{2,40})/g)].map((match) => match[1]))];
  return {
    ...(dates.length ? { dates } : {}),
    ...(people.length ? { people } : {}),
    ...(places.length ? { places } : {}),
    ...(topics.length ? { topics } : {}),
    ...(timeWords.length ? { timeWords } : {}),
  };
}
