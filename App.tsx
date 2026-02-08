

import React, { useState, useEffect } from 'react';
import { HashRouter as Router, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { InterviewRecorder } from './pages/InterviewRecorder';
import { InterviewResults } from './pages/InterviewResults';
import { InterviewHistory } from './pages/InterviewHistory';
import { User, MOCK_USER } from './types';
import { ArrowRight, Loader2, AlertCircle, Mail, Lock, User as UserIcon, Eye, EyeOff, CheckCircle, Briefcase, Building2, Sparkles, Settings, Search, Landmark, Building } from 'lucide-react';
import { supabase } from './lib/supabase';
import { getRealTimeSuggestions } from './services/geminiService';
import { ThemeProvider } from './contexts/ThemeContext';

// --- UTILS ---

const validatePassword = (password: string): string | null => {
  if (password.length < 6) return "Password must be at least 6 characters.";
  return null;
};

const calculateStrength = (pass: string) => {
  let score = 0;
  if (!pass) return 0;
  if (pass.length >= 6) score++;
  if (pass.length >= 8) score++;
  if (/[0-9]/.test(pass)) score++;
  if (/[^A-Za-z0-9]/.test(pass) || /[A-Z]/.test(pass)) score++;
  return Math.min(score, 4);
};

// --- CONSTANTS ---

// PRIVATE / IT SECTOR
const PRIVATE_COMPANIES = [
  // Tech Giants
  "Google", "Microsoft", "Amazon", "Apple", "Meta", "Netflix", "Tesla", "NVIDIA",
  "Adobe", "Salesforce", "Oracle", "IBM", "Intel", "Cisco", "Uber", "Airbnb", 
  "Spotify", "LinkedIn", "Stripe", "PayPal", "Square", "Twitter/X", "TikTok", 
  "Snapchat", "Pinterest", "Dropbox", "Slack", "Atlassian", "Zoom", "Shopify",
  
  // Finance & Consulting
  "Goldman Sachs", "JP Morgan Chase", "Morgan Stanley", "Bank of America", 
  "McKinsey & Company", "Boston Consulting Group", "Bain & Company", 
  "Deloitte", "PwC", "EY", "KPMG", "Accenture", "Infosys", "TCS",

  // Corporate & Retail
  "Walmart", "Costco", "Target", "Starbucks", "Nike", "Adidas", 
  "Coca-Cola", "PepsiCo", "Nestle", "Disney", "Sony", "Samsung", 
  "Pfizer", "Johnson & Johnson", "Shell", "ExxonMobil"
].sort();

const PRIVATE_ROLES = [
  "Software Engineer", "Frontend Developer", "Backend Developer", "Full Stack Developer",
  "DevOps Engineer", "Data Scientist", "Product Manager", "Project Manager",
  "UI/UX Designer", "Business Analyst", "Marketing Manager", "Sales Representative",
  "Account Executive", "HR Manager", "Recruiter", "Financial Analyst",
  "Investment Banker", "Consultant", "Strategy Manager", "Operations Manager",
  "Customer Success Manager", "Solution Architect", "Scrum Master"
].sort();

// GOVERNMENT / PUBLIC SECTOR
const GOVT_AGENCIES = [
  // Federal (USA examples, adaptable)
  "NASA", "FBI", "CIA", "NSA", "Department of Defense", "Department of State",
  "Department of Education", "Department of Energy", "Department of Justice",
  "IRS", "Social Security Administration", "US Postal Service", "EPA", "CDC",
  "Federal Reserve", "US Army", "US Navy", "US Air Force",
  
  // International / General
  "United Nations", "World Health Organization", "European Commission",
  "National Health Service (NHS)", "Local City Council", "State Government",
  "Public School District", "Police Department", "Fire Department"
].sort();

const GOVT_ROLES = [
  "Civil Servant", "Policy Analyst", "Foreign Service Officer", "Intelligence Analyst",
  "Administrative Officer", "Public Affairs Specialist", "Program Analyst",
  "Contract Specialist", "Budget Analyst", "Human Resources Specialist",
  "IT Specialist (Gov)", "Cybersecurity Specialist", "Law Enforcement Officer",
  "Public Health Advisor", "Social Worker", "Teacher", "Urban Planner",
  "Environmental Protection Specialist", "Grant Manager", "Postal Worker",
  "Immigration Officer", "Research Scientist", "Legislative Assistant"
].sort();

// --- COMPONENTS ---

interface AutocompleteProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  options: string[];
  placeholder: string;
  icon: React.ElementType;
  onFetch?: (query: string) => Promise<string[]>;
}

