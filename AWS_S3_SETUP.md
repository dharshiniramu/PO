# AWS S3 Integration Setup Guide

## Overview
This application now stores PDF files in AWS S3 and stores the S3 key in MongoDB. When you click a PO number in the dashboard, it retrieves and displays the PDF from S3.

## Architecture
- **MongoDB**: Stores PO metadata (including S3 key)
- **AWS S3**: Stores actual PDF files
- **Database**: `vista-intern-work-space` bucket
- **Folder**: `generator tool/PO`

## Setup Steps

### 1. AWS S3 Bucket Setup
✅ Bucket: `vista-intern-work-space`
✅ Folder: `generator tool/PO`

### 2. Environment Variables
Create a `.env` file in the root directory (`my-po-form/.env`):

```env
# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017
DATABASE_NAME=po_database
COLLECTION_NAME=po_details

# AWS S3 Configuration
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key_here
AWS_SECRET_ACCESS_KEY=your_secret_key_here
AWS_S3_BUCKET_NAME=vista-intern-work-space
```

### 3. Get AWS Credentials
1. Go to AWS Console → IAM
2. Create a user with programmatic access
3. Attach policy: `AmazonS3FullAccess` (or custom policy for your bucket only)
4. Copy Access Key ID and Secret Access Key
5. Add to your `.env` file

### 4. S3 Bucket Policy (Optional but Recommended)
Add this policy to your bucket to allow specific access:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "AWS": "arn:aws:iam::YOUR_ACCOUNT:user/YOUR_USER"
      },
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject"
      ],
      "Resource": "arn:aws:s3:::vista-intern-work-space/*"
    }
  ]
}
```

## How It Works

### 1. PDF Generation & Upload
When user clicks "Generate Document":
1. Form data is validated
2. PDF is generated client-side using `html2pdf.js`
3. PDF is uploaded to S3 at path: `generator tool/PO/{PO_NUMBER}_{timestamp}.pdf`
4. S3 key (path) is stored in MongoDB with PO data
5. User sees the generated document

### 2. PDF Retrieval
When user clicks PO number in dashboard:
1. System retrieves `s3_key` from MongoDB
2. Downloads PDF from S3 using the key
3. Opens PDF in a new browser tab

### Example S3 Key Format:
```
generator tool/PO/VIS25001_1699123456789.pdf
```

## MongoDB Document Structure
```javascript
{
  s_no: 1,
  po_number: "VIS25001",
  total_amount: 1500.00,
  currency: "₹",
  s3_key: "generator tool/PO/VIS25001_1699123456789.pdf",
  project_name: "Project ABC",
  vendor_name: "Company XYZ",
  // ... other fields
  form_data: { /* complete form data */ }
}
```

## Deployment

### ✅ **MongoDB + AWS S3 is NOT Difficult to Deploy!**

This is a **very common architecture pattern** and here's why:

1. **MongoDB Atlas** (Cloud):
   - Free tier: 512MB storage
   - Easy deployment
   - Automatic backups
   - Link: https://www.mongodb.com/cloud/atlas

2. **AWS S3** (Cloud):
   - Free tier: 5GB storage for 12 months
   - Pay-as-you-go: ~$0.023 per GB
   - Highly available
   - Automatic scaling

3. **Why This Combination Works:**
   - MongoDB for structured metadata (small size)
   - S3 for binary files (PDFs) - optimized storage
   - Separation of concerns
   - Scalable architecture
   - Easy to maintain

### Deployment Options:

#### Option 1: AWS Cloud (Recommended)
- **Backend**: AWS Elastic Beanstalk or EC2
- **MongoDB**: MongoDB Atlas (Cloud)
- **File Storage**: AWS S3 (Already configured)
- **Environment Variables**: AWS Secrets Manager

#### Option 2: Vercel + MongoDB Atlas + S3
- **Frontend**: Vercel (Free)
- **Backend**: Vercel Serverless Functions
- **Database**: MongoDB Atlas
- **Storage**: AWS S3 (Already configured)

#### Option 3: Heroku
- **App**: Heroku (Free tier available)
- **Database**: MongoDB Atlas
- **Storage**: AWS S3

### Environment Variables in Production:
Use environment variables in your hosting platform:
- Vercel: Dashboard → Settings → Environment Variables
- AWS: Elastic Beanstalk → Configuration → Environment
- Heroku: `heroku config:set KEY=value`

## Testing Locally

1. Start MongoDB:
   ```bash
   mongod
   ```

2. Start server:
   ```bash
   npm run server
   ```

3. Start frontend:
   ```bash
   npm run dev
   ```

4. In another terminal:
   ```bash
   npm run dev:full  # Starts both server and frontend
   ```

## Troubleshooting

### Error: "Access Denied" when uploading to S3
- Check AWS credentials in `.env`
- Verify IAM user has S3 permissions
- Check bucket policy allows your user

### Error: "Bucket not found"
- Verify bucket name: `vista-intern-work-space`
- Check region matches in `.env`

### Error: "Failed to upload PDF to S3"
- Check internet connection
- Verify AWS credentials are correct
- Check S3 bucket exists and is accessible

## Security Notes

1. **Never commit `.env` file** to Git
2. Add `.env` to `.gitignore`
3. Use IAM roles in production (better than hardcoding keys)
4. Restrict S3 bucket access to specific users
5. Consider using presigned URLs for direct access

## Cost Estimate

- **MongoDB Atlas**: Free tier (512MB) or $0.25/month (2GB)
- **AWS S3**: $0.023 per GB/month
- **100 PDFs @ 500KB each**: 50MB = **$0.001/month**

Total: **~$0.25-2/month** for typical usage!

## Next Steps

1. Set up AWS credentials in `.env`
2. Test PDF upload locally
3. Verify S3 bucket access
4. Deploy when ready!

---

**Your architecture is production-ready! 🚀**



