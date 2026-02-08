
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Search, Filter, ArrowRight, Loader2, Zap, X, SlidersHorizontal, RotateCcw } from 'lucide-react';
import { InterviewSession } from '../types';
import { supabase } from '../lib/supabase';

export const InterviewHistory: React.FC = () => {
  const navigate = useNavigate();
  const [interviews, setInterviews] = useState<InterviewSession[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filter States
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filterDifficulty, setFilterDifficulty] = useState('All');
  const [minScore, setMinScore] = useState(0);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    const fetchHistory = async () => {
      // Get current user from local session (synced with auth)
      const sessionUser = JSON.parse(localStorage.getItem('current_session') || '{}');
      if (!sessionUser.id) return;

      let allSessions: InterviewSession[] = [];

      // 1. Fetch LocalStorage (Demo & Fallback)
      if (sessionUser.id === '1') {
         const local = JSON.parse(localStorage.getItem('demo_interviews') || '[]');
         allSessions = [...local];
      } else {
         const localFallback = JSON.parse(localStorage.getItem(`local_interviews_${sessionUser.id}`) || '[]');
         
         const { data, error } = await supabase
           .from('interviews')
           .select('*')
           .eq('user_id', sessionUser.id)
           .order('date', { ascending: false });

         if (!error && data) {
           const dbIds = new Set(data.map(d => d.id));
           const uniqueLocal = localFallback.filter((l: InterviewSession) => !dbIds.has(l.id));
           allSessions = [...(data as unknown as InterviewSession[]), ...uniqueLocal];
         } else {
           allSessions = [...localFallback];
         }
      }

      // Sort
      allSessions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      setInterviews(allSessions);
      setLoading(false);
    };

    fetchHistory();
  }, []);

  const filteredInterviews = interviews.filter(interview => {
    // 1. Search Term
    const matchesSearch = interview.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          interview.job_title.toLowerCase().includes(searchTerm.toLowerCase());
    
    // 2. Difficulty
    const matchesDifficulty = filterDifficulty === 'All' || interview.difficulty === filterDifficulty;
    
    // 3. Score
    const score = interview.score || 0;
    const matchesScore = score >= minScore;
    
    // 4. Date Range
    let matchesDate = true;
    if (startDate) {
        matchesDate = matchesDate && new Date(interview.date) >= new Date(startDate);
    }
    if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999); // End of the selected day
        matchesDate = matchesDate && new Date(interview.date) <= end;
    }

    return matchesSearch && matchesDifficulty && matchesScore && matchesDate;
  });

  const resetFilters = () => {
    setSearchTerm('');
    setFilterDifficulty('All');
    setMinScore(0);
    setStartDate('');
    setEndDate('');
  };

  if (loading) {
    return <div className="flex h-96 items-center justify-center"><Loader2 className="animate-spin text-teal-500" size={32} /></div>;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Interview History</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Track your progress and review past feedback.</p>
        </div>
        <div className="flex items-center gap-2">
           <div className="relative">
             <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
             <input 
               type="text" 
               placeholder="Search company or role..." 
               className="pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-teal-500 outline-none w-full md:w-64 placeholder-gray-400 dark:placeholder-gray-500 transition-colors"
               value={searchTerm}
               onChange={(e) => setSearchTerm(e.target.value)}
             />
           </div>
           <button 
             onClick={() => setShowFilters(!showFilters)}
             className={`p-2 border rounded-lg transition-colors flex items-center gap-2 ${showFilters ? 'bg-teal-50 border-teal-500 text-teal-700 dark:bg-teal-900/30 dark:border-teal-400 dark:text-teal-300' : 'border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-400'}`}
             title="Toggle Filters"
           >
             {showFilters ? <X size={20} /> : <SlidersHorizontal size={20} />}
             <span className="hidden md:inline font-medium">Filters</span>
           </button>
        </div>
      </div>

      {/* FILTER PANEL */}
      {showFilters && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-200 dark:border-gray-700 animate-fade-in grid grid-cols-1 md:grid-cols-4 gap-6 items-end">
           
           {/* Date Range */}
           <div className="md:col-span-1 space-y-2">
              <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Date Range</label>
              <div className="flex flex-col gap-2">
                <input 
                  type="date" 
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-teal-500 outline-none"
                />
                <input 
                  type="date" 
                  value={endDate}
                  min={startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-teal-500 outline-none"
                />
              </div>
           </div>

           {/* Difficulty */}
           <div className="space-y-2">
              <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Difficulty</label>
              <select 
                 value={filterDifficulty}
                 onChange={(e) => setFilterDifficulty(e.target.value)}
                 className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-teal-500 outline-none"
              >
                 <option value="All">All Levels</option>
                 <option value="Easy">Easy</option>
                 <option value="Medium">Medium</option>
                 <option value="Hard">Hard</option>
              </select>
           </div>

           {/* Score Slider */}
           <div className="space-y-4">
              <div className="flex justify-between items-center">
                 <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Min Score</label>
                 <span className="text-sm font-bold text-teal-600 dark:text-teal-400">{minScore}</span>
              </div>
              <input 
                type="range" 
                min="0" 
                max="100" 
                value={minScore} 
                onChange={(e) => setMinScore(Number(e.target.value))}
                className="w-full h-2 bg-gray-200 dark:bg-gray-600 rounded-lg appearance-none cursor-pointer accent-teal-500"
              />
              <div className="flex justify-between text-xs text-gray-400">
                 <span>0</span>
                 <span>100</span>
              </div>
           </div>

           {/* Reset */}
           <div className="pb-1">
              <button 
                onClick={resetFilters}
                className="w-full py-2.5 px-4 text-sm font-bold text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors flex items-center justify-center gap-2"
              >
                <RotateCcw size={16} /> Reset Filters
              </button>
           </div>
        </div>
      )}

      {filteredInterviews.length > 0 ? (
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 overflow-hidden transition-colors">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 text-xs uppercase text-gray-500 dark:text-gray-400 font-semibold tracking-wider transition-colors">
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Role & Company</th>
                  <th className="px-6 py-4">Difficulty</th>
                  <th className="px-6 py-4">Score</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {filteredInterviews.map((interview) => (
                  <tr 
                    key={interview.id} 
                    className="hover:bg-teal-50/30 dark:hover:bg-teal-900/10 transition cursor-pointer group"
                    onClick={() => navigate(`/interview/results/${interview.id}`)}
                  >
                    <td className="px-6 py-4 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <Calendar size={16} />
                        {new Date(interview.date).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-gray-900 dark:text-white">{interview.job_title}</div>
                      <div className="text-sm text-gray-500 dark:text-gray-400">{interview.company}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                        interview.difficulty === 'Hard' ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-900' :
                        interview.difficulty === 'Medium' ? 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-900' :
                        'bg-green-50 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-900'
                      }`}>
                        {interview.difficulty}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {interview.score !== undefined ? (
                         <div className="flex items-center gap-2">
                           <div className="w-16 h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                             <div 
                               className={`h-full rounded-full ${
                                 interview.score >= 80 ? 'bg-teal-500' : 
                                 interview.score >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                               }`} 
                               style={{ width: `${interview.score}%` }}
                             />
                           </div>
                           <span className="font-bold text-gray-700 dark:text-gray-300">{interview.score}</span>
                         </div>
                      ) : (
                        <span className="text-gray-400 italic">Pending</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button className="text-teal-600 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-200 p-2 rounded-full hover:bg-teal-100 dark:hover:bg-teal-900/50 transition">
                        <ArrowRight size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="text-center py-20 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 border-dashed transition-colors">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gray-50 dark:bg-gray-800 mb-4">
            <Zap className="text-gray-300 dark:text-gray-600" size={32} />
          </div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">No interviews found</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-6">
            {interviews.length > 0 
              ? "No sessions match your filters. Try adjusting them."
              : "You haven't completed any interviews yet."}
          </p>
          <div className="flex justify-center gap-4">
            {interviews.length > 0 && (
               <button 
                  onClick={resetFilters}
                  className="px-6 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition"
                >
                  Clear Filters
                </button>
            )}
            <button 
              onClick={() => navigate('/interview/setup')}
              className="px-6 py-2.5 bg-teal-500 text-white rounded-lg font-bold hover:bg-teal-600 transition"
            >
              Start New Interview
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
