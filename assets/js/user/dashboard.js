// assets/js/user/dashboard.js
// Clean User Dashboard: Firestore is the single source of truth in dev (emulator) and prod.
// - merges user's jobs and dev-sample jobs (dev=true)
// - automatic dev-seeding happens in /devSeedWorkers.js (module script)

import { auth, db } from "../core/firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import {
  collection,
  addDoc,
  serverTimestamp,
  query,
  where,
  onSnapshot,
  orderBy,
  doc,
  updateDoc,
  getDoc,
  runTransaction,
  increment,
  getDocs,
  setDoc
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getLang, setLang, t, applyLang } from "/user/lang.js";
import { fetchUserRecord, signOutUser } from "../core/auth-core.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-functions.js";
import { getCurrentLocation, distanceKm } from "../helper/locationService.js";

// Elements
const greetingEl = document.getElementById('greeting');
const locationText = document.getElementById('location-text-small') || document.getElementById('location-text');
const editLocationBtn = document.getElementById('edit-location');
const langToggle = document.getElementById('lang-toggle');
const jobsList = document.getElementById('jobs-list');
const jobFormArea = document.getElementById('job-form-area');
const profileBtn = document.getElementById('profile-btn');

// Search and filter elements
const jobSearchInput = document.getElementById('job-search');
const jobTypeFilter = document.getElementById('job-type-filter');
const workerTypeFilter = document.getElementById('worker-type-filter');
const minPriceFilter = document.getElementById('min-price-filter');
const maxPriceFilter = document.getElementById('max-price-filter');

// Search and filter state
let allJobs = [];
let filteredJobs = [];

// Search and filter functionality
function initializeSearchFilters() {
  // Add event listeners for search and filters
  if (jobSearchInput) {
    jobSearchInput.addEventListener('input', () => {
      applyFilters();
    });
  }
  
  if (jobTypeFilter) {
    jobTypeFilter.addEventListener('change', () => {
      applyFilters();
    });
  }
  
  if (workerTypeFilter) {
    workerTypeFilter.addEventListener('change', () => {
      applyFilters();
    });
  }
  
  if (minPriceFilter) {
    minPriceFilter.addEventListener('input', () => {
      applyFilters();
    });
  }
  
  if (maxPriceFilter) {
    maxPriceFilter.addEventListener('input', () => {
      applyFilters();
    });
  }
}

// Apply all filters to jobs
function applyFilters() {
  const searchTerm = (jobSearchInput?.value || '').toLowerCase();
  const jobType = jobTypeFilter?.value || '';
  const workerType = workerTypeFilter?.value || '';
  const minPrice = minPriceFilter?.value ? Number(minPriceFilter.value) : null;
  const maxPrice = maxPriceFilter?.value ? Number(maxPriceFilter.value) : null;
  
  filteredJobs = allJobs.filter(job => {
    const jobData = job.data;
    
    // Search by job title
    const jobTitle = jobData.jobTitle || jobData.title || '';
    if (searchTerm && !jobTitle.toLowerCase().includes(searchTerm)) {
      return false;
    }
    
    // Filter by job type
    if (jobType && jobData.jobType !== jobType) {
      return false;
    }
    
    // Filter by worker type
    if (workerType && jobData.workerType !== workerType) {
      return false;
    }
    
    // Filter by minimum price
    if (minPrice !== null && jobData.price < minPrice) {
      return false;
    }
    
    // Filter by maximum price
    if (maxPrice !== null && jobData.price > maxPrice) {
      return false;
    }
    
    return true;
  });
  
  // Render the filtered jobs
  renderJobs(filteredJobs);
}

// SECURITY: Get or create completed jobs list element
let completedJobsList = document.getElementById('completed-jobs-list');
if (!completedJobsList) {
  // Create completed jobs section if it doesn't exist in HTML
  const jobsCard = document.querySelector('.jobs-card');
  if (jobsCard && jobsCard.parentNode) {
    const completedSection = document.createElement('section');
    completedSection.className = 'card completed-jobs-card';
    completedSection.id = 'completed-jobs-section';
    const title = document.createElement('h2');
    title.textContent = 'Completed Jobs';
    completedSection.appendChild(title);
    const listDiv = document.createElement('div');
    listDiv.id = 'completed-jobs-list';
    listDiv.textContent = 'Loading completed jobs...';
    completedSection.appendChild(listDiv);
    jobsCard.parentNode.insertBefore(completedSection, jobsCard.nextSibling);
    completedJobsList = listDiv;
  }
}

let currentUser = null;
let currentLocation = null; // {lat,lng,address}

// DEV badge
function showDevBadge() {
  if (!(location && (location.hostname === 'localhost' || location.hostname === '127.0.0.1'))) return;
  const b = document.createElement('div');
  b.textContent = 'DEV MODE';
  b.style.position = 'fixed';
  b.style.right = '10px';
  b.style.top = '10px';
  b.style.background = '#e74c3c';
  b.style.color = '#fff';
  b.style.padding = '6px 8px';
  b.style.fontSize = '12px';
  b.style.borderRadius = '4px';
  b.style.zIndex = 9999;
  document.body.appendChild(b);
}

// Language toggle
if (langToggle) {
  langToggle.addEventListener('click', () => {
    const newLang = getLang() === 'en' ? 'hi' : 'en';
    setLang(newLang);
    applyLang();
  });
}

// Geolocation: clear user-friendly flow
async function detectLocation() {
  if (!locationText) return;
  if (!navigator.geolocation) {
    locationText.textContent = t('locationRequired');
    return;
  }
  locationText.textContent = t('detectLocation');
  navigator.geolocation.getCurrentPosition((pos) => {
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    currentLocation = { lat, lng, address: `(${lat.toFixed(4)}, ${lng.toFixed(4)})` };
    locationText.textContent = currentLocation.address;
  }, (err) => {
    locationText.textContent = 'Location denied';
  }, { enableHighAccuracy: true, timeout: 10000 });
}

