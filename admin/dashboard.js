// admin/dashboard.js
// Main entry point for admin dashboard

import { checkAdminAuth } from './services/authService.js';
import { loadOverviewSection } from './sections/overview.js';
import { loadWorkersSection } from './sections/workers.js';
import { loadUsersSection } from './sections/users.js';
import { loadJobsSection } from './sections/jobs.js';
import { loadSOSSection } from './sections/sos.js';
import { loadReviewsSection } from './sections/reviews.js';
import { loadPaymentsSection } from './sections/payments.js';
import { loadSystemLogsSection } from './sections/systemLogs.js';
import { updateWorkerStatus, updateSOSStatus, updateJobStatus } from './services/firestoreService.js';
import { getFirestoreStats } from './services/statsService.js';

// Import Firebase services
import { db } from '../assets/js/core/firebase.js';
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  onSnapshot,
  orderBy,
  limit,
  serverTimestamp,
  addDoc,
  getDoc,
  deleteField,
  startAfter,
  getCountFromServer
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

let currentUser = null;
let currentSection = 'overview';

// Initialize dashboard after auth check
try {
  checkAdminAuth()
    .then(user => {
      currentUser = user;
      initDashboard();
    })
    .catch(error => {
      console.error('Admin auth failed:', error);
      alert('Admin authentication failed');
    });
} catch (error) {
  console.error('Error during initialization:', error);
}

// Simple navigation handler
function initTabNavigation() {
  try {
    // Direct event binding to all nav links with data-tab attribute
    document.querySelectorAll('.sidebar-nav a[data-tab]').forEach(link => {
      link.addEventListener('click', function(e) {
        console.log('Button Clicked'); // Verify if sidebar buttons are firing
        e.preventDefault(); // Stop page reloads
        
        const tabName = this.getAttribute('data-tab');
        console.log('Navigating to tab:', tabName);
        
        // Hide all tab content sections
        document.querySelectorAll('.tab-content').forEach(section => {
          section.classList.remove('active');
        });
        
        // Remove active class from all nav links
        document.querySelectorAll('.sidebar-nav a').forEach(link => {
          link.classList.remove('active');
        });
        
        // Show the selected tab content
        const targetSection = document.getElementById(tabName);
        if (targetSection) {
          targetSection.classList.add('active');
          currentSection = tabName;
        } else {
          console.error(`Section with ID '${tabName}' not found`);
        }
        
        // Add active class to clicked link
        this.classList.add('active');
        
        // Load section-specific content
        loadSectionContent(tabName);
      });
    });
    
    console.log('Tab navigation initialized successfully');
  } catch (error) {
    console.error('Error initializing tab navigation:', error);
  }
}

// Load section-specific content
function loadSectionContent(sectionName) {
  try {
    switch(sectionName) {
      case 'overview':
        loadOverviewSection();
        break;
      case 'workers':
        loadWorkersSection();
        break;
      case 'users':
        loadUsersSection();
        break;
      case 'jobs':
        loadJobsSection();
        break;
      case 'sos':
        loadSOSSection();
        break;
      case 'reviews':
        loadReviewsSection();
        break;
      case 'payments':
        loadPaymentsSection();
        break;
      case 'logs':
        loadSystemLogsSection();
        break;
      case 'settings':
        // Settings section doesn't need specific loading
        break;
      default:
        console.warn(`Unknown section: ${sectionName}`);
    }
  } catch (error) {
    console.error(`Error loading section ${sectionName}:`, error);
  }
}

// Initialize dashboard
function initDashboard() {
  try {
    // Initialize navigation
    initTabNavigation();
    
    // Load overview section by default
    loadOverviewSection();
    
    // Set overview as active in UI
    document.querySelectorAll('.tab-content').forEach(section => {
      section.classList.remove('active');
    });
    const overviewSection = document.getElementById('overview');
    if (overviewSection) {
      overviewSection.classList.add('active');
    }
    
    // Set overview link as active
    document.querySelectorAll('.sidebar-nav a').forEach(link => {
      link.classList.remove('active');
    });
    const overviewLink = document.querySelector('.sidebar-nav a[data-tab="overview"]');
    if (overviewLink) {
      overviewLink.classList.add('active');
    }
    
    // Initialize refresh buttons
    initRefreshButtons();
    
    console.log('Dashboard initialized successfully');
  } catch (error) {
    console.error('Error initializing dashboard:', error);
  }
}

