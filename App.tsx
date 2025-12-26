import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Location from 'expo-location';
import { Magnetometer, Accelerometer } from 'expo-sensors';
import { GOOGLE_PLACES_API_KEY } from './config';
import { ArrowBigUp } from 'lucide-react-native';

interface City {
  name: string;
  state: string;
  country: string;
  lat: number;
  lon: number;
}

export default function App() {
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<City[]>([]);
  const [selectedCity, setSelectedCity] = useState<City | null>(null);
  const [userLocation, setUserLocation] = useState<Location.LocationObject | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [bearing, setBearing] = useState<number | null>(null);
  const [magnetometerData, setMagnetometerData] = useState({ x: 0, y: 0, z: 0 });
  const [accelerometerData, setAccelerometerData] = useState({ x: 0, y: 0, z: 0 });
  const [compassHeading, setCompassHeading] = useState(0);
  const headingHistoryRef = useRef<number[]>([]); // For smoothing
  const [loading, setLoading] = useState(false);
  const [locationPermission, setLocationPermission] = useState(false);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Request location permissions and get initial location
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Denied',
          'Location permission is required to use this app.'
        );
        return;
      }
      setLocationPermission(true);

      // Get initial location
      try {
        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });
        setUserLocation(location);

        // Try to get heading from location if available
        if (location.coords.heading !== null && location.coords.heading !== undefined) {
          // Location heading is in degrees, 0-360, where 0 is true north
          setCompassHeading(location.coords.heading);
        }
      } catch (error) {
        console.error('Error getting location:', error);
      }

      // Watch location updates
      const locationSubscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 1000,
          distanceInterval: 10,
        },
        (location: Location.LocationObject) => {
          setUserLocation(location);
          // Update heading from location if available (more accurate than magnetometer alone)
          if (location.coords.heading !== null && location.coords.heading !== undefined) {
            setCompassHeading(location.coords.heading);
          }
        }
      );

      return () => {
        locationSubscription.remove();
      };
    })();
  }, []);

  // Start magnetometer
  useEffect(() => {
    let isAvailable = true;

    const checkMagnetometer = async () => {
      try {
        const available = await Magnetometer.isAvailableAsync();
        if (!available) {
          console.warn('Magnetometer is not available on this device');
          Alert.alert('Compass Unavailable', 'Your device does not have a magnetometer. The compass feature will not work.');
          return;
        }
      } catch (error) {
        console.error('Error checking magnetometer:', error);
      }
    };

    checkMagnetometer();

    // Store latest accelerometer data for tilt compensation
    let latestAccel = { x: 0, y: 0, z: 0 };

    // Start accelerometer for tilt compensation
    Accelerometer.setUpdateInterval(50);
    const accelSubscription = Accelerometer.addListener((accelData: { x: number; y: number; z: number }) => {
      if (!isAvailable) return;
      latestAccel = accelData;
      setAccelerometerData(accelData);
    });

    Magnetometer.setUpdateInterval(50); // Update more frequently for smoother movement
    const magSubscription = Magnetometer.addListener((data: { x: number; y: number; z: number }) => {
      if (!isAvailable) return;

      setMagnetometerData(data);

      // Calculate compass heading with tilt compensation
      // Using accelerometer data to compensate for device tilt
      const accel = latestAccel;
      const mag = data;

      // Calculate the pitch and roll from accelerometer
      const pitch = Math.atan2(-accel.x, Math.sqrt(accel.y * accel.y + accel.z * accel.z));
      const roll = Math.atan2(accel.y, accel.z);

      // Tilt-compensated magnetometer values
      const magX = mag.x * Math.cos(pitch) + mag.z * Math.sin(pitch);
      const magY = mag.x * Math.sin(roll) * Math.sin(pitch) + mag.y * Math.cos(roll) - mag.z * Math.sin(roll) * Math.cos(pitch);

      // Calculate heading from tilt-compensated magnetometer data
      let heading = Math.atan2(magY, magX) * (180 / Math.PI);

      // Convert to 0-360 range (atan2 returns -180 to 180)
      heading = (heading + 360) % 360;

      // Device-specific adjustments for magnetometer coordinate system
      // Different devices have different coordinate systems
      // Try different offsets: -90, 0, 90, 180, or -180
      let offset = -90; // Default offset, adjust if needed
      
      if (Platform.OS === 'ios') {
        // iOS typically needs -90 degree adjustment
        offset = -90;
      } else {
        // Android - try -90 first, but may need: 0, 90, 180, or -180
        offset = -90;
      }
      
      heading = (heading + offset + 360) % 360;

      // Smooth the heading to reduce jitter using exponential moving average
      if (headingHistoryRef.current.length === 0) {
        headingHistoryRef.current.push(heading);
      } else {
        const lastHeading = headingHistoryRef.current[headingHistoryRef.current.length - 1];
        // Handle wrap-around when calculating difference
        let diff = heading - lastHeading;
        if (diff > 180) diff -= 360;
        if (diff < -180) diff += 360;
        
        // Apply exponential smoothing (alpha = 0.3 for moderate smoothing)
        const alpha = 0.3;
        const smoothed = (lastHeading + alpha * diff + 360) % 360;
        headingHistoryRef.current.push(smoothed);
        
        // Keep only last 10 readings
        if (headingHistoryRef.current.length > 10) {
          headingHistoryRef.current.shift();
        }
      }
      
      const finalHeading = headingHistoryRef.current[headingHistoryRef.current.length - 1];

      // Only update if location heading is not available (location heading is more accurate)
      // Location heading is only available when device is moving
      setCompassHeading(finalHeading);
    });

    return () => {
      isAvailable = false;
      magSubscription.remove();
      accelSubscription.remove();
    };
  }, []);

  // Search for cities with debounce
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (searchQuery.length < 2) {
      setSuggestions([]);
      return;
    }

    searchTimeoutRef.current = setTimeout(() => {
      searchCities(searchQuery);
    }, 300);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery]);

  // Calculate distance and bearing when city or location changes
  useEffect(() => {
    if (selectedCity && userLocation) {
      const dist = calculateDistance(
        userLocation.coords.latitude,
        userLocation.coords.longitude,
        selectedCity.lat,
        selectedCity.lon
      );
      setDistance(dist);

      const bear = calculateBearing(
        userLocation.coords.latitude,
        userLocation.coords.longitude,
        selectedCity.lat,
        selectedCity.lon
      );
      setBearing(bear);
    }
  }, [selectedCity, userLocation]);

  const searchCities = async (query: string) => {
    try {
      setLoading(true);

      // Check if API key is configured
      if (!GOOGLE_PLACES_API_KEY) {
        Alert.alert(
          'API Key Required',
          'Please configure your Google Places API key in config.ts. See README for instructions.'
        );
        setSuggestions([]);
        return;
      }

      // Using Google Places API Autocomplete
      // types=geocode restricts to cities and addresses
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(query)}&types=geocode&key=${GOOGLE_PLACES_API_KEY}`
      );
      const data = await response.json();

      if (data.status === 'OK' && data.predictions && data.predictions.length > 0) {
        // Get place details for each prediction to get coordinates and address components
        const placeDetailsPromises = data.predictions.slice(0, 5).map(async (prediction: any) => {
          const detailsResponse = await fetch(
            `https://maps.googleapis.com/maps/api/place/details/json?place_id=${prediction.place_id}&fields=name,geometry,formatted_address,address_components&key=${GOOGLE_PLACES_API_KEY}`
          );
          const detailsData = await detailsResponse.json();

          if (detailsData.status === 'OK' && detailsData.result) {
            const result = detailsData.result;
            
            // Extract address components
            const addressComponents = result.address_components || [];
            
            // Find country (administrative_area_level_0 or country)
            const countryComponent = addressComponents.find(
              (comp: any) => comp.types.includes('country')
            );
            const country = countryComponent?.long_name || 
              result.formatted_address?.split(',').pop()?.trim() || 
              prediction.description.split(',').pop()?.trim() || 
              '';

            // Find state/province (administrative_area_level_1)
            const stateComponent = addressComponents.find(
              (comp: any) => comp.types.includes('administrative_area_level_1')
            );
            const state = stateComponent?.long_name || 
              stateComponent?.short_name || 
              '';

            return {
              name: result.name || prediction.structured_formatting?.main_text || prediction.description.split(',')[0],
              state: state,
              country: country,
              lat: result.geometry?.location?.lat || 0,
              lon: result.geometry?.location?.lng || 0,
            };
          }
          return null;
        });

        const cities = (await Promise.all(placeDetailsPromises)).filter((city): city is City => city !== null);
        
        // Remove duplicates based on name, state, and country combination
        const uniqueCities: City[] = [];
        const seen = new Set<string>();
        
        for (const city of cities) {
          // Create a unique key from name, state, and country (case-insensitive)
          const key = `${city.name.toLowerCase().trim()}_${city.state.toLowerCase().trim()}_${city.country.toLowerCase().trim()}`;
          
          if (!seen.has(key)) {
            seen.add(key);
            uniqueCities.push(city);
          }
        }
        
        setSuggestions(uniqueCities);
      } else if (data.status === 'REQUEST_DENIED') {
        Alert.alert(
          'API Error',
          'Google Places API request denied. Please check your API key and ensure Places API is enabled.'
        );
        setSuggestions([]);
      } else {
        setSuggestions([]);
      }
    } catch (error) {
      console.error('Error searching cities:', error);
      Alert.alert('Error', 'Failed to search cities. Please check your internet connection.');
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  };

  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const R = 6371; // Earth's radius in kilometers
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const calculateBearing = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const lat1Rad = lat1 * (Math.PI / 180);
    const lat2Rad = lat2 * (Math.PI / 180);
    const y = Math.sin(dLon) * Math.cos(lat2Rad);
    const x =
      Math.cos(lat1Rad) * Math.sin(lat2Rad) -
      Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon);
    let bearing = Math.atan2(y, x) * (180 / Math.PI);
    bearing = (bearing + 360) % 360;
    return bearing;
  };

  const selectCity = (city: City) => {
    setSelectedCity(city);
    // Build display string with state if available
    const locationParts = [city.name];
    if (city.state) {
      locationParts.push(city.state);
    }
    locationParts.push(city.country);
    setSearchQuery(locationParts.join(', '));
    setSuggestions([]);
  };

  // Calculate arrow rotation relative to compass
  const getArrowRotation = (): number => {
    if (bearing === null) return 0;
    // Arrow should point to the city direction
    // We need to subtract compass heading to get relative rotation
    // This makes the arrow point in the direction of the city relative to device orientation
    let rotation = bearing - compassHeading;

    // Normalize to 0-360 range for continuous rotation
    rotation = (rotation + 360) % 360;

    return rotation;
  };

  // Calculate arrow rotation to point to city
  const getArrowRotationAngle = (): number => {
    // ArrowBigUp icon points "up" (north/0°) by default
    // We need to rotate it to point in the direction of the city
    // The rotation is the relative angle from device orientation to city direction
    const rotation = getArrowRotation();
    return rotation;
  };

  const getDirectionName = (bearing: number): string => {
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const index = Math.round(bearing / 45) % 8;
    return directions[index];
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Navbar */}
      <View style={styles.navbar}>
        <Text style={styles.navbarTitle}>📍 Where Is This</Text>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <TextInput
            style={styles.searchInput}
            placeholder="Search for a city..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor="#999"
          />
          {loading && (
            <ActivityIndicator size="small" color="#007AFF" style={styles.loader} />
          )}
        </View>

        {/* Suggestions */}
        {suggestions.length > 0 && (
          <View style={styles.suggestionsContainer}>
            {suggestions.map((city, index) => (
              <TouchableOpacity
                key={index}
                style={styles.suggestionItem}
                onPress={() => selectCity(city)}
              >
                <Text style={styles.suggestionText}>
                  {city.name}{city.state ? `, ${city.state}` : ''}, {city.country}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Compass Arrow */}
        {selectedCity && (
          <View style={styles.compassContainer}>
            <View style={[styles.arrowHeadContainer, { transform: [{ rotate: `${getArrowRotationAngle()}deg` }] }]}>
              <ArrowBigUp size={90} color="black" />
            </View>
          </View>
        )}

        {/* Distance Display */}
        {selectedCity && distance !== null && (
          <View style={styles.distanceContainer}>
            <Text style={styles.distanceLabel}>Distance to {selectedCity.name}</Text>
            <Text style={styles.distanceValue}>
              {distance.toFixed(2)} km
            </Text>
            {bearing !== null && (
              <Text style={styles.directionText}>
                Direction: {getDirectionName(bearing)} ({bearing.toFixed(1)}°)
              </Text>
            )}
            <Text style={styles.debugText}>
              Compass: {compassHeading.toFixed(1)}° | Arrow Rot: {getArrowRotation().toFixed(1)}°
            </Text>
          </View>
        )}

        {/* Instructions */}
        {!selectedCity && (
          <View style={styles.instructionsContainer}>
            <Text style={styles.instructionsText}>
              Search for a city to see its distance and direction from your current location.
            </Text>
          </View>
        )}

        {/* Location Status */}
        {!locationPermission && (
          <View style={styles.warningContainer}>
            <Text style={styles.warningText}>
              Location permission is required for this app to work.
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  navbar: {
    backgroundColor: '#007AFF',
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: 15,
    paddingHorizontal: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 5,
  },
  navbarTitle: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 20,
    alignItems: 'center',
  },
  searchContainer: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 15,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  loader: {
    marginLeft: 10,
  },
  suggestionsContainer: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 10,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#ddd',
    maxHeight: 260,
  },
  suggestionItem: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  suggestionText: {
    fontSize: 16,
    color: '#333',
  },
  compassContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 40,
    minHeight: 200,
  },
  arrowHeadContainer: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  distanceContainer: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 20,
    alignItems: 'center',
    marginTop: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  distanceLabel: {
    fontSize: 18,
    color: '#666',
    marginBottom: 10,
  },
  distanceValue: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#007AFF',
    marginBottom: 10,
  },
  directionText: {
    fontSize: 16,
    color: '#666',
  },
  debugText: {
    fontSize: 12,
    color: '#999',
    marginTop: 10,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  instructionsContainer: {
    marginTop: 40,
    padding: 20,
    backgroundColor: '#fff',
    borderRadius: 10,
    width: '100%',
  },
  instructionsText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
  },
  warningContainer: {
    marginTop: 20,
    padding: 15,
    backgroundColor: '#FFE5E5',
    borderRadius: 10,
    width: '100%',
  },
  warningText: {
    fontSize: 14,
    color: '#D32F2F',
    textAlign: 'center',
  },
});