if (editLocationBtn) {
  editLocationBtn.addEventListener('click', () => {
    const addr = prompt('Enter address', currentLocation ? currentLocation.address : '');
    if (addr) {
      currentLocation = { lat: currentLocation?.lat || null, lng: currentLocation?.lng || null, address: addr };
      // update both displays if present
      const headerLoc = document.getElementById('location-text');
      if (headerLoc) headerLoc.textContent = addr;
      if (locationText) locationText.textContent = addr;
    }
  });
}

// Job form builders (simplified, translated)
// SECURITY: Use safe DOM creation instead of innerHTML to prevent XSS attacks
function buildForm(type) {
  const titleLabel = t('jobTitle');
  const priceLabel = t('price');
  const workerTypeLabel = t('workerType');
  const modeLabel = t('mode');
  const skilled = t('skilled');
  const nonskilled = t('nonskilled');

  // Clear previous content safely
  jobFormArea.textContent = '';
  
  const card = document.createElement('div');
  card.className = 'card';
  
  // Title input
  const titleLabelEl = document.createElement('label');
  titleLabelEl.textContent = titleLabel;
  const titleInput = document.createElement('input');
  titleInput.id = 'job-title';
  titleLabelEl.appendChild(titleInput);
  card.appendChild(titleLabelEl);
  
  // Price input
  const priceLabelEl = document.createElement('label');
  priceLabelEl.textContent = priceLabel;
  const priceInput = document.createElement('input');
  priceInput.id = 'job-price';
  priceInput.type = 'number';
  priceLabelEl.appendChild(priceInput);
  card.appendChild(priceLabelEl);
  
  // Date and time inputs for scheduled jobs
  if (type === 'schedule') {
    const dateLabelEl = document.createElement('label');
    dateLabelEl.textContent = t('date');
    const dateInput = document.createElement('input');
    dateInput.id = 'job-date';
    dateInput.type = 'date';
    dateLabelEl.appendChild(dateInput);
    card.appendChild(dateLabelEl);
    
    const timeLabelEl = document.createElement('label');
    timeLabelEl.textContent = t('time');
    const timeInput = document.createElement('input');
    timeInput.id = 'job-time';
    timeInput.type = 'time';
    timeLabelEl.appendChild(timeInput);
    card.appendChild(timeLabelEl);
  }
  
  // Worker type select
  const workerTypeLabelEl = document.createElement('label');
  workerTypeLabelEl.textContent = workerTypeLabel;
  const workerTypeSelect = document.createElement('select');
  workerTypeSelect.id = 'worker-type';
  const skilledOption = document.createElement('option');
  skilledOption.value = 'skilled';
  skilledOption.textContent = skilled;
  workerTypeSelect.appendChild(skilledOption);
  const nonskilledOption = document.createElement('option');
  nonskilledOption.value = 'non-skilled';
  nonskilledOption.textContent = nonskilled;
  workerTypeSelect.appendChild(nonskilledOption);
  workerTypeLabelEl.appendChild(workerTypeSelect);
  card.appendChild(workerTypeLabelEl);
  
  // Mode select
  const modeLabelEl = document.createElement('label');
  modeLabelEl.textContent = modeLabel;
  const modeSelect = document.createElement('select');
  modeSelect.id = 'job-mode';
  const autoOption = document.createElement('option');
  autoOption.value = 'auto';
  autoOption.textContent = t('auto');
  modeSelect.appendChild(autoOption);
  const manualOption = document.createElement('option');
  manualOption.value = 'manual';
  manualOption.textContent = t('manual');
  modeSelect.appendChild(manualOption);
  modeLabelEl.appendChild(modeSelect);
  card.appendChild(modeLabelEl);
  
  // Location inputs for non-permanent jobs
  if (type !== 'permanent') {
    // Location button to get current location
    const locationButton = document.createElement('button');
    locationButton.type = 'button';
    locationButton.textContent = 'Set Job Location';
    locationButton.style.marginTop = '8px';
    locationButton.addEventListener('click', async () => {
      try {
        const location = await getCurrentLocation();
        document.getElementById('job-lat').value = location.lat.toFixed(6);
        document.getElementById('job-lng').value = location.lng.toFixed(6);
        console.log('Location set:', location);
      } catch (error) {
        console.error('Error getting location:', error);
        alert('Failed to get location. Please enable location access in your browser settings.');
      }
    });
    card.appendChild(locationButton);
    
    // Latitude input
    const latLabel = document.createElement('label');
    latLabel.textContent = 'Latitude:';
    const latInput = document.createElement('input');
    latInput.id = 'job-lat';
    latInput.type = 'number';
    latInput.step = 'any';
    latInput.placeholder = 'Enter latitude';
    latLabel.appendChild(latInput);
    card.appendChild(latLabel);
    
    // Longitude input
    const lngLabel = document.createElement('label');
    lngLabel.textContent = 'Longitude:';
    const lngInput = document.createElement('input');
    lngInput.id = 'job-lng';
    lngInput.type = 'number';
    lngInput.step = 'any';
    lngInput.placeholder = 'Enter longitude';
    lngLabel.appendChild(lngInput);
    card.appendChild(lngLabel);
    
    // Radius input
    const radiusLabel = document.createElement('label');
    radiusLabel.textContent = 'Job Radius (km):';
    const radiusInput = document.createElement('input');
    radiusInput.id = 'job-radius';
    radiusInput.type = 'number';
    radiusInput.step = 'any';
    radiusInput.min = '0.1';
    radiusInput.max = '50';
    radiusInput.value = '5';
    radiusInput.placeholder = 'Enter radius in km (default: 5)';
    radiusLabel.appendChild(radiusInput);
    card.appendChild(radiusLabel);
  }
  
  // Buttons container
  const buttonContainer = document.createElement('div');
  buttonContainer.style.marginTop = '8px';
  const submitBtn = document.createElement('button');
  submitBtn.id = 'submit-job';
  submitBtn.className = 'small-btn';
  submitBtn.textContent = t('submit');
  const cancelBtn = document.createElement('button');
  cancelBtn.id = 'cancel-job';
  cancelBtn.className = 'small-btn';
  cancelBtn.textContent = t('cancel');
  buttonContainer.appendChild(submitBtn);
  buttonContainer.appendChild(cancelBtn);
  card.appendChild(buttonContainer);
  
  jobFormArea.appendChild(card);

  // SECURITY: Clear form safely without innerHTML
  cancelBtn.addEventListener('click', () => { 
    jobFormArea.textContent = ''; 
    applyLang(); 
  });
  submitBtn.addEventListener('click', () => submitJob(type));
  applyLang(document);
}