// Initialize refresh buttons
function initRefreshButtons() {
  try {
    // Worker refresh
    const refreshWorkersBtn = document.getElementById('refresh-workers');
    if (refreshWorkersBtn) {
      refreshWorkersBtn.addEventListener('click', () => loadWorkersSection());
    }
    
    // User refresh
    const refreshUsersBtn = document.getElementById('refresh-users');
    if (refreshUsersBtn) {
      refreshUsersBtn.addEventListener('click', () => loadUsersSection());
    }
    
    // Job refresh
    const refreshJobsBtn = document.getElementById('refresh-jobs');
    if (refreshJobsBtn) {
      refreshJobsBtn.addEventListener('click', () => loadJobsSection());
    }
    
    // SOS refresh
    const refreshSOSBtn = document.getElementById('refresh-sos');
    if (refreshSOSBtn) {
      refreshSOSBtn.addEventListener('click', () => loadSOSSection());
    }
    
    // Reviews refresh
    const refreshReviewsBtn = document.getElementById('refresh-reviews');
    if (refreshReviewsBtn) {
      refreshReviewsBtn.addEventListener('click', () => loadReviewsSection());
    }
    
    // Payments refresh
    const refreshPaymentsBtn = document.getElementById('refresh-payments');
    if (refreshPaymentsBtn) {
      refreshPaymentsBtn.addEventListener('click', () => loadPaymentsSection());
    }
    
    // Logs refresh
    const refreshLogsBtn = document.getElementById('refresh-logs');
    if (refreshLogsBtn) {
      refreshLogsBtn.addEventListener('click', () => loadSystemLogsSection());
    }
  } catch (error) {
    console.error('Error initializing refresh buttons:', error);
  }
}

// ============================================================
// EVENT HANDLERS
// ============================================================

document.addEventListener("click", async (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  
  const action = btn.getAttribute("data-action");
  const id = btn.getAttribute("data-id");
  
  // Worker management actions
  if (action === "approve-worker") {
    if (id) {
      if (confirm('Approve this worker?')) {
        try {
          const { approveWorker } = await import('./services/firestoreService.js');
          await approveWorker(id);
          alert('Worker approved successfully');
          // Refresh the workers section after status update
          loadWorkersSection();
        } catch (error) {
          console.error('Error approving worker:', error);
          alert('Failed to approve worker: ' + error.message);
        }
      }
    }
  }
  
  if (action === "reject-worker") {
    if (id) {
      if (confirm('Reject this worker?')) {
        try {
          const { rejectWorker } = await import('./services/firestoreService.js');
          await rejectWorker(id);
          alert('Worker rejected successfully');
          // Refresh the workers section after status update
          loadWorkersSection();
        } catch (error) {
          console.error('Error rejecting worker:', error);
          alert('Failed to reject worker: ' + error.message);
        }
      }
    }
  }
  
  if (action === "suspend-worker") {
    if (id) {
      if (confirm('Suspend this worker?')) {
        try {
          const { suspendWorker } = await import('./services/firestoreService.js');
          await suspendWorker(id);
          alert('Worker suspended successfully');
          // Refresh the workers section after status update
          loadWorkersSection();
        } catch (error) {
          console.error('Error suspending worker:', error);
          alert('Failed to suspend worker: ' + error.message);
        }
      }
    }
  }
  
  if (action === "verify-aadhar") {
    const uid = btn.getAttribute("data-uid");
    if (uid) await verifyAadhar(uid);
  }
  
  if (action === "view-worker-profile") {
    if (id) viewWorkerProfile(id);
  }
  
  if (action === "view-worker-location") {
    if (id) viewWorkerLocation(id);
  }
  
  if (action === "view-worker-jobs") {
    if (id) viewWorkerJobs(id);
  }
  
  // User management actions
  if (action === "view-user-details") {
    if (id) viewUserDetails(id);
  }
  
  if (action === "block-user") {
    if (id) blockUser(id);
  }
  
  if (action === "view-user-jobs") {
    if (id) viewUserJobs(id);
  }
  
  // SOS actions
  if (action === "resolve-sos") {
    if (id) {
      try {
        await updateSOSStatus(id, "resolved");
        // Refresh the SOS section after status update
        loadSOSSection();
      } catch (error) {
        console.error('Error resolving SOS:', error);
        alert('Failed to resolve SOS');
      }
    }
  }
  
  if (action === "view-sos-details") {
    if (id) viewSOSDetails(id);
  }
  
  // Job management actions
  if (action === "force-complete") {
    if (id) {
      try {
        await updateJobStatus(id, "completed");
        // Refresh the jobs section after status update
        loadJobsSection();
      } catch (error) {
        console.error('Error completing job:', error);
        alert('Failed to complete job');
      }
    }
  }
  
  if (action === "cancel-job") {
    if (id) {
      try {
        await updateJobStatus(id, "cancelled");
        // Refresh the jobs section after status update
        loadJobsSection();
      } catch (error) {
        console.error('Error cancelling job:', error);
        alert('Failed to cancel job');
      }
    }
  }
  
  if (action === "view-job-details") {
    if (id) viewJobDetails(id);
  }
  
  // Review management actions
  if (action === "delete-review") {
    if (id) await deleteReview(id);
  }
  
  if (action === "view-review-details") {
    if (id) viewReviewDetails(id);
  }
  
  // Payment management actions
  if (action === "process-payment") {
    if (id) processPayment(id);
  }
  
  if (action === "view-payment-details") {
    if (id) viewPaymentDetails(id);
  }
  
  // Log management actions
  if (action === "view-log-details") {
    if (id) viewLogDetails(id);
  }
  
  // Chat actions
  if (action === "send-message") {
    const chatId = btn.getAttribute("data-chat-id");
    if (chatId) await sendChatMessage(chatId);
  }
  
  if (action === "close-chat") {
    const chatId = btn.getAttribute("data-chat-id");
    if (chatId) await closeChat(chatId);
  }
});

