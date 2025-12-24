import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, NavLink, Link } from 'react-router-dom';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { SmartViewer } from './components/SmartViewer';
import { UploadModal } from './components/UploadModal';
import { Login } from './components/Login';
import { Settings } from './components/Settings';
import { DocMetadata } from './types';
import { supabase } from './supabaseClient';
import { Session } from '@supabase/supabase-js';
import { pdfjs } from 'react-pdf';
import { Search, Menu, Moon, Sun, Sparkles, FileText, Clock, Trash2, Plus, X, Settings as SettingsIcon } from 'lucide-react';
import { useTheme } from './contexts/ThemeContext';
import { AnimatePresence, motion } from 'framer-motion';
import 'pdfjs-dist/build/pdf.worker.min.mjs';

// Configure PDF.js worker locally
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

// Separate component to use location inside Router
function AppRoutes({ 
  searchQuery, 
  currentFolderId, 
  setCurrentFolderId, 
  setSelectedFile 
}: {
  searchQuery: string;
  currentFolderId: string | null;
  setCurrentFolderId: (id: string | null) => void;
  setSelectedFile: (file: DocMetadata | null) => void;
}) {
  const location = useLocation();
  
  return (
    <AnimatePresence mode="wait">
      <Routes location={location}>
        <Route path="/" element={
           <Dashboard 
             key="all"
             onFileSelect={setSelectedFile} 
             onFolderChange={setCurrentFolderId} 
             folderId={currentFolderId}
             searchQuery={searchQuery}
             filter="all" 
           />
        } />
        <Route path="/recent" element={
           <Dashboard 
             key="recent"
             onFileSelect={setSelectedFile} 
             onFolderChange={setCurrentFolderId}
             folderId={null}
             searchQuery={searchQuery}
             filter="recent" 
           />
        } />
        <Route path="/trash" element={
           <Dashboard 
             key="trash"
             onFileSelect={setSelectedFile} 
             onFolderChange={setCurrentFolderId}
             folderId={null}
             searchQuery={searchQuery}
             filter="trash" 
           />
        } />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </AnimatePresence>
  );
}

