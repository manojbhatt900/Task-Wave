// assets/js/worker/dashboard.js
// Worker dashboard: shows earnings and nearby jobs; accept/skip logic

import { auth, db, app } from "../core/firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { collection, query, where, onSnapshot, updateDoc, doc, serverTimestamp, getDocs, arrayUnion, runTransaction, getDoc, addDoc, orderBy, limit, setDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getFunctions, httpsCallable, connectFunctionsEmulator } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-functions.js";
import { fetchUserRecord } from "../core/auth-core.js";
import { updateWorkerLiveLocation, startLiveLocationTracking, stopLiveLocationTracking, markWorkerOffline, getCurrentLocation, distanceKm } from "../helper/locationService.js";

// SECURITY: Initialize Cloud Functions for secure OTP generation
// SECURITY: Specify region to match function deployment (asia-south1)
const functions = getFunctions(app, "asia-south1");
// Connect to emulator in development
if (typeof location !== "undefined" && (location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
  try {
    connectFunctionsEmulator(functions, "localhost", 5001);
    console.log("✅ Connected to Functions emulator");
  } catch (err) {
    console.warn("⚠️ Functions emulator connection skipped:", err);
  }
}

// Function to update live location separately from profile
async function updateLiveLocation(uid, location) {
  try {
    const workerRef = doc(db, 'workers', uid);
    await updateDoc(workerRef, {
      location: {
        lat: location.lat,
        lng: location.lng,
        source: location.source || 'gps',
        updatedAt: serverTimestamp()
      }
    });
    console.log('Live location updated successfully');
  } catch (err) {
    console.error('Failed to update live location:', err);
    throw err;
  }
}

// SECURITY: OTP verification using Cloud Function
async function verifyJobOTP(jobId, otp) {
  try {
    // SECURITY: Call Cloud Function for OTP verification
    const verifyOTP = httpsCallable(functions, "verifyJobOTP");
    const result = await verifyOTP({ jobId: jobId, otp: otp });
    
    // SECURITY: Validate response structure
    if (!result.data || !result.data.success) {
      throw new Error("Invalid response from OTP verification service");
    }
    
    return {
      success: result.data.success,
      jobId: result.data.jobId,
      message: result.data.message || "Job completed successfully",
      adminCommission: result.data.adminCommission,
      workerEarning: result.data.workerEarning
    };
  } catch (err) {
    // SECURITY: Detailed error handling for user feedback
    console.error("OTP verification failed:", err);
    
    let userMessage = "Failed to verify OTP. ";
    if (err.code === "unauthenticated") {
      userMessage = "Unauthorized access";
    } else if (err.code === "permission-denied") {
      userMessage = "You don't have permission to complete this job.";
    } else if (err.code === "not-found") {
      userMessage = "Job not found.";
    } else if (err.code === "invalid-argument") {
      userMessage = "Invalid OTP";
    } else if (err.code === "failed-precondition") {
      if (err.message && err.message.includes("expired")) {
        userMessage = "OTP expired. Please generate again.";
      } else if (err.message && err.message.includes("attempts")) {
        userMessage = "Too many attempts. Please regenerate OTP.";
      } else if (err.message && err.message.includes("completed")) {
        userMessage = "Job already completed";
      } else {
        userMessage = err.message || "Cannot complete job. Job status is invalid or OTP expired.";
      }
    } else {
      userMessage = err.message || "Please try again or contact support.";
    }
    
    throw new Error(userMessage);
  }
}

// SECURITY: Secure OTP generation using Cloud Function
// SECURITY: NO FALLBACK in production - Cloud Functions are required for security
async function generateSecureOTP(jobId) {
  try {
    // SECURITY: Call Cloud Function with proper error handling
    const generateOTP = httpsCallable(functions, "generateJobOTP");
    const result = await generateOTP({ jobId: jobId });
    
    // SECURITY: Validate response structure
    if (!result.data || !result.data.otp) {
      throw new Error("Invalid response from OTP generation service");
    }
    
    // Return full response data for better user feedback
    return {
      otp: result.data.otp,
      jobId: result.data.jobId,
      expiresInMinutes: result.data.expiresInMinutes || 15,
      message: result.data.message || "OTP generated successfully"
    };
  } catch (err) {
    // SECURITY: Detailed error logging for debugging
    console.error("OTP generation failed:", err);
    
    // SECURITY: Provide user-friendly error messages based on error type
    let userMessage = "Failed to generate OTP. ";
    if (err.code === "unauthenticated") {
      userMessage += "Please sign in again.";
    } else if (err.code === "permission-denied") {
      userMessage += "You don't have permission to generate OTP for this job.";
    } else if (err.code === "not-found") {
      userMessage += "Job not found.";
    } else if (err.code === "failed-precondition") {
      userMessage += err.message || "Job is not in the correct status.";
    } else {
      userMessage += "Please try again or contact support.";
    }
    
    throw new Error(userMessage);
  }
}

const greetingEl = document.getElementById('greeting');
const nearbyList = document.getElementById('nearby-list');
const earningsAmount = document.getElementById('earnings-amount');
const jobsCompleted = document.getElementById('jobs-completed');

// Live location tracking interval
let liveLocationInterval = null;

// New UI elements for redesigned dashboard
const assignedJobsList = document.getElementById('assigned-jobs-list');
const homeAssignedJobs = document.getElementById('home-assigned-jobs');
const assignedCountBadge = document.getElementById('assigned-count-badge');
const assignedJobsCountEl = document.getElementById('assigned-jobs-count');

// Tab navigation setup
function initTabNavigation() {
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');
  
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.dataset.tab;
      
      // Remove active from all
      tabBtns.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));
      
      // Add active to clicked
      btn.classList.add('active');
      const targetContent = document.getElementById(`tab-${tabId}`);
      if (targetContent) targetContent.classList.add('active');
    });
  });
  
  // View all buttons
  document.querySelectorAll('.view-all-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const gotoTab = btn.dataset.goto;
      const targetTabBtn = document.querySelector(`.tab-btn[data-tab="${gotoTab}"]`);
      if (targetTabBtn) targetTabBtn.click();
    });
  });
  
  // Edit profile button
  const editProfileBtn = document.getElementById('edit-profile-btn');
  if (editProfileBtn) {
    editProfileBtn.addEventListener('click', () => {
      const profileTabBtn = document.querySelector('.tab-btn[data-tab="profile"]');
      if (profileTabBtn) profileTabBtn.click();
    });
  }
}

// Calculate distance between two coordinates using Haversine formula
// Function is now imported from locationService.js
// This function is kept for compatibility with existing code that uses it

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

