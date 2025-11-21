import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import dotenv from 'dotenv';

dotenv.config();

// Validate AWS credentials
const AWS_ACCESS_KEY_ID = process.env.AWS_ACCESS_KEY_ID;
const AWS_SECRET_ACCESS_KEY = process.env.AWS_SECRET_ACCESS_KEY;
const AWS_REGION = process.env.AWS_REGION || 'us-east-1';
const BUCKET_NAME = process.env.AWS_S3_BUCKET_NAME || 'vista-intern-work-space';

// Check if AWS credentials are configured
if (!AWS_ACCESS_KEY_ID || !AWS_SECRET_ACCESS_KEY) {
  console.warn('⚠️  AWS credentials not found in environment variables.');
  console.warn('   Please set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in your .env file.');
  console.warn('   S3 uploads will fail until credentials are configured.');
}

// AWS S3 Configuration
const s3Client = new S3Client({
  region: AWS_REGION,
  credentials: {
    accessKeyId: AWS_ACCESS_KEY_ID,
    secretAccessKey: AWS_SECRET_ACCESS_KEY,
  },
});

const S3_BASE_PATH = 'Generator tool/PO';

/**
 * Upload PDF to S3 and return the S3 key
 * @param {Buffer} pdfBuffer - PDF file as Buffer
 * @param {string} poNumber - Purchase Order Number
 * @returns {Promise<string>} - S3 key (unique path)
 */
export async function uploadPDFToS3(pdfBuffer, poNumber) {
  try {
    // Check if AWS credentials are configured
    if (!AWS_ACCESS_KEY_ID || !AWS_SECRET_ACCESS_KEY) {
      const error = new Error('AWS credentials not configured. Please set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in your .env file.');
      error.code = 'AWS_CREDENTIALS_MISSING';
      throw error;
    }

    // Generate unique S3 key: generator tool/PO/PONumber_timestamp.pdf
    const timestamp = Date.now();
    const s3Key = `${S3_BASE_PATH}/${poNumber}_${timestamp}.pdf`;
    
    // Upload to S3
    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: s3Key,
      Body: pdfBuffer,
      ContentType: 'application/pdf',
      // Metadata for tracking
      Metadata: {
        'po-number': poNumber,
        'upload-date': new Date().toISOString(),
      },
    });

    await s3Client.send(command);
    console.log(`PDF uploaded to S3: ${s3Key}`);
    
    return s3Key;
  } catch (error) {
    console.error('Error uploading PDF to S3:', error);
    
    // Provide more helpful error messages
    if (error.code === 'AWS_CREDENTIALS_MISSING') {
      throw error;
    } else if (error.name === 'CredentialsProviderError' || error.message?.includes('credentials')) {
      const newError = new Error('AWS credentials are invalid or missing. Please check your .env file.');
      newError.code = 'AWS_CREDENTIALS_INVALID';
      throw newError;
    } else if (error.name === 'NoSuchBucket' || error.message?.includes('bucket')) {
      const newError = new Error(`S3 bucket "${BUCKET_NAME}" not found or not accessible. Please check your bucket name and permissions.`);
      newError.code = 'S3_BUCKET_ERROR';
      throw newError;
    } else {
      // Include original error message for debugging
      const newError = new Error(`S3 upload failed: ${error.message || error.name || 'Unknown error'}`);
      newError.code = error.code || 'S3_UPLOAD_ERROR';
      newError.originalError = error;
      throw newError;
    }
  }
}

/**
 * Get PDF from S3
 * @param {string} s3Key - S3 key (path) of the file
 * @returns {Promise<Buffer>} - PDF file as Buffer
 */
export async function getPDFFromS3(s3Key) {
  try {
    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: s3Key,
    });

    const response = await s3Client.send(command);
    
    // Convert stream to buffer
    const chunks = [];
    for await (const chunk of response.Body) {
      chunks.push(chunk);
    }
    
    const buffer = Buffer.concat(chunks);
    console.log(`PDF retrieved from S3: ${s3Key}`);
    
    return buffer;
  } catch (error) {
    console.error('Error retrieving PDF from S3:', error);
    throw error;
  }
}

/**
 * Get presigned URL for PDF (alternative approach)
 * @param {string} s3Key - S3 key (path) of the file
 * @returns {Promise<string>} - Presigned URL
 */
export async function getPDFPresignedURL(s3Key) {
  try {
    const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: s3Key,
    });

    const url = await getSignedUrl(s3Client, command, { expiresIn: 3600 }); // 1 hour
    return url;
  } catch (error) {
    console.error('Error generating presigned URL:', error);
    throw error;
  }
}



