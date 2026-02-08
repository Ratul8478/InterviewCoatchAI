import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Mic, MicOff, Video as VideoIcon, VideoOff, PhoneOff, MessageSquare, Send, LayoutGrid, Settings, Smile, Loader2, Volume2, BrainCircuit, Sparkles, MoreVertical, Hand, Captions, CheckCircle, SkipForward, Monitor, MonitorOff, User as UserIcon, RefreshCw } from 'lucide-react';
import { createInterviewSession, analyzeInterviewResponse } from '../services/geminiService';
import { supabase } from '../lib/supabase';
import { Chat } from "@google/genai";
import { InterviewFeedback, InterviewSession } from '../types';

declare global {
  interface Window {
    webkitSpeechRecognition: any;
  }
}

interface Message {
  sender: 'ai' | 'user';
  text: string;
}

// --- CONSTANTS ---
const AVATARS = [
  { 
    id: 'sarah', 
    name: 'Sarah (Interviewer)', 
    url: 'https://videos.pexels.com/video-files/7650692/7650692-hd_1920_1080_25fps.mp4' // Professional woman on call
  },
  { 
    id: 'david', 
    name: 'David (Interviewer)', 
    url: 'https://videos.pexels.com/video-files/8419642/8419642-hd_1920_1080_25fps.mp4' // Professional man in suit
  }
];

// --- VISUALIZER COMPONENT ---
const AudioVisualizer = ({ isActive }: { isActive: boolean }) => {
  return (
    <div className={`flex items-center gap-1 h-6 transition-opacity duration-300 ${isActive ? 'opacity-100' : 'opacity-0'}`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          className="w-1 bg-teal-400 rounded-full animate-pulse"
          style={{
            height: isActive ? `${Math.random() * 100}%` : '4px',
            animationDuration: `${0.4 + Math.random() * 0.5}s`
          }}
        />
      ))}
    </div>
  );
};