// Handle location permission safely
async function handleLocationPermission() {
  if (!navigator.geolocation) {
    throw new Error('Geolocation not supported by browser');
  }
  
  try {
    // Try to get permission without actually getting the location
    const permission = await navigator.permissions?.query({ name: 'geolocation' });
    
    if (permission?.state === 'denied') {
      throw new Error('Location permission denied');
    }
    
    if (permission?.state === 'prompt') {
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
    if (error.code === 1 || error.message?.includes('denied')) {
      throw new Error('Location permission denied. Please enable location access in your browser settings.');
    }
    throw error;
  }
}

let currentUser = null;
let currentLocation = null;
let workerRecord = null;
let workerApproved = false;
let workerProfileCompleted = false;

// Profile UI elements - Updated for new design
const logoutBtn = document.getElementById('logout-btn');
const workerNameEl = document.getElementById('worker-name');
const workerEmailDisplayEl = document.getElementById('worker-email-display');
const workerStatusBadge = document.getElementById('worker-status-badge');
const workerRatingBadge = document.getElementById('worker-rating-badge');
const approvalAlert = document.getElementById('approval-alert');
const profileStatus = document.getElementById('profile-status');
const aadharVerifiedStatus = document.getElementById('aadhar-verified-status');
const profileCompletedStatus = document.getElementById('profile-completed-status');
const avgRatingEl = document.getElementById('avg-rating');
const todayEarningsEl = document.getElementById('today-earnings');
const todayJobsEl = document.getElementById('today-jobs');

// Legacy compatibility
const emailEl = workerEmailDisplayEl;
const statusEl = workerStatusBadge;
const ratingEl = workerRatingBadge;

// Initialize location from live location system
async function initLocationFromProfile(uid) {
  // Try to get current location for initial setup
  if (navigator.geolocation) {
    try {
      const position = await getCurrentLocation();
      currentLocation = { lat: position.lat, lng: position.lng };
      workerLocation = { lat: position.lat, lng: position.lng };
      
      // Update live location in Firestore
      await updateWorkerLiveLocation(uid, position);
    } catch (error) {
      console.warn('Failed to get initial location:', error);
      
      // Handle location permission denied or timeout
      handleLocationPermissionError(error);
    }
  }
}

// SECURITY: Listen for nearby jobs (status searching) and show ones within 5km
// Jobs only show if profile is complete AND admin approved
let unsubJobs = null;
function listenNearbyJobs() {
  if (unsubJobs) unsubJobs();
  
  // SECURITY: Only listen to jobs if profile is complete
  if (!workerProfileCompleted) {
    if (nearbyList) {
      nearbyList.textContent = 'Please complete your profile to see jobs';
    }
    return;
  }
  
  // SECURITY: Only show jobs if admin approved
  if (!workerApproved) {
    if (nearbyList) {
      nearbyList.textContent = 'Your profile is pending admin approval. You will see jobs after approval.';
    }
    return;
  }
  
  const q = query(collection(db, 'jobs'), where('status', '==', 'searching'));
  unsubJobs = onSnapshot(q, (snap) => {
    const items = [];
    snap.forEach(d => items.push({ id: d.id, data: d.data() }));
    renderNearby(items);
  }, (err) => {
    console.error('Nearby jobs snapshot error', err);
    if (nearbyList) nearbyList.textContent = 'Error loading jobs';
  });
}

// SECURITY: Listen for assigned jobs (status assigned) for current worker
let unsubAssignedJobs = null;
function listenAssignedJobs(workerId) {
  if (!assignedJobsList) return;
  if (unsubAssignedJobs) unsubAssignedJobs();
  if (!workerId) {
    assignedJobsList.textContent = 'Not signed in';
    return;
  }
  
  // SECURITY: Query jobs assigned to this worker with status 'assigned'
  const q = query(
    collection(db, 'jobs'),
    where('workerId', '==', workerId),
    where('status', '==', 'assigned')
  );
  
  unsubAssignedJobs = onSnapshot(q, (snap) => {
    const items = [];
    snap.forEach(d => items.push({ id: d.id, data: d.data() }));
    renderAssignedJobs(items);
  }, (err) => {
    console.error('Assigned jobs snapshot error', err);
    if (assignedJobsList) assignedJobsList.textContent = 'Error loading assigned jobs';
  });
}

// SECURITY: Render assigned jobs with OTP input and Complete button
function renderAssignedJobs(items) {
  // Update count badges
  const count = items ? items.length : 0;
  if (assignedCountBadge) assignedCountBadge.textContent = count;
  if (assignedJobsCountEl) assignedJobsCountEl.textContent = count;
  
  // Render to main list
  if (assignedJobsList) {
    assignedJobsList.textContent = '';
    
    if (!items || items.length === 0) {
      const emptyMsg = document.createElement('div');
      emptyMsg.className = 'empty-state';
      emptyMsg.textContent = 'No assigned jobs. Accept jobs from nearby section below.';
      assignedJobsList.appendChild(emptyMsg);
    } else {
      items.forEach(it => renderSingleAssignedJob(it, assignedJobsList));
    }
  }
  
  // Render to home preview (max 2 items)
  if (homeAssignedJobs) {
    homeAssignedJobs.textContent = '';
    
    if (!items || items.length === 0) {
      const emptyMsg = document.createElement('div');
      emptyMsg.className = 'empty-state';
      emptyMsg.textContent = 'No assigned jobs. Accept jobs from the Jobs tab.';
      homeAssignedJobs.appendChild(emptyMsg);
    } else {
      items.slice(0, 2).forEach(it => renderSingleAssignedJob(it, homeAssignedJobs));
      
      if (items.length > 2) {
        const moreMsg = document.createElement('div');
        moreMsg.style.textAlign = 'center';
        moreMsg.style.padding = '12px';
        moreMsg.style.color = '#6366f1';
        moreMsg.style.cursor = 'pointer';
        moreMsg.textContent = `+${items.length - 2} more jobs →`;
        moreMsg.addEventListener('click', () => {
          const jobsTab = document.querySelector('.tab-btn[data-tab="jobs"]');
          if (jobsTab) jobsTab.click();
        });
        homeAssignedJobs.appendChild(moreMsg);
      }
    }
  }
}

// Render single assigned job item
function renderSingleAssignedJob(it, container) {
  if (!container) return;
  
  const d = it.data;
  const div = document.createElement('div');
  div.className = 'assigned-job-item';
  div.setAttribute('data-job-id', it.id);
  
  // Job details
  const leftDiv = document.createElement('div');
  leftDiv.className = 'job-details';
  
  const title = document.createElement('strong');
  const titleText = d.jobTitle || d.title || '(no title)';
  title.textContent = titleText;
  leftDiv.appendChild(title);
  
  const meta = document.createElement('small');
  const jobTypeText = d.jobType || '';
  const workerTypeText = d.workerType || '';
  const priceText = String(d.price || d.budget || 0);
  meta.textContent = `${jobTypeText} • ${workerTypeText} • ₹${priceText}`;
  leftDiv.appendChild(meta);
  
  const status = document.createElement('div');
  status.className = 'job-status';
  status.textContent = `Status: ${d.status || 'assigned'}`;
  leftDiv.appendChild(status);
  
  // Show job location if available
  if (d.location && d.location.lat && d.location.lng) {
    const locationDiv = document.createElement('div');
    locationDiv.className = 'job-location';
    locationDiv.style.marginTop = '8px';
    locationDiv.style.fontSize = '12px';
    locationDiv.style.color = '#666';
    
    // Show coordinates
    const coordsSpan = document.createElement('span');
    coordsSpan.textContent = `📍 ${d.location.lat.toFixed(6)}, ${d.location.lng.toFixed(6)}`;
    locationDiv.appendChild(coordsSpan);
    
    // Add 'Open in Google Maps' button
    const mapBtn = document.createElement('button');
    mapBtn.type = 'button';
    mapBtn.textContent = 'Open in Maps';
    mapBtn.style.marginLeft = '8px';
    mapBtn.style.fontSize = '10px';
    mapBtn.style.padding = '4px 8px';
    mapBtn.style.background = '#4285f4';
    mapBtn.style.color = 'white';
    mapBtn.style.border = 'none';
    mapBtn.style.borderRadius = '4px';
    mapBtn.style.cursor = 'pointer';
    
    mapBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const lat = d.location.lat;
      const lng = d.location.lng;
      const mapUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
      window.open(mapUrl, '_blank');
    });
    
    locationDiv.appendChild(mapBtn);
    leftDiv.appendChild(locationDiv);
  }
  
  div.appendChild(leftDiv);
  
  // OTP input and Complete button section
  const actionsDiv = document.createElement('div');
  actionsDiv.className = 'job-complete-actions';
  
  const otpLabel = document.createElement('label');
  otpLabel.textContent = 'Enter OTP: ';
  
  const otpInput = document.createElement('input');
  otpInput.type = 'text';
  otpInput.inputMode = 'numeric';
  otpInput.pattern = '[0-9]{4}';
  otpInput.maxLength = 4;
  otpInput.placeholder = '0000';
  otpInput.className = 'otp-input';
  otpInput.setAttribute('data-job-id', it.id);
  
  otpLabel.appendChild(otpInput);
  actionsDiv.appendChild(otpLabel);
  
  const completeBtn = document.createElement('button');
  completeBtn.className = 'complete-job-btn';
  completeBtn.textContent = 'Complete Job';
  completeBtn.setAttribute('data-job-id', it.id);
  completeBtn.setAttribute('data-action', 'complete');
  actionsDiv.appendChild(completeBtn);
  
  div.appendChild(actionsDiv);
  container.appendChild(div);
}

// SECURITY: Render jobs using safe DOM methods to prevent XSS from user-generated content
function renderNearby(items) {
  if (!nearbyList) return;
  // SECURITY: Clear list safely without innerHTML
  nearbyList.textContent = '';
  
  // SECURITY: Show contextual prompt about profile / approval
  const promptEl = document.getElementById('profile-prompt');
  const promptText = document.getElementById('profile-prompt-text');
  if (promptEl && promptText) {
    if (!workerProfileCompleted) {
      promptText.textContent = '⚠️ Please complete your profile to see and accept jobs.';
      promptEl.style.display = 'block';
    } else if (!workerApproved) {
      promptText.textContent = '⏳ Profile completed — waiting for admin approval to accept jobs. Jobs will appear after admin approval.';
      promptEl.style.display = 'block';
    } else {
      promptEl.style.display = 'none';
    }
  }
  
  // SECURITY: Don't show any jobs if profile not complete or not approved
  if (!workerProfileCompleted || !workerApproved) {
    const emptyMsg = document.createElement('div');
    emptyMsg.style.padding = '16px';
    emptyMsg.style.textAlign = 'center';
    emptyMsg.style.color = '#666';
    emptyMsg.style.background = '#fff8e6';
    emptyMsg.style.borderRadius = '8px';
    emptyMsg.style.border = '2px solid #ffb84d';
    if (!workerProfileCompleted) {
      emptyMsg.textContent = '⚠️ Please complete your profile to see nearby jobs';
    } else {
      emptyMsg.textContent = '⏳ Waiting for admin approval. Jobs will appear after approval.';
    }
    nearbyList.appendChild(emptyMsg);
    return;
  }
  
  // SECURITY: Filter jobs within job's radius
  // Only show jobs if worker profile is complete AND admin approved
  const filtered = items.filter(it => {
    const loc = it.data.location;
    const radiusKm = it.data.radiusKm || 5; // Default to 5km if no radius specified
    
    if (!loc || !loc.lat) return true; // show jobs without location
    if (!currentLocation || !currentLocation.lat) return true; // show all if worker location not available
    
    const distance = distanceKm(loc.lat, loc.lng, currentLocation.lat, currentLocation.lng);
    return distance <= radiusKm; // Filter by job's specific radius
  });
  
  if (filtered.length === 0) { 
    const emptyMsg = document.createElement('div');
    emptyMsg.textContent = 'No nearby jobs within your area';
    emptyMsg.style.padding = '16px';
    emptyMsg.style.textAlign = 'center';
    emptyMsg.style.color = '#666';
    nearbyList.appendChild(emptyMsg);
    return; 
  }
  
  filtered.forEach(it => {
    const d = it.data;
    const div = document.createElement('div');
    div.className = 'job-item';
    const left = document.createElement('div'); 
    left.className = 'left';
    const title = document.createElement('strong');
    
    // SECURITY: Use textContent to prevent XSS - sanitize user input
    const titleText = d.jobTitle || d.title || '(no title)';
    title.textContent = titleText;
    
    // Add DEV badge if applicable (create element safely)
    if (d.dev) {
      const devBadge = document.createElement('span');
      devBadge.className = 'dev-badge';
      devBadge.textContent = 'DEV';
      title.appendChild(document.createTextNode(' '));
      title.appendChild(devBadge);
    }
    
    left.appendChild(title);
    const meta = document.createElement('small'); 
    const jobTypeText = d.jobType || '';
    const workerTypeText = d.workerType || '';
    const priceText = String(d.price || d.budget || 0);
    meta.textContent = `${jobTypeText} • ${workerTypeText} • ₹${priceText}`;
    left.appendChild(meta);
    
    // Show job location and distance if available
    if (d.location && d.location.lat && d.location.lng && currentLocation && currentLocation.lat) {
      const locationMeta = document.createElement('div');
      locationMeta.style.fontSize = '12px';
      locationMeta.style.color = '#666';
      locationMeta.style.marginTop = '4px';
      
      const distance = distanceKm(d.location.lat, d.location.lng, currentLocation.lat, currentLocation.lng);
      locationMeta.textContent = `📍 ${d.location.lat.toFixed(6)}, ${d.location.lng.toFixed(6)} • ${distance.toFixed(1)} km away`;
      
      left.appendChild(locationMeta);
    }
    
    const actions = document.createElement('div'); 
    actions.className = 'job-actions';
    const btnAccept = document.createElement('button'); 
    btnAccept.className = 'accept'; 
    btnAccept.setAttribute('data-id', it.id); 
    btnAccept.setAttribute('data-action', 'accept');
    const canApply = !!(workerProfileCompleted && workerApproved);
    if (!canApply) {
      btnAccept.disabled = true;
      btnAccept.textContent = !workerProfileCompleted ? 'Complete profile to apply' : 'Awaiting approval';
      div.classList.add('disabled');
    } else {
      btnAccept.disabled = false;
      btnAccept.textContent = 'Accept';
    }
    const btnSkip = document.createElement('button'); 
    btnSkip.className = 'skip'; 
    btnSkip.setAttribute('data-id', it.id); 
    btnSkip.setAttribute('data-action', 'skip'); 
    btnSkip.textContent = 'Skip';
    actions.appendChild(btnAccept); 
    actions.appendChild(btnSkip);
    div.appendChild(left); 
    div.appendChild(actions);
    nearbyList.appendChild(div);
  });
}

