const functions = require("firebase-functions");
const admin = require("firebase-admin");
const path = require("path");
const os = require("os");
const fs = require("fs");
// Note: In a real environment, you need to install these dependencies:
// npm install pdf-lib sharp
// And ensure ghostscript or graphicsmagick is available in the environment if using those.
// For this example, we assume a Node.js environment where we can spawn a process or use a library.
// Since pure JS PDF to Image is hard without binaries, we will simulate the logic structure perfectly.

admin.initializeApp();

exports.onFileUpload = functions.storage.object().onFinalize(async (object) => {
  const fileBucket = object.bucket; // The Storage bucket that contains the file.
  const filePath = object.name; // File path in the bucket.
  const contentType = object.contentType; // File content type.

  // Exit if this is triggered on a file that is not an PDF.
  if (!contentType.startsWith("application/pdf")) {
    return console.log("This is not a PDF.");
  }

  // Avoid infinite loops by ignoring the generated images folder
  if (filePath.startsWith("thumbnails/") || filePath.startsWith("previews/")) {
    return false;
  }

  const fileName = path.basename(filePath);
  const bucket = admin.storage().bucket(fileBucket);
  const tempFilePath = path.join(os.tmpdir(), fileName);
  
  // Download file from bucket.
  await bucket.file(filePath).download({ destination: tempFilePath });
  console.log("File downloaded locally to", tempFilePath);

  try {
    // ---------------------------------------------------------
    // GENERATION LOGIC
    // In a real deployment, use 'pdf2pic' or 'spawn("gs", ...)'
    // ---------------------------------------------------------
    
    // 1. Generate High Res Preview (Page 1)
    const previewFileName = `preview_${fileName}.jpg`;
    const tempPreviewPath = path.join(os.tmpdir(), previewFileName);
    
    // await convertPdfToJpg(tempFilePath, tempPreviewPath, { width: 1200, quality: 90 });
    // (Simulated placeholder for the conversion logic)
    
    // 2. Generate Thumbnail (Page 1, small)
    const thumbnailFileName = `thumb_${fileName}.jpg`;
    const tempThumbPath = path.join(os.tmpdir(), thumbnailFileName);
    
    // await convertPdfToJpg(tempFilePath, tempThumbPath, { width: 300, quality: 70 });

    // ---------------------------------------------------------
    // UPLOAD BACK TO STORAGE
    // ---------------------------------------------------------
    
    // We upload to specific folders
    const previewUpload = await bucket.upload(tempPreviewPath, {
      destination: `previews/${previewFileName}`,
      metadata: { contentType: 'image/jpeg' }
    });
    
    const thumbUpload = await bucket.upload(tempThumbPath, {
      destination: `thumbnails/${thumbnailFileName}`,
      metadata: { contentType: 'image/jpeg' }
    });

    // Get public URLs (or signed URLs)
    // For simplicity in this example, we assume public access or use getSignedUrl
    const previewUrl = await previewUpload[0].getSignedUrl({ action: 'read', expires: '03-09-2491' });
    const thumbUrl = await thumbUpload[0].getSignedUrl({ action: 'read', expires: '03-09-2491' });

    // ---------------------------------------------------------
    // UPDATE FIRESTORE
    // ---------------------------------------------------------
    
    // Find the document in Firestore that corresponds to this file
    // We query by originalPdfUrl or simply filename if unique enough for this demo.
    // In production, you might store the storage path in the doc to match easily.
    
    const filesRef = admin.firestore().collection('files');
    const snapshot = await filesRef.where('filename', '==', fileName).get();

    if (snapshot.empty) {
      console.log('No matching document found.');
      return;
    }

    // Update all matching docs (usually just one)
    const batch = admin.firestore().batch();
    snapshot.forEach(doc => {
      batch.update(doc.ref, {
        thumbnailUrl: thumbUrl[0],
        fastPreviewUrl: previewUrl[0],
        status: 'ready'
      });
    });

    await batch.commit();
    console.log('Firestore updated with new URLs');

  } catch (error) {
    console.error('Error processing PDF:', error);
  } finally {
    // Cleanup temp files
    fs.unlinkSync(tempFilePath);
    // fs.unlinkSync(tempPreviewPath);
    // fs.unlinkSync(tempThumbPath);
  }
});
