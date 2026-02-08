
import React, { useMemo, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  TrendingUp, Calendar, ArrowRight, Zap, Award, 
  Loader2, PlayCircle, BarChart3, Star, Clock, Target, Trophy,
  Activity, Sparkles, MoreHorizontal, ChevronRight
} from 'lucide-react';
import { User, InterviewSession } from '../types';
import { supabase } from '../lib/supabase';
import { 
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, 
  ResponsiveContainer, Tooltip, AreaChart, Area, XAxis, YAxis, CartesianGrid 
} from 'recharts';
import { useTheme } from '../contexts/ThemeContext';

interface DashboardProps {
  user: User;
}

export const Dashboard: React.FC<DashboardProps> = ({ user }) => {
  const navigate = useNavigate();
  const [history, setHistory] = useState<InterviewSession[]>([]);
  const [loading, setLoading] = useState(true);
  const { theme } = useTheme();

  // Fetch history (Hybrid: DB + Local)
  useEffect(() => {
    const fetchHistory = async () => {
      if (!user.id) return;

      let allSessions: InterviewSession[] = [];

      // 1. Fetch LocalStorage (Demo & Fallback)
      if (user.id === '1') {
         // Demo User
         const local = JSON.parse(localStorage.getItem('demo_interviews') || '[]');
         allSessions = [...local];
      } else {
         // Real User - Try Local Fallback first
         const localFallback = JSON.parse(localStorage.getItem(`local_interviews_${user.id}`) || '[]');
         allSessions = [...localFallback];

         // Then Try Supabase
         const { data, error } = await supabase
           .from('interviews')
           .select('*')
           .eq('user_id', user.id)
           .order('date', { ascending: true });

         if (!error && data) {
           const dbIds = new Set(data.map(d => d.id));
           const uniqueLocal = localFallback.filter((l: InterviewSession) => !dbIds.has(l.id));
           allSessions = [...(data as unknown as InterviewSession[]), ...uniqueLocal];
         }
      }
      
      // Sort by Date (Oldest to Newest for Chart)
      allSessions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      
      setHistory(allSessions);
      setLoading(false);
    };

    fetchHistory();
  }, [user.id]);

  // Calculate Stats dynamically
  const stats = useMemo(() => {
    const total = history.length;
    const scores = history.map(h => h.score || 0);
    const avgScore = total > 0 
      ? Math.round(scores.reduce((acc, curr) => acc + curr, 0) / total) 
      : 0;
    const maxScore = total > 0 ? Math.max(...scores) : 0;
    
    // Radar Data (Last interview vs Average)
    const latest = history[history.length - 1];
    const score = latest?.score;
    
    // Fallback logic for radar chart data if no detailed metrics are saved in DB
    const performanceData = [
      { subject: 'Confidence', A: score !== undefined ? Math.min(score + 5, 100) : 70, fullMark: 100 },
      { subject: 'Clarity', A: score !== undefined ? score : 65, fullMark: 100 },
      { subject: 'Knowledge', A: score !== undefined ? Math.min(score + 10, 100) : 80, fullMark: 100 },
      { subject: 'Body Lang', A: score !== undefined ? Math.max(score - 5, 0) : 60, fullMark: 100 },
      { subject: 'Pace', A: score !== undefined ? Math.max(score - 2, 0) : 75, fullMark: 100 },
    ];

    // Chart Data
    const progressData = history.map((h, i) => ({
        date: new Date(h.date).toLocaleDateString(undefined, {month:'short', day:'numeric'}),
        score: h.score,
        session: i + 1,
        company: h.company,
        fullDate: new Date(h.date).toLocaleDateString()
    }));

    return { total, avgScore, maxScore, performanceData, progressData, latest };
  }, [history]);

  const recentInterviews = [...history].reverse().slice(0, 5);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[calc(100vh-100px)]">
        <Loader2 className="animate-spin text-teal-500" size={48} />
      </div>
    );
  }

  const firstName = (user.name || user.full_name || '').split(' ')[0];

  return (
    <div className="space-y-8 animate-fade-in pb-12 max-w-7xl mx-auto">
      
      {/* 1. Welcome Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gray-900 text-white shadow-2xl transition-transform hover:scale-[1.002] duration-500">
        {/* Abstract Background Effects */}
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-96 h-96 rounded-full bg-teal-500/20 blur-3xl"></div>
        <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 rounded-full bg-purple-500/20 blur-3xl"></div>
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20"></div>

        <div className="relative z-10 p-8 md:p-12 flex flex-col md:flex-row items-center justify-between gap-10">
            <div className="space-y-6 max-w-2xl text-center md:text-left">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 text-sm font-medium text-teal-300 shadow-sm backdrop-blur-md">
                    <Sparkles size={16} /> <span>AI-Powered Interview Coach</span>
                </div>
                <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight leading-tight">
                    Welcome back, <br/>
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-400 via-emerald-400 to-cyan-400">{firstName}</span>!
                </h1>
                <p className="text-lg text-gray-300 leading-relaxed max-w-lg mx-auto md:mx-0">
                    You've completed <span className="font-bold text-white">{stats.total}</span> sessions so far. 
                    Prepare for your next big opportunity with confidence.
                </p>
                <div className="flex flex-wrap justify-center md:justify-start gap-4 pt-2">
                    <button
                        onClick={() => navigate('/interview/setup')}
                        className="px-8 py-4 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-white font-bold text-lg shadow-lg shadow-teal-500/25 transition-all transform hover:-translate-y-1 flex items-center gap-2.5"
                    >
                        <PlayCircle size={22} fill="currentColor" className="text-white/20" /> 
                        Start Mock Interview
                    </button>
                    <button
                        onClick={() => navigate('/interview/history')}
                        className="px-8 py-4 rounded-xl bg-white/5 hover:bg-white/10 text-white font-semibold backdrop-blur-md border border-white/10 transition-all flex items-center gap-2 hover:border-white/20"
                    >
                        View History <ArrowRight size={18} />
                    </button>
                </div>
            </div>

            {/* Visual Stat Circle (Latest Score) */}
            {stats.latest && (
               <div className="hidden md:flex flex-col items-center justify-center bg-white/5 backdrop-blur-xl rounded-3xl p-8 border border-white/10 aspect-square w-56 shadow-2xl relative group cursor-default">
                  <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                  <span className="text-xs font-bold text-teal-300 uppercase tracking-widest mb-1">Latest Score</span>
                  <div className="relative">
                      {/* Decorative Circles */}
                      <svg className="w-32 h-32 transform -rotate-90">
                          <circle cx="64" cy="64" r="60" stroke="currentColor" strokeWidth="6" fill="transparent" className="text-gray-700/50" />
                          <circle cx="64" cy="64" r="60" stroke="currentColor" strokeWidth="6" fill="transparent" 
                            strokeDasharray={377} 
                            strokeDashoffset={377 - (377 * (stats.latest.score || 0)) / 100} 
                            className={`transition-all duration-1000 ease-out ${
                                (stats.latest.score || 0) >= 80 ? 'text-teal-400' : 
                                (stats.latest.score || 0) >= 60 ? 'text-yellow-400' : 'text-red-400'
                            }`} 
                            strokeLinecap="round"
                          />
                      </svg>
                      <span className="absolute inset-0 flex items-center justify-center text-5xl font-black text-white">
                        {stats.latest.score}
                      </span>
                  </div>
                  <div className="flex items-center gap-1.5 mt-4 text-xs font-medium text-gray-400 bg-black/20 px-3 py-1 rounded-full">
                    <Calendar size={12} /> {new Date(stats.latest.date).toLocaleDateString()}
                  </div>
               </div>
            )}
        </div>
      </section>

      {/* 2. Stats Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Avg Score */}
        <div className="group bg-cream-50 dark:bg-gray-800/50 rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-taupe/30 dark:border-gray-700 hover:border-teal-400/30 hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition-all duration-300 relative overflow-hidden">
            <div className="absolute -right-6 -top-6 p-4 rounded-full bg-teal-50/50 dark:bg-teal-900/20 group-hover:scale-110 transition-transform duration-500">
                <Activity size={64} className="text-teal-500/10 dark:text-teal-400/10" />
            </div>
            <div className="relative z-10">
                <div className="flex items-center gap-2 mb-3">
                   <div className="p-2 bg-teal-50 dark:bg-teal-900/30 rounded-lg text-teal-600 dark:text-teal-400"><TrendingUp size={20} /></div>
                   <p className="text-sm font-bold text-secondary/70 dark:text-gray-400 uppercase tracking-wide">Average Score</p>
                </div>
                <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold text-secondary dark:text-gray-100 tracking-tight">{stats.avgScore}</span>
                    <span className="text-sm font-medium text-secondary/50 dark:text-gray-500">/ 100</span>
                </div>
                <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-900/30 px-2.5 py-1 rounded-md">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500"></span> Consistent
                </div>
            </div>
        </div>

        {/* Total Sessions */}
        <div className="group bg-cream-50 dark:bg-gray-800/50 rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-taupe/30 dark:border-gray-700 hover:border-blue-400/30 hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition-all duration-300 relative overflow-hidden">
            <div className="absolute -right-6 -top-6 p-4 rounded-full bg-blue-50/50 dark:bg-blue-900/20 group-hover:scale-110 transition-transform duration-500">
                <Clock size={64} className="text-blue-500/10 dark:text-blue-400/10" />
            </div>
            <div className="relative z-10">
                <div className="flex items-center gap-2 mb-3">
                   <div className="p-2 bg-blue-50 dark:bg-blue-900/30 rounded-lg text-blue-600 dark:text-blue-400"><Zap size={20} /></div>
                   <p className="text-sm font-bold text-secondary/70 dark:text-gray-400 uppercase tracking-wide">Total Sessions</p>
                </div>
                <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold text-secondary dark:text-gray-100 tracking-tight">{stats.total}</span>
                    <span className="text-sm font-medium text-secondary/50 dark:text-gray-500">completed</span>
                </div>
                <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/30 px-2.5 py-1 rounded-md">
                    Last: {history.length > 0 ? new Date(history[history.length-1].date).toLocaleDateString(undefined, {month:'short', day:'numeric'}) : 'N/A'}
                </div>
            </div>
        </div>

        {/* Personal Best */}
        <div className="group bg-cream-50 dark:bg-gray-800/50 rounded-2xl p-6 shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-taupe/30 dark:border-gray-700 hover:border-yellow-400/30 hover:shadow-[0_8px_30px_rgba(0,0,0,0.04)] transition-all duration-300 relative overflow-hidden">
             <div className="absolute -right-6 -top-6 p-4 rounded-full bg-yellow-50/50 dark:bg-yellow-900/20 group-hover:scale-110 transition-transform duration-500">
                <Trophy size={64} className="text-yellow-500/10 dark:text-yellow-400/10" />
            </div>
            <div className="relative z-10">
                <div className="flex items-center gap-2 mb-3">
                   <div className="p-2 bg-yellow-50 dark:bg-yellow-900/30 rounded-lg text-yellow-600 dark:text-yellow-400"><Award size={20} /></div>
                   <p className="text-sm font-bold text-secondary/70 dark:text-gray-400 uppercase tracking-wide">Personal Best</p>
                </div>
                <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold text-secondary dark:text-gray-100 tracking-tight">{stats.maxScore}</span>
                    <span className="text-sm font-medium text-secondary/50 dark:text-gray-500">/ 100</span>
                </div>
                <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-yellow-700 dark:text-yellow-300 bg-yellow-50 dark:bg-yellow-900/30 px-2.5 py-1 rounded-md">
                    <Star size={10} fill="currentColor" /> Top Performance
                </div>
            </div>
        </div>
      </section>

      {/* 3. Charts Section */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Progress Graph */}
        <div className="lg:col-span-2 bg-cream-50 dark:bg-gray-800/50 p-8 rounded-3xl shadow-[0_2px_15px_rgba(0,0,0,0.03)] border border-taupe/30 dark:border-gray-700 flex flex-col transition-colors">
            <div className="flex justify-between items-center mb-8">
                <div>
                   <h3 className="text-xl font-bold text-secondary dark:text-gray-100 flex items-center gap-2">
                     <BarChart3 className="text-teal-500" size={20} />
                     Performance Trend
                   </h3>
                   <p className="text-secondary/60 dark:text-gray-400 text-sm mt-1">Your scoring history over time</p>
                </div>
                <div className="flex gap-2">
                   <button className="px-3 py-1 text-xs font-semibold bg-cream-200 dark:bg-gray-700 text-secondary dark:text-gray-200 rounded-md hover:bg-taupe/20 transition">Recent</button>
                   <button className="px-3 py-1 text-xs font-semibold bg-cream-50 dark:bg-gray-800 border border-taupe/30 dark:border-gray-600 text-secondary/70 dark:text-gray-400 rounded-md hover:border-taupe/50 transition">All Time</button>
                </div>
            </div>
            
            <div className="h-[320px] w-full">
                {stats.progressData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={stats.progressData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                          <defs>
                            <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#14b8a6" stopOpacity={0.2}/>
                              <stop offset="95%" stopColor="#14b8a6" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'dark' ? "#4b5563" : "#d6d3d1"} strokeOpacity={0.4} />
                          <XAxis 
                            dataKey="date" 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{fontSize: 12, fill: theme === 'dark' ? '#9ca3af' : '#5e5240', fontWeight: 500}} 
                            dy={10}
                          />
                          <YAxis 
                            axisLine={false} 
                            tickLine={false} 
                            tick={{fontSize: 12, fill: theme === 'dark' ? '#9ca3af' : '#5e5240', fontWeight: 500}} 
                            domain={[0, 100]}
                            dx={-10}
                          />
                          <Tooltip 
                              contentStyle={{ 
                                backgroundColor: theme === 'dark' ? '#1e293b' : '#fcfcf9', 
                                borderRadius: '12px', 
                                border: theme === 'dark' ? '1px solid #334155' : '1px solid #d6d3d1', 
                                boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
                                color: theme === 'dark' ? '#f3f4f6' : '#5e5240'
                              }}
                              itemStyle={{ color: '#0d9488', fontWeight: 700 }}
                              labelStyle={{ color: theme === 'dark' ? '#9ca3af' : '#8a7d70', marginBottom: '0.25rem', fontSize: '0.75rem' }}
                              cursor={{ stroke: '#2dd4bf', strokeWidth: 2, strokeDasharray: '4 4' }}
                          />
                          <Area 
                            type="monotone" 
                            dataKey="score" 
                            stroke="#14b8a6" 
                            strokeWidth={3} 
                            fillOpacity={1} 
                            fill="url(#colorScore)" 
                            activeDot={{ r: 6, strokeWidth: 3, stroke: theme === 'dark' ? '#0f172a' : '#fcfcf9', fill: '#0d9488' }}
                            animationDuration={2000}
                            animationEasing="ease-in-out"
                          />
                      </AreaChart>
                  </ResponsiveContainer>
                ) : (
                   <div className="flex flex-col items-center justify-center h-full text-taupe dark:text-gray-500 bg-cream-100/50 dark:bg-gray-800/30 rounded-2xl border border-dashed border-taupe/30 dark:border-gray-700">
                     <BarChart3 size={48} className="mb-4 opacity-30" />
                     <p className="font-medium">Not enough data to visualize trends yet.</p>
                     <button onClick={() => navigate('/interview/setup')} className="mt-4 text-teal-600 dark:text-teal-400 text-sm font-bold hover:underline">Start your first session</button>
                   </div>
                )}
            </div>
        </div>

        {/* Skills Radar */}
        <div className="lg:col-span-1 bg-cream-50 dark:bg-gray-800/50 p-8 rounded-3xl shadow-[0_2px_15px_rgba(0,0,0,0.03)] border border-taupe/30 dark:border-gray-700 flex flex-col transition-colors">
          <div className="mb-4">
            <h3 className="text-xl font-bold text-secondary dark:text-gray-100 flex items-center gap-2">
                <Target className="text-purple-500" size={20} />
                Skill Breakdown
            </h3>
            <p className="text-secondary/60 dark:text-gray-400 text-sm mt-1">Analysis of your latest session</p>
          </div>
          
          <div className="flex-1 min-h-[250px] relative flex items-center justify-center">
            {history.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={stats.performanceData}>
                    <PolarGrid stroke={theme === 'dark' ? "#4b5563" : "#d6d3d1"} strokeOpacity={0.5} />
                    <PolarAngleAxis 
                      dataKey="subject" 
                      tick={{ fill: theme === 'dark' ? '#9ca3af' : '#5e5240', fontSize: 11, fontWeight: 700 }} 
                    />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                    <Radar
                      name="Current"
                      dataKey="A"
                      stroke="#8b5cf6"
                      strokeWidth={3}
                      fill="#8b5cf6"
                      fillOpacity={0.25}
                      isAnimationActive={true}
                      animationDuration={1500}
                      animationEasing="ease-out"
                    />
                    <Tooltip 
                      contentStyle={{ 
                        borderRadius: '8px', 
                        border: theme === 'dark' ? '1px solid #334155' : '1px solid #d6d3d1', 
                        boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)', 
                        backgroundColor: theme === 'dark' ? '#1e293b' : '#fcfcf9', 
                        color: theme === 'dark' ? '#f3f4f6' : '#5e5240' 
                      }}
                      itemStyle={{ color: '#7c3aed', fontWeight: 700 }}
                    />
                </RadarChart>
                </ResponsiveContainer>
            ) : (
                <div className="text-center text-taupe dark:text-gray-500">
                    <Target size={40} className="mx-auto mb-2 opacity-30" />
                    <p className="text-sm">Complete an interview to see skills</p>
                </div>
            )}
          </div>
          
          <div className="mt-4 pt-4 border-t border-taupe/10 dark:border-gray-700">
             <div className="flex justify-between items-center text-sm">
                <span className="text-secondary/60 dark:text-gray-400">Focus Area:</span>
                <span className="font-bold text-purple-600 dark:text-purple-400">Voice Clarity</span>
             </div>
          </div>
        </div>
      </section>

      {/* 4. Recent Activity List */}
      <section className="bg-cream-50 dark:bg-gray-800/50 rounded-3xl shadow-[0_2px_15px_rgba(0,0,0,0.03)] border border-taupe/30 dark:border-gray-700 overflow-hidden transition-colors">
          <div className="px-8 py-6 border-b border-taupe/10 dark:border-gray-700 flex justify-between items-center bg-cream-100/50 dark:bg-gray-800/50">
             <div>
               <h3 className="text-lg font-bold text-secondary dark:text-gray-100">Recent Activity</h3>
             </div>
             <button onClick={() => navigate('/interview/history')} className="text-sm text-teal-600 dark:text-teal-400 font-bold hover:bg-teal-50 dark:hover:bg-teal-900/30 px-4 py-2 rounded-lg transition">View All</button>
          </div>
          
          {recentInterviews.length > 0 ? (
            <div className="divide-y divide-taupe/10 dark:divide-gray-700">
              {recentInterviews.map((interview) => (
                <div 
                  key={interview.id} 
                  className="p-6 hover:bg-cream-100 dark:hover:bg-gray-700/50 transition-all cursor-pointer group flex flex-col md:flex-row md:items-center justify-between gap-4" 
                  onClick={() => navigate(`/interview/results/${interview.id}`)}
                >
                   <div className="flex items-center gap-5">
                      <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50 dark:from-teal-900/30 dark:to-emerald-900/30 border border-teal-100 dark:border-teal-800 flex items-center justify-center text-teal-600 dark:text-teal-400 shadow-sm group-hover:scale-110 transition-transform duration-300">
                         <Award size={20} />
                      </div>
                      <div>
                        <h4 className="font-bold text-secondary dark:text-gray-100 text-lg group-hover:text-teal-700 dark:group-hover:text-teal-300 transition-colors">{interview.job_title}</h4>
                        <div className="flex items-center gap-3 text-sm text-secondary/60 dark:text-gray-400 mt-1">
                           <span className="flex items-center gap-1 font-medium text-secondary/80 dark:text-gray-300"><Target size={14} /> {interview.company}</span>
                           <span className="text-taupe dark:text-gray-600">•</span>
                           <span className="flex items-center gap-1"><Calendar size={14} /> {new Date(interview.date).toLocaleDateString()}</span>
                        </div>
                      </div>
                   </div>
                   
                   <div className="flex items-center gap-8">
                      <div className="text-right">
                         <span className="block text-xs text-taupe dark:text-gray-500 font-bold uppercase tracking-wider mb-1">Score</span>
                         <span className={`px-3 py-1 rounded-full text-sm font-bold ${
                            (interview.score || 0) >= 80 ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300' : 
                            (interview.score || 0) >= 60 ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300' : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                         }`}>
                           {interview.score} / 100
                         </span>
                      </div>
                      <div className="hidden md:block text-taupe dark:text-gray-500 group-hover:text-teal-500 dark:group-hover:text-teal-400 transition-colors">
                        <ChevronRight size={20} />
                      </div>
                   </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-16 text-center text-secondary/60 dark:text-gray-400 flex flex-col items-center">
              <div className="bg-cream-100 dark:bg-gray-800 p-6 rounded-full mb-4 border border-taupe/10 dark:border-gray-700">
                 <PlayCircle size={32} className="text-teal-500" />
              </div>
              <p className="text-xl font-bold text-secondary dark:text-gray-200 mb-2">Ready for your first interview?</p>
              <p className="text-sm max-w-xs mx-auto mb-6">Start a new session to get AI-powered feedback and see your progress here.</p>
              <button 
                  onClick={() => navigate('/interview/setup')}
                  className="px-6 py-3 bg-teal-600 text-white rounded-xl font-bold hover:bg-teal-700 transition shadow-lg shadow-teal-500/20"
              >
                  Start Now
              </button>
            </div>
          )}
      </section>
    </div>
  );
};