// --- Profile form helpers ---
function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = reject;
    fr.readAsDataURL(file);
  });
}

// Helper function to get file extension
const getFileExtension = (fileName) => {
  return fileName.split('.').pop().toLowerCase();
};

// SECURITY: Store worker's current location for job filtering
let workerLocation = null;

// Auto-fetch location function - now handled by live tracking
async function fetchWorkerLocation() {
  // Location is now fetched and updated automatically by live tracking
  console.log('Location fetching handled by live tracking');
}

function showProfileForm(rec) {
  const area = document.getElementById('profile-area');
  if (!area) return;
  const form = document.getElementById('profile-form');
  const msg = document.getElementById('profile-message');
  
  // Clear any existing values first
  document.getElementById('pf-name').value = '';
  document.getElementById('pf-bio').value = '';
  document.getElementById('pf-phone').value = '';
  document.getElementById('pf-address').value = '';
  document.getElementById('pf-skills').value = '';
  document.getElementById('pf-bank-name').value = '';
  document.getElementById('pf-bank-account').value = '';
  document.getElementById('pf-bank-ifsc').value = '';
  document.getElementById('pf-bank-bankname').value = '';
  document.getElementById('pf-bank-branch').value = '';
  
  // SECURITY: Prefill form fields if available
  if (rec && rec.data) {
    const data = rec.data;
    
    // Sanitize and set name field
    let nameValue = '';
    if (data.displayName && typeof data.displayName === 'string' && data.displayName.trim() !== '') {
      nameValue = data.displayName.trim();
      // Additional validation to avoid random text
      if (nameValue.toLowerCase() === 'rfrf' || nameValue.toLowerCase() === 'yes' || nameValue.toLowerCase() === 'test') {
        nameValue = '';
      }
    }
    document.getElementById('pf-name').value = nameValue;
    
    // Sanitize and set bio field
    let bioValue = '';
    if (data.bio && typeof data.bio === 'string') {
      bioValue = data.bio.trim();
    }
    document.getElementById('pf-bio').value = bioValue;
    
    // Sanitize and set phone field
    let phoneValue = '';
    if (data.phone && typeof data.phone === 'string') {
      phoneValue = data.phone.trim();
      // Validate phone format and avoid random text
      const phoneRegex = /^[6-9]\d{9}$/;
      if (!phoneRegex.test(phoneValue.replace(/\D/g, '')) && phoneValue !== '') {
        phoneValue = '';
      }
    }
    document.getElementById('pf-phone').value = phoneValue;
    
    // Sanitize and set address field
    let addressValue = '';
    if (data.address && typeof data.address === 'string') {
      addressValue = data.address.trim();
      // Avoid random text in address
      if (addressValue.toLowerCase() === 'rfrf' || addressValue.toLowerCase() === 'yes' || addressValue.toLowerCase() === 'test') {
        addressValue = '';
      }
    }
    document.getElementById('pf-address').value = addressValue;
    
    // Set skill type with validation
    const skillTypeValue = (data.skillType && typeof data.skillType === 'string') ? data.skillType : 'non-skilled';
    if (skillTypeValue === 'skilled' || skillTypeValue === 'non-skilled') {
      document.getElementById('pf-skillType').value = skillTypeValue;
    } else {
      document.getElementById('pf-skillType').value = 'non-skilled';
    }
    
    // Set skills with validation
    let skillsValue = '';
    if (Array.isArray(data.skills)) {
      // Filter out invalid skills
      const validSkills = data.skills.filter(skill => typeof skill === 'string' && skill.trim() !== '' && skill.toLowerCase() !== 'rfrf' && skill.toLowerCase() !== 'yes');
      skillsValue = validSkills.join(',');
    } else if (typeof data.skills === 'string') {
      skillsValue = data.skills;
    }
    document.getElementById('pf-skills').value = skillsValue;
    
    // SECURITY: Prefill bank account details
    if (data.bankDetails && typeof data.bankDetails === 'object') {
      const bankDetails = data.bankDetails;
      document.getElementById('pf-bank-name').value = (bankDetails.accountHolderName && typeof bankDetails.accountHolderName === 'string') ? bankDetails.accountHolderName : '';
      document.getElementById('pf-bank-account').value = (bankDetails.accountNumber && typeof bankDetails.accountNumber === 'string') ? bankDetails.accountNumber : '';
      document.getElementById('pf-bank-ifsc').value = (bankDetails.ifscCode && typeof bankDetails.ifscCode === 'string') ? bankDetails.ifscCode : '';
      document.getElementById('pf-bank-bankname').value = (bankDetails.bankName && typeof bankDetails.bankName === 'string') ? bankDetails.bankName : '';
      document.getElementById('pf-bank-branch').value = (bankDetails.branchName && typeof bankDetails.branchName === 'string') ? bankDetails.branchName : '';
    }
    

  }
  
  // SECURITY: Show Aadhaar verification status
  const aadhaarStatusEl = document.getElementById('aadhaar-verification-status');
  if (aadhaarStatusEl && rec && rec.data) {
    // Check for new aadhaar structure first, then fall back to old structure
    if (rec.data.aadhaar) {
      const status = rec.data.aadhaar.status;
      const xmlUploaded = rec.data.aadhaar.xmlUploaded;
        
      if (status === 'verified') {
        aadhaarStatusEl.textContent = '✓ Aadhaar verified by admin';
        aadhaarStatusEl.className = 'field-status verified';
        aadhaarStatusEl.style.display = 'block';
      } else if (status === 'rejected') {
        aadhaarStatusEl.textContent = '✗ Aadhaar rejected by admin';
        aadhaarStatusEl.className = 'field-status rejected';
        aadhaarStatusEl.style.display = 'block';
      } else if (xmlUploaded) {
        aadhaarStatusEl.textContent = '⏳ Aadhaar verification pending';
        aadhaarStatusEl.className = 'field-status pending';
        aadhaarStatusEl.style.display = 'block';
      } else {
        aadhaarStatusEl.textContent = ' Aadhaar not uploaded';
        aadhaarStatusEl.className = 'field-status';
        aadhaarStatusEl.style.display = 'none';
      }
    } else if (rec.data.aadharVerified === true) {
      aadhaarStatusEl.textContent = '✓ Aadhaar verified by admin';
      aadhaarStatusEl.className = 'field-status verified';
      aadhaarStatusEl.style.display = 'block';
    } else if (rec.data.aadharNumber) {
      aadhaarStatusEl.textContent = '⏳ Aadhaar verification pending';
      aadhaarStatusEl.className = 'field-status pending';
      aadhaarStatusEl.style.display = 'block';
    } else {
      aadhaarStatusEl.textContent = ' Aadhaar not uploaded';
      aadhaarStatusEl.className = 'field-status';
      aadhaarStatusEl.style.display = 'none';
    }
  }
    
    
    
    
    

  
  // NOTE: Old Aadhar OTP verification handlers removed - now using Offline Aadhaar
  // Keeping this comment for reference - handlers no longer needed
  
  // Certificate input visibility
  const certBlock = document.getElementById('certificate-block');
  const skillDocBlock = document.getElementById('skill-doc-block');
  const skillTypeSelect = document.getElementById('pf-skillType');
  
  // Set initial certificate visibility based on current skillType value
  if (certBlock && skillTypeSelect) {
    certBlock.style.display = skillTypeSelect.value === 'skilled' ? 'block' : 'none';
  }
  
  // Set initial skill document visibility based on current skillType value
  if (skillDocBlock && skillTypeSelect) {
    skillDocBlock.style.display = skillTypeSelect.value === 'skilled' ? 'block' : 'none';
  }
  
  // Update visibility when skillType changes
  if (skillTypeSelect) {
    skillTypeSelect.addEventListener('change', (e) => {
      if (certBlock) {
        certBlock.style.display = e.target.value === 'skilled' ? 'block' : 'none';
      }
      if (skillDocBlock) {
        skillDocBlock.style.display = e.target.value === 'skilled' ? 'block' : 'none';
      }
    });
  }

  // save handler
  // SECURITY: Add comprehensive validation for profile inputs and file uploads
  document.getElementById('pf-save').onclick = async () => {
    try {
      msg.style.color = '#c0392b';
      msg.textContent = 'Saving profile...';
      
      const displayName = document.getElementById('pf-name').value.trim();
      const bio = document.getElementById('pf-bio').value.trim();
      const phone = document.getElementById('pf-phone').value.trim();
      const address = document.getElementById('pf-address').value.trim();
      const skillType = document.getElementById('pf-skillType').value;
      const skillsInput = document.getElementById('pf-skills').value;
      const photoFile = document.getElementById('pf-photo').files[0];
      const offlineAadhaarFile = document.getElementById('pf-offline-aadhaar').files[0];
      const shareCode = document.getElementById('pf-share-code').value.trim();
      const certFile = document.getElementById('pf-certificate') ? document.getElementById('pf-certificate').files[0] : null;
      
      // SECURITY: Get existing worker data to check Aadhaar status (moved to beginning to prevent initialization error)
      const { getDoc } = await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js');
      const workerRef = doc(db, 'workers', currentUser.uid);
      const existingDoc = await getDoc(workerRef);
      const existingData = existingDoc.exists() ? existingDoc.data() : {};
      
      // SECURITY: Get bank account details
      const bankAccountHolderName = document.getElementById('pf-bank-name').value.trim();
      const bankAccountNumber = document.getElementById('pf-bank-account').value.trim();
      const bankIFSC = document.getElementById('pf-bank-ifsc').value.trim().toUpperCase();
      const bankName = document.getElementById('pf-bank-bankname').value.trim();
      const bankBranch = document.getElementById('pf-bank-branch').value.trim();
      
      // Enhanced validation for all fields
      if (!displayName || displayName.length === 0) {
        msg.textContent = 'Display name is required';
        msg.style.display = 'block';
        return;
      }
      
      // Additional validation to prevent random text in name
      if (displayName.toLowerCase() === 'rfrf' || displayName.toLowerCase() === 'yes' || displayName.toLowerCase() === 'test') {
        msg.textContent = 'Please enter a valid name';
        msg.style.display = 'block';
        return;
      }
      
      if (displayName.length > 100) {
        msg.textContent = 'Display name must be less than 100 characters';
        msg.style.display = 'block';
        return;
      }
      
      // SECURITY: Validate address
      if (!address || address.length === 0) {
        msg.textContent = 'Address is required';
        msg.style.display = 'block';
        return;
      }
      
      // Additional validation to prevent random text in address
      if (address.toLowerCase() === 'rfrf' || address.toLowerCase() === 'yes' || address.toLowerCase() === 'test') {
        msg.textContent = 'Please enter a valid address';
        msg.style.display = 'block';
        return;
      }
      
      if (address.length > 500) {
        msg.textContent = 'Address must be less than 500 characters';
        msg.style.display = 'block';
        return;
      }
      
      // SECURITY: Check if Aadhaar is already verified - prevent re-upload
      if (existingData.aadhaar && existingData.aadhaar.status === 'verified') {
        // If Aadhaar is already verified, we don't need to validate the file upload again
        console.log('Aadhaar already verified, skipping upload validation');
      } else {
        // SECURITY: Validate Offline Aadhaar file
        if (!offlineAadhaarFile) {
          msg.textContent = 'कृपया Offline Aadhaar फाइल upload करें (ZIP/XML)';
          msg.style.display = 'block';
          return;
        }
        
        // Validate file type
        const fileName = offlineAadhaarFile.name.toLowerCase();
        if (!fileName.endsWith('.zip') && !fileName.endsWith('.xml')) {
          msg.textContent = 'सिर्फ ZIP या XML फाइल allowed है';
          msg.style.display = 'block';
          return;
        }
        
        // Validate file size (max 5MB)
        if (offlineAadhaarFile.size > 5 * 1024 * 1024) {
          msg.textContent = 'फाइल size 5MB से कम होनी चाहिए';
          msg.style.display = 'block';
          return;
        }
        
        // SECURITY: Validate Share Code
        if (!shareCode || shareCode.length !== 4 || !/^\d{4}$/.test(shareCode)) {
          msg.textContent = 'कृपया 4-digit Share Code डालें';
          msg.style.display = 'block';
          return;
        }
      }
      
      // Location validation removed - now handled automatically
      
      // SECURITY: Validate bank account details
      if (!bankAccountHolderName || bankAccountHolderName.length === 0) {
        msg.textContent = 'Account holder name is required for payments';
        msg.style.display = 'block';
        return;
      }
      
      if (!bankAccountNumber || bankAccountNumber.length < 9) {
        msg.textContent = 'Please enter a valid bank account number';
        msg.style.display = 'block';
        return;
      }
      
      if (!bankIFSC || bankIFSC.length !== 11 || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(bankIFSC)) {
        msg.textContent = 'Please enter a valid 11-character IFSC code (e.g. SBIN0001234)';
        msg.style.display = 'block';
        return;
      }
      
      // SECURITY: Validate skill type
      if (skillType !== 'skilled' && skillType !== 'non-skilled') {
        msg.textContent = 'Invalid skill type selected';
        return;
      }
      
      // SECURITY: Validate skills array
      const skills = skillsInput.split(',').map(s => s.trim()).filter(Boolean);
      if (skills.length === 0) {
        msg.textContent = 'At least one skill is required';
        return;
      }
      
      // Additional validation to prevent random text in skills
      for (const skill of skills) {
        if (skill.toLowerCase() === 'rfrf' || skill.toLowerCase() === 'yes' || skill.toLowerCase() === 'test') {
          msg.textContent = 'Please enter valid skills';
          return;
        }
      }
      
      if (skills.length > 20) {
        msg.textContent = 'Maximum 20 skills allowed';
        return;
      }
      
      // SECURITY: Validate skill names length
      for (const skill of skills) {
        if (skill.length > 50) {
          msg.textContent = 'Each skill name must be less than 50 characters';
          return;
        }
      }
      
      // SECURITY: Validate phone number format (basic Indian phone validation)
      if (phone) {
        const phoneRegex = /^[6-9]\d{9}$/;  // Indian mobile number format
        if (!phoneRegex.test(phone.replace(/\D/g, ''))) {
          msg.textContent = 'Please enter a valid Indian mobile number (10 digits)';
          return;
        }
      }
      
      // SECURITY: Validate bio length
      if (bio && bio.length > 1000) {
        msg.textContent = 'Bio must be less than 1000 characters';
        return;
      }
      
      // SECURITY: File upload validation - size and type
      const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
      const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
      const ALLOWED_DOC_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
      
      // Validate photo file
      if (photoFile) {
        if (photoFile.size > MAX_FILE_SIZE) {
          msg.textContent = 'Photo file size must be less than 5MB';
          return;
        }
        if (!ALLOWED_IMAGE_TYPES.includes(photoFile.type)) {
          msg.textContent = 'Photo must be a JPEG, PNG, or WebP image';
          return;
        }
      }
      
      // Add bank proof document upload
      const bankProofFile = document.getElementById('pf-bank-proof') ? document.getElementById('pf-bank-proof').files[0] : null;
      
      // Validate certificate file (for skilled workers)
      if (skillType === 'skilled' && certFile) {
        if (certFile.size > MAX_FILE_SIZE) {
          msg.textContent = 'Certificate file size must be less than 5MB';
          return;
        }
        if (!ALLOWED_DOC_TYPES.includes(certFile.type)) {
          msg.textContent = 'Certificate must be a JPEG, PNG, or PDF file';
          return;
        }
      }
      
      // Validate bank proof file
      if (bankProofFile) {
        if (bankProofFile.size > MAX_FILE_SIZE) {
          msg.textContent = 'Bank proof file size must be less than 5MB';
          return;
        }
        if (!ALLOWED_DOC_TYPES.includes(bankProofFile.type)) {
          msg.textContent = 'Bank proof must be a JPEG, PNG, or PDF file';
          return;
        }
      }
      
      // Initialize Firebase Storage
      const { getStorage, ref: storageRef, uploadBytes, getDownloadURL } = await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js');
      const storage = getStorage(app);
      
      // SECURITY: Prepare basic profile data
      const profileUpdate = {
        displayName: displayName || currentUser.displayName || null,
        bio: bio || null,
        phone: phone || null,
        address: address || null,
        
        // Aadhaar verification system
        aadhaar: {
          status: existingData.aadhaar?.status || "not_uploaded",
          xmlUrl: existingData.aadhaar?.xmlUrl || null,
          uploadedAt: existingData.aadhaar?.uploadedAt || null,
          verifiedAt: existingData.aadhaar?.verifiedAt || null,
          verifiedBy: existingData.aadhaar?.verifiedBy || null,
          remarks: existingData.aadhaar?.remarks || "",
          xmlUploaded: existingData.aadhaar?.xmlUploaded || false
        },
        
        bank: {
          accountHolder: bankAccountHolderName || null,
          accountNumber: bankAccountNumber || null,
          ifsc: bankIFSC || null,
          bankName: bankName || null,
          branch: bankBranch || null,
          proofUrl: null, // Will be updated if bank proof is uploaded
          verified: existingData.bank?.verified || false,
          verifiedAt: existingData.bank?.verifiedAt || null,
          updatedAt: serverTimestamp()
        },
        
        skillType,
        skills,
        
        // Skill documents
        skillDocuments: existingData.skillDocuments || [],
        
        profileCompleted: true,
        profileSubmitted: true,  // Mark profile as submitted for review
        profileStatus: "pending",  // Status for admin review
        profileUpdatedAt: serverTimestamp(),
        createdAt: existingData.createdAt || serverTimestamp(),
        dev: (location.hostname === 'localhost'),
        
        // SECURITY: Preserve role and status (required by Firestore rules)
        role: existingData.role || 'worker',
        status: existingData.status || 'pending',
        
        // Location settings
        allowAutoLocationUpdate: document.getElementById('pf-allow-auto-location')?.checked ?? true
      };
      
      // Handle file uploads to Firebase Storage
      try {
        // Upload profile photo if provided
        if (photoFile) {
          const photoRef = storageRef(storage, `workers/${currentUser.uid}/profile/profile.jpg`);
          await uploadBytes(photoRef, photoFile);
          const photoUrl = await getDownloadURL(photoRef);
          profileUpdate.photoDataUrl = photoUrl;
        }
        
        // Upload certificate if provided (for skilled workers)
        if (certFile) {
          const certRef = storageRef(storage, `workers/${currentUser.uid}/profile/certificate.${getFileExtension(certFile.name)}`);
          await uploadBytes(certRef, certFile);
          const certUrl = await getDownloadURL(certRef);
          profileUpdate.certificate = certUrl;
        }
        
        // Upload Aadhaar XML file if provided and not already verified
        if (offlineAadhaarFile && !(existingData.aadhaar && existingData.aadhaar.status === 'verified')) {
          const aadhaarRef = storageRef(storage, `workers/${currentUser.uid}/profile/aadhaar.xml`);
          await uploadBytes(aadhaarRef, offlineAadhaarFile);
          const aadhaarUrl = await getDownloadURL(aadhaarRef);
          
          // Update aadhaar object with new values
          profileUpdate.aadhaar = {
            status: "pending",
            xmlUrl: aadhaarUrl,
            uploadedAt: serverTimestamp(),
            verifiedAt: null,
            verifiedBy: null,
            remarks: "",
            xmlUploaded: true
          };
        }
        
        // Upload bank proof document if provided
        if (bankProofFile) {
          const bankProofRef = storageRef(storage, `workers/${currentUser.uid}/profile/bank-proof.${getFileExtension(bankProofFile.name)}`);
          await uploadBytes(bankProofRef, bankProofFile);
          const bankProofUrl = await getDownloadURL(bankProofRef);
          profileUpdate.bank.proofUrl = bankProofUrl;
        }
        
        // Upload skill documents if provided
        const skillDocFile = document.getElementById('pf-skill-doc') ? document.getElementById('pf-skill-doc').files[0] : null;
        if (skillDocFile) {
          const skillDocRef = storageRef(storage, `workers/${currentUser.uid}/profile/skill-document.${getFileExtension(skillDocFile.name)}`);
          await uploadBytes(skillDocRef, skillDocFile);
          const skillDocUrl = await getDownloadURL(skillDocRef);
          
          // Add to skillDocuments array
          profileUpdate.skillDocuments.push({
            url: skillDocUrl,
            uploadedAt: serverTimestamp()
          });
        }
      } catch (uploadErr) {
        console.error('File upload error:', uploadErr);
        msg.style.color = '#c0392b';
        msg.style.background = '#ffebee';
        msg.style.display = 'block';
        msg.textContent = 'File upload failed: ' + uploadErr.message;
        return;
      }
      
      // Save profile using setDoc to ensure it works whether document exists or not
      await setDoc(workerRef, profileUpdate, { merge: true });
      
      // SECURITY: Process Aadhaar verification via Cloud Function if new file uploaded
      // Only process if Aadhaar is not already verified and file was uploaded
      if (offlineAadhaarFile && shareCode && offlineAadhaarFile.name && !(existingData.aadhaar && existingData.aadhaar.status === 'verified')) {
        try {
          const verifyAadhaar = httpsCallable(functions, 'verifyOfflineAadhaar');
          
          const result = await verifyAadhaar({
            xmlUrl: profileUpdate.aadhaar.xmlUrl,  // Use the uploaded URL
            shareCode: shareCode,
            fileName: offlineAadhaarFile.name
          });
          
          console.log('Aadhaar verification initiated:', result);
        } catch (aadhaarErr) {
          console.error('Aadhaar verification error:', aadhaarErr);
          // Still show success for profile update, but log the Aadhaar error
          msg.style.color = '#f39c12';
          msg.style.background = '#fef9e7';
          msg.textContent = 'Profile saved, but Aadhaar verification failed. Please try again later.';
          setTimeout(()=>{ if (msg) { msg.style.display = 'none'; msg.textContent=''; } }, 8000);
          return; // Don't continue to success message
        }
      }
      msg.style.color = '#27ae60';
      msg.style.background = '#e8f5e9';
      msg.style.display = 'block';
      msg.textContent = '✓ Profile saved successfully! Admin verification pending.'
      
      // refresh local state
      const rec2 = await fetchUserRecord(currentUser.uid);
      workerRecord = rec2;
      workerProfileCompleted = !!(rec2 && rec2.data && rec2.data.profileCompleted);
      workerApproved = !!(rec2 && rec2.data && rec2.data.status === 'approved');
      
      // show jobs area now (will only show jobs if approved)
      listenNearbyJobs();
      
      // Reload weekly payments after profile update
      if (currentUser) {
        loadWeeklyPayments(currentUser.uid);
      }
      
      // hide message after a while
      setTimeout(()=>{ if (msg) { msg.style.display = 'none'; msg.textContent=''; } }, 5000);
    } catch (err) {
      console.error('Failed to save profile', err);
      msg.style.color = '#c0392b';
      msg.style.background = '#ffebee';
      msg.style.display = 'block';
      // Provide more specific error messages
      if (err.code) {
        msg.textContent = 'Failed to save profile: ' + (err.message || 'Unknown error occurred');
      } else {
        msg.textContent = 'Failed to save profile: ' + (err.message || err || 'Unknown error occurred');
      }
    }
  };

  const cancelBtn = document.getElementById('pf-cancel');
  if (cancelBtn) {
    cancelBtn.onclick = () => {
      if (msg) {
        msg.style.display = 'none';
        msg.textContent = '';
      }
    };
  }
}

