import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../supabaseClient';
import { DocMetadata } from '../types';
import { FileText, Trash2, Folder, FolderPlus, ChevronLeft, RotateCcw, File } from 'lucide-react';
import { CreateFolderModal, ConfirmModal } from './Modals';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from './ui/button';

interface DashboardProps {
  onFileSelect: (file: DocMetadata) => void;
  onFolderChange: (folderId: string | null) => void;
  folderId: string | null;
  searchQuery?: string;
  filter: 'all' | 'recent' | 'trash';
}

export const Dashboard: React.FC<DashboardProps> = ({ onFileSelect, onFolderChange, folderId, filter, searchQuery = '' }) => {
  const [files, setFiles] = useState<DocMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modal States
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ isOpen: boolean, fileId: string | null, isPermanent: boolean }>({ 
    isOpen: false, fileId: null, isPermanent: false 
  });

  // Use useCallback to prevent stale closures
  const fetchFiles = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      let query = supabase
        .from('files')
        .select('*')
        .eq('user_id', user.id);

      if (filter === 'trash') {
        query = query.eq('is_trash', true).order('created_at', { ascending: false });
      } else if (filter === 'recent') {
        query = query.eq('is_trash', false).order('created_at', { ascending: false }).limit(20);
      } else {
        if (searchQuery) {
          query = query.eq('is_trash', false).ilike('filename', `%${searchQuery}%`);
        } else {
          query = query
            .eq('is_trash', false)
            .eq('parent_id', folderId || 'root')
            .order('created_at', { ascending: false });
        }
      }

      const { data, error } = await query;
      if (error) throw error;

      if (data) {
        const mapped: DocMetadata[] = data.map((item: any) => ({
          id: item.id,
          filename: item.filename,
          uploadedAt: item.created_at,
          userId: item.user_id,
          fileSize: item.file_size,
          originalPdfUrl: item.download_url,
          thumbnailUrl: '',
          fastPreviewUrl: '',
          status: 'ready',
          parentId: item.parent_id,
          isTrash: item.is_trash,
          type: item.type === 'folder' ? 'folder' : 'application/pdf'
        }));
        setFiles(mapped);
      }
    } catch (err) {
      console.error('fetchFiles error:', err);
    } finally {
      setLoading(false);
    }
  }, [filter, folderId, searchQuery]);

  useEffect(() => {
    fetchFiles();
    
    // Realtime subscription
    const channel = supabase
      .channel(`dashboard-files-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'files' }, () => {
        // Delay to allow DB to settle
        setTimeout(fetchFiles, 100);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchFiles]);

  const handleFolderClick = (id: string) => {
    onFolderChange(id);
  };

  const handleBackUp = async () => {
    if (!folderId) return;
    const { data } = await supabase.from('files').select('parent_id').eq('id', folderId).single();
    if (data && data.parent_id !== 'root') {
      onFolderChange(data.parent_id);
    } else {
      onFolderChange(null);
    }
  };

  const handleCreateFolder = async (name: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from('files').insert([{
      user_id: user.id,
      filename: name,
      file_size: 0,
      type: 'folder',
      parent_id: folderId || 'root',
      is_trash: false
    }]);
  };
  
  const moveToTrash = async (fileId: string) => {
    setFiles(prev => prev.filter(f => f.id !== fileId));
    await supabase.from('files').update({ is_trash: true }).eq('id', fileId);
  };

  const restoreFromTrash = async (fileId: string) => {
    setFiles(prev => prev.filter(f => f.id !== fileId));
    await supabase.from('files').update({ is_trash: false }).eq('id', fileId);
  };

  const confirmPermanentDelete = async () => {
    const { fileId, isPermanent } = deleteConfirm;
    if (!fileId) return;

    if (isPermanent) {
       setFiles(prev => prev.filter(f => f.id !== fileId));
       await supabase.from('files').delete().eq('id', fileId);
    } else {
       moveToTrash(fileId);
    }
    setDeleteConfirm({ isOpen: false, fileId: null, isPermanent: false });
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const handleDragStart = (e: React.DragEvent, fileId: string) => {
    e.dataTransfer.setData("fileId", fileId);
  };
  
  const handleDragOver = (e: React.DragEvent) => { 
    e.preventDefault(); 
  };
  
  const recalculateFolderSize = async (folderId: string): Promise<number> => {
    const { data: children } = await supabase
      .from('files')
      .select('file_size')
      .eq('parent_id', folderId)
      .eq('is_trash', false);
    
    if (!children) return 0;
    return children.reduce((sum, child) => sum + (Number(child.file_size) || 0), 0);
  };

  const handleDrop = async (e: React.DragEvent, targetFolderId: string) => {
     e.preventDefault();
     const fileId = e.dataTransfer.getData("fileId");
     if (!fileId || fileId === targetFolderId) return;
     
     const draggedFile = files.find(f => f.id === fileId);
     if (!draggedFile) return;
     
     const originalParentId = draggedFile.parentId;
     const draggedFileSize = Number(draggedFile.fileSize) || 0;
     
     // Optimistic UI update - immediately update folder sizes in the UI
     setFiles(prev => {
       return prev
         .filter(f => f.id !== fileId) // Remove dragged file from current view
         .map(f => {
           // Increase target folder size
           if (f.id === targetFolderId) {
             return { ...f, fileSize: (Number(f.fileSize) || 0) + draggedFileSize };
           }
           // Decrease original folder size
           if (f.id === originalParentId) {
             return { ...f, fileSize: Math.max(0, (Number(f.fileSize) || 0) - draggedFileSize) };
           }
           return f;
         });
     });
     
     try {
         // Update file's parent_id
         await supabase.from('files').update({ parent_id: targetFolderId }).eq('id', fileId);
         
         // Recalculate and persist accurate folder sizes
         const newTargetSize = await recalculateFolderSize(targetFolderId);
         await supabase.from('files').update({ file_size: newTargetSize }).eq('id', targetFolderId);
         
         if (originalParentId && originalParentId !== 'root') {
           const newOriginalSize = await recalculateFolderSize(originalParentId);
           await supabase.from('files').update({ file_size: newOriginalSize }).eq('id', originalParentId);
         }
         
         // Sync UI with actual database state
         fetchFiles();
     } catch (err) { 
       console.error('Drop error:', err);
       // Rollback on error
       fetchFiles(); 
     }
  };

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.03 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1 }
  };

  const getTitle = () => {
    if (searchQuery) return `Search: "${searchQuery}"`;
    if (filter === 'recent') return 'Recent Files';
    if (filter === 'trash') return 'Trash';
    if (folderId) return 'Folder';
    return 'My Files';
  };

  if (loading && files.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <>
    <div className="flex-1 overflow-y-auto p-6 md:p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          {filter === 'all' && folderId && !searchQuery && (
            <Button 
              variant="ghost" 
              size="icon"
              onClick={handleBackUp} 
              className="h-10 w-10 rounded-xl hover:bg-muted"
            >
              <ChevronLeft size={20} />
            </Button>
          )}
          <div>
            <h2 className="text-2xl md:text-3xl font-bold text-foreground">
              {getTitle()}
            </h2>
            <p className="text-sm text-muted-foreground mt-1">
              {files.length} {files.length === 1 ? 'item' : 'items'}
            </p>
          </div>
        </div>
        
        {!searchQuery && filter === 'all' && (
          <Button 
            onClick={() => setIsFolderModalOpen(true)} 
            className="gradient-primary text-white gap-2 shadow-lg hover:shadow-xl transition-shadow"
          >
            <FolderPlus size={18} />
            <span className="hidden sm:inline">New Folder</span>
          </Button>
        )}
      </div>
      
      {/* File Grid */}
      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="show"
        key={`${filter}-${folderId}-${searchQuery}`}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4"
      >
        <AnimatePresence mode="popLayout">
        {files.map((file) => (
          <motion.div 
            key={file.id}
            variants={itemVariants}
            exit={{ opacity: 0 }}
            layout
            onClick={() => file.type === 'folder' ? handleFolderClick(file.id) : onFileSelect(file)}
            draggable={true}
            onDragStart={(e) => handleDragStart(e as unknown as React.DragEvent, file.id)}
            onDragOver={file.type === 'folder' ? handleDragOver : undefined}
            onDrop={file.type === 'folder' ? (e) => handleDrop(e as unknown as React.DragEvent, file.id) : undefined}
            className="group cursor-pointer"
          >
            <div 
              className={`
                glass p-4 rounded-2xl transition-all duration-200
                hover:shadow-xl hover:shadow-primary/10
                hover:border-primary/30 hover:-translate-y-1
                ${file.type === 'folder' ? 'hover:bg-amber-500/5' : 'hover:bg-primary/5'}
              `}
            >
              {/* Icon */}
              <div className="flex items-start justify-between mb-4">
                <div 
                  className={`w-12 h-12 rounded-xl flex items-center justify-center transition-transform hover:scale-105 ${
                    file.type === 'folder' 
                      ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-500/30' 
                      : 'bg-gradient-to-br from-red-400 to-pink-500 text-white shadow-lg shadow-red-500/30'
                  }`}
                >
                  {file.type === 'folder' ? <Folder size={22} /> : <FileText size={22} />}
                </div>
                
                {/* Actions */}
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteConfirm({ isOpen: true, fileId: file.id, isPermanent: filter === 'trash' });
                    }}
                    className="p-2 rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors"
                  >
                    <Trash2 size={14} />
                  </button>
                  
                  {filter === 'trash' && (
                    <button 
                      onClick={(e) => { e.stopPropagation(); restoreFromTrash(file.id); }}
                      className="p-2 rounded-lg bg-green-500/10 text-green-500 hover:bg-green-500/20 transition-colors"
                    >
                      <RotateCcw size={14} />
                    </button>
                  )}
                </div>
              </div>
              
              {/* File Info */}
              <div>
                <h3 className="font-semibold text-foreground truncate mb-1 group-hover:text-primary transition-colors" title={file.filename}>
                  {file.filename}
                </h3>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{new Date(file.uploadedAt).toLocaleDateString()}</span>
                  <span className="font-medium">{formatSize(file.fileSize)}</span>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
        </AnimatePresence>
      </motion.div>

      {/* Empty State */}
      {files.length === 0 && !loading && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center py-20"
        >
          <div className="w-24 h-24 rounded-3xl bg-muted/50 flex items-center justify-center mb-6">
            <File size={40} className="text-muted-foreground" />
          </div>
          <h3 className="text-xl font-semibold text-foreground mb-2">
            {searchQuery ? 'No results found' : 'No files yet'}
          </h3>
          <p className="text-muted-foreground text-center max-w-sm">
            {searchQuery 
              ? 'Try a different search term' 
              : 'Upload your first document or create a folder to get started'}
          </p>
        </motion.div>
      )}
    </div>
    
    <CreateFolderModal 
        isOpen={isFolderModalOpen} 
        onClose={() => setIsFolderModalOpen(false)} 
        onCreate={handleCreateFolder} 
    />
    
    <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm(prev => ({ ...prev, isOpen: false }))}
        onConfirm={confirmPermanentDelete}
        title={deleteConfirm.isPermanent ? "Delete Permanently?" : "Move to Trash?"}
        message={deleteConfirm.isPermanent ? "This action cannot be undone." : "You can restore this file later from the Trash."}
        confirmText={deleteConfirm.isPermanent ? "Delete" : "Trash"}
        isDestructive={true}
    />
    </>
  );
};