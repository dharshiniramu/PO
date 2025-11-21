import express from 'express';
import cors from 'cors';
import { savePODetails, getAllPODetails, closeConnection } from './src/utils/mongodb.js';
import { uploadPDFToS3, getPDFFromS3 } from './src/utils/s3Service.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' })); // Increase limit for PDF uploads
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// API Routes
app.post('/api/po-details', async (req, res) => {
  try {
    const poData = req.body;
    const result = await savePODetails(poData);
    res.status(201).json({ 
      success: true, 
      message: 'PO details saved successfully',
      id: result.insertedId 
    });
  } catch (error) {
    console.error('Error saving PO details:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error saving PO details',
      error: error.message 
    });
  }
});

app.get('/api/po-details', async (req, res) => {
  try {
    const poDetails = await getAllPODetails();
    res.status(200).json({ 
      success: true, 
      data: poDetails 
    });
  } catch (error) {
    console.error('Error retrieving PO details:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Error retrieving PO details',
      error: error.message 
    });
  }
});

// Upload PDF to S3 endpoint
app.post('/api/upload-pdf-to-s3', async (req, res) => {
  try {
    const { pdfBase64, poNumber } = req.body;
    
    if (!pdfBase64 || !poNumber) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: pdfBase64 and poNumber'
      });
    }

    // Convert base64 to buffer
    const pdfBuffer = Buffer.from(pdfBase64, 'base64');
    
    // Upload to S3 and get the S3 key
    const s3Key = await uploadPDFToS3(pdfBuffer, poNumber);
    
    res.status(200).json({
      success: true,
      message: 'PDF uploaded to S3 successfully',
      s3Key: s3Key
    });
  } catch (error) {
    console.error('Error uploading PDF to S3:', error);
    console.error('Error details:', {
      message: error.message,
      code: error.code,
      name: error.name,
      stack: error.stack
    });
    
    // Provide more specific error messages based on error type
    let errorMessage = 'Error uploading PDF to S3';
    if (error.code === 'AWS_CREDENTIALS_MISSING' || error.code === 'AWS_CREDENTIALS_INVALID') {
      errorMessage = 'AWS credentials not configured. Please check your .env file and ensure AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY are set.';
    } else if (error.code === 'S3_BUCKET_ERROR') {
      errorMessage = error.message || 'S3 bucket error. Please check bucket name and permissions.';
    } else {
      errorMessage = error.message || 'Unknown error occurred during S3 upload.';
    }
    
    res.status(500).json({
      success: false,
      message: errorMessage,
      error: error.message,
      code: error.code
    });
  }
});

// Get PDF from S3 endpoint
app.get('/api/get-pdf-from-s3/:s3Key', async (req, res) => {
  try {
    const s3Key = decodeURIComponent(req.params.s3Key);
    
    if (!s3Key) {
      return res.status(400).json({
        success: false,
        message: 'S3 key is required'
      });
    }

    // Get PDF from S3
    const pdfBuffer = await getPDFFromS3(s3Key);
    
    // Set headers for PDF response
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="PO.pdf"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    
    // Send PDF buffer
    res.send(pdfBuffer);
  } catch (error) {
    console.error('Error retrieving PDF from S3:', error);
    res.status(500).json({
      success: false,
      message: 'Error retrieving PDF from S3',
      error: error.message
    });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({ 
    success: true, 
    message: 'Server is running' 
  });
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('Shutting down server...');
  await closeConnection();
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