// Accept / Skip actions
// SECURITY: Use Firestore transactions to prevent race conditions and validate ownership
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  if (btn.disabled) return;
  const action = btn.getAttribute('data-action');
  const id = btn.getAttribute('data-id');
  if (!id) return;
  
  if (action === 'accept') {
    try {
      // SECURITY: Verify user is still authenticated before processing
      if (!currentUser || !auth.currentUser) {
        alert('Session expired. Please refresh and try again.');
        window.location.href = '/worker/login.html';
        return;
      }
      
      // SECURITY: Use transaction to atomically check and update job status
      // This prevents race conditions where multiple workers accept the same job
      // Firestore rules will enforce server-side that workerId matches auth.uid
      const jobRef = doc(db, 'jobs', id);
      
      await runTransaction(db, async (transaction) => {
        // Read the current job state
        const jobSnap = await transaction.get(jobRef);
        
        if (!jobSnap.exists()) {
          throw new Error('Job not found');
        }
        
        const jobData = jobSnap.data();
        
        // SECURITY: Prevent worker from accepting their own job
        if (jobData.userId === currentUser.uid) {
          throw new Error('You cannot accept your own job');
        }
        
        // SECURITY: Verify job is still available (not already assigned)
        if (jobData.status !== 'searching') {
          throw new Error('Job is no longer available');
        }
        
        // SECURITY: Verify worker is approved (client-side check, server rules will enforce)
        if (!workerApproved || !workerProfileCompleted) {
          throw new Error('You must complete your profile and be approved to accept jobs');
        }
        
        // Atomically update job status - transaction ensures no race condition
        // OTP will be generated and updated by Cloud Function after transaction completes
        transaction.update(jobRef, {
          status: 'assigned',
          workerId: currentUser.uid,
          assignedAt: serverTimestamp(),
          otp: null  // Will be set by Cloud Function
        });
      });
      
      // SECURITY: Generate secure OTP via Cloud Function after transaction succeeds
      try {
        const otpResult = await generateSecureOTP(id);
        console.log('Secure OTP generated for job:', id);
        
        // SECURITY: Display OTP to worker securely
        // In production, consider sending via SMS/email instead
        const otpDisplay = `Job Accepted!

OTP: ${otpResult.otp}

This OTP expires in ${otpResult.expiresInMinutes} minutes.

Share this OTP with the customer to verify job completion.`;
        alert(otpDisplay);
        
        // OTP is now stored in the job document by the Cloud Function
        console.log(`OTP ${otpResult.otp} generated and stored for job ${id}`);
      } catch (otpErr) {
        console.error('Failed to generate OTP (job still accepted):', otpErr);
        // Job is accepted but OTP generation failed - this should be logged and handled
        // SECURITY: Provide clear instructions for worker
        alert(`Job accepted successfully, but OTP generation failed.

Error: ${otpErr.message}

Please contact support or try generating OTP again from your job list.`);
      }
      
      // Refresh the job list to show updated status
      // The real-time listener will update automatically, but we can trigger a refresh
      console.log('Job accepted successfully');
    } catch (err) {
      console.error('Accept failed', err);
      alert(err.message || 'Failed to accept job. It may have been taken by another worker.');
    }
  }
  
  if (action === 'skip') {
    try {
      // SECURITY: For skip, we still want to verify job exists and worker is valid
      const jref = doc(db, 'jobs', id);
      const jobSnap = await getDoc(jref);
      
      if (!jobSnap.exists()) {
        console.warn('Job not found for skip');
        return;
      }
      
      // Add worker to skippedBy array (no race condition risk here)
      await updateDoc(jref, { skippedBy: arrayUnion(currentUser.uid) });
      console.log('Skipped', id);
    } catch (err) {
      console.error('Skip failed', err);
    }
  }
  
  // SECURITY: Handle job completion with OTP verification
  if (action === 'complete') {
    try {
      // SECURITY: Verify user is still authenticated
      if (!currentUser || !auth.currentUser) {
        alert('Session expired. Please refresh and try again.');
        window.location.href = '/worker/login.html';
        return;
      }
      
      // SECURITY: Get OTP from input field
      const otpInput = document.querySelector(`input.otp-input[data-job-id="${id}"]`);
      if (!otpInput) {
        alert('OTP input field not found');
        return;
      }
      
      const otp = otpInput.value.trim();
      
      // SECURITY: Validate OTP format
      if (!otp || otp.length !== 4 || !/^\d{4}$/.test(otp)) {
        alert('Please enter a valid 4-digit OTP');
        otpInput.focus();
        return;
      }
      
      // SECURITY: Disable button during verification (prevent double submission)
      const completeBtn = document.querySelector(`button.complete-job-btn[data-job-id="${id}"]`);
      if (completeBtn) {
        completeBtn.disabled = true;
        completeBtn.textContent = 'Verifying...';
      }
      
      // SECURITY: Verify OTP and complete job via Cloud Function
      const result = await verifyJobOTP(id, otp);
      
      if (result.success) {
        // SECURITY: Show success message with earnings information
        let successMessage = `✅ ${result.message}\n\nJob ${id} has been marked as completed.`;
        if (result.workerEarning !== undefined) {
          successMessage += `\n\nEarnings: ₹${result.workerEarning.toLocaleString('en-IN')}`;
        }
        if (result.adminCommission !== undefined) {
          successMessage += `\nAdmin Commission: ₹${result.adminCommission.toLocaleString('en-IN')}`;
        }
        alert(successMessage);
        
        // Clear OTP input
        otpInput.value = '';
        
        // Reload weekly payments after job completion
        if (currentUser) {
          loadWeeklyPayments(currentUser.uid);
        }
        
        // Job will automatically disappear from list due to real-time listener
        // (status changed from 'assigned' to 'completed')
        console.log('Job completed successfully:', id);
      }
    } catch (err) {
      console.error('Job completion failed:', err);
      alert(err.message || 'Failed to complete job. Please try again.');
      
      // SECURITY: Re-enable button on error
      const completeBtn = document.querySelector(`button.complete-job-btn[data-job-id="${id}"]`);
      if (completeBtn) {
        completeBtn.disabled = false;
        completeBtn.textContent = 'Complete Job';
      }
    }
  }
});