// SECURITY: Comprehensive input validation to prevent invalid data and attacks
// NOTE: Client-side auth check is a UX optimization. Firestore rules enforce server-side security.
async function submitJob(type) {
  // SECURITY: Verify user is authenticated (client-side check for UX)
  // Firestore rules will enforce server-side that userId matches auth.uid
  if (!currentUser) {
    alert('Not signed in. Please refresh and try again.');
    window.location.href = '/user/login.html';
    return;
  }
  
  const titleInput = document.getElementById('job-title');
  const priceInput = document.getElementById('job-price');
  const workerTypeSelect = document.getElementById('worker-type');
  const modeSelect = document.getElementById('job-mode');
  
  if (!titleInput || !priceInput || !workerTypeSelect || !modeSelect) {
    alert('Form elements not found');
    return;
  }
  
  const title = titleInput.value.trim();
  const priceValue = priceInput.value.trim();
  const workerType = workerTypeSelect.value;
  const mode = modeSelect.value;
  
  // SECURITY: Validate required fields
  if (!title) {
    alert('Job title is required');
    return;
  }
  
  // SECURITY: Validate title length (prevent DoS with extremely long titles)
  if (title.length > 200) {
    alert('Job title must be less than 200 characters');
    return;
  }
  
  // SECURITY: Validate price - must be positive number
  if (!priceValue) {
    alert('Price is required');
    return;
  }
  
  const price = Number(priceValue);
  if (isNaN(price) || price <= 0) {
    alert('Price must be a positive number');
    return;
  }
  
  // SECURITY: Validate price range (prevent abuse with extremely high prices)
  const MAX_PRICE = 1000000; // 1 million rupees
  if (price > MAX_PRICE) {
    alert(`Price cannot exceed ₹${MAX_PRICE.toLocaleString()}`);
    return;
  }
  
  // SECURITY: Validate worker type
  if (workerType !== 'skilled' && workerType !== 'non-skilled') {
    alert('Invalid worker type selected');
    return;
  }
  
  // SECURITY: Validate mode
  if (mode !== 'auto' && mode !== 'manual') {
    alert('Invalid mode selected');
    return;
  }
  
  // SECURITY: Validate location for non-permanent jobs
  let jobLocation = null;
  let jobRadiusKm = 5;
  
  if (type !== 'permanent') {
    const latInput = document.getElementById('job-lat');
    const lngInput = document.getElementById('job-lng');
    const radiusInput = document.getElementById('job-radius');
    
    if (!latInput || !lngInput) {
      alert('Location inputs not found');
      return;
    }
    
    const latValue = latInput.value.trim();
    const lngValue = lngInput.value.trim();
    
    if (!latValue || !lngValue) {
      alert('Job location (latitude and longitude) is required for non-permanent jobs');
      return;
    }
    
    const lat = parseFloat(latValue);
    const lng = parseFloat(lngValue);
    
    // Validate latitude and longitude
    if (isNaN(lat) || lat < -90 || lat > 90) {
      alert('Latitude must be a number between -90 and 90');
      return;
    }
    
    if (isNaN(lng) || lng < -180 || lng > 180) {
      alert('Longitude must be a number between -180 and 180');
      return;
    }
    
    // Validate radius if provided
    if (radiusInput) {
      const radiusValue = radiusInput.value.trim();
      if (radiusValue) {
        jobRadiusKm = parseFloat(radiusValue);
        if (isNaN(jobRadiusKm) || jobRadiusKm <= 0 || jobRadiusKm > 50) {
          alert('Job radius must be a number between 0.1 and 50 km');
          return;
        }
      }
    }
    
    jobLocation = {
      lat: lat,
      lng: lng,
      updatedAt: serverTimestamp()
    };
  }

  const base = {
    userId: currentUser.uid,
    jobType: type === 'instant' ? 'instant' : (type === 'schedule' ? 'schedule' : 'permanent'),
    jobTitle: title,
    price: price,  // Validated positive number
    workerType,
    mode,
    location: jobLocation,
    radiusKm: jobRadiusKm,
    status: type === 'instant' ? 'searching' : (type === 'schedule' ? 'scheduled' : 'open'),
    otp: null,
    createdAt: serverTimestamp(),
    dev: (location.hostname === 'localhost')
  };

  // SECURITY: Validate date/time for scheduled jobs
  if (type === 'schedule') {
    const dateInput = document.getElementById('job-date');
    const timeInput = document.getElementById('job-time');
    
    if (!dateInput || !timeInput) {
      alert('Date and time inputs not found');
      return;
    }
    
    const dateValue = dateInput.value;
    const timeValue = timeInput.value;
    
    if (!dateValue || !timeValue) {
      alert('Date and time are required for scheduled jobs');
      return;
    }
    
    // SECURITY: Validate that date is in the future
    const scheduledDate = new Date(dateValue + 'T' + timeValue);
    const now = new Date();
    if (scheduledDate <= now) {
      alert('Scheduled date and time must be in the future');
      return;
    }
    
    // SECURITY: Validate date is not too far in the future (e.g., max 1 year)
    const maxDate = new Date();
    maxDate.setFullYear(maxDate.getFullYear() + 1);
    if (scheduledDate > maxDate) {
      alert('Scheduled date cannot be more than 1 year in the future');
      return;
    }
    
    base.date = dateValue;
    base.time = timeValue;
  }

  try {
    await addDoc(collection(db, 'jobs'), base);
    // SECURITY: Clear form safely without innerHTML
    jobFormArea.textContent = '';
  } catch (err) {
    console.error('Failed to post job', err);
    alert(err.message || 'Failed to post job');
  }
}