// Mobile Bottom Navigation with Floating Active Indicator
function MobileBottomNav({ onUploadClick, onDashboardClick }: { onUploadClick: () => void; onDashboardClick: () => void }) {
  const location = useLocation();
  
  const navItems = [
    { to: '/', icon: FileText, label: 'Files', onClick: onDashboardClick },
    { to: '/recent', icon: Clock, label: 'Recent' },
    { to: '/upload', icon: Plus, label: 'Upload', isUpload: true, onClick: onUploadClick },
    { to: '/trash', icon: Trash2, label: 'Trash' },
    { to: '/settings', icon: SettingsIcon, label: 'Settings' },
  ];

  // Find which item is active
  const getIsActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    return location.pathname === to;
  };

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 safe-area-bottom">
      <div className="mx-3 mb-3">
        <div className="h-16 bg-background/95 backdrop-blur-xl border border-border rounded-2xl shadow-lg">
          <div className="flex items-end justify-around h-full pb-2 pt-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              
              if (item.isUpload) {
                // Upload button - always styled as prominent center button
                return (
                  <button
                    key={item.to}
                    onClick={item.onClick}
                    className="flex flex-col items-center justify-end"
                  >
                    <div className="w-12 h-12 gradient-primary rounded-full flex items-center justify-center shadow-lg shadow-primary/30 -mb-1">
                      <Icon size={22} className="text-white" />
                    </div>
                  </button>
                );
              }
              
              const isActive = getIsActive(item.to);
              
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={item.onClick}
                  end={item.to === '/'}
                  className="flex flex-col items-center justify-end h-full"
                >
                  {isActive ? (
                    // Active state - floating bubble
                    <>
                      <motion.div
                        layoutId="nav-bubble"
                        className="absolute -top-5"
                        transition={{ type: "spring", stiffness: 500, damping: 30 }}
                      >
                         <motion.div 
                           initial={{ scale: 0.5 }}
                           animate={{ scale: 1 }}
                           transition={{ type: "spring", stiffness: 400, damping: 20 }}
                           className="w-11 h-11 gradient-primary rounded-full flex items-center justify-center shadow-lg shadow-primary/30"
                         >
                           <Icon size={20} className="text-white" />
                         </motion.div>
                      </motion.div>
                      <span className="text-[10px] font-semibold text-primary mt-6">
                        {item.label}
                      </span>
                    </>
                  ) : (
                    // Inactive state
                    <>
                      <div className="w-10 h-10 flex items-center justify-center">
                        <Icon size={22} className="text-muted-foreground" />
                      </div>
                      <span className="text-[10px] font-medium text-muted-foreground">
                        {item.label}
                      </span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState<DocMetadata | null>(null);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  
  // UI State
  const [searchQuery, setSearchQuery] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false); // Default closed on mobile
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  
  const { theme, toggleTheme } = useTheme();

  // Set sidebar default based on screen size
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsSidebarOpen(true);
      } else {
        setIsSidebarOpen(false);
      }
    };
    
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center">
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col items-center"
        >
          <div className="w-14 h-14 gradient-primary rounded-2xl flex items-center justify-center shadow-lg mb-4">
            <Sparkles size={28} className="text-white" />
          </div>
          <span className="text-lg font-semibold text-foreground">DocuStore</span>
        </motion.div>
      </div>
    );
  }

  if (!session) {
    return <Login />;
  }

  const user = session.user;

  const closeSidebar = () => {
    if (window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
  };

  return (
    <Router>
      <div className="flex h-screen w-screen bg-background text-foreground font-sans overflow-hidden transition-colors duration-300">
        
        {/* Mobile Sidebar Overlay */}
        <AnimatePresence>
          {isSidebarOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSidebarOpen(false)}
              className="fixed inset-0 bg-black/50 z-40 md:hidden"
            />
          )}
        </AnimatePresence>

        {/* Left Sidebar - Collapsible, Overlay on Mobile */}

           {/* Desktop Sidebar - Hidden on mobile */}
        <div className="hidden md:flex h-full shrink-0">
          <Sidebar 
            isOpen={isSidebarOpen} 
            onUploadClick={() => setIsUploadModalOpen(true)}
            onDashboardClick={() => {
              setCurrentFolderId(null);
              // reset search
              setSearchQuery('');
            }}
          />
        </div>

        {/* Main Content */}
        <div className="flex-1 flex flex-col h-full overflow-hidden relative">
          {/* Top Bar */}
          <header className={`h-14 md:h-16 border-b border-border/50 flex items-center justify-between px-4 md:px-6 shrink-0 transition-all z-20 ${isMobileSearchOpen ? 'bg-background' : 'glass-subtle'}`}>
            <div className="flex items-center gap-3 md:gap-4 flex-1">
              
              {/* Logo - Visible on mobile */}
              <div className="flex md:hidden items-center gap-2">
                 <div className="w-8 h-8 gradient-primary rounded-lg flex items-center justify-center shadow-lg">
                    <Sparkles size={16} className="text-white" />
                 </div>
                 <span className="font-bold text-lg hidden sm:block">DocuStore</span>
              </div>
                
                {/* Search Bar - Hidden on mobile, show search icon instead */}
                <motion.div 
                  animate={{ width: isSearchFocused ? '100%' : '100%' }}
                  className="relative max-w-lg w-full hidden md:block group"
                  >
                  <Search size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 transition-colors ${isSearchFocused ? 'text-primary' : 'text-muted-foreground'}`} />
                  <input
                    type="text"
                    placeholder="Search files and folders..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onFocus={() => setIsSearchFocused(true)}
                    onBlur={() => setIsSearchFocused(false)}
                    className={`w-full pl-11 pr-4 py-2.5 bg-muted/30 border rounded-xl focus:ring-2 focus:ring-primary/30 outline-none transition-all text-sm text-foreground placeholder:text-muted-foreground ${
                      isSearchFocused ? 'border-primary bg-background shadow-lg shadow-primary/10' : 'border-transparent hover:bg-muted/50'
                    }`}
                  />
                </motion.div>
             </div>

             <div className="flex items-center gap-1 md:gap-2 pl-2 md:pl-4">
               {/* Mobile Search Button */}
               <motion.button
                 whileTap={{ scale: 0.95 }}
                 onClick={() => setIsMobileSearchOpen(!isMobileSearchOpen)}
                 className="p-2 hover:bg-muted rounded-xl text-muted-foreground hover:text-foreground transition-all md:hidden"
               >
                 <Search size={20} />
               </motion.button>

               {/* Theme Toggle */}
               <motion.button
                 whileHover={{ scale: 1.05, rotate: 15 }}
                 whileTap={{ scale: 0.95 }}
                 onClick={toggleTheme}
                 className="p-2 md:p-2.5 hover:bg-muted rounded-xl text-muted-foreground hover:text-foreground transition-all"
               >
                 <motion.div
                   initial={false}
                   animate={{ rotate: theme === 'dark' ? 0 : 180 }}
                   transition={{ duration: 0.3 }}
                 >
                   {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
                 </motion.div>
               </motion.button>

               {/* User Avatar */}
               <Link to="/settings">
                 <motion.div 
                   whileHover={{ scale: 1.05 }}
                   whileTap={{ scale: 0.95 }}
                   className="flex items-center gap-2 md:gap-3 px-2 md:px-3 py-1.5 rounded-xl hover:bg-muted/50 transition-colors cursor-pointer"
                 >
                     {user.user_metadata.avatar_url ? (
                       <img src={user.user_metadata.avatar_url} alt="User" className="w-7 h-7 md:w-8 md:h-8 rounded-full border-2 border-primary/30" />
                     ) : (
                       <div className="w-7 h-7 md:w-8 md:h-8 rounded-full gradient-primary flex items-center justify-center font-bold text-xs text-white shadow-lg">
                         {user.email?.[0].toUpperCase()}
                       </div>
                     )}
                     <span className="text-sm font-medium text-foreground hidden lg:block">
                       {user.user_metadata.full_name || user.email?.split('@')[0]}
                     </span>
                 </motion.div>
               </Link>
             </div>
          </header>

          {/* Mobile Search Bar - Expandable */}
          <AnimatePresence>
            {isMobileSearchOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="md:hidden border-b border-border/50 overflow-hidden"
              >
                <div className="p-3">
                  <div className="relative">
                    <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                      autoFocus
                      type="text"
                      placeholder="Search files..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-muted/30 border border-input rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition-all text-sm text-foreground placeholder:text-muted-foreground"
                    />
                    {searchQuery && (
                      <button 
                        onClick={() => setSearchQuery('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <main className="flex-1 overflow-hidden relative bg-background transition-colors duration-300">
             <AppRoutes 
               searchQuery={searchQuery}
               currentFolderId={currentFolderId}
               setCurrentFolderId={setCurrentFolderId}
               setSelectedFile={setSelectedFile}
             />
          </main>
        </div>

        {/* Mobile Bottom Navigation */}
        <MobileBottomNav 
          onUploadClick={() => setIsUploadModalOpen(true)}
          onDashboardClick={() => setCurrentFolderId(null)}
        />

        {/* Overlays */}
        <AnimatePresence>
          {selectedFile && (
            <SmartViewer 
              file={selectedFile} 
              onClose={() => setSelectedFile(null)} 
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isUploadModalOpen && (
            <UploadModal 
              onClose={() => setIsUploadModalOpen(false)} 
              currentFolderId={currentFolderId}
            />
          )}
        </AnimatePresence>
      </div>
    </Router>
  );
}