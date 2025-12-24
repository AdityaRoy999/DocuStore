export interface DocMetadata {
  id: string;
  filename: string;
  uploadedAt: string; // ISO string
  userId: string;
  fileSize: number;
  
  // Critical for Superspeed Viewer
  originalPdfUrl: string;
  thumbnailUrl: string; // Small low-res for dashboard
  fastPreviewUrl: string; // High-res JPEG of page 1 for instant load
  
  status: 'processing' | 'ready' | 'error';
  
  // Folder System
  isTrash?: boolean;
  type?: string;     // MIME type for files, 'folder' for folders
  parentId?: string; // 'root' or folder ID
}

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export enum ViewerStage {
  Initializing = 'INITIALIZING',
  FastPreview = 'FAST_PREVIEW', // Showing JPEG
  Hydrating = 'HYDRATING', // Loading PDF in background
  Interactive = 'INTERACTIVE' // PDF is live
}