// Listen for user's jobs + dev sample jobs (merge them)
let jobsMap = new Map();
let userUnsub = null;
let devUnsub = null;

function listenUserJobs(uid) {
  // unsubscribe previous
  if (userUnsub) userUnsub();
  if (devUnsub) devUnsub();
  jobsMap.clear();
  allJobs = []; // Reset all jobs array

  // SECURITY: Listen to all user jobs, filter and sort client-side
  // (Avoids composite index requirement for where + orderBy)
  const qUser = query(collection(db, 'jobs'), where('userId', '==', uid));
  userUnsub = onSnapshot(qUser, (snap) => {
    const jobs = [];
    snap.forEach(d => {
      // SECURITY: Filter out completed jobs (they show in separate section)
      if (d.data().status !== 'completed') {
        jobs.push({ id: d.id, data: d.data() });
      }
    });
    // Sort by createdAt descending (client-side)
    jobs.sort((a, b) => {
      const aTime = a.data.createdAt?.toMillis?.() || 0;
      const bTime = b.data.createdAt?.toMillis?.() || 0;
      return bTime - aTime;
    });
    jobs.forEach(job => jobsMap.set(job.id, job));
    
    // Update allJobs array with current user jobs
    allJobs = Array.from(jobsMap.values());
    
    // Apply filters and render
    applyFilters();
  }, (err) => {
    console.error('Jobs snapshot error', err);
    if (jobsList) jobsList.textContent = 'Error loading jobs';
  });

  // In dev, also listen for dev:true jobs and merge (so dashboard shows samples)
  if (location.hostname === 'localhost') {
    const qDev = query(collection(db, 'jobs'), where('dev', '==', true), orderBy('createdAt', 'desc'));
    devUnsub = onSnapshot(qDev, (snap) => {
      snap.forEach(d => {
        // Avoid clobbering user's own jobs and skip completed dev jobs
        if (!jobsMap.has(d.id) && d.data().status !== 'completed') {
          jobsMap.set(d.id, { id: d.id, data: d.data() });
        }
      });
      
      // Update allJobs array with current user jobs and dev jobs
      allJobs = Array.from(jobsMap.values());
      
      // Apply filters and render
      applyFilters();
    }, (err) => console.error('Dev jobs snapshot error', err));
  }
}

// SECURITY: Listen for completed jobs (read-only confirmation view)
let completedJobsUnsub = null;
function listenCompletedJobs(uid) {
  if (!completedJobsList) return;
  if (completedJobsUnsub) completedJobsUnsub();
  if (!uid) {
    completedJobsList.textContent = 'Not signed in';
    return;
  }

  // SECURITY: Query only user's jobs, filter completed ones client-side
  // (Avoids composite index requirement for multiple where + orderBy)
  const qCompleted = query(
    collection(db, 'jobs'),
    where('userId', '==', uid)
  );

  completedJobsUnsub = onSnapshot(qCompleted, async (snap) => {
    const items = [];
    snap.forEach(d => {
      // Filter completed jobs client-side
      if (d.data().status === 'completed') {
        items.push({ id: d.id, data: d.data() });
      }
    });
    // Sort by completedAt descending (client-side)
    items.sort((a, b) => {
      const aTime = a.data.completedAt?.toMillis?.() || 0;
      const bTime = b.data.completedAt?.toMillis?.() || 0;
      return bTime - aTime;
    });
    await renderCompletedJobs(items);
    
    // Completed jobs are handled separately, no need to add to allJobs
    // Apply filters to active jobs
    applyFilters();
  }, (err) => {
    console.error('Completed jobs snapshot error', err);
    if (completedJobsList) completedJobsList.textContent = 'Error loading completed jobs';
  });
}

