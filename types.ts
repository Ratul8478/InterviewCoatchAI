

export interface User {
  id: string;
  name?: string; // Mapped from full_name
  full_name?: string; // DB column
  email: string;
  password?: string;
  plan: 'free' | 'student' | 'employee' | 'businessman';
  trialsRemaining?: number; // Mapped
  trials_remaining?: number; // DB column
}

export interface InterviewSession {
  id: string;
  user_id: string;
  jobTitle?: string; // Legacy support
  job_title: string; // DB column
  company: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  date: string;
  score?: number;
  status: 'completed' | 'draft';
  questions: Question[];
  feedback?: InterviewFeedback;
}

export interface Question {
  id?: string;
  text: string;
  userAnswerAudio?: Blob;
  userAnswerText?: string;
  duration?: number;
}

export interface InterviewFeedback {
  score: number;
  speechMetrics: {
    wpm: number;
    fillerWords: number;
    confidence: number;
    clarity: number;
  };
  bodyLanguageMetrics: {
    eyeContact: number;
    posture: string;
    expressions: string;
  };
  recommendations: string[];
}

export const MOCK_USER: User = {
  id: '1',
  name: 'Alex Johnson',
  email: 'alex@example.com',
  plan: 'free',
  trialsRemaining: 2
};