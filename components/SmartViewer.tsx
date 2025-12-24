import React, { useState, useEffect } from 'react';
import { DocMetadata, ViewerStage } from '../types';
import { X, ZoomIn, ZoomOut, ChevronLeft, ChevronRight, Download, FileText } from 'lucide-react';
import { Document, Page, pdfjs } from 'react-pdf';
import { motion } from 'framer-motion';

// Initialize PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.js`;

interface SmartViewerProps {
  file: DocMetadata;
  onClose: () => void;
}

export const SmartViewer: React.FC<SmartViewerProps> = ({ file, onClose }) => {
  const [stage, setStage] = useState<ViewerStage>(ViewerStage.Initializing);
  const [numPages, setNumPages] = useState<number | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.0);

  // Set initial scale based on screen size
  useEffect(() => {
    if (window.innerWidth < 640) {
      setScale(0.6);
    } else if (window.innerWidth < 1024) {
      setScale(0.8);
    }
  }, []);

  useEffect(() => {
    if (file.fastPreviewUrl) {
      setStage(ViewerStage.FastPreview);
    } else {
      setStage(ViewerStage.Hydrating);
    }
  }, [file]);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setTimeout(() => {
      setStage(ViewerStage.Interactive);
    }, 100);
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col bg-black/90 backdrop-blur-xl"
    >
      {/* Mobile Header - Just close and filename */}
      <motion.div 
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="h-14 md:h-16 glass-subtle border-b border-white/10 flex items-center justify-between px-3 md:px-6 shrink-0 z-50"
      >
        <div className="flex items-center gap-2 md:gap-3 flex-1 min-w-0">
          <motion.button 
            whileHover={{ scale: 1.1, rotate: 90 }}
            whileTap={{ scale: 0.9 }}
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-xl text-white/70 hover:text-white transition-all flex-shrink-0"
          >
            <X size={22} />
          </motion.button>
          
          {/* File info - visible on all screens but truncated */}
          <div className="flex items-center gap-2 md:gap-3 min-w-0">
            <div className="hidden sm:flex w-10 h-10 rounded-xl bg-gradient-to-br from-red-400 to-pink-500 flex-shrink-0 items-center justify-center shadow-lg">
              <FileText size={20} className="text-white" />
            </div>
            <div className="min-w-0">
              <div className="text-white font-semibold truncate text-sm max-w-[150px] sm:max-w-[200px] md:max-w-md">
                {file.filename}
              </div>
              <div className="text-white/50 text-xs hidden sm:block">
                {numPages ? `${numPages} pages` : 'Loading...'}
              </div>
            </div>
          </div>
        </div>

        {/* Desktop Controls */}
        <div className="hidden md:flex items-center gap-2">
          {/* Zoom Controls */}
          <div className="flex items-center gap-1 glass rounded-xl p-1 border border-white/10">
            <motion.button 
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => setScale(s => Math.max(0.5, s - 0.2))} 
              className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-all"
            >
              <ZoomOut size={18} />
            </motion.button>
            <span className="text-sm text-white/70 w-14 text-center font-medium">{Math.round(scale * 100)}%</span>
            <motion.button 
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => setScale(s => Math.min(3, s + 0.2))} 
              className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-all"
            >
              <ZoomIn size={18} />
            </motion.button>
          </div>

          {/* Page Navigation */}
          <div className="flex items-center gap-1 glass rounded-xl p-1 border border-white/10">
            <motion.button 
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              disabled={pageNumber <= 1} 
              onClick={() => setPageNumber(p => p - 1)}
              className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            >
              <ChevronLeft size={18} />
            </motion.button>
            <span className="text-sm text-white/70 font-medium w-16 text-center">
              {pageNumber} / {numPages || '--'}
            </span>
            <motion.button 
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              disabled={!numPages || pageNumber >= numPages} 
              onClick={() => setPageNumber(p => p + 1)}
              className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            >
              <ChevronRight size={18} />
            </motion.button>
          </div>
          
          {/* Download */}
          <motion.a 
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            href={file.originalPdfUrl} 
            download 
            className="p-2.5 gradient-primary text-white rounded-xl transition-all shadow-lg hover:shadow-xl"
          >
            <Download size={18} />
          </motion.a>
        </div>

        {/* Mobile Download Button */}
        <motion.a 
          whileTap={{ scale: 0.95 }}
          href={file.originalPdfUrl} 
          download 
          className="md:hidden p-2 gradient-primary text-white rounded-xl"
        >
          <Download size={18} />
        </motion.a>
      </motion.div>

      {/* Main Viewer Area */}
      <div className="flex-1 relative overflow-hidden flex justify-center items-start">
        <div className="h-full w-full overflow-auto flex justify-center p-2 sm:p-4 md:p-8">
          
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="relative" 
            style={{ width: 'fit-content', height: 'fit-content' }}
          >
            
            {/* Layer 1: Fast Preview Image */}
            {stage !== ViewerStage.Interactive && file.fastPreviewUrl && (
              <img
                src={file.fastPreviewUrl}
                alt="Preview"
                className="block bg-white rounded-lg shadow-2xl transition-opacity duration-300"
                style={{
                  width: `${595 * scale}px`,
                  opacity: stage === ViewerStage.Interactive ? 0 : 1,
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  zIndex: 20,
                  transformOrigin: 'top center'
                }}
              />
            )}

            {/* Layer 2: Loading Spinner */}
            {stage === ViewerStage.Hydrating && !file.fastPreviewUrl && (
              <div className="flex items-center justify-center w-[300px] sm:w-[450px] md:w-[600px] h-[400px] sm:h-[600px] md:h-[800px] bg-white rounded-lg shadow-2xl">
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                  className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full"
                />
              </div>
            )}

            {/* Layer 3: Real PDF */}
            <div 
              className={`transition-opacity duration-500 ${stage === ViewerStage.Interactive ? 'opacity-100' : 'opacity-0'}`}
              style={{ position: 'relative', zIndex: 10 }}
            >
              <Document
                file={file.originalPdfUrl}
                onLoadSuccess={onDocumentLoadSuccess}
                loading={null}
                error={
                  <div className="flex flex-col items-center justify-center w-[300px] sm:w-[450px] md:w-[600px] h-[300px] sm:h-[350px] md:h-[400px] bg-white rounded-lg">
                    <FileText size={48} className="text-destructive mb-4" />
                    <p className="text-destructive font-semibold">Failed to load PDF</p>
                    <p className="text-muted-foreground text-sm mt-1">Please try again later</p>
                  </div>
                }
              >
                <Page 
                  pageNumber={pageNumber} 
                  scale={scale} 
                  renderTextLayer={false} 
                  renderAnnotationLayer={false}
                  className="shadow-2xl rounded-lg overflow-hidden"
                />
              </Document>
            </div>
          </motion.div>

        </div>
      </div>

      {/* Mobile Bottom Toolbar */}
      <motion.div 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="md:hidden h-14 glass-subtle border-t border-white/10 flex items-center justify-between px-4 shrink-0 z-50 safe-area-bottom"
      >
        {/* Zoom Controls */}
        <div className="flex items-center gap-1">
          <motion.button 
            whileTap={{ scale: 0.9 }}
            onClick={() => setScale(s => Math.max(0.4, s - 0.2))} 
            className="p-2 text-white/70 hover:text-white rounded-lg transition-all"
          >
            <ZoomOut size={20} />
          </motion.button>
          <span className="text-xs text-white/70 w-10 text-center font-medium">{Math.round(scale * 100)}%</span>
          <motion.button 
            whileTap={{ scale: 0.9 }}
            onClick={() => setScale(s => Math.min(3, s + 0.2))} 
            className="p-2 text-white/70 hover:text-white rounded-lg transition-all"
          >
            <ZoomIn size={20} />
          </motion.button>
        </div>

        {/* Page Navigation */}
        <div className="flex items-center gap-1">
          <motion.button 
            whileTap={{ scale: 0.9 }}
            disabled={pageNumber <= 1} 
            onClick={() => setPageNumber(p => p - 1)}
            className="p-2 text-white/70 hover:text-white rounded-lg disabled:opacity-30 transition-all"
          >
            <ChevronLeft size={22} />
          </motion.button>
          <span className="text-xs text-white/70 font-medium min-w-[60px] text-center">
            {pageNumber} / {numPages || '--'}
          </span>
          <motion.button 
            whileTap={{ scale: 0.9 }}
            disabled={!numPages || pageNumber >= numPages} 
            onClick={() => setPageNumber(p => p + 1)}
            className="p-2 text-white/70 hover:text-white rounded-lg disabled:opacity-30 transition-all"
          >
            <ChevronRight size={22} />
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
};