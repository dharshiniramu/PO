# How to Get AWS Access Keys

## Quick Steps

### Step 1: Log into AWS Console
Go to: https://console.aws.amazon.com

### Step 2: Go to IAM (Identity and Access Management)
1. Click the **Services** dropdown (top left)
2. Type "IAM" in the search box
3. Click **IAM**

### Step 3: Create a New User
1. Click **Users** in the left sidebar
2. Click **Create user** button
3. Enter username: `vista-po-app-user`
4. Click **Next**

### Step 4: Set Permissions
1. Select **Attach policies directly**
2. Search for: `AmazonS3FullAccess`
3. Check the box
4. Click **Next**

### Step 5: Create User
1. Click **Create user**

### Step 6: Get Your Access Keys
1. Click on the username you just created
2. Click **Security credentials** tab
3. Scroll to **Access keys** section
4. Click **Create access key**
5. Select **Third-party service** (recommended)
6. Click **Next**
7. Add description: "VISTA PO App"
8. Click **Create access key**

### Step 7: Copy Your Keys
You'll see:
- **Access key ID**: `AKIAIOSFODNN7EXAMPLE`
- **Secret access key**: `wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY`

⚠️ **IMPORTANT**: Copy BOTH values immediately! The secret key won't be shown again.

### Step 8: Save to Your .env File
1. Open `env-template.txt` in your project
2. Copy the content
3. Create a new file called `.env` in your project root
4. Paste the content
5. Replace the placeholder values with your actual keys:

```env
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE       # Your actual key
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI...     # Your actual secret
```

### Security Tips
- ✅ NEVER commit `.env` to Git
- ✅ Don't share your keys publicly
- ✅ Use IAM roles in production (more secure)
- ✅ Rotate keys regularly

## Alternative: Using Your Root Account (Not Recommended)
⚠️ Only for testing - not recommended for production

1. Click your username (top right)
2. Click **Security credentials**
3. Scroll to **Access keys** section
4. Click **Create access key**
5. Choose use case (Command Line Interface)
6. Copy your keys

## What to Do if You Lose Your Keys
- Go to IAM → Users → Select your user
- Security credentials → Access keys
- Deactivate old keys
- Create new ones

## Test Your Keys
After adding to `.env`, start your server:
```bash
npm run server
```

If you see "Connected to MongoDB successfully" and no S3 errors, your keys work!

## Need Help?
- AWS IAM Docs: https://docs.aws.amazon.com/iam/
- AWS Support: https://aws.amazon.com/support/