// ============================================================
// UTILITY FUNCTIONS
// ============================================================

// Make viewWorkerProfile globally accessible for onclick handlers
window.viewWorkerProfile = async function(workerId) {
  console.log('Viewing worker ID:', workerId);
  try {
    // Import and use the getWorkerData function
    let getWorkerData;
    try {
      const firestoreModule = await import('./services/firestoreService.js');
      getWorkerData = firestoreModule.getWorkerData;
    } catch (importError) {
      console.error('Error importing firestoreService:', importError);
      // Fallback to direct access if module is already loaded
      if (window.getWorkerData) {
        getWorkerData = window.getWorkerData;
      } else {
        throw new Error('Could not load getWorkerData function');
      }
    }
    
    // Get worker data
    const workerData = await getWorkerData(workerId);
    
    // Import and use the render function
    let renderWorkerProfileModal;
    try {
      const renderModule = await import('./ui/renderTables.js');
      renderWorkerProfileModal = renderModule.renderWorkerProfileModal;
    } catch (importError) {
      console.error('Error importing renderTables:', importError);
      // Fallback to direct access if module is already loaded
      if (window.renderWorkerProfileModal) {
        renderWorkerProfileModal = window.renderWorkerProfileModal;
      } else {
        throw new Error('Could not load renderWorkerProfileModal function');
      }
    }
    
    if (typeof renderWorkerProfileModal === 'function') {
      renderWorkerProfileModal(workerData);
    } else {
      throw new Error('renderWorkerProfileModal is not a function');
    }
    
  } catch (error) {
    console.error('Error viewing worker profile:', error);
    alert('Error loading worker profile: ' + error.message);
  }
};

async function viewWorkerLocation(workerId) {
  try {
    // Get worker's current location from worker_locations collection
    const locationRef = doc(db, 'worker_locations', workerId);
    const locationSnap = await getDoc(locationRef);
    
    if (locationSnap.exists()) {
      const locationData = locationSnap.data();
      const lat = locationData.lat;
      const lng = locationData.lng;
      const updatedAt = locationData.updatedAt?.toDate ? locationData.updatedAt.toDate().toLocaleString() : 'Unknown';
      const source = locationData.source || 'unknown';
      
      // Show location on Google Maps
      const mapUrl = `https://www.google.com/maps?q=${lat},${lng}&ll=${lat},${lng}&z=15`;
      
      const details = `
Worker Location Details:

Worker ID: ${workerId}
Latitude: ${lat}
Longitude: ${lng}
Updated: ${updatedAt}
Source: ${source}

Open in Google Maps: ${mapUrl}
      `;
      
      if (confirm(`${details}\n\nClick OK to open in Google Maps`)) {
        window.open(mapUrl, '_blank');
      } else {
        alert(details);
      }
    } else {
      alert(`No location data found for worker: ${workerId}`);
    }
  } catch (err) {
    console.error('Error getting worker location:', err);
    alert(`Error getting location for worker: ${workerId}`);
  }
}

