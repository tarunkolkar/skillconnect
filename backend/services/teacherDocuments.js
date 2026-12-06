import crypto from 'crypto';
import { safeOriginalName, verifyFileSignature } from '../middleware/secureUploads.js';

const invalidInput = (message) => Object.assign(new Error(message), { statusCode: 400 });

const validDateOrNull = (value) => {
  if (!value) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) {
    throw invalidInput('Certificate completion date must be a valid date.');
  }
  return value;
};

export const storeTeacherDocuments = async (connection, userId, applicationId, files, metadata) => {
  if (files.length !== metadata.length) {
    throw invalidInput('Add document details for every uploaded file.');
  }

  for (const [index, file] of files.entries()) {
    if (!verifyFileSignature(file)) throw invalidInput(`${safeOriginalName(file.originalname)} does not match an allowed file type.`);
    const item = metadata[index] || {};
    const courseName = String(item.courseName || '').trim();
    if (!courseName) throw invalidInput('Enter a course or document name for each uploaded file.');
    const documentType = ['certificate', 'training', 'education', 'work_experience', 'portfolio', 'other']
      .includes(item.documentType) ? item.documentType : 'other';
    const verificationUrl = String(item.verificationUrl || '').trim();
    if (verificationUrl) {
      let parsedUrl;
      try {
        parsedUrl = new URL(verificationUrl);
      } catch {
        throw invalidInput('Certificate verification links must use HTTPS.');
      }
      if (parsedUrl.protocol !== 'https:') throw invalidInput('Certificate verification links must use HTTPS.');
    }
    await connection.execute(
      `INSERT INTO teacher_documents
        (application_id, user_id, document_type, course_name, issuing_institution, certificate_id,
         completed_on, verification_url, original_name, mime_type, file_size, content_sha256, file_data)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        applicationId,
        userId,
        documentType,
        courseName.slice(0, 200),
        String(item.issuingInstitution || '').trim().slice(0, 200) || null,
        String(item.certificateId || '').trim().slice(0, 120) || null,
        validDateOrNull(item.completedOn),
        verificationUrl.slice(0, 500) || null,
        safeOriginalName(file.originalname),
        file.mimetype,
        file.size,
        crypto.createHash('sha256').update(file.buffer).digest('hex'),
        file.buffer
      ]
    );
  }
};
