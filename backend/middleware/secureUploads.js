import multer from 'multer';

const allowedTypes = new Map([
  ['application/pdf', ['.pdf']],
  ['image/jpeg', ['.jpg', '.jpeg']],
  ['image/png', ['.png']]
]);

const storage = multer.memoryStorage();
const configuredFileSize = Number(process.env.MAX_FILE_SIZE);
const maximumFileSize = Number.isSafeInteger(configuredFileSize) && configuredFileSize > 0
  ? configuredFileSize
  : 8 * 1024 * 1024;

const upload = multer({
  storage,
  limits: {
    fileSize: maximumFileSize,
    files: 7
  },
  fileFilter(req, file, callback) {
    const extension = file.originalname.toLowerCase().slice(file.originalname.lastIndexOf('.'));
    if (!allowedTypes.get(file.mimetype)?.includes(extension)) {
      const error = new Error('Documents must be PDF, JPG, or PNG files.');
      error.statusCode = 400;
      callback(error);
      return;
    }

    callback(null, true);
  }
});

export const registrationUploads = upload.fields([
  { name: 'profilePicture', maxCount: 1 },
  { name: 'documents', maxCount: 6 }
]);

export const additionalDocumentUploads = upload.array('documents', 6);

export const handleUpload = (middleware) => (req, res, next) => {
  middleware(req, res, (error) => {
    if (error instanceof multer.MulterError) error.statusCode = 400;
    next(error);
  });
};

export const verifyFileSignature = (file) => {
  const buffer = file.buffer;
  if (file.mimetype === 'application/pdf') return buffer.subarray(0, 5).toString() === '%PDF-';
  if (file.mimetype === 'image/png') return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (file.mimetype === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  return false;
};

export const safeOriginalName = (name) => {
  const normalized = name.replace(/[\\/]/g, '_').replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return normalized.slice(0, 255) || 'document';
};