// SECURITY: Monitor auth state changes and redirect if user signs out
onAuthStateChanged(auth, async (user) => {
  // SECURITY: Enforce authentication - redirect if not signed in
  if (!user) { 
    currentUser = null;
    location.href = '/worker/login.html'; 
    return; 
  }
  currentUser = user;
  
  // Initialize tab navigation
  initTabNavigation();
  
  if (greetingEl) greetingEl.textContent = `Hello, ${user.displayName || user.email || 'Worker'}`;
  await initLocationFromProfile(user.uid);
  
  // verify role is worker
  try {
    const rec = await fetchUserRecord(user.uid);
    if (!rec || rec.data.role !== 'worker') {
      location.href = '/worker/login.html';
      return;
    }
    workerRecord = rec;
    workerProfileCompleted = !!(rec.data && rec.data.profileCompleted);
    workerApproved = !!(rec.data && rec.data.status === 'approved');
  } catch (e) {
    console.warn('Failed to verify worker role', e);
    // Handle offline errors gracefully
    if (e.message && e.message.includes('offline')) {
      console.warn('Device is offline, using cached data where available');
      workerProfileCompleted = false; // Default to incomplete when offline
      workerApproved = false; // Default to not approved when offline
    }
  }
  
  // Prepare profile form
  showProfileForm(workerRecord);

  // start listening for jobs
  listenNearbyJobs();
  listenAssignedJobs(user.uid);

  // populate profile info for new UI
  try {
    const rec2 = await fetchUserRecord(user.uid);
    if (rec2 && rec2.data) {
      const data = rec2.data;
      
      // Update profile summary card
      if (workerNameEl) workerNameEl.textContent = data.displayName || user.displayName || 'Worker';
      if (workerEmailDisplayEl) workerEmailDisplayEl.textContent = data.email || user.email || '';
      
      // Status badge
      const st = data.status || 'pending';
      if (workerStatusBadge) {
        workerStatusBadge.textContent = st.charAt(0).toUpperCase() + st.slice(1);
        workerStatusBadge.className = `badge ${st}`;
      }
      
      // Show approval alert if pending
      if (approvalAlert) {
        approvalAlert.style.display = st === 'pending' || st === 'rejected' ? 'flex' : 'none';
      }
      
      // Rating badge
      const ratingAvg = data.ratingAvg;
      const ratingCount = data.ratingCount || 0;
      if (workerRatingBadge) {
        if (ratingAvg !== undefined && ratingAvg !== null && ratingCount > 0) {
          workerRatingBadge.textContent = `⭐ ${ratingAvg.toFixed(1)} (${ratingCount})`;
        } else {
          workerRatingBadge.textContent = '⭐ No ratings';
        }
      }
      
      // Average rating stat
      if (avgRatingEl) {
        avgRatingEl.textContent = (ratingAvg !== undefined && ratingCount > 0) ? ratingAvg.toFixed(1) : '-';
      }
      
      // Profile status section
      if (profileStatus) {
        profileStatus.textContent = st === 'approved' ? 'Approved ✓' : st === 'rejected' ? 'Rejected ✗' : 'Pending Approval';
        profileStatus.className = `status-value ${st}`;
      }
      
      if (aadharVerifiedStatus) {
        // Check for new aadhaar structure first, then fall back to old structure
        const aadhaarStatus = data.aadhaar?.status || (data.aadharVerified ? 'verified' : 'not-provided');
        aadharVerifiedStatus.textContent = data.aadhaar ? 
          (data.aadhaar.status === 'verified' ? 'Verified ✓' : 
           data.aadhaar.status === 'rejected' ? 'Rejected ✗' : 
           data.aadhaar.xmlUploaded ? 'Pending Approval' : 'Not Uploaded') : 
          (data.aadharVerified ? 'Verified ✓' : 'Not Verified');
        
        const statusClass = data.aadhaar ? 
          (data.aadhaar.status === 'verified' ? 'approved' : 
           data.aadhaar.status === 'rejected' ? 'rejected' : 'pending') : 
          (data.aadharVerified ? 'approved' : 'pending');
          
        aadharVerifiedStatus.className = `status-value ${statusClass}`;
      }
      
      if (profileCompletedStatus) {
        profileCompletedStatus.textContent = data.profileCompleted ? 'Complete ✓' : 'Incomplete';
        profileCompletedStatus.className = `status-value ${data.profileCompleted ? 'approved' : 'pending'}`;
      }
    }
  } catch (e) {
    console.warn('Failed to read worker record for profile', e);
    // Handle offline errors gracefully
    if (e.message && e.message.includes('offline')) {
      console.warn('Device is offline, using cached data where available');
    }
  }

  // Logout button
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => { 
      try { await auth.signOut(); } catch(e){console.error(e);} 
      location.href='/worker/login.html'; 
    });
  }
  
  // Complete profile button
  const completeBtn = document.getElementById('complete-profile-btn'); 
  if (completeBtn) {
    completeBtn.addEventListener('click', () => { 
      const profileTabBtn = document.querySelector('.tab-btn[data-tab="profile"]');
      if (profileTabBtn) profileTabBtn.click();
    });
  }
  
  // Load weekly payment data
  loadWeeklyPayments(user.uid);

  // Initialize chat, SOS, and notifications
  initChatSupport();
  initSOS();
  initNotifications();
  startNotificationPolling();
});

