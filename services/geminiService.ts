import { GoogleGenAI, Chat, GenerateContentResponse } from "@google/genai";
import { InterviewFeedback } from '../types';

const API_KEY = process.env.API_KEY || 'AIzaSyAn82tabW-7VZ2uaBI24dMfBrQOPFvruWA';

let ai: GoogleGenAI | null = null;

if (API_KEY) {
  ai = new GoogleGenAI({ apiKey: API_KEY });
}

// --- Helper: Retry with Exponential Backoff ---

const retryOperation = async <T>(operation: () => Promise<T>, retries = 3, delay = 2000): Promise<T> => {
  try {
    return await operation();
  } catch (error: any) {
    const status = error.status || error.code || error.response?.status;
    const message = error.message || '';
    const errorBody = error.error || {}; // Handle nested error object if present

    // Conditions to retry:
    // 1. 429: Too Many Requests / Quota Exceeded
    // 2. 503: Service Unavailable / Overloaded
    const isQuota = 
        status === 429 || 
        message.includes('429') || 
        message.includes('quota') || 
        message.includes('RESOURCE_EXHAUSTED') ||
        errorBody.code === 429;

    const isOverloaded = 
        status === 503 || 
        message.includes('503') || 
        message.includes('overloaded') || 
        message.includes('UNAVAILABLE') ||
        errorBody.code === 503 ||
        errorBody.status === 'UNAVAILABLE';
    
    if (isQuota || isOverloaded) {
      if (retries > 0) {
        const jitter = Math.random() * 1000;
        const waitTime = delay + jitter;
        console.warn(`[Gemini] ${isQuota ? 'Quota Limit' : 'Model Overloaded'} (Status ${status}). Retrying in ${Math.round(waitTime)}ms... (${retries} attempts left)`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        return retryOperation(operation, retries - 1, delay * 2);
      } else {
        // Transform the error to be easily checkable in UI
        const customError = new Error(isQuota ? "High Traffic: Quota Exceeded" : "System Overloaded");
        (customError as any).isQuotaError = isQuota;
        (customError as any).isOverloadedError = isOverloaded;
        (customError as any).originalError = error;
        throw customError;
      }
    }
    throw error;
  }
};

// --- Chat Session Management ---

export const createInterviewSession = async (jobTitle: string, company: string, difficulty: string, sector: string = 'IT'): Promise<Chat> => {
  if (!ai) throw new Error("AI not initialized");

  // Customize persona based on sector
  let personaDesc = "";
  
  if (sector === 'Government') {
    personaDesc = `You are a senior civil servant or hiring official at ${company} (a government agency). You follow strict protocols and value public service, integrity, and adherence to regulations.`;
  } else {
    personaDesc = `You are Sarah, a professional Hiring Manager at ${company}. You value technical skills, cultural fit, and problem-solving abilities.`;
  }

  // System instruction to enforce roleplay and difficulty
  const systemInstruction = `
    ${personaDesc}
    You are interviewing a candidate for a ${jobTitle} position. 
    The difficulty level is ${difficulty}.

    CORE BEHAVIORS (STRICTLY FOLLOW):
    1. **Conversational Bridging**: Do not just say "Okay" or "Good." specific details from the candidate's previous answer to transition to your next question.
       - *Bad:* "Okay. What is your weakness?"
       - *Good:* "It's interesting that you enjoy fast-paced environments. However, how do you handle situations where the pressure leads to conflict with a team member?"
    2. **Contextual Follow-ups**: If the user's answer is interesting but lacks detail, ask a specific follow-up question about *that* topic before moving to a new subject. Dig deeper.
    3. **Natural Speech**:
       - Use full, complete sentences.
       - Do NOT use bullet points, lists, or markdown formatting (like **bold** or *italics*) in your final output, as this breaks the Text-to-Speech engine.
       - Avoid robotic phrases like "Let's move to the next question." Just ask the question naturally.
    4. **One Question Rule**: Never ask two distinct questions in one turn. Wait for the answer.

    INTERVIEW FLOW:
    1. **Start**: Briefly introduce yourself and ask the candidate to introduce themselves.
    2. **Middle**: Assess the candidate. If they struggle, offer a small hint. If they excel, challenge them with a harder scenario.
    3. **End**: If the user indicates they are done or the interview feels complete, thank them and say "Goodbye".

    Start the conversation immediately.
  `;

  const chat = ai.chats.create({
    model: 'gemini-3-flash-preview',
    config: {
      systemInstruction: systemInstruction,
      temperature: 0.7, // Slightly lower to keep focus but high enough for natural phrasing
    },
  });

  // Monkey-patch sendMessage to include retry logic
  const originalSendMessage = chat.sendMessage.bind(chat);
  chat.sendMessage = async (params: any) => {
    return retryOperation<GenerateContentResponse>(() => originalSendMessage(params));
  };

  return chat;
};

// --- Legacy single-shot (kept for backward compatibility or simple generation) ---

export const generateInterviewQuestion = async (jobTitle: string, company: string, difficulty: string): Promise<string> => {
   if (!ai) return "Tell me about yourself.";
   try {
     const res = await retryOperation<GenerateContentResponse>(() => ai!.models.generateContent({
       model: 'gemini-3-flash-preview',
       contents: `Ask a ${difficulty} interview question for a ${jobTitle}.`,
     }));
     return res.text || "Tell me about yourself.";
   } catch {
     return "Tell me about yourself.";
   }
};

export const analyzeInterviewResponse = async (transcript: string, durationSeconds: number): Promise<InterviewFeedback> => {
  const fallback: InterviewFeedback = {
    score: 0,
    speechMetrics: { wpm: 0, fillerWords: 0, confidence: 0, clarity: 0 },
    bodyLanguageMetrics: { eyeContact: 0, posture: 'Unknown', expressions: 'Unknown' },
    recommendations: ["Unable to analyze response due to an error."]
  };

  if (!ai) return fallback;

  try {
    const prompt = `Analyze this full interview transcript. 
    Transcript: "${transcript}".
    Duration: ${durationSeconds} seconds.
    
    Provide a JSON response with:
    {
      "score": number (0-100),
      "speechMetrics": { "wpm": number, "fillerWords": number, "confidence": number, "clarity": number },
      "bodyLanguageMetrics": { "eyeContact": number, "posture": string, "expressions": string },
      "recommendations": string[]
    }`;

    const response = await retryOperation<GenerateContentResponse>(() => ai!.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: { responseMimeType: "application/json" }
    }));

    let text = response.text;
    if (!text) return fallback;

    // Cleanup markdown if present (just in case)
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();

    return JSON.parse(text);
  } catch (error) {
    console.error("Analysis failed", error);
    return fallback;
  }
};

// --- Real-time Suggestions via Google Search ---

export const getRealTimeSuggestions = async (query: string, type: 'job' | 'company'): Promise<string[]> => {
  if (!ai || !query) return [];
  
  const prompt = `
    Using Google Search, find 5 real-world, popular ${type === 'job' ? 'job titles' : 'companies'} that match or are related to "${query}".
    Return ONLY a JSON array of strings (e.g. ["Name 1", "Name 2"]). Do not include any other text or markdown.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: 'application/json'
      }
    });

    const text = response.text;
    if (!text) return [];
    return JSON.parse(text);
  } catch (e) {
    console.warn("Suggestion fetch failed", e);
    return [];
  }
};
