// assets/js/helper/location.js
// Comprehensive location management system for TaskWave

import { db } from "../core/firebase.js";
import { doc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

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
        reject(error);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000 // 5 minutes
      }
    );
  });
}

// Get city from coordinates using reverse geocoding
async function getCityFromCoordinates(lat, lng) {
  try {
    // Using OpenStreetMap Nominatim API for reverse geocoding
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&addressdetails=1`
    );
    const data = await response.json();
    return data.address?.city || data.address?.town || data.address?.village || data.display_name || null;
  } catch (error) {
    console.error('Error getting city from coordinates:', error);
    return null;
  }
}

// Update worker location in Firestore
async function updateWorkerLocation(uid, location, updateType = 'both') {
  if (!uid || !location || !location.lat || !location.lng) {
    throw new Error('Invalid UID or location data');
  }
  
  try {
    const workerRef = doc(db, 'workers', uid);
    
    const locationData = {
      lat: location.lat,
      lng: location.lng,
      city: await getCityFromCoordinates(location.lat, location.lng) || null,
      updatedAt: serverTimestamp()
    };
    
    let updateData = {};
    
    if (updateType === 'base' || updateType === 'both') {
      updateData['location.base'] = locationData;
    }
    
    if (updateType === 'current' || updateType === 'both') {
      updateData['location.current'] = locationData;
    }
    
    // Always update the general location field as well
    updateData.location = {
      base: updateType === 'current' ? null : locationData,
      current: updateType === 'base' ? null : locationData,
      updatedAt: serverTimestamp()
    };
    
    await updateDoc(workerRef, updateData);
    console.log('Location updated successfully in Firestore');
    
    return { success: true, location: locationData };
  } catch (error) {
    console.error('Failed to update location in Firestore:', error);
    throw error;
  }
}

// Check if location has changed significantly (more than 5km)
async function checkLocationChange(uid, currentLocation, thresholdKm = 5) {
  if (!uid || !currentLocation) return false;
  
  try {
    // In a real implementation, we would fetch the worker's current location from Firestore
    // For now, we'll return true to indicate that location change should be processed
    // This function would need to be enhanced to fetch and compare the current location
    return true;
  } catch (error) {
    console.error('Error checking location change:', error);
    return false;
  }
}

// Handle location permission safely
async function handleLocationPermission() {
  if (!navigator.geolocation) {
    throw new Error('Geolocation not supported by browser');
  }
  
  try {
    // Try to get permission without actually getting the location
    const permission = await navigator.permissions.query({ name: 'geolocation' });
    
    if (permission.state === 'denied') {
      throw new Error('Location permission denied');
    }
    
    if (permission.state === 'prompt') {
      // User will be prompted, let's try to get location to trigger the prompt
      await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          timeout: 1000,
          maximumAge: 0
        });
      });
    }
    
    return true;
  } catch (error) {
    if (error.code === 1 || error.message.includes('denied')) {
      throw new Error('Location permission denied. Please enable location access in your browser settings.');
    }
    throw error;
  }
}

// Export all functions
export {
  distanceKm,
  getCurrentLocation,
  getCityFromCoordinates,
  updateWorkerLocation,
  checkLocationChange,
  handleLocationPermission
};