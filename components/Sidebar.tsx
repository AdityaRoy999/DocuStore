import React, { useState } from 'react';
import { FileText, Clock, Trash2, HardDrive, LogOut, Plus, Sparkles } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { useStorageUsage } from '../hooks/useStorageUsage';
import { motion, AnimatePresence } from 'framer-motion';

interface SidebarProps {
  onUploadClick: () => void;
  onDashboardClick: () => void;
  isOpen?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ onUploadClick, onDashboardClick, isOpen = true }) => {
  const { usedBytes } = useStorageUsage();
  const totalLimitBytes = 10 * 1024 * 1024 * 1024; // 10 GB
  const percentage = Math.min((usedBytes / totalLimitBytes) * 100, 100);
  const [isDragOver, setIsDragOver] = useState(false);
  const navigate = useNavigate();

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.error("Error signing out", error);
    }
  };

  // Drag Out Logic
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const fileId = e.dataTransfer.getData("fileId");
    
    if (!fileId) return;

    try {
       // Get file info before moving
       const { data: fileData, error: fetchError } = await supabase
         .from('files')
         .select('parent_id, file_size')
         .eq('id', fileId)
         .single();
       
       if (fetchError) throw fetchError;
       
       const originalParentId = fileData?.parent_id;
       
       // Don't move if already in root
       if (originalParentId === 'root') {
         navigate('/');
         return;
       }
       
       // Move file to root
       const { error } = await supabase
           .from('files')
           .update({ parent_id: 'root' })
           .eq('id', fileId);

       if (error) throw error;
       
       // Recalculate original folder size
       if (originalParentId && originalParentId !== 'root') {
         const { data: children } = await supabase
           .from('files')
           .select('file_size')
           .eq('parent_id', originalParentId)
           .eq('is_trash', false);
         
         const newSize = children?.reduce((sum, child) => sum + (Number(child.file_size) || 0), 0) || 0;
         await supabase.from('files').update({ file_size: newSize }).eq('id', originalParentId);
       }
       
       // Navigate to root and refresh
       onDashboardClick();
       navigate('/');
       
    } catch (err) {
        console.error("Failed to move file to root", err);
    }
  };

  const navItems = [
    { to: '/', icon: FileText, label: 'My Files', end: true, onClick: onDashboardClick },
    { to: '/recent', icon: Clock, label: 'Recent' },
    { to: '/trash', icon: Trash2, label: 'Trash' },
  ];

  return (
    <div className="glass-subtle h-full flex flex-col w-64 relative overflow-hidden">
      {/* Animated Background Gradient */}
      <div className="absolute inset-0 gradient-mesh opacity-30 pointer-events-none" />
      
      {/* Logo */}
      <div className="h-16 flex items-center px-6 border-b border-border/50 relative z-10">
        <motion.div 
          whileHover={{ rotate: 15, scale: 1.15 }}
          whileTap={{ scale: 0.95 }}
          className="w-10 h-10 gradient-primary rounded-xl flex items-center justify-center mr-3 shadow-lg glow cursor-pointer"
        >
          <Sparkles className="text-white" size={22} />
        </motion.div>
        <span className="text-foreground font-bold text-xl tracking-tight">DocuStore</span>
      </div>

      {/* Upload Button */}
      <div className="p-4 relative z-10">
        <motion.button 
          whileHover={{ scale: 1.03, y: -2 }}
          whileTap={{ scale: 0.97 }}
          onClick={onUploadClick}
          className="w-full gradient-primary text-white font-semibold py-3.5 rounded-xl transition-all shadow-lg hover:shadow-xl hover:shadow-primary/30 flex items-center justify-center gap-2 relative overflow-hidden group"
        >
          <div className="absolute inset-0 bg-white/20 opacity-0 group-hover:opacity-100 transition-opacity" />
          <Plus size={20} className="relative z-10" />
          <span className="relative z-10">New Upload</span>
        </motion.button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 space-y-1 mt-2 relative z-10">
        {navItems.map((item, index) => (
          <motion.div 
            key={item.to}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.1 }}
            onDragOver={item.to === '/' ? handleDragOver : undefined}
            onDragLeave={item.to === '/' ? handleDragLeave : undefined}
            onDrop={item.to === '/' ? handleDrop : undefined}
          >
            <NavLink 
              to={item.to} 
              end={item.end}
              onClick={item.onClick}
              className={({ isActive }) => `
                flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 group relative overflow-hidden
                ${isActive 
                  ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25 glow' 
                  : 'text-muted-foreground hover:bg-muted/80 hover:text-foreground'
                }
                ${isDragOver && item.to === '/' ? 'ring-2 ring-primary bg-primary/10' : ''}
              `}
            >
              {/* Hover Glow Effect */}
              <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              
              <motion.div
                whileHover={{ rotate: 10 }}
                className="relative z-10"
              >
                <item.icon size={20} />
              </motion.div>
              <span className="relative z-10 font-medium">{item.label}</span>
              
              {isDragOver && item.to === '/' && (
                <motion.span 
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="absolute right-4 text-xs text-primary font-medium"
                >
                  Drop here
                </motion.span>
              )}
            </NavLink>
          </motion.div>
        ))}
      </nav>

      {/* Storage Indicator */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="mx-4 mb-4 p-4 glass rounded-xl border border-border/50 relative z-10"
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-foreground">
            <HardDrive size={16} />
            <span className="text-sm font-semibold">Storage</span>
          </div>
          <span className="text-xs text-muted-foreground font-medium">
            {percentage.toFixed(0)}%
          </span>
        </div>
        <div className="w-full bg-muted/50 h-2 rounded-full overflow-hidden">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: `${percentage}%` }}
            transition={{ duration: 1.5, ease: "easeOut", delay: 0.5 }}
            className={`h-full rounded-full ${
              percentage > 80 ? 'bg-destructive' : 'gradient-primary'
            }`}
          />
        </div>
        <div className="flex justify-between mt-2 text-xs text-muted-foreground">
          <span>{formatBytes(usedBytes)} used</span>
          <span>10 GB</span>
        </div>
      </motion.div>

      {/* Logout Button */}
      <div className="p-4 border-t border-border/50 relative z-10">
        <motion.button 
          whileHover={{ x: -5 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleSignOut}
          className="flex items-center gap-3 text-muted-foreground hover:text-destructive transition-colors w-full group px-2 py-2 rounded-lg hover:bg-destructive/10"
        >
          <LogOut size={18} className="transition-transform" />
          <span className="font-medium">Sign Out</span>
        </motion.button>
      </div>
    </div>
  );
};