// ============================================================
// WEEKLY PAYMENT SYSTEM
// ============================================================

// SECURITY: Load and display weekly payment summary
async function loadWeeklyPayments(workerId) {
  if (!workerId) return;
  
  try {
    // Get all completed jobs for this worker
    const completedJobsQuery = query(
      collection(db, 'jobs'),
      where('workerId', '==', workerId),
      where('status', '==', 'completed')
    );
    
    const snapshot = await getDocs(completedJobsQuery);
    const completedJobs = [];
    
    snapshot.forEach(doc => {
      const data = doc.data();
      completedJobs.push({
        id: doc.id,
        ...data,
        completedAt: data.completedAt?.toDate || null,
        workerEarning: data.workerEarning || data.price || 0
      });
    });
    
    // Calculate weekly earnings
    const now = new Date();
    const thisWeekStart = new Date(now);
    thisWeekStart.setDate(now.getDate() - now.getDay()); // Start of current week (Sunday)
    thisWeekStart.setHours(0, 0, 0, 0);
    
    const lastWeekStart = new Date(thisWeekStart);
    lastWeekStart.setDate(thisWeekStart.getDate() - 7);
    const lastWeekEnd = new Date(thisWeekStart);
    
    let thisWeekTotal = 0;
    let thisWeekJobs = 0;
    let lastWeekTotal = 0;
    let lastWeekJobs = 0;
    let totalPending = 0;
    
    completedJobs.forEach(job => {
      if (!job.completedAt) return;
      
      const completedDate = job.completedAt;
      const earning = job.workerEarning || 0;
      
      if (completedDate >= thisWeekStart) {
        thisWeekTotal += earning;
        thisWeekJobs++;
      } else if (completedDate >= lastWeekStart && completedDate < thisWeekEnd) {
        lastWeekTotal += earning;
        lastWeekJobs++;
      }
      
      // All completed jobs are pending payment (weekly system)
      totalPending += earning;
    });
    
    // Update UI
    const thisWeekAmountEl = document.getElementById('this-week-amount');
    const thisWeekJobsEl = document.getElementById('this-week-jobs');
    const lastWeekAmountEl = document.getElementById('last-week-amount');
    const lastWeekJobsEl = document.getElementById('last-week-jobs');
    const totalPendingEl = document.getElementById('total-pending');
    const paymentHistoryEl = document.getElementById('payment-history');
    
    if (thisWeekAmountEl) thisWeekAmountEl.textContent = thisWeekTotal.toLocaleString('en-IN');
    if (thisWeekJobsEl) thisWeekJobsEl.textContent = thisWeekJobs.toString();
    if (lastWeekAmountEl) lastWeekAmountEl.textContent = lastWeekTotal.toLocaleString('en-IN');
    if (lastWeekJobsEl) lastWeekJobsEl.textContent = lastWeekJobs.toString();
    if (totalPendingEl) totalPendingEl.textContent = totalPending.toLocaleString('en-IN');
    
    // Render payment history
    if (paymentHistoryEl) {
      paymentHistoryEl.textContent = '';
      
      if (completedJobs.length === 0) {
        const emptyMsg = document.createElement('div');
        emptyMsg.style.padding = '12px';
        emptyMsg.style.textAlign = 'center';
        emptyMsg.style.color = '#999';
        emptyMsg.textContent = 'No payment history yet. Complete jobs to see earnings.';
        paymentHistoryEl.appendChild(emptyMsg);
        return;
      }
      
      // Sort by completion date (newest first)
      completedJobs.sort((a, b) => {
        if (!a.completedAt) return 1;
        if (!b.completedAt) return -1;
        return b.completedAt - a.completedAt;
      });
      
      // Group by week for better display
      const groupedByWeek = {};
      completedJobs.forEach(job => {
        if (!job.completedAt) return;
        const weekStart = getWeekStart(job.completedAt);
        const weekKey = weekStart.toISOString().split('T')[0];
        
        if (!groupedByWeek[weekKey]) {
          groupedByWeek[weekKey] = {
            weekStart: weekStart,
            jobs: [],
            total: 0
          };
        }
        
        groupedByWeek[weekKey].jobs.push(job);
        groupedByWeek[weekKey].total += (job.workerEarning || 0);
      });
      
      // Display grouped payments
      Object.keys(groupedByWeek).sort().reverse().forEach(weekKey => {
        const weekData = groupedByWeek[weekKey];
        const weekEnd = new Date(weekData.weekStart);
        weekEnd.setDate(weekEnd.getDate() + 6);
        
        const weekDiv = document.createElement('div');
        weekDiv.style.padding = '12px';
        weekDiv.style.marginBottom = '12px';
        weekDiv.style.background = '#f9f9f9';
        weekDiv.style.borderRadius = '8px';
        weekDiv.style.borderLeft = '4px solid #3498db';
        
        const weekHeader = document.createElement('div');
        weekHeader.style.display = 'flex';
        weekHeader.style.justifyContent = 'space-between';
        weekHeader.style.alignItems = 'center';
        weekHeader.style.marginBottom = '8px';
        
        const weekTitle = document.createElement('strong');
        weekTitle.textContent = `Week of ${formatDate(weekData.weekStart)} - ${formatDate(weekEnd)}`;
        weekTitle.style.color = '#2c3e50';
        
        const weekTotal = document.createElement('strong');
        weekTotal.textContent = `₹${weekData.total.toLocaleString('en-IN')}`;
        weekTotal.style.color = '#27ae60';
        weekTotal.style.fontSize = '16px';
        
        weekHeader.appendChild(weekTitle);
        weekHeader.appendChild(weekTotal);
        weekDiv.appendChild(weekHeader);
        
        const jobsList = document.createElement('div');
        jobsList.style.fontSize = '13px';
        jobsList.style.color = '#666';
        
        weekData.jobs.forEach(job => {
          const jobItem = document.createElement('div');
          jobItem.style.padding = '4px 0';
          jobItem.style.display = 'flex';
          jobItem.style.justifyContent = 'space-between';
          
          const jobTitle = document.createElement('span');
          jobTitle.textContent = job.jobTitle || job.title || 'Untitled Job';
          
          const jobEarning = document.createElement('span');
          jobEarning.textContent = `₹${(job.workerEarning || 0).toLocaleString('en-IN')}`;
          jobEarning.style.fontWeight = '500';
          
          jobItem.appendChild(jobTitle);
          jobItem.appendChild(jobEarning);
          jobsList.appendChild(jobItem);
        });
        
        weekDiv.appendChild(jobsList);
        paymentHistoryEl.appendChild(weekDiv);
      });
    }
    
  } catch (err) {
    console.error('Failed to load weekly payments:', err);
    const paymentHistoryEl = document.getElementById('payment-history');
    if (paymentHistoryEl) {
      paymentHistoryEl.textContent = 'Error loading payment history';
      paymentHistoryEl.style.color = '#e74c3c';
    }
  }
}