export const InterviewRecorder: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  
  // State from setup
  const state = location.state || {};
  const jobRole = state.jobTitle || "Engineer";
  const company = state.company || "TechCorp";
  const difficulty = state.difficulty || "Medium";
  const sector = state.sector || "IT";

  // Media State
  const videoRef = useRef<HTMLVideoElement>(null);
  const aiVideoRef = useRef<HTMLVideoElement>(null);
  const [isMicOn, setIsMicOn] = useState(true);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [isAiVideoOn, setIsAiVideoOn] = useState(false); // Toggle for realistic avatar
  const [avatarIndex, setAvatarIndex] = useState(0);
  const [showChat, setShowChat] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);

  // Avatar Animation State
  const [videoStyle, setVideoStyle] = useState({ transform: 'scale(1.02)' });

  // Functionality State
  const [isEnding, setIsEnding] = useState(false);
  const [isSkipping, setIsSkipping] = useState(false);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);

  // Interview State
  const [chatSession, setChatSession] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentAiText, setCurrentAiText] = useState("");
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [isAiThinking, setIsAiThinking] = useState(true); 
  const [thinkingText, setThinkingText] = useState("Initializing...");
  const [isUserSpeaking, setIsUserSpeaking] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // User Input State
  const [chatInput, setChatInput] = useState("");
  const [transcript, setTranscript] = useState("");
  const [fullSessionTranscript, setFullSessionTranscript] = useState("");
  
  // Refs for logic
  const transcriptRef = useRef("");
  const isVideoOnRef = useRef(true); 
  const silenceTimerRef = useRef<any>(null); 
  const pauseTimerRef = useRef<any>(null); 
  const responseDelayRef = useRef<any>(null); 
  const hasNudgedRef = useRef(false);
  const isAiSpeakingRef = useRef(false); 
  const sessionStartTimeRef = useRef<Date>(new Date());

  // Tools
  const recognitionRef = useRef<any>(null);
  const synthesisRef = useRef<SpeechSynthesis>(window.speechSynthesis);

  // --- SAVE LOGIC ---
  const saveInterviewToStorage = async (data: Partial<InterviewSession>) => {
     const sessionUser = JSON.parse(localStorage.getItem('current_session') || '{}');
     
     const newInterview = {
        id: crypto.randomUUID(),
        user_id: sessionUser.id,
        job_title: data.job_title,
        company: data.company,
        difficulty: data.difficulty,
        date: new Date().toISOString(),
        score: data.score,
        status: 'completed',
        feedback: data.feedback,
        questions: []
     };

     if (sessionUser.id === '1') {
        const existing = JSON.parse(localStorage.getItem('demo_interviews') || '[]');
        localStorage.setItem('demo_interviews', JSON.stringify([...existing, newInterview]));

        // DECREMENT TRIALS FOR DEMO USER
        if (typeof sessionUser.trialsRemaining === 'number') {
           sessionUser.trialsRemaining = Math.max(0, sessionUser.trialsRemaining - 1);
           localStorage.setItem('current_session', JSON.stringify(sessionUser));
        }

        return newInterview;
     }

     try {
        const { data: dbData, error } = await supabase.from('interviews').insert([newInterview]).select();
        if (error) throw error;
        return dbData[0];
     } catch (e) {
        console.warn("Supabase save failed, falling back to local storage", e);
        const existing = JSON.parse(localStorage.getItem(`local_interviews_${sessionUser.id}`) || '[]');
        localStorage.setItem(`local_interviews_${sessionUser.id}`, JSON.stringify([...existing, newInterview]));
        return newInterview;
     }
  };

  // --- CLOCK ---
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // --- INITIALIZATION ---
  useEffect(() => {
    sessionStartTimeRef.current = new Date(); // Start timer
    const loadVoices = () => {
       // Preload voices
    };
    synthesisRef.current.onvoiceschanged = loadVoices;

    navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      .then(s => {
        setStream(s);
        if (videoRef.current) {
            videoRef.current.srcObject = s;
        }
      })
      .catch(err => {
        console.error("Media Error:", err);
      });

    const initAI = async () => {
      try {
        const session = await createInterviewSession(jobRole, company, difficulty, sector);
        setChatSession(session);
        
        setIsAiThinking(true);
        const response = await session.sendMessage({ message: "Start the interview now." });
        setIsAiThinking(false);
        
        const text = response.text || "Hello! Can you tell me a little about yourself?";
        handleAiResponse(text);
      } catch (e: any) {
        console.error("AI Init Error:", e);
        setIsAiThinking(false);
        
        // Handle Quota/Rate Limit Errors Gracefully
        if (e.isQuotaError || e.message?.includes('Quota') || e.message?.includes('429')) {
             handleAiResponse("I apologize, but I am currently experiencing very high candidate volume (Rate Limit Exceeded). Please give me a moment to catch up.");
        } else if (e.isOverloadedError || e.message?.includes('503') || e.message?.includes('overloaded') || e.message?.includes('UNAVAILABLE')) {
             handleAiResponse("I apologize, my systems are experiencing heavy load right now. Please bear with me while I reconnect.");
        } else {
             handleAiResponse("I'm having trouble connecting to my server. Could you introduce yourself?");
        }
      }
    };
    initAI();

    return () => {
      if (stream) stream.getTracks().forEach(t => t.stop());
      if (recognitionRef.current) recognitionRef.current.stop();
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
      if (responseDelayRef.current) clearTimeout(responseDelayRef.current);
      synthesisRef.current.cancel();
    };
  }, []);

  // --- CAMERA LOGIC ---
  useEffect(() => {
    isVideoOnRef.current = isVideoOn;

    if (stream) {
      stream.getVideoTracks().forEach(track => {
        track.enabled = isVideoOn;
      });
    }
    
    if (isVideoOn && videoRef.current && videoRef.current.paused && stream) {
        videoRef.current.play().catch(() => {});
    }
  }, [isVideoOn, stream]);

  useEffect(() => {
    transcriptRef.current = transcript;
  }, [transcript]);

  // --- REALISTIC AVATAR MOVEMENT ---
  useEffect(() => {
    if (!isAiVideoOn) return;

    // Simulate subtle human movements (breathing, posture shifts)
    const moveInterval = setInterval(() => {
       // Random subtle scale (breathing) and pan (shifting weight)
       const scale = 1.02 + Math.random() * 0.03; 
       const x = (Math.random() - 0.5) * 15;
       const y = (Math.random() - 0.5) * 10;
       
       setVideoStyle({
          transform: `scale(${scale}) translate(${x}px, ${y}px)`
       });
    }, 6000); // Shift every 6 seconds for realism

    return () => clearInterval(moveInterval);
  }, [isAiVideoOn]);

  // --- DYNAMIC THINKING STATE ---
  useEffect(() => {
    let interval: any;
    if (isAiThinking) {
      const messages = [
        "Reviewing your answer...",
        "Formulating next question...",
        "Analyzing response...",
        "Evaluating your logic...",
        "Considering different approaches...",
        "Preparing a scenario-based question...",
        "Checking technical accuracy...",
        "Assessing communication style...",
        "Connecting to previous points...",
        "Synthesizing feedback...",
        "Evaluating your code snippet...",
        "Checking for STAR method usage...",
        "Analyzing problem-solving skills...",
        "Comparing with best practices...",
        "Drafting a follow-up query...",
        "Assessing cultural fit...",
        "Reviewing technical depth..."
      ];
      let i = 0;
      setThinkingText(messages[0]);
      interval = setInterval(() => {
        i = (i + 1) % messages.length;
        setThinkingText(messages[i]);
      }, 1500);
      
      // While thinking, slow down video to "pensive" state
      if (aiVideoRef.current && isAiVideoOn) {
        aiVideoRef.current.playbackRate = 0.5;
      }
    } else {
      // Return to normal "listening" speed
      if (aiVideoRef.current && isAiVideoOn && !isAiSpeaking) {
        aiVideoRef.current.playbackRate = 0.7; // Relaxed listening
      }
    }
    return () => clearInterval(interval);
  }, [isAiThinking, isAiVideoOn, isAiSpeaking]);

  // --- SPEECH RECOGNITION ---
  useEffect(() => {
     if (!('webkitSpeechRecognition' in window)) return;

     const recognition = new window.webkitSpeechRecognition();
     recognition.continuous = true;
     recognition.interimResults = true;
     recognition.lang = 'en-US';

     recognition.onresult = (event: any) => {
        // If AI is speaking, ignore input to prevent echoes
        if (isAiSpeakingRef.current) return;

        setIsUserSpeaking(true);

        // CLEAR TIMERS
        if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
        if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
        if (responseDelayRef.current) clearTimeout(responseDelayRef.current);
        hasNudgedRef.current = false;
        
        // Auto-Submit Silence Timer (40s)
        silenceTimerRef.current = setTimeout(() => {
           if (isVideoOnRef.current && transcriptRef.current.trim().length > 0) {
               handleUserSend(transcriptRef.current);
           }
        }, 40000); 

        // Mid-Answer Nudge (Extended to 8s to prevent interruption)
        pauseTimerRef.current = setTimeout(() => {
            const currentTranscript = transcriptRef.current.trim();
            if (currentTranscript.length > 0 && !hasNudgedRef.current && !synthesisRef.current.speaking) {
                const nudges = ["Go on.", "I'm listening.", "Interesting, please continue."];
                const randomNudge = nudges[Math.floor(Math.random() * nudges.length)];
                speakText(randomNudge, true);
                hasNudgedRef.current = true;
            }
        }, 8000);

        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            const txt = event.results[i][0].transcript;
            setTranscript(prev => (prev + " " + txt).trim());
          } else {
            interim += event.results[i][0].transcript;
          }
        }
        
        clearTimeout((window as any).speechTimeout);
        (window as any).speechTimeout = setTimeout(() => {
            setIsUserSpeaking(false);
        }, 1500);
     };

     recognition.onend = () => {
        setIsUserSpeaking(false);
        // Only restart if mic is on AND AI is NOT speaking
        if (isMicOn && !isAiSpeakingRef.current && recognitionRef.current) {
           try { recognitionRef.current.start(); } catch(e) {}
        }
     };

     recognitionRef.current = recognition;
     if (isMicOn) recognition.start();

     return () => {
        recognition.onend = null;
        recognition.stop();
        if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
        if (responseDelayRef.current) clearTimeout(responseDelayRef.current);
     };
  }, [isMicOn]);

  // --- HANDLERS ---
  const handleAiResponse = useCallback((text: string) => {
    setCurrentAiText(text);
    setMessages(prev => [...prev, { sender: 'ai', text }]);
    setFullSessionTranscript(prev => prev + `\nAI: ${text}`);
    speakText(text);
  }, []);

  const speakText = (text: string, isNudge = false) => {
    // 1. Immediately stop recognition to prevent self-hearing/overlap
    if (recognitionRef.current) {
        const originalOnEnd = recognitionRef.current.onend;
        recognitionRef.current.onend = null; 
        try { recognitionRef.current.stop(); } catch(e) {}
        recognitionRef.current.onend = () => {
             if (isMicOn && !isAiSpeakingRef.current) {
                 try { recognitionRef.current.start(); } catch(e) {}
             }
        };
    }
    
    synthesisRef.current.cancel(); 
    if (responseDelayRef.current) clearTimeout(responseDelayRef.current);

    isAiSpeakingRef.current = true; 
    setIsAiSpeaking(true);

    const utterance = new SpeechSynthesisUtterance(text);
    const voices = synthesisRef.current.getVoices();
    const preferredVoice = voices.find(v => v.name.includes("Google US English")) 
                        || voices.find(v => v.name.includes("Samantha"))
                        || voices.find(v => v.name.includes("Female")) 
                        || voices[0];
                        
    if (preferredVoice) utterance.voice = preferredVoice;
    utterance.rate = 1.05; // Slightly slower for better articulation
    utterance.pitch = 1.0;
    
    utterance.onstart = () => {
        if (aiVideoRef.current && isAiVideoOn) {
          aiVideoRef.current.play().catch(() => {});
          // Speed up video slightly when talking to simulate energy and engagement
          aiVideoRef.current.playbackRate = 1.2; 
        }
    };
    
    utterance.onend = () => {
        setIsAiSpeaking(false);
        isAiSpeakingRef.current = false;
        
        if (aiVideoRef.current && isAiVideoOn) {
           // Slow down video to simulate active listening/idle
           aiVideoRef.current.playbackRate = 0.6;
        }

        // Restart recognition cleanly
        if (isMicOn && recognitionRef.current) {
            try { recognitionRef.current.start(); } catch(e) {}
        }

        if (!isNudge) {
            responseDelayRef.current = setTimeout(() => {
                if (transcriptRef.current.trim().length === 0 && !hasNudgedRef.current) {
                     const startNudges = ["Take your time.", "I'm ready when you are."];
                     const randomStartNudge = startNudges[Math.floor(Math.random() * startNudges.length)];
                     speakText(randomStartNudge, true);
                     hasNudgedRef.current = true;
                }
            }, 10000);
        }
    };
    
    synthesisRef.current.speak(utterance);
  };

  const handleUserSend = async (text: string) => {
    if (!text.trim() || !chatSession) return;
    
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    if (pauseTimerRef.current) clearTimeout(pauseTimerRef.current);
    if (responseDelayRef.current) clearTimeout(responseDelayRef.current);

    synthesisRef.current.cancel(); 
    setIsAiSpeaking(false);
    isAiSpeakingRef.current = false;

    setMessages(prev => [...prev, { sender: 'user', text }]);
    setFullSessionTranscript(prev => prev + `\nUser: ${text}`);
    setChatInput("");
    setTranscript(""); 
    transcriptRef.current = ""; // Force clear ref immediately

    setIsAiThinking(true);
    try {
      const randomDelay = Math.floor(Math.random() * 1000) + 500;
      const minTime = new Promise(resolve => setTimeout(resolve, randomDelay));
      
      const [result] = await Promise.all([
          chatSession.sendMessage({ message: text }),
          minTime
      ]);
      
      setIsAiThinking(false);
      const reply = result.text;
      if (reply) handleAiResponse(reply);
    } catch (e: any) {
      console.error("Chat Error:", e);
      setIsAiThinking(false);
      
      if (e.isQuotaError || e.message?.includes('Quota') || e.message?.includes('429')) {
         handleAiResponse("I apologize, but I can't process that right now due to high traffic. Please try again shortly.");
      } else if (e.isOverloadedError || e.message?.includes('503') || e.message?.includes('overloaded') || e.message?.includes('UNAVAILABLE')) {
         handleAiResponse("I apologize, I am temporarily overloaded. Please say that again in a moment.");
      } else {
         handleAiResponse("I apologize, I'm having trouble hearing you. Could you repeat that?");
      }
    }
  };

  const handleVoiceSend = () => {
    if (transcript.trim()) {
      handleUserSend(transcript);
    }
  };

  const handleSkipQuestion = async () => {
    if (!chatSession || isSkipping || isAiThinking) return;
    setIsSkipping(true);

    // 1. Interrupt current state
    synthesisRef.current.cancel();
    setIsAiSpeaking(false);
    isAiSpeakingRef.current = false;
    // Stop recognition momentarily
    if (recognitionRef.current) {
          try { recognitionRef.current.stop(); } catch(e) {}
    }

    // 2. Add UI Feedback
    const userMsg = "I'd like to skip this question.";
    setMessages(prev => [...prev, { sender: 'user', text: userMsg }]);
    setFullSessionTranscript(prev => prev + `\nUser: ${userMsg} (Skipped)`);

    // 3. AI Request
    setIsAiThinking(true);
    try {
        const result = await chatSession.sendMessage({
            message: "The candidate wants to skip this question. Briefly acknowledge this (e.g., 'No problem, let's move on') and immediately ask a completely NEW interview question on a different topic."
        });
        const text = result.text;
        setIsAiThinking(false);
        if (text) handleAiResponse(text);
    } catch (e: any) {
        console.error("Skip Error", e);
        setIsAiThinking(false);
        if (e.isOverloadedError || e.message?.includes('503')) {
           handleAiResponse("I'm having trouble switching topics right now. Please wait a moment.");
        }
    } finally {
        setIsSkipping(false);
    }
  };

  const toggleHandRaise = () => {
    setIsHandRaised(prev => !prev);
  };

  const toggleCaptions = () => {
    setShowCaptions(prev => !prev);
  };

  const toggleAvatar = () => {
    setAvatarIndex(prev => (prev + 1) % AVATARS.length);
  };

  const endInterview = async () => {
    if (isEnding) return;
    setIsEnding(true);

    // Stop Media
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }
    if (recognitionRef.current) {
        recognitionRef.current.stop();
    }
    synthesisRef.current.cancel();

    // Calculate actual duration
    const endTime = new Date();
    const durationSeconds = Math.round((endTime.getTime() - sessionStartTimeRef.current.getTime()) / 1000);

    try {
        let analysis: InterviewFeedback;
        // Only analyze if we have content
        if (fullSessionTranscript.trim().length > 10) {
            analysis = await analyzeInterviewResponse(fullSessionTranscript, durationSeconds);
        } else {
            // Mock empty analysis if nothing was said
            analysis = {
                score: 0,
                speechMetrics: { wpm: 0, fillerWords: 0, confidence: 0, clarity: 0 },
                bodyLanguageMetrics: { eyeContact: 0, posture: 'N/A', expressions: 'N/A' },
                recommendations: ["No sufficient interview data recorded to provide feedback."]
            };
        }

        const result = await saveInterviewToStorage({
            job_title: jobRole,
            company: company,
            difficulty: difficulty,
            score: analysis.score,
            feedback: analysis
        });
        navigate(`/interview/results/${result.id}`);
    } catch (e) {
        console.error("End Interview Error", e);
        navigate('/dashboard');
    } finally {
        setIsEnding(false);
    }
  };

  const currentAvatar = AVATARS[avatarIndex];

  return (
    <div className="h-screen bg-[#202124] flex flex-col text-white font-sans overflow-hidden">
      
      {/* 1. TOP INFO BAR (Google Meet Style) */}
      <div className="h-16 flex items-center justify-between px-6 z-20 bg-gradient-to-b from-black/50 to-transparent">
         <div className="flex items-center gap-3">
            <span className="p-2 bg-gray-800/80 rounded-lg backdrop-blur-md"><BrainCircuit size={20} className="text-teal-400" /></span>
            <div>
               <h1 className="font-bold text-lg leading-none tracking-tight">{company} Interview</h1>
               <span className="text-xs text-gray-300 font-medium">{sector} • {difficulty}</span>
            </div>
         </div>
         <div className="flex items-center gap-4">
             <div className="bg-gray-900/60 backdrop-blur-md px-4 py-1.5 rounded-full flex items-center gap-2 border border-white/5">
                <div className={`w-2 h-2 rounded-full ${isAiThinking ? 'bg-yellow-400 animate-pulse' : 'bg-green-500'}`}></div>
                <span className="text-sm font-medium">{isAiThinking ? 'AI Thinking...' : 'Live Connection'}</span>
             </div>
             <div className="hidden md:block text-sm font-medium text-gray-300">
               {currentTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
             </div>
         </div>
      </div>

      {/* 2. MAIN VIDEO GRID */}
      <div className="flex-1 p-4 flex gap-4 overflow-hidden relative">
        
        {/* MAIN STAGE (AI) */}
        <div className={`flex-1 flex gap-4 transition-all duration-300 ${showChat ? 'mr-80' : ''}`}>
           
           <div className="flex-1 relative bg-[#3c4043] rounded-2xl overflow-hidden border border-[#5f6368] shadow-2xl group flex items-center justify-center">
              
              {/* AI Video Feed OR Avatar Mode */}
              {isAiVideoOn ? (
                 <div className="relative w-full h-full">
                     <video 
                        ref={aiVideoRef}
                        src={currentAvatar.url}
                        className="w-full h-full object-cover transition-all duration-[4s] ease-in-out"
                        style={videoStyle}
                        loop
                        muted 
                        playsInline
                        autoPlay
                     />
                     {/* Overlay to simulate looking busy/thinking */}
                     {isAiThinking && (
                        <div className="absolute inset-0 bg-black/20 backdrop-blur-[2px] transition-all duration-500"></div>
                     )}
                     
                     {/* Switch Avatar Button */}
                     <button 
                        onClick={toggleAvatar}
                        className="absolute top-4 left-4 p-2 bg-black/40 hover:bg-black/60 rounded-full text-white/70 hover:text-white transition opacity-0 group-hover:opacity-100 backdrop-blur-md z-40"
                        title="Switch Interviewer"
                     >
                        <RefreshCw size={16} />
                     </button>
                 </div>
              ) : (
                 <div className="relative flex flex-col items-center justify-center animate-fade-in">
                    <div className="relative">
                       {isAiSpeaking && (
                          <>
                             <div className="absolute inset-0 bg-teal-500/20 rounded-full animate-ping"></div>
                             <div className="absolute inset-0 bg-teal-500/10 rounded-full animate-pulse delay-75"></div>
                          </>
                       )}
                       <div className="w-32 h-32 md:w-40 md:h-40 bg-teal-700 rounded-full flex items-center justify-center text-5xl font-medium text-white shadow-xl relative z-10 border-4 border-[#202124]">
                          {currentAvatar.name[0]}
                       </div>
                       <div className="absolute bottom-1 right-1 bg-gray-800 p-1.5 rounded-full border border-gray-600 z-20">
                          <Mic size={16} className="text-white" />
                       </div>
                    </div>
                    <div className="mt-4 text-center">
                       <p className="text-xl font-medium text-gray-200">{currentAvatar.name}</p>
                       <p className="text-sm text-gray-400 mt-1">{isAiSpeaking ? 'Speaking...' : 'Listening...'}</p>
                    </div>
                 </div>
              )}

              {/* Name Tag & Visualizer */}
              <div className="absolute bottom-4 left-4 flex items-center gap-3 z-30">
                  <div className="bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full text-sm font-bold flex items-center gap-2 text-white border border-white/10">
                    {currentAvatar.name}
                    {isAiSpeaking && <AudioVisualizer isActive={true} />}
                  </div>
              </div>

              {/* AI Thinking Overlay */}
              {isAiThinking && (
                 <div className="absolute top-6 right-6 bg-black/70 backdrop-blur-md px-4 py-2 rounded-xl flex items-center gap-3 border-l-4 border-yellow-400 shadow-lg animate-fade-in z-30">
                    <Loader2 className="animate-spin text-yellow-400" size={18} />
                    <span className="text-sm font-medium text-yellow-50">{thinkingText}</span>
                 </div>
              )}

              {/* CAPTIONS (Google Meet Style) */}
              {(showCaptions && currentAiText && isAiSpeaking) && (
                  <div className="absolute bottom-16 left-0 right-0 flex justify-center px-8 z-30">
                      <div className="bg-black/70 backdrop-blur-md px-6 py-4 rounded-xl text-center max-w-3xl shadow-xl transition-all">
                          <p className="text-lg md:text-xl font-medium leading-relaxed text-white">
                            {currentAiText}
                          </p>
                      </div>
                  </div>
              )}
           </div>

           {/* USER PIP (Self View) */}
           <div className="absolute top-4 right-4 w-64 h-40 bg-[#202124] rounded-xl overflow-hidden border border-[#5f6368] shadow-2xl hover:scale-105 transition-transform duration-300 z-30">
              <video 
                  ref={videoRef} 
                  autoPlay 
                  muted 
                  playsInline 
                  className={`w-full h-full object-cover transform scale-x-[-1] ${isVideoOn ? 'block' : 'hidden'}`} 
              />
              {!isVideoOn && (
                  <div className="w-full h-full flex items-center justify-center bg-gray-800">
                      <div className="w-12 h-12 rounded-full bg-purple-600 flex items-center justify-center text-lg font-bold border-2 border-white/20">ME</div>
                  </div>
              )}
              <div className="absolute bottom-2 left-2 bg-black/60 backdrop-blur-md px-2 py-0.5 rounded text-xs font-medium flex items-center gap-1">
                 You
                 {!isMicOn && <MicOff size={10} className="text-red-400" />}
                 {isUserSpeaking && <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>}
              </div>
              
              {/* Raise Hand Overlay */}
              {isHandRaised && (
                  <div className="absolute top-2 left-2 bg-gray-100/90 text-gray-800 p-1.5 rounded-lg shadow-md animate-bounce">
                      <Hand size={16} />
                  </div>
              )}
              
              {/* User Transcript Mini-Overlay */}
              {transcript && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center p-2 text-center">
                       <p className="text-xs text-gray-200 line-clamp-3 italic">"{transcript}"</p>
                  </div>
              )}
           </div>
        </div>

        {/* CHAT SIDEBAR */}
        <div className={`absolute top-0 right-0 bottom-0 w-80 bg-white border-l border-gray-200 shadow-2xl transform transition-transform duration-300 z-40 flex flex-col ${showChat ? 'translate-x-0' : 'translate-x-full'}`}>
             <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                <h3 className="font-bold text-gray-700 flex items-center gap-2"><MessageSquare size={18} /> Meeting Chat</h3>
                <button onClick={() => setShowChat(false)} className="text-gray-400 hover:text-gray-600 hover:bg-gray-200 p-1 rounded-full">×</button>
             </div>
             <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-white">
                {messages.map((m, i) => (
                    <div key={i} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
                        <span className="text-xs text-gray-400 mb-1 ml-1">{m.sender === 'user' ? 'You' : currentAvatar.name.split(' ')[0]}</span>
                        <div className={`px-4 py-3 rounded-2xl max-w-[90%] text-sm shadow-sm ${
                            m.sender === 'user' 
                            ? 'bg-teal-600 text-white rounded-tr-none' 
                            : 'bg-gray-100 text-gray-800 border border-gray-200 rounded-tl-none'
                        }`}>
                            {m.text}
                        </div>
                    </div>
                ))}
             </div>
             <div className="p-4 bg-gray-50 border-t border-gray-100">
                 <form onSubmit={(e) => { e.preventDefault(); handleUserSend(chatInput); }} className="relative">
                     <input 
                        className="w-full bg-white border border-gray-300 rounded-full pl-5 pr-12 py-3 text-sm focus:ring-2 focus:ring-teal-500 text-gray-800 outline-none"
                        placeholder="Type a message..."
                        value={chatInput}
                        onChange={e => setChatInput(e.target.value)}
                     />
                     <button type="submit" disabled={!chatInput.trim() || isAiThinking} className="absolute right-2 top-2 p-1.5 bg-teal-500 text-white rounded-full hover:bg-teal-600 disabled:opacity-50 transition">
                         <Send size={16} />
                     </button>
                 </form>
             </div>
        </div>
      </div>

      {/* 3. CONTROL BAR (Google Meet Style) */}
      <div className="h-20 bg-[#202124] flex items-center justify-between px-6 border-t border-gray-800 z-20">
         
         <div className="flex items-center gap-4 text-white min-w-[200px]">
             <span className="font-bold text-lg hidden md:block">{currentTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span>
             <div className="h-6 w-px bg-gray-600 hidden md:block"></div>
             <span className="text-sm font-medium truncate max-w-[150px]">{jobRole}</span>
         </div>

         <div className="flex items-center gap-3">
            <button 
                onClick={() => setIsMicOn(!isMicOn)}
                className={`p-4 rounded-full transition-all duration-200 ${isMicOn ? 'bg-[#3c4043] hover:bg-[#4a4e51] text-white' : 'bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/30'}`}
                title={isMicOn ? "Turn off microphone" : "Turn on microphone"}
            >
                {isMicOn ? <Mic size={22} /> : <MicOff size={22} />}
            </button>
            <button 
                onClick={() => setIsVideoOn(!isVideoOn)}
                className={`p-4 rounded-full transition-all duration-200 ${isVideoOn ? 'bg-[#3c4043] hover:bg-[#4a4e51] text-white' : 'bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/30'}`}
                title={isVideoOn ? "Turn off camera" : "Turn on camera"}
            >
                {isVideoOn ? <VideoIcon size={22} /> : <VideoOff size={22} />}
            </button>
             <button 
                onClick={() => setIsAiVideoOn(!isAiVideoOn)}
                className={`p-4 rounded-full transition-all duration-200 ${isAiVideoOn ? 'bg-[#3c4043] hover:bg-[#4a4e51] text-white' : 'bg-gray-700 text-gray-400 hover:bg-gray-600 hover:text-white'}`}
                title={isAiVideoOn ? "Turn off AI Video Avatar" : "Turn on AI Video Avatar"}
            >
                {isAiVideoOn ? <Monitor size={22} /> : <MonitorOff size={22} />}
            </button>
            <button 
                onClick={toggleHandRaise}
                className={`p-4 rounded-full transition-all hidden md:block ${isHandRaised ? 'bg-blue-100 text-blue-600 hover:bg-blue-200' : 'bg-[#3c4043] hover:bg-[#4a4e51] text-white'}`}
                title="Raise Hand"
            >
                <Hand size={22} />
            </button>
            <button 
                onClick={handleSkipQuestion}
                disabled={isSkipping || isAiSpeaking || isAiThinking}
                className={`p-4 rounded-full transition-all hidden md:block ${isSkipping ? 'bg-yellow-500/20 text-yellow-500' : 'bg-[#3c4043] hover:bg-[#4a4e51] text-white'} disabled:opacity-50`}
                title="Skip current question"
            >
                {isSkipping ? <Loader2 className="animate-spin" size={22} /> : <SkipForward size={22} />}
            </button>
             <button 
                onClick={handleVoiceSend}
                disabled={!transcript}
                className={`flex items-center gap-2 px-6 py-4 rounded-full font-bold text-sm transition-all shadow-xl ${
                    transcript 
                    ? 'bg-teal-500 text-white hover:bg-teal-400 hover:scale-105' 
                    : 'bg-[#3c4043] text-gray-500 opacity-50 cursor-not-allowed'
                }`}
            >
                {transcript ? "Send Answer" : "Speak to Answer"}
            </button>
            <button 
                onClick={endInterview}
                disabled={isEnding}
                className="px-8 py-3 rounded-full bg-red-600 hover:bg-red-700 text-white font-medium flex items-center gap-2 mx-2 shadow-lg hover:scale-105 transition-transform disabled:opacity-70 disabled:cursor-not-allowed"
                title="End Call"
            >
                {isEnding ? <Loader2 className="animate-spin" size={24} /> : <PhoneOff size={24} />}
            </button>
         </div>

         <div className="flex items-center gap-3 min-w-[200px] justify-end">
            <button 
                onClick={toggleCaptions}
                className={`p-3 rounded-full transition hidden md:block ${showCaptions ? 'bg-blue-100 text-blue-600' : 'text-white hover:bg-[#3c4043]'}`}
                title={showCaptions ? "Turn off captions" : "Turn on captions"}
            >
                <Captions size={20} />
            </button>
            <button 
                onClick={() => setShowChat(!showChat)}
                className={`p-3 rounded-full transition relative ${showChat ? 'bg-teal-200 text-teal-900' : 'text-white hover:bg-[#3c4043]'}`}
                title="Chat with everyone"
            >
                <MessageSquare size={20} />
                {messages.length > 0 && !showChat && (
                    <span className="absolute top-0 right-0 w-3 h-3 bg-red-500 rounded-full border-2 border-[#202124]"></span>
                )}
            </button>
            <button className="p-3 rounded-full text-white hover:bg-[#3c4043] transition">
                <MoreVertical size={20} />
            </button>
         </div>
      </div>
    </div>
  );
};
