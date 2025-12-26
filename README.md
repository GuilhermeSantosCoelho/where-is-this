# Where Is This

A React Native Expo app that helps you find the distance and direction to any city using your device's GPS and compass sensors.

## Features

- 🔍 **City Search**: Search for any city with autocomplete suggestions
- 📍 **GPS Location**: Uses your device's GPS to get your current location
- 🧭 **Compass Navigation**: Shows a compass with an arrow pointing to the selected city
- 📏 **Distance Calculation**: Displays the distance to the city in kilometers
- 📱 **Cross-Platform**: Works on both iOS and Android

## Setup

### 1. Get Google Places API Key

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the following APIs:
   - **Places API** (Legacy)
   - **Places API (New)** (recommended)
   
   To enable APIs:
   - Go to "APIs & Services" > "Library"
   - Search for "Places API"
   - Click on "Places API" and click "Enable"
   - Repeat for "Places API (New)"

4. Create credentials:
   - Go to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "API Key"
   - Copy your API key

5. (Optional but recommended) Restrict your API key:
   - Click on your API key to edit it
   - Under "API restrictions", select "Restrict key"
   - Choose "Places API" and "Places API (New)"
   - Save the changes

### 2. Configure API Key

1. Copy the example config file:
   ```bash
   cp config.example.ts config.ts
   ```

2. Open `config.ts` and replace `YOUR_GOOGLE_PLACES_API_KEY_HERE` with your actual API key:
   ```typescript
   export const GOOGLE_PLACES_API_KEY = 'YOUR_ACTUAL_API_KEY_HERE';
   ```

   **Important**: The `config.ts` file is gitignored, so your API key won't be committed to the repository.

### 3. Install Dependencies

```bash
npm install
```

### 4. Run the App

Start the Expo development server:
```bash
npm start
```

Then run on your device:
   - Scan the QR code with Expo Go app (iOS/Android)
   - Or press `i` for iOS simulator / `a` for Android emulator

## Permissions

The app requires the following permissions:
- **Location**: To determine your current position and calculate distance/direction
- **Sensors**: To access the magnetometer for compass functionality

These permissions are automatically requested when you first launch the app.

## How It Works

1. **Search for a City**: Type in the search bar to find cities. The app uses Google Places API for city search and autocomplete.

2. **View Distance**: Once you select a city, the app calculates the distance from your current location to the city using the Haversine formula.

3. **Follow the Compass**: The compass shows an arrow pointing in the direction of the selected city. Rotate your device to see the arrow adjust.

## Technical Details

- **Location**: Uses `expo-location` for GPS tracking
- **Compass**: Uses `expo-sensors` (Magnetometer) to determine device orientation
- **City Search**: Integrates with Google Places API for city search and autocomplete
- **Distance Calculation**: Uses the Haversine formula for great-circle distance
- **Bearing Calculation**: Calculates the initial bearing from your location to the target city

## API Key Configuration

The app uses Google Places API for city search. You need to:

1. **Get an API Key**: Follow the setup instructions above
2. **Configure it**: Add your API key to `config.ts`
3. **Keep it secure**: Never commit `config.ts` to version control (it's already in `.gitignore`)

### Google Places API Pricing

Google Places API has a free tier:
- **$200 free credit per month** (covers most small to medium apps)
- After free credit: $17 per 1,000 requests for Autocomplete
- After free credit: $17 per 1,000 requests for Place Details

For most personal/small projects, the free tier is sufficient. Monitor your usage in the Google Cloud Console.

## Notes

- The app requires an active internet connection for city search
- Location services must be enabled on your device
- For best compass accuracy, calibrate your device's compass by moving it in a figure-8 pattern
- Make sure you have configured your Google Places API key in `config.ts` before running the app

