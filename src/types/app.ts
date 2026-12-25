export type ProficiencyLevel = 'A0' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1';
export type MissionStatus = 'pending' | 'inprogress' | 'completed';
export type SessionMode = 'assessment' | 'coaching' | 'manchester';

export interface Profile {
  id: string;
  code: string;
  profilekey: string;
  name: string;
  level: ProficiencyLevel;
  assessmentdone: boolean;
  vocabscore: number;
  pronunciationscore: number;
  listeningscore: number;
  fluencyscore: number;
  focusnote: string;
  streakdays: number;
  lastactivedate: string | null;
  updatedat: string;
  createdat: string;
}

export interface Mission {
  id: string;
  profileid: string;
  code: string;
  title: string;
  topic: string;
  targetlevel: string;
  aireason: string;
  status: MissionStatus;
  progresspct: number;
  createdat: string;
}

export interface VoiceSession {
  id: string;
  profileid: string;
  missionid: string | null;
  code: string;
  mode: SessionMode;
  summary: string;
  scoreearned: number;
  turncount: number;
  createdat: string;
}

export interface VoiceMessage {
  id: string;
  sessionid: string;
  speaker: 'user' | 'ai';
  transcript: string;
  correction: string;
  indonesianhint: string;
  createdat: string;
}

export interface VocabularyItem {
  id: string;
  profileid: string;
  code: string;
  word: string;
  phonetic: string;
  meaning: string;
  example: string;
  mistakenote: string;
  mastered: boolean;
  createdat: string;
}

export interface DashboardPayload {
  configured: boolean;
  missingEnv: string[];
  profile: Profile | null;
  activeMissions: Mission[];
  stats: {
    totalVocabs: number;
    masteredVocabs: number;
    totalSessions: number;
    completedMissions: number;
  };
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}