function viewWorkerJobs(workerId) {
  alert(`Viewing jobs for worker: ${workerId}`);
}

// Make viewUserDetails globally accessible for onclick handlers
window.viewUserDetails = function(userId) {
  console.log('Viewing user ID:', userId);
  alert(`Viewing details for user: ${userId}`);
};

function blockUser(userId) {
  if (!confirm(`Block user ${userId}? This will prevent them from creating jobs.`)) return;
  
  try {
    const ref = doc(db, 'users', userId);
    updateDoc(ref, { status: 'blocked' });
    alert('User blocked successfully');
  } catch (err) {
    console.error('Error blocking user:', err);
    alert('Failed to block user');
  }
}

function viewUserJobs(userId) {
  alert(`Viewing jobs for user: ${userId}`);
}

function viewSOSDetails(sosId) {
  alert(`Viewing details for SOS: ${sosId}`);
}

function viewJobDetails(jobId) {
  alert(`Viewing details for job: ${jobId}`);
}


async function deleteReview(jobId) {
  if (!confirm("Delete this review? This action cannot be undone.")) return;
  
  try {
    const ref = doc(db, "jobs", jobId);
    await updateDoc(ref, {
      rating: deleteField(),
      review: deleteField(),
      reviewedAt: deleteField()
    });
    alert("Review deleted successfully");
    // Refresh reviews section
    loadReviewsSection();
  } catch (err) {
    console.error("Failed to delete review:", err);
    alert(err.message || "Failed to delete review");
  }
}


function viewReviewDetails(jobId) {
  alert(`Viewing details for review: ${jobId}`);
}


function processPayment(paymentId) {
  alert(`Processing payment: ${paymentId}`);
}

function viewPaymentDetails(paymentId) {
  alert(`Viewing details for payment: ${paymentId}`);
}

function viewLogDetails(logId) {
  alert(`Viewing details for log: ${logId}`);
}

// Other functions from original code
async function verifyAadhar(uid) {
  if (!confirm("Mark this worker's Aadhar as verified? This action confirms the Aadhar document has been checked.")) return;
  
  try {
    const ref = doc(db, "workers", uid);
    await updateDoc(ref, {
      aadharVerified: true,
      aadharVerifiedAt: serverTimestamp(),
      aadharVerifiedBy: currentUser.uid
    });
    alert("Aadhar marked as verified successfully");
  } catch (err) {
    console.error(`Failed to verify Aadhar for ${uid}:`, err);
    alert(err.message || "Operation failed");
  }
}

async function sendChatMessage(chatId) {
  const inputEl = document.getElementById(`chat-input-${chatId}`);
  if (!inputEl || !currentUser) return;
  
  const message = inputEl.value.trim();
  if (!message) return;
  
  try {
    await addDoc(collection(db, "supportChats", chatId, "messages"), {
      senderId: currentUser.uid,
      senderRole: "admin",
      message: message,
      createdAt: serverTimestamp()
    });
    
    inputEl.value = "";
  } catch (err) {
    console.error("Failed to send message:", err);
    alert(err.message || "Failed to send message");
  }
}

async function closeChat(chatId) {
  try {
    const ref = doc(db, "supportChats", chatId);
    await updateDoc(ref, {
      status: "closed",
      closedAt: serverTimestamp(),
      closedBy: currentUser.uid
    });
  } catch (err) {
    console.error("Failed to close chat:", err);
    alert(err.message || "Failed to close chat");
  }
}

// Aadhaar verification function
function listenAadhaarVerifications() {
  // This function can be implemented to listen for Aadhaar verification requests
  console.log('Aadhaar verification listener initialized');
}


function listenChats() {
  // This function can be implemented to listen for chat updates
  console.log('Chat listener initialized');
}


// Helper function
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}