// SECURITY: Submit review for a completed job
// Uses Firestore transaction to atomically update job and worker rating
async function submitReview(jobId, rating, reviewText) {
  // SECURITY: Validate inputs
  if (!jobId || typeof jobId !== 'string') {
    throw new Error('Invalid job ID');
  }
  
  const ratingNum = Number(rating);
  if (isNaN(ratingNum) || ratingNum < 1 || ratingNum > 5) {
    throw new Error('Rating must be between 1 and 5');
  }
  
  if (reviewText && reviewText.length > 300) {
    throw new Error('Review must be 300 characters or less');
  }
  
  if (!currentUser) {
    throw new Error('You must be signed in to submit a review');
  }
  
  // SECURITY: Use Firestore transaction for atomic update
  try {
    await runTransaction(db, async (transaction) => {
      const jobRef = doc(db, 'jobs', jobId);
      const jobSnap = await transaction.get(jobRef);
      
      if (!jobSnap.exists()) {
        throw new Error('Job not found');
      }
      
      const jobData = jobSnap.data();
      
      // SECURITY: Verify job ownership
      if (jobData.userId !== currentUser.uid) {
        throw new Error('You can only review your own jobs');
      }
      
      // SECURITY: Verify job is completed
      if (jobData.status !== 'completed') {
        throw new Error('You can only review completed jobs');
      }
      
      // SECURITY: Prevent duplicate reviews
      if (jobData.rating) {
        throw new Error('This job has already been reviewed');
      }
      
      // SECURITY: Verify worker exists
      if (!jobData.workerId) {
        throw new Error('Worker information not found');
      }
      
      const workerRef = doc(db, 'workers', jobData.workerId);
      const workerSnap = await transaction.get(workerRef);
      
      if (!workerSnap.exists()) {
        throw new Error('Worker not found');
      }
      
      const workerData = workerSnap.data();
      
      // SECURITY: Calculate new average rating
      const currentRatingCount = workerData.ratingCount || 0;
      const currentRatingAvg = workerData.ratingAvg || 0;
      
      // Calculate new average: (oldAvg * oldCount + newRating) / (oldCount + 1)
      const newRatingCount = currentRatingCount + 1;
      const newRatingAvg = ((currentRatingAvg * currentRatingCount) + ratingNum) / newRatingCount;
      
      // SECURITY: Update job with review
      transaction.update(jobRef, {
        rating: ratingNum,
        review: reviewText || null,
        reviewedAt: serverTimestamp()
      });
      
      // SECURITY: Update worker rating aggregate
      // Preserve all existing worker fields, only update rating fields
      const workerUpdate = {
        ratingAvg: Math.round(newRatingAvg * 10) / 10, // Round to 1 decimal place
        ratingCount: newRatingCount
      };
      // SECURITY: Ensure role and status are preserved (required by Firestore rules)
      workerUpdate.role = workerData.role;
      workerUpdate.status = workerData.status;
      
      transaction.update(workerRef, workerUpdate);
    });
    
    return { success: true, message: 'Review submitted successfully' };
  } catch (err) {
    console.error('Review submission failed:', err);
    throw err;
  }
}

