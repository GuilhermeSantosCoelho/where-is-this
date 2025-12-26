# Google Places API Key Setup Guide

## Quick Start

1. **Get your API key** from [Google Cloud Console](https://console.cloud.google.com/)
2. **Enable Places API** in your project
3. **Add the key** to `config.ts`

## Detailed Steps

### Step 1: Create/Select a Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click the project dropdown at the top
3. Click "New Project" or select an existing one
4. Give it a name (e.g., "WhereIsThis App")

### Step 2: Enable Places API

1. In the left sidebar, go to **"APIs & Services"** > **"Library"**
2. Search for **"Places API"**
3. Click on **"Places API"** (the legacy version)
4. Click the **"Enable"** button
5. Go back and also enable **"Places API (New)"** (recommended for new projects)

### Step 3: Create API Key

1. Go to **"APIs & Services"** > **"Credentials"**
2. Click **"Create Credentials"** > **"API Key"**
3. Your API key will be displayed - **copy it immediately** (you can't see it again)
4. Click **"Close"**

### Step 4: (Recommended) Restrict Your API Key

For security, restrict your API key to only the APIs you need:

1. Click on your newly created API key to edit it
2. Under **"API restrictions"**:
   - Select **"Restrict key"**
   - Check **"Places API"** and **"Places API (New)"**
   - Click **"Save"**

3. Under **"Application restrictions"** (optional but recommended):
   - For development: Select **"None"** (allows testing)
   - For production: You can restrict by IP address or HTTP referrer

### Step 5: Add API Key to Your App

1. Open `config.ts` in the project root
2. Replace `YOUR_GOOGLE_PLACES_API_KEY_HERE` with your actual API key:

```typescript
export const GOOGLE_PLACES_API_KEY = 'AIzaSyBxxxxxxxxxxxxxxxxxxxxxxxxxxxxx';
```

3. Save the file

### Step 6: Test Your Setup

1. Run the app: `npm start`
2. Try searching for a city
3. If you see an error, check:
   - API key is correct in `config.ts`
   - Places API is enabled in Google Cloud Console
   - You have billing enabled (required for Places API)

## Billing Setup

Google Places API requires a billing account, but you get **$200 free credit per month**:

1. Go to **"Billing"** in Google Cloud Console
2. Click **"Link a billing account"**
3. Add a payment method (you won't be charged unless you exceed $200/month)
4. The free tier covers approximately 11,000+ autocomplete requests per month

## Troubleshooting

### "API Key Required" Error
- Make sure `config.ts` exists and has your API key
- Check that the key is not the placeholder text

### "REQUEST_DENIED" Error
- Verify Places API is enabled in Google Cloud Console
- Check that your API key restrictions allow Places API
- Ensure billing is enabled

### No Results Appearing
- Check your internet connection
- Verify the API key is correct
- Check the browser/device console for error messages
- Ensure you haven't exceeded your API quota

## Security Best Practices

1. ✅ **Never commit `config.ts`** to version control (already in `.gitignore`)
2. ✅ **Restrict your API key** to only Places API
3. ✅ **Monitor usage** in Google Cloud Console
4. ✅ **Set up billing alerts** to avoid unexpected charges
5. ✅ For production, consider using **environment variables** or a **backend proxy**

## Cost Information

- **Free Tier**: $200 credit/month (covers ~11,000+ requests)
- **Autocomplete**: $2.83 per 1,000 requests (after free tier)
- **Place Details**: $17 per 1,000 requests (after free tier)

For most personal/small projects, the free tier is more than sufficient.

