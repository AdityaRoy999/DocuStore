import React, { useCallback, useState } from 'react';
import { Upload, X, AlertCircle, FileText, CheckCircle2 } from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { supabase } from '../supabaseClient';
import { pdfjs } from 'react-pdf';
import { motion, AnimatePresence } from 'framer-motion';

// Make sure worker is ready
if (!pdfjs.GlobalWorkerOptions.workerSrc) {
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString();
}

interface UploadModalProps {
  onClose: () => void;
  currentFolderId?: string | null;
}

export const UploadModal: React.FC<UploadModalProps> = ({ onClose, currentFolderId }) => {
  const [uploading, setUploading] = useState(false);
  const [uploadComplete, setUploadComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      setError("Only PDF files are supported.");
      return;
    }

    setUploading(true);
    setError(null);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setError("You must be logged in.");
        return;
      }

      // 1. Upload to Supabase Storage
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // 2. Get Public URL
      const { data: { publicUrl } } = supabase.storage
        .from('documents')
        .getPublicUrl(filePath);

      // 3. Insert into DB
      const { error: dbError } = await supabase
        .from('files')
        .insert([
          {
            user_id: user.id,
            filename: file.name,
            file_size: file.size,
            type: file.type,
            parent_id: currentFolderId || 'root',
            is_trash: false,
            storage_path: filePath,
            download_url: publicUrl,
          }
        ]);

      if (dbError) throw dbError;

      setUploading(false);
      setUploadComplete(true);
      setTimeout(() => {
        onClose();
      }, 1000);

    } catch (e: any) {
      console.error(e);
      setError(e.message || "Upload failed.");
      setUploading(false);
    }
  }, [onClose, currentFolderId]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ 
    onDrop, 
    accept: {'application/pdf': ['.pdf']},
    multiple: false
  } as any);

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
        onClick={onClose}
      >
        <motion.div 
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{ type: "spring", duration: 0.5 }}
          onClick={(e) => e.stopPropagation()}
          className="glass rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-white/20"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-border/50">
            <div className="flex items-center gap-3">
              <motion.div 
                className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/30"
              >
                <Upload size={20} className="text-white" />
              </motion.div>
              <h3 className="font-bold text-lg text-foreground">Upload Document</h3>
            </div>
            <motion.button 
              whileHover={{ scale: 1.1, rotate: 90 }}
              whileTap={{ scale: 0.9 }}
              onClick={onClose} 
              className="p-2 hover:bg-muted rounded-xl transition-colors text-muted-foreground hover:text-foreground"
            >
              <X size={20} />
            </motion.button>
          </div>
          
          <div className="p-6">
            {/* Error */}
            <AnimatePresence>
              {error && (
                <motion.div 
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="mb-4 bg-destructive/10 text-destructive p-4 rounded-xl text-sm flex items-center gap-3"
                >
                  <AlertCircle size={18} />
                  <span>{error}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Upload Complete */}
            {uploadComplete ? (
              <motion.div 
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="text-center py-10"
              >
                <motion.div 
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", delay: 0.1 }}
                  className="w-20 h-20 bg-gradient-to-br from-green-400 to-emerald-500 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-green-500/30"
                >
                  <CheckCircle2 size={40} className="text-white" />
                </motion.div>
                <h4 className="text-xl font-bold text-foreground">Upload Complete!</h4>
                <p className="text-muted-foreground mt-1">Your file has been uploaded successfully.</p>
              </motion.div>
            ) : !uploading ? (
              <motion.div 
                {...getRootProps()} 
                whileHover={{ scale: 1.02 }}
                className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all duration-300 ${
                  isDragActive 
                    ? 'border-primary bg-primary/10 shadow-lg shadow-primary/20' 
                    : 'border-border hover:border-primary/50 hover:bg-muted/30'
                }`}
              >
                <input {...getInputProps()} />
                <motion.div 
                  animate={isDragActive ? { scale: 1.1, y: -5 } : { scale: 1, y: 0 }}
                  className="w-16 h-16 gradient-primary rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-lg"
                >
                  <FileText size={28} className="text-white" />
                </motion.div>
                <p className="text-foreground font-semibold mb-2 text-lg">
                  {isDragActive ? 'Drop your file here' : 'Click to upload or drag and drop'}
                </p>
                <p className="text-muted-foreground text-sm">PDF files only (max 10MB)</p>
              </motion.div>
            ) : (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-center py-10"
              >
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                  className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full mx-auto mb-5"
                />
                <h4 className="text-xl font-bold text-foreground">Uploading...</h4>
                <p className="text-muted-foreground mt-1">Please wait while we process your file.</p>
              </motion.div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};