// SECURITY: Render completed jobs with worker info (read-only confirmation view)
async function renderCompletedJobs(items) {
  if (!completedJobsList) return;

  // SECURITY: Clear list safely without innerHTML
  completedJobsList.textContent = '';

  if (!items || items.length === 0) {
    const emptyMsg = document.createElement('div');
    emptyMsg.textContent = 'No completed jobs yet.';
    emptyMsg.style.padding = '16px';
    emptyMsg.style.textAlign = 'center';
    emptyMsg.style.color = '#666';
    completedJobsList.appendChild(emptyMsg);
    return;
  }

  // SECURITY: Fetch worker names for all jobs in parallel
  const workerIds = [...new Set(items.map(item => item.data.workerId).filter(Boolean))];
  const workerMap = new Map();

  // Fetch worker details for each unique workerId
  for (const workerId of workerIds) {
    try {
      const workerDoc = await getDoc(doc(db, 'workers', workerId));
      if (workerDoc.exists()) {
        const workerData = workerDoc.data();
        workerMap.set(workerId, workerData.displayName || workerData.name || 'Worker');
      }
    } catch (err) {
      console.warn(`Failed to fetch worker ${workerId}:`, err);
      workerMap.set(workerId, 'Worker');
    }
  }

  // SECURITY: Render each completed job
  items.forEach(it => {
    const d = it.data;
    const div = document.createElement('div');
    div.className = 'completed-job-card';
    div.style.padding = '16px';
    div.style.marginBottom = '12px';
    div.style.border = '1px solid #e0e0e0';
    div.style.borderRadius = '8px';
    div.style.backgroundColor = '#f9f9f9';

    // Job title
    const titleRow = document.createElement('div');
    titleRow.style.marginBottom = '8px';
    const title = document.createElement('strong');
    // SECURITY: Use textContent to prevent XSS
    const titleText = d.jobTitle || d.title || '(no title)';
    title.textContent = titleText;
    title.style.fontSize = '16px';
    titleRow.appendChild(title);

    // Status badge
    const statusBadge = document.createElement('span');
    statusBadge.textContent = '✓ Completed';
    statusBadge.style.display = 'inline-block';
    statusBadge.style.marginLeft = '12px';
    statusBadge.style.padding = '4px 8px';
    statusBadge.style.backgroundColor = '#27ae60';
    statusBadge.style.color = '#fff';
    statusBadge.style.borderRadius = '4px';
    statusBadge.style.fontSize = '12px';
    statusBadge.style.fontWeight = 'bold';
    titleRow.appendChild(statusBadge);
    div.appendChild(titleRow);

    // Worker name
    if (d.workerId) {
      const workerName = workerMap.get(d.workerId) || 'Worker';
      const workerRow = document.createElement('div');
      workerRow.style.marginBottom = '6px';
      workerRow.style.color = '#555';
      workerRow.textContent = `Completed by: ${workerName}`;
      div.appendChild(workerRow);
    }

    // Completion time
    if (d.completedAt) {
      const timeRow = document.createElement('div');
      timeRow.style.marginBottom = '6px';
      timeRow.style.color = '#666';
      timeRow.style.fontSize = '14px';
      try {
        let completedDate;
        if (d.completedAt && typeof d.completedAt.toDate === 'function') {
          completedDate = d.completedAt.toDate();
        } else if (d.completedAt && d.completedAt.seconds) {
          completedDate = new Date(d.completedAt.seconds * 1000);
        } else {
          completedDate = new Date(d.completedAt);
        }
        timeRow.textContent = `Completed on: ${completedDate.toLocaleString()}`;
      } catch (err) {
        timeRow.textContent = 'Completion time: Available';
      }
      div.appendChild(timeRow);
    }

    // Price
    const priceRow = document.createElement('div');
    priceRow.style.marginBottom = '6px';
    priceRow.style.fontSize = '15px';
    priceRow.style.fontWeight = '500';
    const priceText = String(d.price || d.budget || 0);
    priceRow.textContent = `Amount: ₹${priceText}`;
    div.appendChild(priceRow);

    // Confirmation message
    const confirmMsg = document.createElement('div');
    confirmMsg.style.marginTop = '8px';
    confirmMsg.style.padding = '8px';
    confirmMsg.style.backgroundColor = '#e8f5e9';
    confirmMsg.style.borderRadius = '4px';
    confirmMsg.style.color = '#2e7d32';
    confirmMsg.style.fontSize = '14px';
    confirmMsg.textContent = '✓ Your job has been successfully completed.';
    div.appendChild(confirmMsg);

    // SECURITY: Review section - show form if not reviewed, show review if already reviewed
    const reviewSection = document.createElement('div');
    reviewSection.style.marginTop = '12px';
    reviewSection.style.padding = '12px';
    reviewSection.style.borderTop = '1px solid #e0e0e0';
    
    if (d.rating) {
      // Already reviewed - show submitted review
      const reviewedLabel = document.createElement('div');
      reviewedLabel.style.marginBottom = '8px';
      reviewedLabel.style.fontWeight = 'bold';
      reviewedLabel.style.color = '#27ae60';
      reviewedLabel.textContent = '✔ Review submitted';
      reviewSection.appendChild(reviewedLabel);
      
      // Rating display
      const ratingDisplay = document.createElement('div');
      ratingDisplay.style.marginBottom = '6px';
      ratingDisplay.style.fontSize = '15px';
      const stars = '⭐'.repeat(Math.round(d.rating));
      ratingDisplay.textContent = `${stars} ${d.rating}/5`;
      reviewSection.appendChild(ratingDisplay);
      
      // Review text if provided
      if (d.review) {
        const reviewText = document.createElement('div');
        reviewText.style.marginTop = '6px';
        reviewText.style.padding = '8px';
        reviewText.style.backgroundColor = '#f5f5f5';
        reviewText.style.borderRadius = '4px';
        reviewText.style.color = '#333';
        reviewText.style.fontSize = '14px';
        reviewText.style.whiteSpace = 'pre-wrap';
        reviewText.textContent = d.review;
        reviewSection.appendChild(reviewText);
      }
    } else {
      // Not reviewed - show review form
      const reviewLabel = document.createElement('div');
      reviewLabel.style.marginBottom = '8px';
      reviewLabel.style.fontWeight = 'bold';
      reviewLabel.textContent = 'Rate this job:';
      reviewSection.appendChild(reviewLabel);
      
      // Rating input
      const ratingContainer = document.createElement('div');
      ratingContainer.style.marginBottom = '10px';
      
      const ratingLabel = document.createElement('label');
      ratingLabel.textContent = 'Rating (1-5): ';
      ratingLabel.style.marginRight = '8px';
      
      const ratingSelect = document.createElement('select');
      ratingSelect.id = `rating-${it.id}`;
      ratingSelect.style.padding = '4px 8px';
      ratingSelect.style.borderRadius = '4px';
      ratingSelect.style.border = '1px solid #ccc';
      
      // Add options 1-5
      for (let i = 1; i <= 5; i++) {
        const option = document.createElement('option');
        option.value = i;
        option.textContent = `${i} ${'⭐'.repeat(i)}`;
        ratingSelect.appendChild(option);
      }
      
      ratingLabel.appendChild(ratingSelect);
      ratingContainer.appendChild(ratingLabel);
      reviewSection.appendChild(ratingContainer);
      
      // Review textarea
      const reviewLabelEl = document.createElement('label');
      reviewLabelEl.textContent = 'Review (optional, max 300 chars):';
      reviewLabelEl.style.display = 'block';
      reviewLabelEl.style.marginBottom = '4px';
      reviewLabelEl.style.fontSize = '14px';
      
      const reviewTextarea = document.createElement('textarea');
      reviewTextarea.id = `review-${it.id}`;
      reviewTextarea.rows = 3;
      reviewTextarea.maxLength = 300;
      reviewTextarea.placeholder = 'Share your experience...';
      reviewTextarea.style.width = '100%';
      reviewTextarea.style.padding = '8px';
      reviewTextarea.style.border = '1px solid #ccc';
      reviewTextarea.style.borderRadius = '4px';
      reviewTextarea.style.fontFamily = 'inherit';
      reviewTextarea.style.fontSize = '14px';
      reviewTextarea.style.resize = 'vertical';
      
      // Character counter
      const charCounter = document.createElement('div');
      charCounter.id = `char-counter-${it.id}`;
      charCounter.style.fontSize = '12px';
      charCounter.style.color = '#666';
      charCounter.style.marginTop = '2px';
      charCounter.textContent = '0/300 characters';
      
      reviewTextarea.addEventListener('input', () => {
        const length = reviewTextarea.value.length;
        charCounter.textContent = `${length}/300 characters`;
        if (length > 300) {
          charCounter.style.color = '#e74c3c';
        } else {
          charCounter.style.color = '#666';
        }
      });
      
      reviewLabelEl.appendChild(reviewTextarea);
      reviewLabelEl.appendChild(charCounter);
      reviewSection.appendChild(reviewLabelEl);
      
      // Submit button
      const submitBtn = document.createElement('button');
      submitBtn.id = `submit-review-${it.id}`;
      submitBtn.className = 'small-btn';
      submitBtn.textContent = 'Submit Review';
      submitBtn.style.marginTop = '8px';
      submitBtn.setAttribute('data-job-id', it.id);
      submitBtn.setAttribute('data-action', 'submit-review');
      reviewSection.appendChild(submitBtn);
    }
    
    div.appendChild(reviewSection);
    completedJobsList.appendChild(div);
  });
}

