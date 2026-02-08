
import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { InterviewFeedback, InterviewSession } from '../types';
import { ArrowLeft, Share2, Award, Clock, Activity, ThumbsUp, AlertTriangle, Video as VideoIcon, Loader2, Sparkles, CheckCircle } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { supabase } from '../lib/supabase';
import { useTheme } from '../contexts/ThemeContext';

export const InterviewResults: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [results, setResults] = useState<InterviewFeedback | null>(null);
  const [loading, setLoading] = useState(true);
  const { theme } = useTheme();

  useEffect(() => {
    const fetchResults = async () => {
      if (!id) return;
      const sessionUser = JSON.parse(localStorage.getItem('current_session') || '{}');

      // 1. Try LocalStorage (Fastest & Demo support)
      const localDemo = JSON.parse(localStorage.getItem('demo_interviews') || '[]');
      const localReal = JSON.parse(localStorage.getItem(`local_interviews_${sessionUser.id}`) || '[]');
      const foundLocal = [...localDemo, ...localReal].find((i: InterviewSession) => i.id === id);

      if (foundLocal && foundLocal.feedback) {
         setResults(foundLocal.feedback);
         setLoading(false);
         return;
      }

      // 2. Try Supabase
      const { data, error } = await supabase
        .from('interviews')
        .select('*')
        .eq('id', id)
        .single();

      if (error) {
        console.error("Error fetching results:", error);
      } else if (data && data.feedback) {
        setResults(data.feedback);
      }
      setLoading(false);
    };

    fetchResults();
  }, [id]);

  const getWpmAnalysis = (wpm: number) => {
    if (wpm < 100) return { label: "Too Slow", color: "text-red-500 dark:text-red-400", tip: "Practice speaking a bit faster to keep engagement high." };
    if (wpm < 120) return { label: "Slightly Slow", color: "text-yellow-600 dark:text-yellow-400", tip: "Try to pick up the pace slightly." };
    if (wpm > 170) return { label: "Too Fast", color: "text-red-500 dark:text-red-400", tip: "Slow down to ensure your points land effectively." };
    if (wpm > 150) return { label: "Fast", color: "text-yellow-600 dark:text-yellow-400", tip: "Good energy, but watch your speed on complex topics." };
    return { label: "Ideal Pace", color: "text-green-600 dark:text-green-400", tip: "Perfect! Your pacing sounds natural and confident." };
  };

  const getFillerAnalysis = (count: number) => {
    if (count <= 2) return { label: "Excellent", color: "text-green-600 dark:text-green-400", tip: "Fantastic flow! Very professional." };
    if (count <= 6) return { label: "Good", color: "text-teal-600 dark:text-teal-400", tip: "Minimal distractions. Keep it up." };
    if (count <= 12) return { label: "Moderate", color: "text-yellow-600 dark:text-yellow-400", tip: "Try replacing 'um' and 'uh' with short pauses." };
    return { label: "High Usage", color: "text-red-500 dark:text-red-400", tip: "Practice embracing silence to think instead of using fillers." };
  };

  const getClarityAnalysis = (score: number) => {
    if (score >= 90) return { label: "Crystal Clear", color: "text-green-600 dark:text-green-400", tip: "Your articulation is outstanding." };
    if (score >= 75) return { label: "Good", color: "text-teal-600 dark:text-teal-400", tip: "Generally clear, focus on enunciating complex terms." };
    if (score >= 60) return { label: "Average", color: "text-yellow-600 dark:text-yellow-400", tip: "Work on pronunciation and projecting your voice." };
    return { label: "Needs Focus", color: "text-red-500 dark:text-red-400", tip: "Practice reading aloud to improve articulation." };
  };

  if (loading) return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin text-teal-500" size={40} /></div>;
  if (!results) return <div className="p-8 text-center text-red-500">Results not found or analysis failed.</div>;

  const scoreColor = results.score >= 75 ? '#32b8c6' : results.score >= 50 ? '#f7b731' : '#e05555';
  const scoreData = [
    { name: 'Score', value: results.score },
    { name: 'Remaining', value: 100 - results.score },
  ];

  const wpmData = getWpmAnalysis(results.speechMetrics.wpm);
  const fillerData = getFillerAnalysis(results.speechMetrics.fillerWords);
  const clarityData = getClarityAnalysis(results.speechMetrics.clarity);

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in pb-12">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button onClick={() => navigate('/dashboard')} className="flex items-center gap-2 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition">
          <ArrowLeft size={20} /> Back to Dashboard
        </button>
        <button className="flex items-center gap-2 text-teal-600 dark:text-teal-400 font-medium hover:bg-teal-50 dark:hover:bg-teal-900/30 px-4 py-2 rounded-lg transition">
          <Share2 size={20} /> Share Result
        </button>
      </div>

      {/* Main Score Card */}
      <div className="bg-white dark:bg-gray-900 rounded-3xl p-8 shadow-sm border border-gray-200 dark:border-gray-800 text-center relative overflow-hidden transition-colors">
        <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-teal-400 to-blue-500"></div>
        
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Overall Performance</h2>
        
        <div className="relative h-48 w-48 mx-auto mb-6">
           <ResponsiveContainer width="100%" height="100%">
             <PieChart>
               <Pie
                 data={scoreData}
                 cx="50%"
                 cy="50%"
                 innerRadius={60}
                 outerRadius={80}
                 startAngle={90}
                 endAngle={-270}
                 dataKey="value"
                 stroke="none"
               >
                 <Cell key="score" fill={scoreColor} />
                 <Cell key="bg" fill={theme === 'dark' ? '#334155' : '#f3f4f6'} />
               </Pie>
             </PieChart>
           </ResponsiveContainer>
           <div className="absolute inset-0 flex flex-col items-center justify-center">
             <span className="text-4xl font-bold text-gray-900 dark:text-white">{results.score}</span>
             <span className="text-sm text-gray-400">/ 100</span>
           </div>
        </div>
        
        <div className="text-lg font-medium text-gray-700 dark:text-gray-300">
          {results.score > 80 ? "Outstanding Job! 🎉" : results.score > 60 ? "Good Effort! Keep practicing. 💪" : "Needs Improvement 📚"}
        </div>
      </div>

      {/* Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* Speech Analysis */}
        <div className="space-y-4">
          <h3 className="text-xl font-bold flex items-center gap-2 text-gray-900 dark:text-white">
            <span className="bg-teal-100 dark:bg-teal-900/50 p-2 rounded-lg text-teal-700 dark:text-teal-300"><Activity size={20} /></span>
            Speech Analysis
          </h3>
          <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800 space-y-6 transition-colors">
             
             {/* Pace / WPM */}
             <div className="flex flex-col gap-2 pb-4 border-b border-gray-50 dark:border-gray-800">
                <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                       <Clock className="text-gray-400" size={18} />
                       <span className="text-gray-600 dark:text-gray-300 font-medium">Pace (WPM)</span>
                    </div>
                    <div className="text-right">
                       <span className="block font-bold text-lg dark:text-white leading-none">{results.speechMetrics.wpm}</span>
                       <span className={`text-xs font-bold ${wpmData.color}`}>{wpmData.label}</span>
                    </div>
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 p-3 rounded-lg flex items-start gap-2">
                    <Sparkles size={14} className="text-teal-500 mt-0.5 shrink-0" />
                    <span>{wpmData.tip}</span>
                </div>
             </div>
             
             {/* Filler Words */}
             <div className="flex flex-col gap-2 pb-4 border-b border-gray-50 dark:border-gray-800">
                <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                       <AlertTriangle className="text-gray-400" size={18} />
                       <span className="text-gray-600 dark:text-gray-300 font-medium">Filler Words</span>
                    </div>
                    <div className="text-right">
                       <span className="block font-bold text-lg dark:text-white leading-none">{results.speechMetrics.fillerWords}</span>
                       <span className={`text-xs font-bold ${fillerData.color}`}>{fillerData.label}</span>
                    </div>
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 p-3 rounded-lg flex items-start gap-2">
                    <Sparkles size={14} className="text-teal-500 mt-0.5 shrink-0" />
                    <span>{fillerData.tip}</span>
                </div>
             </div>

             {/* Clarity */}
             <div className="flex flex-col gap-2">
                <div className="flex justify-between items-center">
                    <div className="flex items-center gap-3">
                       <Award className="text-gray-400" size={18} />
                       <span className="text-gray-600 dark:text-gray-300 font-medium">Clarity</span>
                    </div>
                    <div className="text-right">
                       <span className="block font-bold text-lg dark:text-white leading-none">{results.speechMetrics.clarity}%</span>
                       <span className={`text-xs font-bold ${clarityData.color}`}>{clarityData.label}</span>
                    </div>
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 p-3 rounded-lg flex items-start gap-2">
                    <Sparkles size={14} className="text-teal-500 mt-0.5 shrink-0" />
                    <span>{clarityData.tip}</span>
                </div>
             </div>
          </div>
        </div>

        {/* Body Language */}
        <div className="space-y-4">
          <h3 className="text-xl font-bold flex items-center gap-2 text-gray-900 dark:text-white">
            <span className="bg-purple-100 dark:bg-purple-900/50 p-2 rounded-lg text-purple-700 dark:text-purple-300"><VideoIcon size={20} /></span>
            Body Language
          </h3>
           <div className="bg-white dark:bg-gray-900 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-800 space-y-6 transition-colors">
             <div className="flex justify-between items-center pb-4 border-b border-gray-50 dark:border-gray-800">
                <span className="text-gray-600 dark:text-gray-300 font-medium">Eye Contact</span>
                <div className="flex items-center gap-2">
                   <div className="w-24 h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div className="h-full bg-teal-500" style={{width: `${results.bodyLanguageMetrics.eyeContact}%`}}></div>
                   </div>
                   <span className="font-bold text-sm dark:text-white">{results.bodyLanguageMetrics.eyeContact}%</span>
                </div>
             </div>
             
             <div className="flex justify-between items-center pb-4 border-b border-gray-50 dark:border-gray-800">
                <span className="text-gray-600 dark:text-gray-300 font-medium">Posture</span>
                <span className="px-3 py-1 bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-300 rounded-full text-xs font-bold">{results.bodyLanguageMetrics.posture}</span>
             </div>

             <div className="flex justify-between items-center">
                <span className="text-gray-600 dark:text-gray-300 font-medium">Facial Expressions</span>
                <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 rounded-full text-xs font-bold">{results.bodyLanguageMetrics.expressions}</span>
             </div>
             
             <div className="pt-2">
                <div className="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-800 p-3 rounded-lg flex items-start gap-2">
                    <CheckCircle size={14} className="text-purple-500 mt-0.5 shrink-0" />
                    <span>Maintain steady eye contact to build trust, but remember to blink naturally!</span>
                </div>
             </div>
          </div>
        </div>
      </div>

      {/* AI Recommendations */}
      <div className="bg-gradient-to-br from-teal-900 to-gray-900 rounded-2xl p-8 text-white shadow-lg">
        <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
          <ThumbsUp className="text-teal-400" />
          AI Recommendations
        </h3>
        <div className="space-y-4">
          {results.recommendations.map((rec, idx) => (
            <div key={idx} className="flex gap-4 p-4 bg-white/10 rounded-xl backdrop-blur-sm border border-white/5 hover:bg-white/15 transition">
              <div className="bg-teal-500 h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                {idx + 1}
              </div>
              <p className="text-gray-200 leading-relaxed">{rec}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-center gap-4 pt-4">
        <button onClick={() => navigate('/interview/setup')} className="bg-teal-600 text-white px-8 py-3 rounded-xl font-bold shadow-lg hover:bg-teal-700 transition">
          Start Another Interview
        </button>
      </div>
    </div>
  );
};
