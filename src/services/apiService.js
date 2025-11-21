const API_BASE_URL = 'http://localhost:3001/api';

export const apiService = {
  // Save PO details to database
  async savePODetails(poData) {
    try {
      const response = await fetch(`${API_BASE_URL}/po-details`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(poData),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      return result;
    } catch (error) {
      console.error('Error saving PO details:', error);
      throw error;
    }
  },

  // Get all PO details from database
  async getAllPODetails() {
    try {
      const response = await fetch(`${API_BASE_URL}/po-details`);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      return result;
    } catch (error) {
      console.error('Error retrieving PO details:', error);
      throw error;
    }
  },

  // Upload PDF to S3 (using base64)
  async uploadPDFToS3(pdfBase64, poNumber) {
    try {
      const response = await fetch(`${API_BASE_URL}/upload-pdf-to-s3`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ pdfBase64, poNumber }),
      });

      const result = await response.json();

      if (!response.ok) {
        // Return error result instead of throwing
        return {
          success: false,
          message: result.message || `HTTP error! status: ${response.status}`,
          error: result.error || `Server returned status ${response.status}`
        };
      }

      return result;
    } catch (error) {
      console.error('Error uploading PDF to S3:', error);
      // Return error result instead of throwing
      return {
        success: false,
        message: error.message || 'Failed to connect to server',
        error: error.message
      };
    }
  },

  // Generate PDF on server using Puppeteer
  async generatePDFOnServer(htmlContent, poNumber) {
    try {
      const response = await fetch(`${API_BASE_URL}/generate-pdf`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ htmlContent, poNumber }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      return result;
    } catch (error) {
      console.error('Error generating PDF on server:', error);
      throw error;
    }
  },

  // Get PDF from S3
  async getPDFFromS3(s3Key) {
    try {
      const response = await fetch(`${API_BASE_URL}/get-pdf-from-s3/${encodeURIComponent(s3Key)}`);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      // Get PDF as blob
      const blob = await response.blob();
      return blob;
    } catch (error) {
      console.error('Error fetching PDF from S3:', error);
      throw error;
    }
  },

  // Health check
  async healthCheck() {
    try {
      const response = await fetch(`${API_BASE_URL}/health`);
      const result = await response.json();
      return result;
    } catch (error) {
      console.error('Health check failed:', error);
      throw error;
    }
  }
};