// SECURITY: Render jobs using safe DOM methods to prevent XSS from user-generated content
function renderJobs(items) {
  if (!jobsList) return;
  
  // Clear list safely
  jobsList.textContent = '';
  
  if (!items || items.length === 0) { 
    const emptyMsg = document.createElement('div');
    const activeJobsText = document.createTextNode(t('activeJobs') + ': ');
    const em = document.createElement('em');
    em.textContent = 'No active jobs';
    emptyMsg.appendChild(activeJobsText);
    emptyMsg.appendChild(em);
    jobsList.appendChild(emptyMsg);
    return; 
  }
  
  items.forEach(it => {
    const d = it.data;
    const div = document.createElement('div');
    div.className = 'job-card';
    
    const leftDiv = document.createElement('div');
    
    // Job title with optional DEV badge
    const titleRow = document.createElement('div');
    const titleStrong = document.createElement('strong');
    // SECURITY: Use textContent to prevent XSS - sanitize user input
    const titleText = d.jobTitle || d.title || '(no title)';
    titleStrong.textContent = titleText;
    titleRow.appendChild(titleStrong);
    
    // DEV badge if applicable
    if (d.dev) {
      const devSpan = document.createElement('span');
      devSpan.style.background = '#f1c40f';
      devSpan.style.color = '#111';
      devSpan.style.padding = '2px 6px';
      devSpan.style.marginLeft = '8px';
      devSpan.style.borderRadius = '4px';
      devSpan.style.fontSize = '11px';
      devSpan.textContent = 'DEV';
      titleRow.appendChild(devSpan);
    }
    leftDiv.appendChild(titleRow);
    
    // Job meta info
    const metaRow = document.createElement('div');
    const jobTypeText = d.jobType || '';
    const workerTypeText = d.workerType || '';
    const priceText = String(d.price || d.budget || 0);
    metaRow.textContent = `${jobTypeText} • ${workerTypeText} • ₹${priceText}`;
    leftDiv.appendChild(metaRow);
    
    // Status
    const statusRow = document.createElement('div');
    statusRow.textContent = `Status: ${d.status || ''}`;
    leftDiv.appendChild(statusRow);
    
    div.appendChild(leftDiv);
    
    // Actions
    const actionsDiv = document.createElement('div');
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'small-btn';
    cancelBtn.setAttribute('data-id', it.id);
    cancelBtn.setAttribute('data-action', 'cancel');
    cancelBtn.textContent = t('cancel');
    actionsDiv.appendChild(cancelBtn);
    div.appendChild(actionsDiv);
    
    jobsList.appendChild(div);
  });
}

// Cancel job handler and review submission handler
// SECURITY: Add client-side ownership validation before attempting cancel
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn) return;
  const action = btn.getAttribute('data-action');
  const id = btn.getAttribute('data-id') || btn.getAttribute('data-job-id');
  
  if (action === 'cancel' && id) {
    try {
      // SECURITY: Verify job ownership before allowing cancel
      const dref = doc(db, 'jobs', id);
      const jobSnap = await getDoc(dref);
      
      if (!jobSnap.exists()) {
        alert('Job not found');
        return;
      }
      
      const jobData = jobSnap.data();
      if (!currentUser || jobData.userId !== currentUser.uid) {
        alert('You can only cancel your own jobs');
        return;
      }
      
      // Additional security: Firestore rules will also enforce ownership server-side
      await updateDoc(dref, { status: 'cancelled' });
    } catch (err) {
      console.error('Cancel failed', err);
      alert(err.message || 'Cancel failed');
    }
  }
  
  // SECURITY: Handle review submission
  if (action === 'submit-review' && id) {
    try {
      // SECURITY: Verify user is authenticated
      if (!currentUser) {
        alert('Please sign in to submit a review');
        window.location.href = '/user/login.html';
        return;
      }
      
      // SECURITY: Get rating and review from form
      const ratingSelect = document.getElementById(`rating-${id}`);
      const reviewTextarea = document.getElementById(`review-${id}`);
      
      if (!ratingSelect) {
        alert('Rating input not found');
        return;
      }
      
      const rating = Number(ratingSelect.value);
      const reviewText = reviewTextarea ? reviewTextarea.value.trim() : '';
      
      // SECURITY: Validate inputs
      if (isNaN(rating) || rating < 1 || rating > 5) {
        alert('Please select a valid rating (1-5)');
        return;
      }
      
      if (reviewText.length > 300) {
        alert('Review must be 300 characters or less');
        return;
      }
      
      // SECURITY: Disable button during submission (prevent double submission)
      btn.disabled = true;
      btn.textContent = 'Submitting...';
      
      // SECURITY: Submit review via transaction
      await submitReview(id, rating, reviewText);
      
      // Success - show message
      alert('✓ Review submitted successfully!');
      
      // Form will be replaced by review display via real-time listener update
      // The listener will automatically refresh when job document updates
      
    } catch (err) {
      console.error('Review submission failed:', err);
      alert(err.message || 'Failed to submit review. Please try again.');
      
      // SECURITY: Re-enable button on error
      btn.disabled = false;
      btn.textContent = 'Submit Review';
    }
  }
});