const AutocompleteInput: React.FC<AutocompleteProps> = ({ label, value, onChange, options, placeholder, icon: Icon, onFetch }) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const [filteredOptions, setFilteredOptions] = useState<string[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    // 1. Filter local options immediately
    const localFiltered = options.filter(opt => 
      opt.toLowerCase().includes(value.toLowerCase()) && 
      opt.toLowerCase() !== value.toLowerCase()
    );
    setFilteredOptions(localFiltered);

    // 2. Async search if provided
    if (onFetch && value.length >= 2) {
      setIsSearching(true);
      const timer = setTimeout(async () => {
        try {
          const fetched = await onFetch(value);
          // Merge local and fetched suggestions (deduplicated)
          const merged = Array.from(new Set([...localFiltered, ...fetched]));
          setFilteredOptions(merged);
        } catch (error) {
          console.error("Failed to fetch suggestions", error);
        } finally {
          setIsSearching(false);
        }
      }, 600); // 600ms debounce
      return () => clearTimeout(timer);
    } else {
      setIsSearching(false);
    }
  }, [value, options, onFetch]);

  return (
    <div className="relative group">
      <label className="block text-sm font-bold text-gray-300 mb-2 uppercase tracking-wide">{label}</label>
      <div className="relative">
        <Icon className="absolute left-3 top-3.5 text-gray-400 group-focus-within:text-teal-400 transition-colors" size={20} />
        <input 
          type="text" 
          className="w-full pl-10 pr-10 py-3 border border-gray-600 bg-gray-700 text-white rounded-xl focus:ring-2 focus:ring-teal-500 focus:border-transparent outline-none transition shadow-sm font-medium placeholder-gray-400" 
          placeholder={placeholder}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setShowDropdown(true);
          }}
          onFocus={() => setShowDropdown(true)}
          onBlur={() => {
            // Delay hiding to allow click event on dropdown item
            setTimeout(() => setShowDropdown(false), 200);
          }}
        />
        {isSearching && (
          <div className="absolute right-3 top-3.5">
            <Loader2 className="animate-spin text-teal-400" size={18} />
          </div>
        )}
      </div>
      
      {/* Dropdown */}
      {showDropdown && (filteredOptions.length > 0 || (value.length === 0)) && (
        <div className="absolute z-50 w-full mt-1 bg-gray-700 border border-gray-600 rounded-xl shadow-xl max-h-60 overflow-y-auto custom-scrollbar">
          {(value.length === 0 ? options : filteredOptions).map((opt) => (
            <div 
              key={opt}
              className="px-4 py-3 hover:bg-gray-600 cursor-pointer text-gray-200 font-medium transition-colors flex items-center justify-between border-b border-gray-600 last:border-0"
              onMouseDown={(e) => {
                // Use onMouseDown to prevent blur from firing before click is registered
                e.preventDefault(); 
                onChange(opt);
                setShowDropdown(false);
              }}
            >
              {opt}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// --- AUTH PAGES ---

const LandingPage = () => {
  const navigate = useNavigate();

  const scrollToFeatures = (e: React.MouseEvent) => {
    e.preventDefault();
    const element = document.getElementById('features');
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <header className="bg-white dark:bg-slate-900 border-b border-gray-100 dark:border-gray-800 sticky top-0 z-50 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex justify-between items-center">
          <span className="text-xl font-bold text-teal-600 flex items-center gap-2">
            <span className="text-2xl">⚡</span> InterviewCoach.ai
          </span>
          <div className="hidden md:flex gap-6 items-center">
            <a href="#features" onClick={scrollToFeatures} className="text-gray-500 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white cursor-pointer transition-colors">Features</a>
            <button onClick={() => navigate('/auth/signin')} className="text-gray-900 dark:text-white font-medium hover:text-teal-600 transition-colors">Log In</button>
            <button onClick={() => navigate('/auth/signup')} className="bg-gray-900 dark:bg-teal-600 text-white px-5 py-2 rounded-full font-medium hover:bg-gray-800 dark:hover:bg-teal-500 transition-colors">Get Started</button>
          </div>
        </div>
      </header>

      <main className="flex-1 bg-white dark:bg-slate-950 transition-colors">
        <section className="pt-20 pb-32 px-4 bg-[#fcfcf9] dark:bg-slate-950 text-center transition-colors">
          <h1 className="text-5xl md:text-6xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-6">
            Master Interviews with <span className="text-teal-500">AI Confidence</span>
          </h1>
          <p className="text-xl text-gray-500 dark:text-gray-400 max-w-2xl mx-auto mb-10">
            Get real-time speech analysis, body language feedback, and personalized questions using Gemini 3 models.
          </p>
          <div className="flex justify-center gap-4">
            <button onClick={() => navigate('/auth/signup')} className="bg-teal-500 text-white px-8 py-4 rounded-full font-bold text-lg shadow-lg shadow-teal-500/30 hover:shadow-xl hover:-translate-y-1 transition-all flex items-center gap-2">
              Start Free Trial <ArrowRight size={20} />
            </button>
          </div>
        </section>

        <section id="features" className="py-20 bg-white dark:bg-slate-900 transition-colors">
          <div className="max-w-7xl mx-auto px-4">
             <div className="grid md:grid-cols-3 gap-8">
               {[
                 { title: "Speech Analysis", desc: "Track WPM, filler words, and clarity.", icon: "🎤" },
                 { title: "Body Language", desc: "AI monitors eye contact and posture.", icon: "👁️" },
                 { title: "Smart Questions", desc: "Generated by Gemini based on your role.", icon: "🧠" }
               ].map((f, i) => (
                 <div key={i} className="p-8 rounded-2xl bg-gray-50 dark:bg-gray-800 hover:bg-white dark:hover:bg-gray-700 border border-gray-100 dark:border-gray-700 hover:shadow-xl transition-all duration-300">
                   <div className="text-4xl mb-4">{f.icon}</div>
                   <h3 className="text-xl font-bold mb-2 text-gray-900 dark:text-white">{f.title}</h3>
                   <p className="text-gray-500 dark:text-gray-400">{f.desc}</p>
                 </div>
               ))}
             </div>
          </div>
        </section>
      </main>
    </div>
  );
};

// SIGN UP: Name, Email, Password
const SignUp = ({ onLogin }: { onLogin: (user: User) => void }) => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Derived state for password strength
  const strength = calculateStrength(formData.password);

  const getStrengthColor = (s: number) => {
    if (s <= 1) return "bg-red-500";
    if (s === 2) return "bg-yellow-500";
    if (s === 3) return "bg-teal-400";
    return "bg-green-500";
  };

  const getStrengthLabel = (s: number) => {
    if (s <= 1) return "Weak";
    if (s === 2) return "Moderate";
    if (s === 3) return "Strong";
    return "Very Strong";
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const pwdError = validatePassword(formData.password);
    if (pwdError) {
      setError(pwdError);
      return;
    }

    setLoading(true);

    try {
      // 1. Register with Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
      });

      if (authError) throw authError;

      // Check if email confirmation is required (session will be null)
      if (authData.user && !authData.session) {
        setSuccess("Account created! Please check your email to confirm your account before logging in.");
        setLoading(false);
        return;
      }

      if (authData.user) {
        // 2. Create Profile
        const { error: profileError } = await supabase
          .from('profiles')
          .insert([
            {
              id: authData.user.id,
              email: formData.email,
              full_name: formData.name,
              plan: 'free',
              trials_remaining: 3
            }
          ]);

        if (profileError) {
          console.error("Profile creation failed", profileError);
        }

        const user: User = {
          id: authData.user.id,
          name: formData.name,
          email: formData.email,
          plan: 'free',
          trialsRemaining: 3
        };

        onLogin(user);
        navigate('/dashboard');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Registration failed. Account might already exist.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gray-900 relative">
      <div className="bg-gray-800 p-8 rounded-2xl shadow-xl w-full max-w-md border border-gray-700">
        <button onClick={() => navigate('/')} className="mb-6 text-gray-400 hover:text-white flex items-center gap-1 text-sm transition"><ArrowRight className="rotate-180" size={14} /> Back to Home</button>
        
        <div className="text-center mb-6">
          <h2 className="text-3xl font-bold mb-2 text-white">Create Account</h2>
          <p className="text-gray-400">Join thousands of candidates mastering their interviews.</p>
        </div>
        
        {error && (
          <div className="mb-4 p-3 bg-red-900/30 border border-red-800 text-red-400 text-sm rounded-lg flex items-start gap-2">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 bg-green-900/30 border border-green-800 text-green-400 text-sm rounded-lg flex items-start gap-2">
            <CheckCircle size={16} className="mt-0.5 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form className="space-y-4" onSubmit={handleRegister}>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Full Name</label>
            <div className="relative">
              <UserIcon className="absolute left-3 top-3.5 text-gray-500" size={18} />
              <input 
                required 
                type="text" 
                placeholder="John Doe" 
                className="w-full pl-10 pr-4 py-3 rounded-lg border border-gray-600 bg-gray-700 text-white placeholder-gray-400 focus:ring-2 focus:ring-teal-500 focus:border-transparent outline-none transition" 
                onChange={e => setFormData({...formData, name: e.target.value})}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3.5 text-gray-500" size={18} />
              <input 
                required 
                type="email" 
                placeholder="you@example.com" 
                className="w-full pl-10 pr-4 py-3 rounded-lg border border-gray-600 bg-gray-700 text-white placeholder-gray-400 focus:ring-2 focus:ring-teal-500 focus:border-transparent outline-none transition" 
                onChange={e => setFormData({...formData, email: e.target.value})}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-3.5 text-gray-500" size={18} />
              <input 
                required 
                type={showPassword ? "text" : "password"}
                placeholder="••••••••" 
                className="w-full pl-10 pr-10 py-3 rounded-lg border border-gray-600 bg-gray-700 text-white placeholder-gray-400 focus:ring-2 focus:ring-teal-500 focus:border-transparent outline-none transition" 
                onChange={e => setFormData({...formData, password: e.target.value})}
              />
              <button 
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3.5 text-gray-400 hover:text-white"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {/* Password Strength Meter */}
            {formData.password && (
              <div className="mt-2 animate-fade-in">
                <div className="flex gap-1 h-1.5 mb-1">
                  {[1, 2, 3, 4].map((level) => (
                    <div
                      key={level}
                      className={`h-full flex-1 rounded-full transition-colors duration-300 ${
                        strength >= level ? getStrengthColor(strength) : 'bg-gray-700'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex justify-end">
                  <span className={`text-xs font-medium ${
                      strength <= 1 ? 'text-red-400' : 
                      strength === 2 ? 'text-yellow-400' : 
                      strength === 3 ? 'text-teal-400' : 'text-green-400'
                  }`}>
                    {getStrengthLabel(strength)}
                  </span>
                </div>
              </div>
            )}
          </div>
          
          <button 
            disabled={loading}
            className="w-full bg-teal-500 text-white py-3 rounded-lg font-bold hover:bg-teal-400 transition flex items-center justify-center gap-2 mt-2"
          >
            {loading ? <Loader2 className="animate-spin" /> : "Sign Up"}
          </button>
        </form>
        
        <div className="mt-6 text-center text-sm">
          <span className="text-gray-400">Already have an account? </span>
          <button onClick={() => navigate('/auth/signin')} className="text-teal-400 font-bold hover:underline">Log in</button>
        </div>
      </div>
    </div>
  );
};

// SIGN IN: Email, Password
const SignIn = ({ onLogin }: { onLogin: (user: User) => void }) => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      });

      if (authError) throw authError;
      if (!authData.user) throw new Error("User not found.");

      // Fetch Profile for Name
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authData.user.id)
        .single();
      
      const user: User = {
        id: authData.user.id,
        name: profile?.full_name || 'User',
        email: authData.user.email || '',
        plan: profile?.plan || 'free',
        trialsRemaining: profile?.trials_remaining || 0
      };

      onLogin(user);
      navigate('/dashboard');

    } catch (err: any) {
      console.error(err);
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = () => {
    // Reset demo data on login to ensure session/score starts from 0
    localStorage.removeItem('demo_interviews');
    localStorage.removeItem('current_session');

    onLogin(MOCK_USER);
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gray-900 relative">
      <div className="bg-gray-800 p-8 rounded-2xl shadow-xl w-full max-w-md border border-gray-700">
        <button onClick={() => navigate('/')} className="mb-6 text-gray-400 hover:text-white flex items-center gap-1 text-sm transition"><ArrowRight className="rotate-180" size={14} /> Back to Home</button>
        
        <div className="text-center mb-6">
          <h2 className="text-3xl font-bold mb-2 text-white">Welcome Back</h2>
          <p className="text-gray-400">Enter your email to access your dashboard.</p>
        </div>
        
        {error && (
          <div className="mb-4 p-3 bg-red-900/30 border border-red-800 text-red-400 text-sm rounded-lg flex items-start gap-2">
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form className="space-y-4" onSubmit={handleLogin}>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-3.5 text-gray-500" size={18} />
              <input 
                required 
                type="email" 
                placeholder="you@example.com" 
                className="w-full pl-10 pr-4 py-3 rounded-lg border border-gray-600 bg-gray-700 text-white placeholder-gray-400 focus:ring-2 focus:ring-teal-500 focus:border-transparent outline-none transition" 
                onChange={e => setFormData({...formData, email: e.target.value})}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-3.5 text-gray-500" size={18} />
              <input 
                required 
                type={showPassword ? "text" : "password"}
                placeholder="••••••••" 
                className="w-full pl-10 pr-10 py-3 rounded-lg border border-gray-600 bg-gray-700 text-white placeholder-gray-400 focus:ring-2 focus:ring-teal-500 focus:border-transparent outline-none transition" 
                onChange={e => setFormData({...formData, password: e.target.value})}
              />
              <button 
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3.5 text-gray-400 hover:text-white"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          
          <button 
            disabled={loading}
            className="w-full bg-teal-500 text-white py-3 rounded-lg font-bold hover:bg-teal-400 transition flex items-center justify-center gap-2 mt-2"
          >
            {loading ? <Loader2 className="animate-spin" /> : "Log In"}
          </button>
        </form>

        <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-600"></div>
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-2 bg-gray-800 text-gray-400">Or continue with</span>
            </div>
        </div>

        <button 
            type="button"
            onClick={handleDemoLogin}
            className="w-full bg-white text-gray-900 py-3 rounded-lg font-bold hover:bg-gray-100 transition flex items-center justify-center gap-2"
        >
            Demo User Account
        </button>
        
        <div className="mt-6 text-center text-sm">
          <span className="text-gray-400">Don't have an account? </span>
          <button onClick={() => navigate('/auth/signup')} className="text-teal-400 font-bold hover:underline">Sign up</button>
        </div>
      </div>
    </div>
  );
};

// --- APP COMPONENT ---

const SetupInterview = ({ user }: { user: User }) => {
  const navigate = useNavigate();
  const [showSectorModal, setShowSectorModal] = useState(true);
  const [sector, setSector] = useState<'IT' | 'Government' | null>(null);
  
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [difficulty, setDifficulty] = useState("Medium");

  // State to track trials locally to ensure it is up to date with localStorage changes
  const [trialsLeft, setTrialsLeft] = useState(user.trialsRemaining);

  useEffect(() => {
     // Re-sync trial count from localStorage when component mounts
     // (Because navigating back from recorder doesn't re-render App, so user prop might be stale)
     const session = JSON.parse(localStorage.getItem('current_session') || '{}');
     if (session.id === user.id && session.trialsRemaining !== undefined) {
         setTrialsLeft(session.trialsRemaining);
     }
  }, [user]);

  const isDemo = user.id === '1';
  const hasTrials = !isDemo || (trialsLeft !== undefined && trialsLeft > 0);

  const handleSectorSelect = (selected: 'IT' | 'Government') => {
    setSector(selected);
    // Set default values based on sector
    if (selected === 'IT') {
      setJobTitle("Software Engineer");
      setCompany("Google");
    } else {
      setJobTitle("Civil Servant");
      setCompany("Department of State");
    }
    setShowSectorModal(false);
  };

  const handleStart = () => {
    navigate('/interview/record/new', { 
      state: { 
        jobTitle, 
        company, 
        difficulty,
        sector 
      } 
    });
  };

  const getDifficultyStyles = (level: string) => {
    if (difficulty === level) {
       switch(level) {
         case 'Easy': return 'bg-green-900/30 border-green-500 text-green-300 ring-1 ring-green-500';
         case 'Medium': return 'bg-yellow-900/30 border-yellow-500 text-yellow-300 ring-1 ring-yellow-500';
         case 'Hard': return 'bg-red-900/30 border-red-500 text-red-300 ring-1 ring-red-500';
       }
    }
    return 'bg-gray-700 border-gray-600 text-gray-300 hover:bg-gray-600 hover:border-teal-500';
  };

  return (
    <div className="flex justify-center items-center min-h-[80vh] p-4 relative">
      
      {/* BLOCKING OVERLAY FOR DEMO LIMIT */}
      {isDemo && !hasTrials && (
        <div className="fixed inset-0 z-[100] bg-slate-900/95 backdrop-blur-md flex flex-col items-center justify-center p-6 animate-fade-in text-center">
             <div className="bg-slate-800 p-8 rounded-3xl border border-slate-700 max-w-lg w-full shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-500 to-orange-500"></div>
                <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6 text-red-500">
                    <Lock size={40} />
                </div>
                <h2 className="text-3xl font-bold text-white mb-2">Demo Limit Reached</h2>
                <p className="text-gray-400 mb-8 text-lg leading-relaxed">
                    You have used your 2 free demo interviews. <br/>
                    <span className="text-white font-medium">Create a free account</span> to continue practicing without limits.
                </p>
                <div className="space-y-3">
                    <button onClick={() => navigate('/auth/signup')} className="w-full py-3.5 bg-teal-500 hover:bg-teal-400 text-white font-bold rounded-xl transition shadow-lg shadow-teal-500/20 flex items-center justify-center gap-2">
                       Create Free Account
                    </button>
                    <button onClick={() => navigate('/auth/signin')} className="w-full py-3.5 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition">
                       Sign In
                    </button>
                </div>
             </div>
        </div>
      )}

      {/* SECTOR SELECTION MODAL */}
      {showSectorModal && hasTrials && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-gray-900/90 backdrop-blur-sm animate-fade-in">
          <div className="bg-gray-800 rounded-3xl shadow-2xl max-w-3xl w-full overflow-hidden border border-gray-700">
            <div className="p-8 text-center bg-gray-800 border-b border-gray-700">
              <h2 className="text-3xl font-extrabold text-white mb-2">Choose Your Career Path</h2>
              <p className="text-gray-400 text-lg">Select the sector you are preparing for to customize your interview experience.</p>
            </div>
            
            <div className="grid md:grid-cols-2 gap-0 divide-y md:divide-y-0 md:divide-x divide-gray-700">
              {/* Private / IT Option */}
              <button 
                onClick={() => handleSectorSelect('IT')}
                className="p-10 flex flex-col items-center gap-6 hover:bg-gray-700 transition-colors group"
              >
                <div className="h-24 w-24 rounded-full bg-teal-900/50 flex items-center justify-center text-teal-400 group-hover:scale-110 transition-transform ring-1 ring-teal-500/30">
                  <Building size={48} />
                </div>
                <div className="text-center">
                  <h3 className="text-2xl font-bold text-white mb-2">Private Sector / IT</h3>
                  <p className="text-gray-400">Tech companies, startups, finance, and corporate roles.</p>
                </div>
              </button>

              {/* Government Option */}
              <button 
                onClick={() => handleSectorSelect('Government')}
                className="p-10 flex flex-col items-center gap-6 hover:bg-gray-700 transition-colors group"
              >
                <div className="h-24 w-24 rounded-full bg-blue-900/50 flex items-center justify-center text-blue-400 group-hover:scale-110 transition-transform ring-1 ring-blue-500/30">
                  <Landmark size={48} />
                </div>
                <div className="text-center">
                  <h3 className="text-2xl font-bold text-white mb-2">Government Job</h3>
                  <p className="text-gray-400">Federal, state, civil services, and public sector agencies.</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* DEMO BADGE */}
      {isDemo && hasTrials && (
         <div className="absolute top-0 right-0 m-0 md:m-4 z-50 bg-indigo-500/10 border border-indigo-500/50 text-indigo-300 px-4 py-2 rounded-full font-bold text-sm flex items-center gap-2 backdrop-blur-md shadow-lg">
            <Sparkles size={16} className="text-indigo-400" />
            {trialsLeft} Demo {trialsLeft === 1 ? 'Trial' : 'Trials'} Left
         </div>
      )}

      <div className={`max-w-2xl w-full ${!hasTrials ? 'filter blur-sm pointer-events-none opacity-50' : ''}`}>
        <button onClick={() => navigate('/dashboard')} className="mb-6 flex items-center gap-2 text-gray-400 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors">
          <ArrowRight className="rotate-180" size={20} /> Back to Dashboard
        </button>

        <div className={`bg-gray-800 rounded-3xl shadow-xl overflow-hidden border border-gray-700 transition-opacity duration-500 ${showSectorModal ? 'opacity-0' : 'opacity-100'}`}>
          {/* Header */}
          <div className={`bg-gradient-to-r ${sector === 'Government' ? 'from-blue-900 to-blue-950' : 'from-teal-900 to-teal-950'} p-8 text-white relative overflow-hidden border-b border-white/10`}>
             <div className="relative z-10">
               <div className="flex justify-between items-start">
                  <div>
                    <h1 className="text-3xl font-bold flex items-center gap-3">
                      <Settings className="text-white/80" size={32} /> 
                      Setup {sector === 'Government' ? 'Govt' : 'Corporate'} Interview
                    </h1>
                    <p className="text-white/80 mt-2 text-lg">Customize your mock session.</p>
                  </div>
                  <button onClick={() => setShowSectorModal(true)} className="text-xs font-bold bg-black/30 hover:bg-black/50 px-3 py-1 rounded-lg backdrop-blur-sm transition border border-white/10">
                    Change Sector
                  </button>
               </div>
             </div>
             <div className="absolute top-0 right-0 w-64 h-64 bg-white rounded-full opacity-5 -mr-16 -mt-16 blur-3xl"></div>
          </div>
          
          <div className="p-8 space-y-8">
            <div className="grid md:grid-cols-2 gap-6">
              <AutocompleteInput 
                label={sector === 'Government' ? "Target Role / Civil Service Post" : "Job Title"}
                value={jobTitle}
                onChange={setJobTitle}
                options={sector === 'Government' ? GOVT_ROLES : PRIVATE_ROLES}
                placeholder={sector === 'Government' ? "e.g. Policy Analyst" : "e.g. Product Manager"}
                icon={Briefcase}
                onFetch={(query) => getRealTimeSuggestions(query, 'job')}
              />
              <AutocompleteInput 
                label={sector === 'Government' ? "Agency / Department" : "Target Company"}
                value={company}
                onChange={setCompany}
                options={sector === 'Government' ? GOVT_AGENCIES : PRIVATE_COMPANIES}
                placeholder={sector === 'Government' ? "e.g. Department of State" : "e.g. Google"}
                icon={sector === 'Government' ? Landmark : Building2}
                onFetch={(query) => getRealTimeSuggestions(query, 'company')}
              />
            </div>

            <div>
               <label className="block text-sm font-bold text-gray-300 mb-3 uppercase tracking-wide">Difficulty Level</label>
               <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {['Easy', 'Medium', 'Hard'].map((level) => (
                    <button 
                      key={level} 
                      onClick={() => setDifficulty(level)}
                      className={`p-4 rounded-xl border transition-all duration-200 text-left relative overflow-hidden group shadow-sm ${getDifficultyStyles(level)}`}
                    >
                      <div className="flex justify-between items-start mb-1">
                         <span className="font-bold text-lg">{level}</span>
                         {difficulty === level && <CheckCircle size={20} className="text-current" />}
                      </div>
                      <span className="text-xs opacity-70 font-medium">
                        {level === 'Easy' ? 'Fundamentals & Basics' : level === 'Medium' ? 'Standard Qs' : 'Advanced Scenarios'}
                      </span>
                    </button>
                  ))}
               </div>
            </div>

            <button 
              onClick={handleStart}
              className={`w-full text-white py-4 rounded-xl font-bold text-lg transition shadow-xl hover:shadow-2xl hover:-translate-y-1 flex items-center justify-center gap-3 ${sector === 'Government' ? 'bg-blue-700 hover:bg-blue-600' : 'bg-teal-600 hover:bg-teal-500'}`}
            >
              <Sparkles size={20} className="text-yellow-300" />
              Start Interview Session 
              <ArrowRight size={20} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check session on load
    const sessionUser = localStorage.getItem('current_session');
    if (sessionUser) {
      setCurrentUser(JSON.parse(sessionUser));
    }
    setIsLoading(false);
  }, []);

  const handleLogin = (user: User) => {
    setCurrentUser(user);
    localStorage.setItem('current_session', JSON.stringify(user));
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('current_session');
    supabase.auth.signOut();
  };

  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-gray-900 text-white">Loading...</div>;

  return (
    <ThemeProvider>
      <Router>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          
          {/* Auth Routes */}
          <Route path="/auth/signup" element={<SignUp onLogin={handleLogin} />} />
          <Route path="/auth/signin" element={<SignIn onLogin={handleLogin} />} />
          
          {/* Protected Routes */}
          <Route path="/dashboard" element={
            currentUser ? (
              <Layout user={currentUser}>
                <Dashboard user={currentUser} />
              </Layout>
            ) : (
              <Navigate to="/auth/signin" replace />
            )
          } />
          
          <Route path="/interview/setup" element={
            currentUser ? (
              <Layout user={currentUser}>
                <SetupInterview user={currentUser} />
              </Layout>
            ) : (
              <Navigate to="/auth/signin" replace />
            )
          } />
          
          <Route path="/interview/record/:id" element={
             currentUser ? <InterviewRecorder /> : <Navigate to="/auth/signin" replace />
          } />
          
          <Route path="/interview/results/:id" element={
             currentUser ? (
               <Layout user={currentUser}>
                  <InterviewResults />
               </Layout>
             ) : (
               <Navigate to="/auth/signin" replace />
             )
          } />

          <Route path="/interview/history" element={
             currentUser ? (
               <Layout user={currentUser}>
                  <InterviewHistory />
               </Layout>
             ) : (
               <Navigate to="/auth/signin" replace />
             )
          } />

          <Route path="/settings" element={
             currentUser ? (
               <Layout user={currentUser}>
                 <div className="p-8">
                   <h1 className="text-2xl font-bold mb-4 dark:text-white">Settings</h1>
                   <p className="text-gray-500 dark:text-gray-400 mb-6">You are currently logged in as {currentUser.name}.</p>
                   <button onClick={handleLogout} className="bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 px-4 py-2 rounded-lg font-bold">Log Out</button>
                 </div>
               </Layout>
             ) : (
               <Navigate to="/auth/signin" replace />
             )
          } />

          {/* Redirect unknown routes */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </ThemeProvider>
  );
};

export default App;