// Helper: Get start of week (Sunday)
function getWeekStart(date) {
  const d = new Date(date);
  d.setDate(d.getDate() - d.getDay());
  d.setHours(0, 0, 0, 0);
  return d;
}

// Helper: Format date
function formatDate(date) {
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ============================================================
// CHAT SUPPORT SYSTEM (WORKER)
// ============================================================

let chatUnsub = null;
let currentChatId = null;

async function initChatSupport() {
  const chatBtn = document.getElementById('chat-support-btn');
  const chatModal = document.getElementById('chat-modal');
  const closeChatBtn = document.getElementById('close-chat-modal');
  const sendChatBtn = document.getElementById('send-chat-btn');
  const chatInput = document.getElementById('chat-input');
  const chatMessages = document.getElementById('chat-messages');
  
  if (!chatBtn || !chatModal) return;
  
  chatBtn.addEventListener('click', async () => {
    if (!currentUser) {
      alert('Please sign in to use chat support');
      return;
    }
    
    try {
      const chatsQuery = query(
        collection(db, 'supportChats'),
        where('createdBy', '==', currentUser.uid),
        where('role', '==', 'worker'),
        limit(1)
      );
      const chatsSnap = await getDocs(chatsQuery);
      
      if (!chatsSnap.empty) {
        currentChatId = chatsSnap.docs[0].id;
      } else {
        const newChatRef = await addDoc(collection(db, 'supportChats'), {
          createdBy: currentUser.uid,
          role: 'worker',
          status: 'open',
          createdAt: serverTimestamp()
        });
        currentChatId = newChatRef.id;
      }
      
      chatModal.style.display = 'block';
      listenChatMessages(currentChatId, chatMessages);
    } catch (err) {
      console.error('Failed to init chat:', err);
      alert(err.message || 'Failed to open chat');
    }
  });
  
  if (closeChatBtn) {
    closeChatBtn.addEventListener('click', () => {
      chatModal.style.display = 'none';
      if (chatUnsub) {
        chatUnsub();
        chatUnsub = null;
      }
      currentChatId = null;
    });
  }
  
  if (sendChatBtn) {
    sendChatBtn.addEventListener('click', () => {
      sendChatMessage(currentChatId, chatInput, chatMessages);
    });
  }
  
  if (chatInput) {
    chatInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        sendChatMessage(currentChatId, chatInput, chatMessages);
      }
    });
  }
}

function listenChatMessages(chatId, container) {
  if (chatUnsub) chatUnsub();
  if (!chatId || !container) return;
  
  const q = query(
    collection(db, 'supportChats', chatId, 'messages'),
    orderBy('createdAt', 'asc')
  );
  
  chatUnsub = onSnapshot(q, (snap) => {
    container.textContent = '';
    
    snap.forEach((s) => {
      const data = s.data();
      const msgDiv = document.createElement('div');
      msgDiv.style.marginBottom = '10px';
      msgDiv.style.padding = '10px';
      msgDiv.style.borderRadius = '4px';
      msgDiv.style.background = data.senderRole === 'admin' ? '#e3f2fd' : 'white';
      msgDiv.style.borderLeft = `4px solid ${data.senderRole === 'admin' ? '#2196f3' : '#4caf50'}`;
      
      const sender = data.senderRole === 'admin' ? 'Admin' : 'You';
      const time = data.createdAt?.toDate ? data.createdAt.toDate().toLocaleTimeString() : '';
      
      const senderEl = document.createElement('strong');
      senderEl.textContent = sender;
      
      const messageEl = document.createElement('div');
      messageEl.textContent = data.message || '';
      
      const timeEl = document.createElement('small');
      timeEl.style.color = '#666';
      timeEl.textContent = time;
      
      msgDiv.appendChild(senderEl);
      msgDiv.appendChild(messageEl);
      msgDiv.appendChild(timeEl);
      
      container.appendChild(msgDiv);
    });
    
    container.scrollTop = container.scrollHeight;
  });
}

async function sendChatMessage(chatId, inputEl, messagesContainer) {
  if (!chatId || !currentUser || !inputEl) return;
  
  const message = inputEl.value.trim();
  if (!message) return;
  
  try {
    await addDoc(collection(db, 'supportChats', chatId, 'messages'), {
      senderId: currentUser.uid,
      senderRole: 'worker',
      message: message,
      createdAt: serverTimestamp()
    });
    
    inputEl.value = '';
  } catch (err) {
    console.error('Failed to send message:', err);
    alert(err.message || 'Failed to send message');
  }
}

// ============================================================
// SOS EMERGENCY SYSTEM (WORKER)
// ============================================================

function initSOS() {
  const sosBtn = document.getElementById('sos-btn');
  if (!sosBtn) return;
  
  sosBtn.addEventListener('click', async () => {
    if (!currentUser) {
      alert('Please sign in to use SOS');
      return;
    }
    
    const message = prompt('Please describe your emergency situation:');
    if (!message || !message.trim()) return;
    
    try {
      let location = null;
      try {
        if (navigator.geolocation) {
          const pos = await new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
          });
          location = `${pos.coords.latitude}, ${pos.coords.longitude}`;
        }
      } catch (geoErr) {
        console.warn('Location not available:', geoErr);
      }
      
      await addDoc(collection(db, 'sosAlerts'), {
        userId: currentUser.uid,
        role: 'worker',
        message: message.trim(),
        location: location,
        status: 'open',
        createdAt: serverTimestamp()
      });
      
      alert('🚨 SOS alert sent! Admin will be notified immediately.');
    } catch (err) {
      console.error('Failed to send SOS:', err);
      alert(err.message || 'Failed to send SOS alert');
    }
  });
}

// ============================================================
// NOTIFICATION SYSTEM
// ============================================================

let notificationsUnsub = null;
let unreadCount = 0;

function initNotifications() {
  const notificationsBtn = document.getElementById('notifications-btn');
  const notificationsModal = document.getElementById('notifications-modal');
  const closeNotificationsBtn = document.getElementById('close-notifications-modal');
  const markAllReadBtn = document.getElementById('mark-all-read-btn');
  
  if (!notificationsBtn || !notificationsModal) return;
  
  notificationsBtn.addEventListener('click', async () => {
    if (!currentUser) {
      alert('Please sign in to view notifications');
      return;
    }
    
    notificationsModal.style.display = 'block';
    loadUserNotifications();
  });
  
  if (closeNotificationsBtn) {
    closeNotificationsBtn.addEventListener('click', () => {
      notificationsModal.style.display = 'none';
      if (notificationsUnsub) {
        notificationsUnsub();
        notificationsUnsub = null;
      }
    });
  }
  
  if (markAllReadBtn) {
    markAllReadBtn.addEventListener('click', async () => {
      try {
        await markAllNotificationsAsRead();
        alert('All notifications marked as read');
        // Reload notifications
        loadUserNotifications();
      } catch (err) {
        console.error('Failed to mark all as read:', err);
        alert('Failed to mark notifications as read');
      }
    });
  }
}

async function loadUserNotifications() {
  const notificationsList = document.getElementById('notifications-list');
  if (!notificationsList) return;
  
  // Check if function is available before calling
  if (!notificationFunctionAvailable) {
    notificationsList.textContent = 'Notifications not available';
    return;
  }
  
  try {
    const getUserNotifications = httpsCallable(functions, 'getUserNotifications');
    
    const result = await getUserNotifications({});
    const notifications = result.data?.notifications || [];
    
    notificationsList.textContent = '';
    
    if (!notifications || notifications.length === 0) {
      const emptyMsg = document.createElement('div');
      emptyMsg.textContent = 'No notifications yet.';
      emptyMsg.style.padding = '16px';
      emptyMsg.style.textAlign = 'center';
      emptyMsg.style.color = '#666';
      notificationsList.appendChild(emptyMsg);
      return;
    }
    
    notifications.forEach(notification => {
      const notificationEl = createNotificationElement(notification);
      notificationsList.appendChild(notificationEl);
    });
    
  } catch (err) {
    console.error('Failed to load notifications:', err);
    notificationsList.textContent = 'Error loading notifications';
    // Mark function as unavailable if it fails with specific error codes
    if (err.code === 'internal' || err.code === 'unavailable' || err.code === 'not-found' || err.message.includes('Function not found') || err.message.includes('CORS') || err.message.includes('net::ERR_FAILED')) {
      notificationFunctionAvailable = false;
      notificationsList.textContent = 'Notifications not available';
      // Clear the notification interval to stop polling
      if (notificationIntervalId) {
        clearInterval(notificationIntervalId);
        notificationIntervalId = null;
      }
    }
  }
}