// Buttons to open forms
// Post job main button
const postJobBtn = document.getElementById('post-job-btn');
if (postJobBtn) postJobBtn.addEventListener('click', () => buildForm('instant'));

// support legacy data-job buttons if present
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-job]');
  if (!btn) return;
  const job = btn.getAttribute('data-job');
  if (job === 'instant') buildForm('instant');
  if (job === 'schedule') buildForm('schedule');
  if (job === 'permanent') buildForm('permanent');
});

// Auth state handling: require login and initialize dashboard
// SECURITY: Monitor auth state changes and redirect if user signs out
onAuthStateChanged(auth, async (user) => {
  // SECURITY: Enforce authentication - redirect if not signed in
  if (!user) { 
    currentUser = null;
    window.location.href = '/user/login.html'; 
    return; 
  }
  
  // SECURITY: Verify user role is 'user' - redirect if wrong role
  try {
    const rec = await fetchUserRecord(user.uid);
    if (!rec || !rec.data) {
      console.warn('No user record found, redirecting to register');
      window.location.href = '/user/register.html';
      return;
    }
    
    const userRole = rec.data.role;
    // SECURITY: If user has wrong role, redirect to appropriate dashboard
    if (userRole === 'worker') {
      window.location.href = '/worker/dashboard.html';
      return;
    }
    if (userRole === 'admin') {
      window.location.href = '/admin/dashboard.html';
      return;
    }
    if (userRole !== 'user') {
      console.warn('User role mismatch, redirecting to home');
      window.location.href = '/index.html';
      return;
    }
  } catch (err) {
    console.error('Failed to verify user role:', err);
    // On error, still allow access but log warning
  }
  
  currentUser = user;
  if (greetingEl) greetingEl.textContent = `${t('greeting')}, ${user.displayName || user.email || 'User'}`;
  detectLocation();
  showDevBadge();
  listenUserJobs(user.uid);
  
  // SECURITY: Listen for completed jobs (read-only confirmation view)
  listenCompletedJobs(user.uid);

  // Initialize search and filter functionality
  initializeSearchFilters();

  // Initialize notification system
  initNotifications();
  startNotificationPolling();

  // apply language translations
  applyLang();

  // fetch user profile (role) and show in console for debug
  try {
    const rec = await fetchUserRecord(user.uid);
    console.log('User record:', rec && rec.data);
  } catch (err) {
    console.warn('Failed to fetch user record', err);
  }
});

// Sign out/profile button
if (profileBtn) profileBtn.addEventListener('click', async () => { window.location.href = '/user/profile.html'; });

// Apply default language
applyLang();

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
  
  try {
    const functions = getFunctions();
    const getUserNotifications = httpsCallable(functions, 'getUserNotifications');
    
    const result = await getUserNotifications({});
    const notifications = result.data.notifications;
    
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
  const functions = getFunctions();
  const markNotificationAsRead = httpsCallable(functions, 'markNotificationAsRead');
  
  await markNotificationAsRead({ notificationId });
}

async function markAllNotificationsAsRead() {
  const functions = getFunctions();
  const getUserNotifications = httpsCallable(functions, 'getUserNotifications');
  
  try {
    const result = await getUserNotifications({});
    const notifications = result.data.notifications;
    
    const unreadNotifications = notifications.filter(n => !n.read);
    
    for (const notification of unreadNotifications) {
      await markNotificationAsRead(notification.id);
    }
  } catch (err) {
    console.error('Failed to mark all as read:', err);
    throw err;
  }
}

function updateNotificationBadge() {
  const badge = document.getElementById('notification-badge');
  
  // Get unread count by calling the function
  const functions = getFunctions();
  const getUserNotifications = httpsCallable(functions, 'getUserNotifications');
  
  getUserNotifications({}).then(result => {
    const notifications = result.data.notifications;
    const unread = notifications.filter(n => !n.read);
    unreadCount = unread.length;
    
    if (unreadCount > 0) {
      badge.textContent = unreadCount > 99 ? '99+' : unreadCount;
      badge.style.display = 'block';
    } else {
      badge.style.display = 'none';
    }
  }).catch(err => {
    console.error('Failed to update notification badge:', err);
    badge.style.display = 'none';
  });
}

// Check for new notifications periodically
function startNotificationPolling() {
  // Update notification badge every 30 seconds when user is active
  if (currentUser) {
    updateNotificationBadge();
    setInterval(updateNotificationBadge, 30000); // Every 30 seconds
  }
}

// ============================================================
// CHAT SUPPORT SYSTEM
// ============================================================

let chatUnsub = null;
let currentChatId = null;

function escapeHtmlForChat(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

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
    
    // Find or create chat
    try {
      const chatsQuery = query(
        collection(db, 'supportChats'),
        where('createdBy', '==', currentUser.uid),
        where('role', '==', 'user'),
        limit(1)
      );
      const chatsSnap = await getDocs(chatsQuery);
      
      if (!chatsSnap.empty) {
        currentChatId = chatsSnap.docs[0].id;
      } else {
        // Create new chat
        const newChatRef = await addDoc(collection(db, 'supportChats'), {
          createdBy: currentUser.uid,
          role: 'user',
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
      senderRole: 'user',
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
// SOS EMERGENCY SYSTEM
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
      // Get user's location if available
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
        role: 'user',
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

// Initialize chat and SOS when user is authenticated
onAuthStateChanged(auth, (user) => {
  if (user) {
    // Small delay to ensure DOM is ready
    setTimeout(() => {
      initChatSupport();
      initSOS();
    }, 500);
  }
});
