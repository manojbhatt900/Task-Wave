// assets/js/helper/locationService.js
// Ola/Uber-style location tracking system for TaskWave

import { db } from "../core/firebase.js";
import { doc, setDoc, updateDoc, getDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// Calculate distance between two coordinates using Haversine formula
function distanceKm(lat1, lon1, lat2, lon2) {
  if (!lat1 || !lon1 || !lat2 || !lon2) return Infinity;
  
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI/180) *
    Math.cos(lat2 * Math.PI/180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Get current location from browser
async function getCurrentLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation not supported by browser'));
      return;
    }
    
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude
        });
      },
      (error) => {
        // Handle different types of geolocation errors gracefully
        switch(error.code) {
          case error.PERMISSION_DENIED:
            reject(new Error('Location access denied by user'));
            break;
          case error.POSITION_UNAVAILABLE:
            reject(new Error('Location information is unavailable'));
            break;
          case error.TIMEOUT:
            reject(new Error('Location request timed out'));
            break;
          default:
            reject(new Error('An unknown error occurred while getting location'));
            break;
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 5000, // Reduced timeout to 5 seconds to prevent long waits
        maximumAge: 300000 // 5 minutes
      }
    );
  });
}

// Update worker's live location in separate collection
async function updateWorkerLiveLocation(uid, location) {
  if (!uid || !location) return;
  
  try {
    const locationRef = doc(db, 'worker_locations', uid);
    const locationData = {
      lat: location.lat,
      lng: location.lng,
      updatedAt: serverTimestamp(),
      source: "gps"
    };
    
    await setDoc(locationRef, locationData, { merge: true });
    console.log('Live location updated successfully');
    return { success: true, location: locationData };
  } catch (error) {
    console.error('Failed to update live location:', error);
    throw error;
  }
}

// Get worker's live location
async function getWorkerLiveLocation(uid) {
  if (!uid) return null;
  
  try {
    const locationRef = doc(db, 'worker_locations', uid);
    const locationSnap = await getDoc(locationRef);
    
    if (locationSnap.exists()) {
      return locationSnap.data();
    }
    return null;
  } catch (error) {
    console.error('Failed to get live location:', error);
    return null;
  }
}

// Check if worker has moved significantly (more than threshold km)
function hasMovedSignificantly(currentLocation, previousLocation, thresholdKm = 5) {
  if (!currentLocation || !previousLocation || !currentLocation.lat || !currentLocation.lng || 
      !previousLocation.lat || !previousLocation.lng) {
    return true; // If we don't have previous location, consider it as moved
  }
  
  const distance = distanceKm(
    previousLocation.lat, 
    previousLocation.lng, 
    currentLocation.lat, 
    currentLocation.lng
  );
  
  return distance > thresholdKm;
}

// Get nearby jobs based on worker's location
async function getNearbyJobs(workerLocation, radiusKm = 5) {
  if (!workerLocation) return [];
  
  // Note: This function would typically involve querying jobs within a radius
  // For now, it's a placeholder for the actual implementation
  console.log(`Finding jobs within ${radiusKm}km of worker location`);
  return [];
}

// Start live location tracking for worker
async function startLiveLocationTracking(uid, updateInterval = 300000) { // 5 minutes to reduce Firestore load
  if (!uid) return null;
  
  let trackingInterval = null;
  
  try {
    // Get initial location with error handling
    try {
      const initialLocation = await getCurrentLocation();
      await updateWorkerLiveLocation(uid, initialLocation);
    } catch (initialError) {
      console.warn('Failed to get initial location:', initialError.message);
      // Continue without initial location update
    }
    
    // Set up periodic updates
    trackingInterval = setInterval(async () => {
      try {
        const currentLocation = await getCurrentLocation();
        await updateWorkerLiveLocation(uid, currentLocation);
      } catch (error) {
        console.error('Error updating live location:', error);
        // Handle various error types gracefully - don't stop tracking
        if (error.message && error.message.includes('access denied')) { // Permission denied
          console.warn('Location permission denied, continuing without location tracking');
        } else if (error.message && error.message.includes('timeout')) { // Timeout
          console.warn('Location request timed out, will retry on next interval');
        } else if (error.message && error.message.includes('unavailable')) { // Position unavailable
          console.warn('Location information unavailable, will retry on next interval');
        } else {
          // For network/permission errors, continue tracking
          console.warn('Location update failed, will retry on next interval');
        }
      }
    }, updateInterval);
    
    return trackingInterval;
  } catch (error) {
    console.error('Error starting live location tracking:', error);
    if (trackingInterval) {
      clearInterval(trackingInterval);
    }
    // Don't throw error - allow app to continue
    return null;
  }
}

// Stop live location tracking
function stopLiveLocationTracking(trackingInterval) {
  if (trackingInterval) {
    clearInterval(trackingInterval);
    console.log('Live location tracking stopped');
  }
}

// Mark worker as offline
async function markWorkerOffline(uid) {
  if (!uid) return;
  
  try {
    const locationRef = doc(db, 'worker_locations', uid);
    await updateDoc(locationRef, {
      updatedAt: serverTimestamp(),
      source: "gps"
    });
    console.log('Worker marked as offline');
  } catch (error) {
    console.error('Failed to mark worker as offline:', error);
    throw error;
  }
}

export {
  distanceKm,
  getCurrentLocation,
  updateWorkerLiveLocation,
  getWorkerLiveLocation,
  hasMovedSignificantly,
  getNearbyJobs,
  startLiveLocationTracking,
  stopLiveLocationTracking,
  markWorkerOffline
};