function createNotificationElement(notification) {
  const div = document.createElement('div');
  div.className = notification.read ? 'notification-item' : 'notification-item unread';
  
  const titleEl = document.createElement('div');
  titleEl.className = 'notification-title';
  titleEl.textContent = notification.title;
  
  const messageEl = document.createElement('div');
  messageEl.className = 'notification-message';
  messageEl.textContent = notification.message;
  
  const timeEl = document.createElement('span');
  timeEl.className = 'notification-time';
  
  try {
    if (notification.createdAt && typeof notification.createdAt.toDate === 'function') {
      timeEl.textContent = notification.createdAt.toDate().toLocaleString();
    } else {
      timeEl.textContent = 'Time unknown';
    }
  } catch (err) {
    timeEl.textContent = 'Time unknown';
  }
  
  // Add type badge
  const typeBadge = document.createElement('span');
  typeBadge.className = 'notification-type';
  
  switch (notification.type) {
    case 'success':
      typeBadge.classList.add('success');
      typeBadge.textContent = '✓ Success';
      break;
    case 'warning':
      typeBadge.classList.add('warning');
      typeBadge.textContent = '⚠ Warning';
      break;
    case 'error':
      typeBadge.classList.add('error');
      typeBadge.textContent = '❌ Error';
      break;
    default:
      typeBadge.classList.add('info');
      typeBadge.textContent = 'ℹ Info';
  }
  
  // Mark as read button
  if (!notification.read) {
    const markReadBtn = document.createElement('button');
    markReadBtn.textContent = 'Mark Read';
    markReadBtn.className = 'mark-read-btn';
    
    markReadBtn.addEventListener('click', async () => {
      try {
        await markNotificationAsRead(notification.id);
        div.classList.remove('unread');
        div.classList.add('notification-item');
        markReadBtn.remove();
        // Update badge count
        updateNotificationBadge();
      } catch (err) {
        console.error('Failed to mark as read:', err);
      }
    });
    
    typeBadge.appendChild(markReadBtn);
  }
  
  div.appendChild(titleEl);
  div.appendChild(messageEl);
  div.appendChild(timeEl);
  div.appendChild(typeBadge);
  
  return div;
}

async function markNotificationAsRead(notificationId) {
  try {
    const markNotificationAsRead = httpsCallable(functions, 'markNotificationAsRead');
    await markNotificationAsRead({ notificationId });
  } catch (err) {
    console.error('Failed to mark notification as read:', err);
    // Silently fail to avoid console spam
  }
}

async function markAllNotificationsAsRead() {
  try {
    const getUserNotifications = httpsCallable(functions, 'getUserNotifications');
    
    const result = await getUserNotifications({});
    const notifications = result.data?.notifications || [];
    
    const unreadNotifications = notifications.filter(n => !n.read);
    
    for (const notification of unreadNotifications) {
      await markNotificationAsRead(notification.id);
    }
  } catch (err) {
    console.error('Failed to mark all as read:', err);
    // Don't throw error to avoid console spam
    // throw err;
  }
}

let notificationFunctionAvailable = false; // Flag to track if function is available - default to false due to CORS issues

function updateNotificationBadge() {
  const badge = document.getElementById('notification-badge');
  
  // Only try to update badge if function is available
  if (!notificationFunctionAvailable) {
    badge.style.display = 'none';
    return;
  }
  
  // Only proceed if function is available
  if (!notificationFunctionAvailable) {
    badge.style.display = 'none';
    return; // Don't try to call unavailable function
  }
  
  // Only proceed if function is available
  if (!notificationFunctionAvailable) {
    badge.style.display = 'none';
    return; // Don't try to call unavailable function
  }
  
  // Get unread count by calling the function
  try {
    const getUserNotifications = httpsCallable(functions, 'getUserNotifications');
    
    getUserNotifications({})
      .then(result => {
        const notifications = result.data?.notifications || [];
        const unread = notifications.filter(n => !n.read);
        unreadCount = unread.length;
        
        if (unreadCount > 0) {
          badge.textContent = unreadCount > 99 ? '99+' : unreadCount;
          badge.style.display = 'block';
        } else {
          badge.style.display = 'none';
        }
      })
      .catch(err => {
        console.error('Failed to update notification badge:', err);
        // Mark function as unavailable if it fails with specific error codes
        if (err.code === 'internal' || err.code === 'unavailable' || err.code === 'not-found' || err.message.includes('Function not found') || err.message.includes('CORS') || err.message.includes('net::ERR_FAILED')) {
          notificationFunctionAvailable = false;
          badge.style.display = 'none';
          // Clear the notification interval to stop polling
          if (notificationIntervalId) {
            clearInterval(notificationIntervalId);
            notificationIntervalId = null;
          }
        } else {
          badge.style.display = 'none';
        }
      });
  } catch (error) {
    console.error('Error setting up notification call:', error);
    notificationFunctionAvailable = false;
    badge.style.display = 'none';
    // Clear the notification interval to stop polling
    if (notificationIntervalId) {
      clearInterval(notificationIntervalId);
      notificationIntervalId = null;
    }
  }
}

// Location System Functions


// Handle location permission errors gracefully
function handleLocationPermissionError(error) {
  console.error('Location permission error:', error);
  
  // Handle different types of geolocation errors
  if (error.code === 1 || (error.message && error.message.includes('denied'))) {
    console.warn('Location permission denied, continuing without location tracking');
  } else if (error.code === 3 || (error.message && error.message.includes('timeout'))) {
    console.warn('Location request timed out, continuing without location tracking');
  } else if (error.code === 2 || (error.message && error.message.includes('unavailable'))) {
    console.warn('Location information unavailable, continuing without location tracking');
  } else {
    console.warn('Location error occurred, continuing without location tracking');
  }
}

// getCurrentLocation function is now imported from locationService.js
// This function is kept for compatibility with existing code that uses it

// Update worker location - now handled by live location system
async function updateWorkerLocation(locationData) {
  // Location updates are now handled by the live location system
  // This function is kept for compatibility but does nothing
  console.log('Location updates handled by live location system');
  return { success: true, location: locationData };
}

// Check if location has changed significantly (more than 5km) - now handled by live tracking
async function checkLocationChange(thresholdKm = 5) {
  // Location checking is now handled automatically by live tracking
  console.log('Location checking handled by live tracking');
}



// Update location UI elements
function updateLocationUI(location) {
  // Location UI updates are now handled automatically by live tracking
  console.log('Location UI updated automatically');
}

// Initialize location system
async function initLocationSystem() {
  if (!currentUser) return;
  
  try {
    // Ensure worker record is available
    if (!workerRecord) {
      console.log('Worker record not available, fetching...');
      // We may need to fetch the worker record here
      const workerDocRef = doc(db, 'workers', currentUser.uid);
      const workerDocSnap = await getDoc(workerDocRef);
      if (workerDocSnap.exists()) {
        workerRecord = { id: workerDocSnap.id, data: workerDocSnap.data() };
      }
    }
    
    // Start live location tracking
    liveLocationInterval = await startLiveLocationTracking(currentUser.uid);
    
  } catch (error) {
    console.error('Location system initialization error:', error);
    
    // Handle different types of errors
    if (error.code === 1) { // Permission denied
      console.warn('Location permission denied, continuing without location tracking');
    } else if (error.message && error.message.includes('offline')) { // Offline error
      console.warn('Device is offline, continuing without location tracking');
    } else {
      console.warn('Location tracking error, continuing without location tracking');
    }
  }
}

// Auto-check for location change periodically - now handled by live location tracking
function startLocationMonitoring() {
  // Location monitoring is now handled by the live location system
  console.log('Location monitoring handled by live tracking');
}





// Update current location handler - now handled automatically
async function updateCurrentLocation() {
  // Location is now updated automatically in the background
  console.log('Location updates handled automatically');
}

// Update base location handler - now handled automatically
async function updateBaseLocation() {
  // Location is now updated automatically in the background
  console.log('Location updates handled automatically');
}

// Check for new notifications periodically
let notificationIntervalId = null;

function startNotificationPolling() {
  // Update notification badge every 30 seconds when user is active
  if (currentUser) {
    updateNotificationBadge();
    // Only set interval if function is available
    if (notificationFunctionAvailable) {
      // Clear any existing interval to prevent duplicates
      if (notificationIntervalId) {
        clearInterval(notificationIntervalId);
      }
      
      notificationIntervalId = setInterval(() => {
        if (notificationFunctionAvailable) {
          updateNotificationBadge();
        }
      }, 30000); // Every 30 seconds
    }
  }
}

// Initialize location system and start monitoring when user is authenticated
auth.onAuthStateChanged(async (user) => {
  currentUser = user;
  
  if (user) {
    // Initialize location system for the authenticated user
    await initLocationSystem();
    
    // Start location monitoring
    startLocationMonitoring();
    
    // Initialize tab navigation
    initTabNavigation();
    
    // Start notification polling
    startNotificationPolling();
  } else {
    // User signed out
    // Stop live location tracking
    if (liveLocationInterval) {
      stopLiveLocationTracking(liveLocationInterval);
      liveLocationInterval = null;
    }
    
    // Mark worker as offline
    if (currentUser && currentUser.uid) {
      await markWorkerOffline(currentUser.uid);
    }
    
    currentUser = null;
    currentLocation = null;
    workerLocation = null;
    workerRecord = null;
    workerApproved = false;
    workerProfileCompleted = false;
  }
});