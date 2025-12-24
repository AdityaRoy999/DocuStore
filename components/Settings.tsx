import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { motion } from 'framer-motion';
import { User as UserIcon, LogOut, Save, Mail, HardDrive } from 'lucide-react';
import { User } from '@supabase/supabase-js';
import { useNavigate } from 'react-router-dom';
import { useStorageUsage } from '../hooks/useStorageUsage';

export const Settings: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const navigate = useNavigate();
  const { usedBytes } = useStorageUsage();
  
  const totalLimitBytes = 10 * 1024 * 1024 * 1024; // 10 GB
  const percentage = Math.min((usedBytes / totalLimitBytes) * 100, 100);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUser(user);
        setFullName(user.user_metadata.full_name || '');
      }
    };
    getUser();
  }, []);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const { error } = await supabase.auth.updateUser({
        data: { full_name: fullName }
      });

      if (error) throw error;
      
      setMessage({ type: 'success', text: 'Profile updated successfully!' });
      
      // Update local user state to reflect changes immediately
      const { data: { user: updatedUser } } = await supabase.auth.getUser();
      setUser(updatedUser);
      
      setTimeout(() => setMessage(null), 3000);
    } catch (error: any) {
      console.error('Error updating profile:', error);
      setMessage({ type: 'error', text: error.message || 'Failed to update profile' });
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
      navigate('/');
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  if (!user) return null;

  return (
    <div className="flex-1 h-screen overflow-hidden flex flex-col bg-background/50 relative">
      <div className="absolute inset-0 gradient-mesh opacity-20 -z-10" />
      
      {/* Header */}
      <div className="h-16 border-b border-border/50 flex items-center justify-between px-6 backdrop-blur-md sticky top-0 z-10">
        <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-foreground to-foreground/70">
          Settings
        </h1>
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-8">
        <div className="max-w-2xl mx-auto space-y-6">
          
          {/* Profile Card */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass p-6 md:p-8 rounded-2xl border border-border/50 shadow-xl"
          >
            <div className="flex items-center gap-6 mb-8">
              <div className="relative">
                {user.user_metadata.avatar_url ? (
                  <img 
                    src={user.user_metadata.avatar_url} 
                    alt="Profile" 
                    className="w-24 h-24 rounded-2xl object-cover shadow-lg border-2 border-white/20"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg text-white">
                    <span className="text-3xl font-bold">
                      {(fullName || user.email || '?').charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}
                <div className="absolute -bottom-2 -right-2 bg-green-500 w-6 h-6 rounded-full border-4 border-card" />
              </div>
              
              <div>
                <h2 className="text-2xl font-bold text-foreground">
                  {fullName || 'User'}
                </h2>
                <p className="text-muted-foreground flex items-center gap-2 mt-1">
                  <Mail size={14} />
                  {user.email}
                </p>
                <div className="flex items-center gap-2 mt-3">
                  <span className="px-2 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium border border-primary/20">
                    Free Plan
                  </span>
                </div>
              </div>
            </div>

            {/* Storage Usage Section */}
            <div className="mb-8 p-4 bg-secondary/30 rounded-xl border border-border/50">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <HardDrive size={16} className="text-primary" />
                  <span>Storage Used</span>
                </div>
                <span className="text-xs font-semibold">{formatBytes(usedBytes)} / 10 GB</span>
              </div>
              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${percentage}%` }}
                  transition={{ duration: 1, ease: "easeOut" }}
                  className={`h-full rounded-full ${
                    percentage > 90 ? 'bg-red-500' : 'bg-gradient-to-r from-blue-500 to-indigo-600'
                  }`}
                />
              </div>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground ml-1">Full Name</label>
                <div className="relative group">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground group-focus-within:text-primary transition-colors" size={18} />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-secondary/50 border border-border rounded-xl focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                    placeholder="Enter your full name"
                  />
                </div>
              </div>

              <div className="pt-2">
                <motion.button
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  disabled={loading}
                  type="submit"
                  className="w-full gradient-primary text-white py-3 rounded-xl font-medium shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2 disabled:opacity-70"
                >
                  {loading ? (
                    <motion.div 
                      animate={{ rotate: 360 }}
                      transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
                      className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full"
                    />
                  ) : (
                    <>
                      <Save size={18} />
                      Save Changes
                    </>
                  )}
                </motion.button>
              </div>

              {message && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-3 rounded-lg text-sm flex items-center justify-center ${
                    message.type === 'success' 
                      ? 'bg-green-500/10 text-green-500 border border-green-500/20' 
                      : 'bg-red-500/10 text-red-500 border border-red-500/20'
                  }`}
                >
                  {message.text}
                </motion.div>
              )}
            </form>
          </motion.div>

          {/* Account Actions */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="glass p-1 rounded-2xl border border-border/50 shadow-lg"
          >
            <button
              onClick={handleSignOut}
              className="w-full p-4 flex items-center gap-3 text-destructive hover:bg-destructive/10 rounded-xl transition-colors group"
            >
              <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center group-hover:bg-destructive/20 transition-colors">
                <LogOut size={20} />
              </div>
              <div className="text-left">
                <div className="font-semibold">Sign Out</div>
                <div className="text-xs opacity-70">Log out of your account securely</div>
              </div>
            </button>
          </motion.div>

          {/* Footer Info */}
          <div className="text-center text-xs text-muted-foreground pt-8 pb-20">
            <p>DocuStore v1.0.0</p>
            <p className="mt-1 opacity-50">Made with ❤️ for You</p>
          </div>
        </div>
      </div>
    </div>
  );
};
