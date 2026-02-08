import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Menu, X, Home, History, Settings, LogOut, Video, Moon, Sun } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

interface LayoutProps {
  children: React.ReactNode;
  user?: any; // Simplified for demo
}

export const Layout: React.FC<LayoutProps> = ({ children, user }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  const isAuthPage = location.pathname.startsWith('/auth') || location.pathname === '/';
  const isInterviewPage = location.pathname.startsWith('/interview/record');

  if (isInterviewPage) {
    return <>{children}</>;
  }

  const navLinks = [
    { name: 'Dashboard', path: '/dashboard', icon: Home },
    { name: 'History', path: '/interview/history', icon: History },
    { name: 'Settings', path: '/settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col font-sans text-slate-800 dark:text-gray-200 transition-colors duration-300">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <Link to="/" className="flex items-center gap-2">
                <Video className="h-8 w-8 text-teal-500" />
                <span className="text-xl font-bold bg-gradient-to-r from-teal-500 to-teal-700 bg-clip-text text-transparent">
                  InterviewCoach.ai
                </span>
              </Link>
            </div>

            {/* Desktop Nav */}
            <div className="hidden md:flex items-center space-x-8">
              {/* Theme Toggle */}
              <button 
                onClick={toggleTheme} 
                className="p-2 text-gray-500 dark:text-gray-400 hover:text-teal-600 dark:hover:text-teal-400 transition"
                title="Toggle Theme"
              >
                {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
              </button>

              {!user ? (
                <>
                  <Link to="/#features" className="text-gray-600 dark:text-gray-300 hover:text-teal-600 dark:hover:text-teal-400 transition">Features</Link>
                  <Link to="/pricing" className="text-gray-600 dark:text-gray-300 hover:text-teal-600 dark:hover:text-teal-400 transition">Pricing</Link>
                  <Link to="/auth/signin" className="text-gray-600 dark:text-gray-300 hover:text-teal-600 dark:hover:text-teal-400 font-medium">Sign In</Link>
                  <button 
                    onClick={() => navigate('/auth/signup')}
                    className="bg-teal-500 text-white px-5 py-2 rounded-full font-medium hover:bg-teal-600 transition shadow-sm hover:shadow-md"
                  >
                    Get Started
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-4">
                  <span className="text-sm font-medium text-gray-700 dark:text-gray-200">Hi, {user.name.split(' ')[0]} 👋</span>
                  <div className="h-8 w-8 rounded-full bg-teal-100 dark:bg-teal-900/50 flex items-center justify-center text-teal-700 dark:text-teal-300 font-bold border border-teal-200 dark:border-teal-800">
                    {user.name[0]}
                  </div>
                </div>
              )}
            </div>

            {/* Mobile menu button */}
            <div className="md:hidden flex items-center gap-4">
               <button 
                onClick={toggleTheme} 
                className="p-2 text-gray-500 dark:text-gray-400"
              >
                {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
              </button>
              <button 
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 p-2"
              >
                {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <div className="md:hidden bg-white dark:bg-slate-900 border-b border-gray-100 dark:border-gray-800 shadow-lg absolute w-full transition-colors">
            <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
              {!user ? (
                <>
                  <Link to="/#features" className="block px-3 py-2 text-gray-600 dark:text-gray-300 font-medium">Features</Link>
                  <Link to="/pricing" className="block px-3 py-2 text-gray-600 dark:text-gray-300 font-medium">Pricing</Link>
                  <Link to="/auth/signin" className="block px-3 py-2 text-teal-600 dark:text-teal-400 font-bold">Sign In</Link>
                </>
              ) : (
                navLinks.map((link) => (
                  <Link 
                    key={link.name} 
                    to={link.path}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3 py-3 text-gray-700 dark:text-gray-200 hover:bg-teal-50 dark:hover:bg-slate-800 rounded-md transition-colors"
                  >
                    <link.icon size={18} />
                    {link.name}
                  </Link>
                ))
              )}
            </div>
          </div>
        )}
      </nav>

      {/* Main Layout Body */}
      <div className="flex flex-1 max-w-7xl mx-auto w-full transition-colors">
        {user && !isAuthPage && (
          <aside className="hidden lg:flex w-64 flex-col bg-white dark:bg-slate-900 border-r border-gray-200 dark:border-gray-800 pt-8 pb-4 sticky top-16 h-[calc(100vh-4rem)] transition-colors">
            <nav className="flex-1 space-y-2 px-4">
              {navLinks.map((link) => {
                const isActive = location.pathname === link.path;
                return (
                  <Link
                    key={link.name}
                    to={link.path}
                    className={`flex items-center gap-3 px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200 ${
                      isActive 
                        ? 'bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 shadow-sm' 
                        : 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800 hover:text-teal-600 dark:hover:text-teal-300'
                    }`}
                  >
                    <link.icon size={20} className={isActive ? 'text-teal-600 dark:text-teal-300' : 'text-gray-400 dark:text-gray-500'} />
                    {link.name}
                  </Link>
                );
              })}
            </nav>
            <div className="p-4 border-t border-gray-100 dark:border-gray-800">
               <button onClick={() => navigate('/')} className="flex items-center gap-3 text-error dark:text-red-400 px-4 py-2 text-sm font-medium hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg w-full transition">
                 <LogOut size={20} />
                 Logout
               </button>
            </div>
          </aside>
        )}
        
        <main className={`flex-1 ${!isAuthPage && user ? 'p-4 lg:p-8' : ''} bg-[#fcfcf9] dark:bg-slate-950 transition-colors`}>
          {children}
        </main>
      </div>
      
      {!user && !isAuthPage && (
         <footer className="bg-white dark:bg-slate-900 border-t border-gray-200 dark:border-gray-800 py-12 transition-colors">
           <div className="max-w-7xl mx-auto px-4 text-center text-gray-500 dark:text-gray-400">
             <p>&copy; 2024 InterviewCoach.ai. All rights reserved.</p>
           </div>
         </footer>
      )}
    </div>
  );
};
