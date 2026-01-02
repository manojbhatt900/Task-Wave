// assets/js/admin/dashboard.js
// Professional Admin Dashboard: earnings, jobs, workers, reviews, chat, SOS

import { requireAdmin } from "../core/guard.js";
import { db, auth } from "../core/firebase.js";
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
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// SECURITY: Enforce admin-only access
requireAdmin();

let currentUser = null;
let currentTab = 'overview';

auth.onAuthStateChanged((user) => {
  currentUser = user;
  if (user) {
    initDashboard();
  }
});

// ============================================================
// SECTION NAVIGATION
// ============================================================

function initTabNavigation() {
  const menuItems = document.querySelectorAll('.sidebar-nav a');
  
  menuItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const page = item.getAttribute('data-tab');
      
      // Update active menu item
      document.querySelectorAll('.sidebar-nav a').forEach(a => {
        a.classList.remove('active');
      });
      item.classList.add('active');
      
      // Load selected section
      loadSection(page);
    });
  });
}

function loadSection(sectionId) {
  // Hide all sections
  document.querySelectorAll('.tab-content').forEach(section => {
    section.classList.remove('active');
  });
  
  // Show selected section
  const selectedSection = document.getElementById(sectionId);
  if (selectedSection) {
    selectedSection.classList.add('active');
    currentSection = sectionId;
    
    // Load content based on section
    switch(sectionId) {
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
    }
  }
}

// ============================================================
// OVERVIEW STATS
// ============================================================

function loadOverviewStats() {
  // This function is kept for backward compatibility
  loadOverviewSection();
}

// ============================================================
// SOS ALERTS MANAGEMENT
// ============================================================

let sosUnsub = null;

function loadSOSManagement() {
  const sosContainer = document.getElementById("sos-alerts-container");
  if (!sosContainer) return;
  
  if (sosUnsub) sosUnsub();
  
  const q = query(collection(db, "sosAlerts"), orderBy("createdAt", "desc"), limit(20));
  sosUnsub = onSnapshot(q, (snap) => {
    sosContainer.innerHTML = "";
    
    snap.forEach((s) => {
      const data = s.data();
      
      const alertCard = document.createElement("div");
      alertCard.className = "sos-alert-card";
      
      const statusClass = data.status === "open" ? "status-open" : "status-resolved";
      const createdAt = data.createdAt?.toDate ? data.createdAt.toDate().toLocaleString() : "Unknown";
      
      alertCard.innerHTML = `
        <h4><i class="fas fa-exclamation-triangle"></i> SOS Alert - ${data.status.toUpperCase()}</h4>
        <p><strong>Role:</strong> ${data.role || "unknown"}</p>
        <p><strong>User ID:</strong> ${data.userId || "unknown"}</p>
        ${data.jobId ? `<p><strong>Job ID:</strong> ${data.jobId}</p>` : ""}
        <p><strong>Message:</strong> ${escapeHtml(data.message || "No message")}</p>
        ${data.location ? `<p><strong>Location:</strong> ${escapeHtml(data.location)}</p>` : ""}
        <p><strong>Created:</strong> ${createdAt}</p>
        <p><strong>Status:</strong> <span class="status-badge ${statusClass}">${data.status || "open"}</span></p>
        <div class="action-buttons">
          ${data.status === "open" ? `<button class="btn btn-success btn-sm" data-alert-id="${s.id}" data-action="resolve-sos">Resolve</button>` : ""}
          <button class="btn btn-secondary btn-sm" data-alert-id="${s.id}" data-action="view-sos-details">View Details</button>
        </div>
      `;
      
      sosContainer.appendChild(alertCard);
    });
    
    if (snap.empty) {
      sosContainer.innerHTML = "<p>No SOS alerts found</p>";
    }
  });
}

async function resolveSOS(alertId) {
  try {
    const ref = doc(db, "sosAlerts", alertId);
    await updateDoc(ref, {
      status: "resolved",
      resolvedAt: serverTimestamp(),
      resolvedBy: currentUser.uid
    });
    alert("SOS alert resolved successfully");
  } catch (err) {
    console.error("Failed to resolve SOS:", err);
    alert(err.message || "Failed to resolve SOS");
  }
}

function viewSOSDetails(alertId) {
  // This function can be expanded to show more detailed view
  alert(`Viewing details for SOS alert: ${alertId}`);
}

// ============================================================
// JOB MANAGEMENT
// ============================================================

let jobsUnsub = null;

function loadJobManagement() {
  const jobsTableBody = document.querySelector("#jobs-table tbody");
  if (!jobsTableBody) return;
  
  if (jobsUnsub) jobsUnsub();
  
  const q = query(collection(db, "jobs"), orderBy("createdAt", "desc"), limit(50));
  jobsUnsub = onSnapshot(q, (snap) => {
    jobsTableBody.textContent = "";
    
    snap.forEach((s) => {
      const data = s.data();
      const tr = document.createElement("tr");
      
      const statusClass = data.status === "completed" ? "status-completed" : 
                         data.status === "cancelled" ? "status-cancelled" : "";
      
      const createdDate = data.createdAt?.toDate ? data.createdAt.toDate().toLocaleString() : "-";
      const completedDate = data.completedAt?.toDate ? data.completedAt.toDate().toLocaleString() : "-";
      
      tr.innerHTML = `
        <td>${s.id}</td>
        <td>${data.userId ? data.userId.substring(0, 8) + "..." : "N/A"}</td>
        <td>${data.workerId ? data.workerId.substring(0, 8) + "..." : "N/A"}</td>
        <td>${escapeHtml(data.category || data.jobCategory || "N/A")}</td>
        <td>₹${data.price || 0}</td>
        <td><span class="status-badge ${statusClass}">${data.status || "N/A"}</span></td>
        <td>${createdDate}</td>
        <td>${completedDate}</td>
        <td>
          <div class="action-buttons">
            ${data.status !== "completed" ? `<button class="btn btn-success btn-sm" data-job-id="${s.id}" data-action="force-complete">Complete</button>` : ""}
            ${data.status !== "cancelled" && data.status !== "completed" ? `<button class="btn btn-danger btn-sm" data-job-id="${s.id}" data-action="cancel-job">Cancel</button>` : ""}
            <button class="btn btn-secondary btn-sm" data-job-id="${s.id}" data-action="view-job-details">View</button>
          </div>
        </td>
      `;
      
      jobsTableBody.appendChild(tr);
    });
    
    if (snap.empty) {
      const tr = document.createElement("tr");
      tr.innerHTML = "<td colspan='9'>No jobs found</td>";
      jobsTableBody.appendChild(tr);
    }
  });
}

async function forceCompleteJob(jobId) {
  if (!confirm("Force complete this job? This action cannot be undone.")) return;
  
  try {
    const ref = doc(db, "jobs", jobId);
    const jobSnap = await getDoc(ref);
    
    if (!jobSnap.exists()) {
      alert("Job not found");
      return;
    }
    
    const jobData = jobSnap.data();
    const jobPrice = jobData.price || 0;
    const adminCommission = Math.round(jobPrice * 0.05);
    const workerEarning = jobPrice - adminCommission;
    
    // Update job
    await updateDoc(ref, {
      status: "completed",
      completedAt: serverTimestamp(),
      adminCommission: adminCommission,
      workerEarning: workerEarning
    });
    
    // Update admin stats
    const statsRef = doc(db, "adminStats", "global");
    const statsSnap = await getDoc(statsRef);
    
    if (statsSnap.exists()) {
      const statsData = statsSnap.data();
      await updateDoc(statsRef, {
        totalEarnings: (statsData.totalEarnings || 0) + adminCommission,
        totalJobs: (statsData.totalJobs || 0) + 1,
        updatedAt: serverTimestamp()
      });
    } else {
      await updateDoc(statsRef, {
        totalEarnings: adminCommission,
        totalJobs: 1,
        updatedAt: serverTimestamp()
      }, { merge: true });
    }
    
    alert("Job force completed successfully");
  } catch (err) {
    console.error("Failed to force complete job:", err);
    alert(err.message || "Failed to force complete job");
  }
}

async function cancelJob(jobId) {
  if (!confirm("Cancel this job? This action cannot be undone.")) return;
  
  try {
    const ref = doc(db, "jobs", jobId);
    await updateDoc(ref, {
      status: "cancelled",
      cancelledAt: serverTimestamp()
    });
    alert("Job cancelled successfully");
  } catch (err) {
    console.error("Failed to cancel job:", err);
    alert(err.message || "Failed to cancel job");
  }
}

function viewJobDetails(jobId) {
  // This function can be expanded to show more detailed view
  alert(`Viewing details for job: ${jobId}`);
}

// ============================================================
// WORKER MANAGEMENT
// ============================================================

let workersUnsub = null;

function loadWorkerManagement() {
  const workersTableBody = document.querySelector("#workers-table tbody");
  if (!workersTableBody) return;
  
  if (workersUnsub) workersUnsub();
  
  const q = query(collection(db, "workers"), orderBy("createdAt", "desc"));
  workersUnsub = onSnapshot(q, (snap) => {
    workersTableBody.textContent = "";
    
    snap.forEach((s) => {
      const data = s.data();
      const tr = document.createElement("tr");
      
      const rating = data.ratingAvg ? `${"⭐".repeat(Math.round(data.ratingAvg))} ${data.ratingAvg.toFixed(1)}/5 (${data.ratingCount || 0})` : "No ratings";
      
      // SECURITY: Show Aadhar verification status
      let aadharStatus = "Not provided";
      if (data.aadharNumber) {
        if (data.aadharVerified === true) {
          aadharStatus = "✓ Verified";
        } else {
          aadharStatus = "⏳ Pending";
        }
      }
      
      // Get location information
      // Prioritize city name if available, otherwise show coordinates
      let location = 'N/A';
      if (data.location && data.location.base) {
        location = data.location.base.city || `${data.location.base.lat?.toFixed(4) || 'N/A'}, ${data.location.base.lng?.toFixed(4) || 'N/A'}`;
      } else if (data.location) {
        location = `${data.location.lat?.toFixed(4) || 'N/A'}, ${data.location.lng?.toFixed(4) || 'N/A'}`;
      } else {
        // For Ola/Uber style location tracking, we might want to get from worker_locations collection
        // but for performance reasons, we'll show 'Location not set' for now
        // and the admin can click 'Map' to see live location
        location = 'Location not set';
      }
      
      // Get last active time
      const lastActive = data.lastActive?.toDate ? data.lastActive.toDate().toLocaleString() : 'Never';
      
      tr.innerHTML = `
        <td>${escapeHtml(data.displayName || data.email || "N/A")}</td>
        <td>${escapeHtml(data.email || "N/A")}</td>
        <td>${escapeHtml(data.phone || "N/A")}</td>
        <td>${escapeHtml(data.skillType || data.skills?.[0] || "N/A")}</td>
        <td><span class="status-badge status-${data.status || "pending"}">${data.status || "N/A"}</span></td>
        <td><span class="status-badge ${data.aadharVerified ? "status-approved" : data.aadharNumber ? "status-pending" : "status-rejected"}">${data.aadharVerified ? "Verified" : data.aadharNumber ? "Pending" : "Not Provided"}</span></td>
        <td>${escapeHtml(location)}</td>
        <td>${lastActive}</td>
        <td>
          <div class="action-buttons">
            <button class="btn btn-secondary btn-sm" data-uid="${s.id}" data-action="view-worker-profile">View</button>
            ${data.status === "pending" ? `<button class="btn btn-success btn-sm" data-uid="${s.id}" data-action="approve-worker">Approve</button><button class="btn btn-danger btn-sm" data-uid="${s.id}" data-action="reject-worker">Reject</button>` : ""}
            ${data.status === "approved" ? `<button class="btn btn-warning btn-sm" data-uid="${s.id}" data-action="suspend-worker">Suspend</button>` : ""}
            <button class="btn btn-primary btn-sm" data-uid="${s.id}" data-action="view-worker-location">Map</button>
            <button class="btn btn-secondary btn-sm" data-uid="${s.id}" data-action="view-worker-jobs">Jobs</button>
          </div>
        </td>
      `;
      
      workersTableBody.appendChild(tr);
    });
    
    if (snap.empty) {
      const tr = document.createElement("tr");
      tr.innerHTML = "<td colspan='9'>No workers found</td>";
      workersTableBody.appendChild(tr);
    }
    
    loadWorkerStats();
  });
}

async function setWorkerStatus(uid, status) {
  try {
    const ref = doc(db, "workers", uid);
    await updateDoc(ref, { status });
    alert(`Worker status updated to ${status}`);
  } catch (err) {
    console.error(`Failed to set status for ${uid}:`, err);
    alert(err.message || "Operation failed");
  }
}

async function approveWorker(uid) {
  await setWorkerStatus(uid, "approved");
}

async function rejectWorker(uid) {
  await setWorkerStatus(uid, "rejected");
}

async function suspendWorker(uid) {
  await setWorkerStatus(uid, "suspended");
}

async function viewWorkerProfile(workerId) {
  try {
    // Get worker details
    const workerRef = doc(db, 'workers', workerId);
    const workerSnap = await getDoc(workerRef);
    
    if (!workerSnap.exists()) {
      alert('Worker not found');
      return;
    }
    
    const workerData = workerSnap.data();
    
    // Get worker's current location from worker_locations collection
    const locationRef = doc(db, 'worker_locations', workerId);
    const locationSnap = await getDoc(locationRef);
    
    let locationInfo = 'No location data';
    if (locationSnap.exists()) {
      const locationData = locationSnap.data();
      locationInfo = `Lat: ${locationData.lat}, Lng: ${locationData.lng}, Updated: ${locationData.updatedAt?.toDate ? locationData.updatedAt.toDate().toLocaleString() : 'Unknown'}`;
    }
    
    const details = `
Worker Profile Details:

Name: ${workerData.displayName || 'N/A'}
Email: ${workerData.email || 'N/A'}
Phone: ${workerData.phone || 'N/A'}
Address: ${workerData.address || 'N/A'}
Skill Type: ${workerData.skillType || 'N/A'}
Skills: ${(Array.isArray(workerData.skills) ? workerData.skills.join(', ') : workerData.skills) || 'N/A'}
Status: ${workerData.status || 'N/A'}
Profile Completed: ${workerData.profileCompleted ? 'Yes' : 'No'}
Aadhar Verified: ${workerData.aadharVerified ? 'Yes' : 'No'}
Created: ${workerData.createdAt?.toDate ? workerData.createdAt.toDate().toLocaleString() : 'N/A'}
Last Active: ${workerData.lastActive?.toDate ? workerData.lastActive.toDate().toLocaleString() : 'Never'}

Bank Details:
Account Holder: ${workerData.bankDetails?.accountHolderName || 'N/A'}
Account Number: ${workerData.bankDetails?.accountNumber ? '****' + workerData.bankDetails.accountNumber.slice(-4) : 'N/A'}
IFSC: ${workerData.bankDetails?.ifscCode || 'N/A'}
Bank: ${workerData.bankDetails?.bankName || 'N/A'}
Branch: ${workerData.bankDetails?.branchName || 'N/A'}

Current Location: ${locationInfo}
    `;
    
    alert(details);
  } catch (err) {
    console.error('Error getting worker profile:', err);
    alert(`Error getting profile for worker: ${workerId}`);
  }
}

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
  // This function can be expanded to show worker's jobs
  alert(`Viewing jobs for worker: ${workerId}`);
}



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

// ============================================================
// WORKER PROFILES MANAGEMENT
// ============================================================

let workerProfilesUnsub = null;

function listenWorkerProfiles() {
  const profilesTableBody = document.querySelector('#worker-profiles-table tbody');
  if (!profilesTableBody) return;
  
  if (workerProfilesUnsub) workerProfilesUnsub();
  
  const q = query(collection(db, 'workers'), orderBy('createdAt', 'desc'));
  workerProfilesUnsub = onSnapshot(q, (snap) => {
    profilesTableBody.textContent = '';
    
    snap.forEach((s) => {
      const data = s.data();
      const tr = document.createElement('tr');
      
      // Create cells with safe content
      const nameCell = document.createElement('td');
      nameCell.textContent = data.displayName || data.email || 'N/A';
      tr.appendChild(nameCell);
      
      const phoneCell = document.createElement('td');
      phoneCell.textContent = data.phone || 'N/A';
      tr.appendChild(phoneCell);
      
      const addressCell = document.createElement('td');
      addressCell.textContent = data.address || 'N/A';
      tr.appendChild(addressCell);
      
      const locationCell = document.createElement('td');
      if (data.location && data.location.base && data.location.base.lat && data.location.base.lng) {
        // Show base location (primary working location)
        locationCell.textContent = `${data.location.base.lat.toFixed(6)}, ${data.location.base.lng.toFixed(6)}`;
        if (data.location.base.city) {
          locationCell.title = `City: ${data.location.base.city}`;
        }
      } else if (data.location && data.location.lat && data.location.lng) {
        // Fallback to old location format
        locationCell.textContent = `${data.location.lat.toFixed(6)}, ${data.location.lng.toFixed(6)}`;
      } else {
        locationCell.textContent = 'N/A';
      }
      tr.appendChild(locationCell);
      
      const aadharCell = document.createElement('td');
      if (data.aadharVerified === true) {
        aadharCell.textContent = '✓ Verified';
        aadharCell.style.color = '#27ae60';
        aadharCell.style.fontWeight = 'bold';
      } else if (data.aadharNumber) {
        aadharCell.textContent = '⏳ Pending';
        aadharCell.style.color = '#f39c12';
        aadharCell.style.fontWeight = 'bold';
      } else {
        aadharCell.textContent = '❌ Not Provided';
        aadharCell.style.color = '#e74c3c';
      }
      tr.appendChild(aadharCell);
      
      const profileStatusCell = document.createElement('td');
      if (data.profileCompleted) {
        profileStatusCell.textContent = '✓ Complete';
        profileStatusCell.style.color = '#27ae60';
        profileStatusCell.style.fontWeight = 'bold';
      } else {
        profileStatusCell.textContent = '❌ Incomplete';
        profileStatusCell.style.color = '#e74c3c';
        profileStatusCell.style.fontWeight = 'bold';
      }
      tr.appendChild(profileStatusCell);
      
      // Actions cell
      const actionsCell = document.createElement('td');
      const viewBtn = document.createElement('button');
      viewBtn.textContent = 'View';
      viewBtn.className = 'resolve';
      viewBtn.onclick = () => viewWorkerProfile(s.id, data);
      actionsCell.appendChild(viewBtn);
      
      if (data.status === 'pending') {
        const approveBtn = document.createElement('button');
        approveBtn.textContent = 'Approve';
        approveBtn.className = 'approve';
        approveBtn.onclick = () => setWorkerStatus(s.id, 'approved');
        actionsCell.appendChild(approveBtn);
        
        const rejectBtn = document.createElement('button');
        rejectBtn.textContent = 'Reject';
        rejectBtn.className = 'reject';
        rejectBtn.onclick = () => setWorkerStatus(s.id, 'rejected');
        actionsCell.appendChild(rejectBtn);
      }
      
      tr.appendChild(actionsCell);
      profilesTableBody.appendChild(tr);
    });
    
    if (snap.empty) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="7">No worker profiles found</td>';
      profilesTableBody.appendChild(tr);
    }
  });
}

function viewWorkerProfile(workerId, workerData) {
  // Create a modal or show details in a new view
  const details = `
    Worker Profile Details:
    
    Name: ${workerData.displayName || 'N/A'}
    Email: ${workerData.email || 'N/A'}
    Phone: ${workerData.phone || 'N/A'}
    Address: ${workerData.address || 'N/A'}
    Skill Type: ${workerData.skillType || 'N/A'}
    Skills: ${(Array.isArray(workerData.skills) ? workerData.skills.join(', ') : workerData.skills) || 'N/A'}
    Status: ${workerData.status || 'N/A'}
    Profile Completed: ${workerData.profileCompleted ? 'Yes' : 'No'}
    Aadhar Verified: ${workerData.aadharVerified ? 'Yes' : 'No'}
    Created: ${workerData.createdAt?.toDate ? workerData.createdAt.toDate().toLocaleString() : 'N/A'}
    
    Bank Details:
    Account Holder: ${workerData.bankDetails?.accountHolderName || 'N/A'}
    Account Number: ${workerData.bankDetails?.accountNumber ? '****' + workerData.bankDetails.accountNumber.slice(-4) : 'N/A'}
    IFSC: ${workerData.bankDetails?.ifscCode || 'N/A'}
    Bank: ${workerData.bankDetails?.bankName || 'N/A'}
    Branch: ${workerData.bankDetails?.branchName || 'N/A'}
    
    Location: ${workerData.location?.base && workerData.location?.base.lat && workerData.location?.base.lng ? `${workerData.location.base.lat.toFixed(6)}, ${workerData.location.base.lng.toFixed(6)} (Base)` : workerData.location?.lat && workerData.location?.lng ? `${workerData.location.lat.toFixed(6)}, ${workerData.location.lng.toFixed(6)}` : 'N/A'}
    Base Location: ${workerData.location?.base ? `${workerData.location.base.lat.toFixed(6)}, ${workerData.location.base.lng.toFixed(6)} (${workerData.location.base.city || 'Unknown city'})` : 'N/A'}
    Current Location: ${workerData.location?.current ? `${workerData.location.current.lat.toFixed(6)}, ${workerData.location.current.lng.toFixed(6)} (${workerData.location.current.city || 'Unknown city'})` : 'N/A'}
  `;
  
  alert(details);
}

// ============================================================
// USER MANAGEMENT
// ============================================================

let usersUnsub = null;

function loadUserManagement() {
  const usersTableBody = document.querySelector('#users-table tbody');
  if (!usersTableBody) return;
  
  if (usersUnsub) usersUnsub();
  
  const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
  usersUnsub = onSnapshot(q, (snap) => {
    usersTableBody.textContent = '';
    
    snap.forEach((s) => {
      const data = s.data();
      const tr = document.createElement('tr');
      
      // Get total jobs created by user
      getDocs(query(collection(db, 'jobs'), where('userId', '==', s.id))).then((jobsSnap) => {
        const totalJobs = jobsSnap.size;
        
        tr.innerHTML = `
          <td>${escapeHtml(data.displayName || data.email || 'N/A')}</td>
          <td>${escapeHtml(data.email || 'N/A')}</td>
          <td>${escapeHtml(data.phone || 'N/A')}</td>
          <td><span class="status-badge status-${data.status || 'active'}">${data.status || 'active'}</span></td>
          <td>${totalJobs}</td>
          <td>${data.createdAt?.toDate ? data.createdAt.toDate().toLocaleString() : 'N/A'}</td>
          <td>
            <div class="action-buttons">
              <button class="btn btn-secondary btn-sm" data-uid="${s.id}" data-action="view-user-details">View</button>
              <button class="btn btn-warning btn-sm" data-uid="${s.id}" data-action="block-user">Block</button>
              <button class="btn btn-primary btn-sm" data-uid="${s.id}" data-action="view-user-jobs">Jobs</button>
            </div>
          </td>
        `;
        
        usersTableBody.appendChild(tr);
      }).catch(err => {
        console.error('Error getting user jobs:', err);
        
        tr.innerHTML = `
          <td>${escapeHtml(data.displayName || data.email || 'N/A')}</td>
          <td>${escapeHtml(data.email || 'N/A')}</td>
          <td>${escapeHtml(data.phone || 'N/A')}</td>
          <td><span class="status-badge status-${data.status || 'active'}">${data.status || 'active'}</span></td>
          <td>0</td>
          <td>${data.createdAt?.toDate ? data.createdAt.toDate().toLocaleString() : 'N/A'}</td>
          <td>
            <div class="action-buttons">
              <button class="btn btn-secondary btn-sm" data-uid="${s.id}" data-action="view-user-details">View</button>
              <button class="btn btn-warning btn-sm" data-uid="${s.id}" data-action="block-user">Block</button>
              <button class="btn btn-primary btn-sm" data-uid="${s.id}" data-action="view-user-jobs">Jobs</button>
            </div>
          </td>
        `;
        
        usersTableBody.appendChild(tr);
      });
    });
    
    if (snap.empty) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="7">No users found</td>';
      usersTableBody.appendChild(tr);
    }
  });
}

function viewUserDetails(userId) {
  alert(`Viewing details for user: ${userId}`);
}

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

// ============================================================
// REVIEWS & REPORTS MANAGEMENT
// ============================================================

let reviewsUnsub = null;

function loadReviewsManagement() {
  const reviewsTableBody = document.querySelector("#reviews-table tbody");
  if (!reviewsTableBody) return;
  
  if (reviewsUnsub) reviewsUnsub();
  
  // SECURITY: Simplified query that doesn't require composite index
  // Order by reviewedAt (most recent first) and filter ratings client-side
  const q = query(
    collection(db, "jobs"),
    orderBy("reviewedAt", "desc"),
    limit(100)
  );
  
  reviewsUnsub = onSnapshot(q, (snap) => {
    reviewsTableBody.textContent = "";
    
    let reviewCount = 0;
    
    snap.forEach((s) => {
      const data = s.data();
      // SECURITY: Filter out jobs without ratings client-side
      if (!data.rating) return;
      
      reviewCount++;
      const tr = document.createElement("tr");
      
      const createdDate = data.createdAt?.toDate ? data.createdAt.toDate().toLocaleString() : "-";
      
      tr.innerHTML = `
        <td>${escapeHtml(data.jobTitle || data.title || "N/A")}</td>
        <td><div class="status-badge status-${data.rating >= 4 ? 'approved' : data.rating >= 3 ? 'pending' : 'rejected'}">${"⭐".repeat(data.rating)} ${data.rating}/5</div></td>
        <td>${escapeHtml(data.review || "No review text")}</td>
        <td>${data.userId ? data.userId.substring(0, 8) + "..." : "N/A"}</td>
        <td>${data.workerId ? data.workerId.substring(0, 8) + "..." : "N/A"}</td>
        <td>${createdDate}</td>
        <td>
          <div class="action-buttons">
            <button class="btn btn-danger btn-sm" data-job-id="${s.id}" data-action="delete-review">Delete</button>
            <button class="btn btn-secondary btn-sm" data-job-id="${s.id}" data-action="view-review-details">View</button>
          </div>
        </td>
      `;
      
      reviewsTableBody.appendChild(tr);
    });
    
    if (reviewCount === 0) {
      const tr = document.createElement("tr");
      tr.innerHTML = "<td colspan='7'>No reviews found</td>";
      reviewsTableBody.appendChild(tr);
    }
  }, (err) => {
    // SECURITY: Fallback if query fails
    console.error("Reviews query failed:", err);
    const reviewsTableBody = document.querySelector("#reviews-table tbody");
    if (reviewsTableBody) {
      reviewsTableBody.innerHTML = "<tr><td colspan='7'>Error loading reviews. Please refresh the page.</td></tr>";
    }
  });
}

// SECURITY: Fallback function removed - main query now handles everything without requiring index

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
  } catch (err) {
    console.error("Failed to delete review:", err);
    alert(err.message || "Failed to delete review");
  }
}

function viewReviewDetails(jobId) {
  alert(`Viewing details for review: ${jobId}`);
}

// ============================================================
// CHAT SUPPORT
// ============================================================

let chatsUnsub = null;

function listenChats() {
  const chatsListEl = document.getElementById("chats-list");
  if (!chatsListEl) return;
  
  if (chatsUnsub) chatsUnsub();
  
  const q = query(collection(db, "supportChats"), orderBy("createdAt", "desc"), limit(20));
  chatsUnsub = onSnapshot(q, (snap) => {
    chatsListEl.textContent = "";
    
    snap.forEach((s) => {
      const data = s.data();
      
      const chatDiv = document.createElement("div");
      chatDiv.style.border = "1px solid #ddd";
      chatDiv.style.borderRadius = "4px";
      chatDiv.style.padding = "15px";
      chatDiv.style.marginBottom = "15px";
      chatDiv.style.background = data.status === "open" ? "#fff" : "#f5f5f5";
      
      chatDiv.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
          <strong>Chat with ${data.role || "user"}</strong>
          <span class="${data.status === "open" ? "status-open" : "status-resolved"}">${data.status || "open"}</span>
        </div>
        <div>User ID: ${data.createdBy ? data.createdBy.substring(0, 12) + "..." : "N/A"}</div>
        <div>Created: ${data.createdAt?.toDate ? data.createdAt.toDate().toLocaleString() : "N/A"}</div>
        <div class="chat-container" id="chat-${s.id}" style="max-height: 200px; overflow-y: auto; margin: 10px 0; padding: 10px; background: #fafafa; border: 1px solid #ddd; border-radius: 4px;">
          Loading messages...
        </div>
        <div style="display: flex; gap: 10px;">
          <input type="text" class="chat-input" id="chat-input-${s.id}" placeholder="Type your message..." style="flex: 1; padding: 8px; border: 1px solid #ddd; border-radius: 4px;" />
          <button class="resolve" data-chat-id="${s.id}" data-action="send-message">Send</button>
          ${data.status === "open" ? `<button class="resolve" data-chat-id="${s.id}" data-action="close-chat">Close</button>` : ""}
        </div>
      `;
      
      chatsListEl.appendChild(chatDiv);
      
      // Load messages for this chat
      listenChatMessages(s.id);
    });
    
    if (snap.empty) {
      chatsListEl.textContent = "No support chats";
    }
  });
}

let messageUnsubs = {};

function listenChatMessages(chatId) {
  if (messageUnsubs[chatId]) messageUnsubs[chatId]();
  
  const messagesContainer = document.getElementById(`chat-${chatId}`);
  if (!messagesContainer) return;
  
  const q = query(
    collection(db, "supportChats", chatId, "messages"),
    orderBy("createdAt", "asc")
  );
  
  messageUnsubs[chatId] = onSnapshot(q, (snap) => {
    messagesContainer.textContent = "";
    
    snap.forEach((s) => {
      const data = s.data();
      const msgDiv = document.createElement("div");
      msgDiv.className = `chat-message ${data.senderRole === "admin" ? "admin" : ""}`;
      msgDiv.style.marginBottom = "8px";
      msgDiv.style.padding = "8px";
      msgDiv.style.background = data.senderRole === "admin" ? "#e3f2fd" : "white";
      msgDiv.style.borderRadius = "4px";
      
      const time = data.createdAt?.toDate ? data.createdAt.toDate().toLocaleTimeString() : "";
      msgDiv.innerHTML = `
        <strong>${data.senderRole === "admin" ? "Admin" : data.senderRole || "User"}</strong>
        <div>${escapeHtml(data.message || "")}</div>
        <small style="color: #666;">${time}</small>
      `;
      
      messagesContainer.appendChild(msgDiv);
    });
    
    // Scroll to bottom
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  });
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

// ============================================================
// PAYMENTS MANAGEMENT
// ============================================================

let paymentsUnsub = null;

function loadPaymentsManagement() {
  const paymentsTableBody = document.querySelector('#payments-table tbody');
  if (!paymentsTableBody) return;
  
  if (paymentsUnsub) paymentsUnsub();
  
  const q = query(collection(db, 'payments'), orderBy('createdAt', 'desc'), limit(50));
  paymentsUnsub = onSnapshot(q, (snap) => {
    paymentsTableBody.textContent = '';
    
    snap.forEach((s) => {
      const data = s.data();
      const tr = document.createElement('tr');
      
      const processedDate = data.processedAt?.toDate ? data.processedAt.toDate().toLocaleString() : '-';
      
      tr.innerHTML = `
        <td>${data.workerId || 'N/A'}</td>
        <td>${data.jobId || 'N/A'}</td>
        <td>₹${data.amount || 0}</td>
        <td><span class="status-badge status-${data.status || 'pending'}">${data.status || 'pending'}</span></td>
        <td>${processedDate}</td>
        <td>
          <div class="action-buttons">
            <button class="btn btn-success btn-sm" data-payment-id="${s.id}" data-action="process-payment">Process</button>
            <button class="btn btn-secondary btn-sm" data-payment-id="${s.id}" data-action="view-payment-details">View</button>
          </div>
        </td>
      `;
      
      paymentsTableBody.appendChild(tr);
    });
    
    if (snap.empty) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="6">No payments found</td>';
      paymentsTableBody.appendChild(tr);
    }
  });
}

function processPayment(paymentId) {
  alert(`Processing payment: ${paymentId}`);
}

function viewPaymentDetails(paymentId) {
  alert(`Viewing details for payment: ${paymentId}`);
}

// ============================================================
// SYSTEM LOGS MANAGEMENT
// ============================================================

let logsUnsub = null;

function loadLogsManagement() {
  const logsTableBody = document.querySelector('#logs-table tbody');
  if (!logsTableBody) return;
  
  if (logsUnsub) logsUnsub();
  
  const q = query(collection(db, 'adminLogs'), orderBy('timestamp', 'desc'), limit(50));
  logsUnsub = onSnapshot(q, (snap) => {
    logsTableBody.textContent = '';
    
    snap.forEach((s) => {
      const data = s.data();
      const tr = document.createElement('tr');
      
      const timestamp = data.timestamp?.toDate ? data.timestamp.toDate().toLocaleString() : '-';
      
      tr.innerHTML = `
        <td>${timestamp}</td>
        <td><span class="status-badge status-${data.level || 'info'}">${data.level || 'info'}</span></td>
        <td>${escapeHtml(data.message || 'N/A')}</td>
        <td>${data.userId || 'N/A'}</td>
        <td>
          <div class="action-buttons">
            <button class="btn btn-secondary btn-sm" data-log-id="${s.id}" data-action="view-log-details">View</button>
          </div>
        </td>
      `;
      
      logsTableBody.appendChild(tr);
    });
    
    if (snap.empty) {
      const tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="5">No logs found</td>';
      logsTableBody.appendChild(tr);
    }
  });
}

function viewLogDetails(logId) {
  alert(`Viewing details for log: ${logId}`);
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
      try {
        await updateWorkerStatus(id, "approved");
        // Refresh the workers section after status update
        loadWorkersSection();
      } catch (error) {
        console.error('Error approving worker:', error);
        alert('Failed to approve worker');
      }
    }
  }
  
  if (action === "reject-worker") {
    if (id) {
      try {
        await updateWorkerStatus(id, "rejected");
        // Refresh the workers section after status update
        loadWorkersSection();
      } catch (error) {
        console.error('Error rejecting worker:', error);
        alert('Failed to reject worker');
      }
    }
  }
  
  if (action === "suspend-worker") {
    if (id) {
      try {
        await updateWorkerStatus(id, "suspended");
        // Refresh the workers section after status update
        loadWorkersSection();
      } catch (error) {
        console.error('Error suspending worker:', error);
        alert('Failed to suspend worker');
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

// Import functions from services
// These functions are imported from services/firestoreService.js
// updateWorkerStatus, updateSOSStatus, updateJobStatus are imported

// Placeholder functions for UI actions that need to be implemented
function viewWorkerProfile(workerId) {
  alert(`Viewing profile for worker: ${workerId}`);
}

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

function viewUserDetails(userId) {
  alert(`Viewing details for user: ${userId}`);
}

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

// Handle Enter key in chat inputs
document.addEventListener("keypress", (e) => {
  if (e.key === "Enter" && e.target.classList.contains("chat-input")) {
    const chatId = e.target.id.replace("chat-input-", "");
    sendChatMessage(chatId);
  }
});

// ============================================================
// HELPER FUNCTIONS
// ============================================================

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function formatDate(ts) {
  if (!ts) return "-";
  try {
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleString();
  } catch (e) {
    return String(ts);
  }
}

// ============================================================
// AADHAAR VERIFICATION MANAGEMENT
// ============================================================

let verificationUnsub = null;

function listenAadhaarVerifications() {
  const tbody = document.querySelector('#verification-table tbody');
  if (!tbody) return;
  
  if (verificationUnsub) verificationUnsub();
  
  // Query workers with pending verification
  const workersRef = collection(db, 'workers');
  const q = query(workersRef, where('verification.verified', '==', false));
  
  verificationUnsub = onSnapshot(q, (snapshot) => {
    tbody.innerHTML = '';
    
    if (snapshot.empty) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding: 20px; color: #666;">No pending verifications</td></tr>';
      return;
    }

    snapshot.forEach((docSnap) => {
      const worker = docSnap.data();
      const workerId = docSnap.id;
      const verification = worker.verification || {};
      
      const tr = document.createElement('tr');
      
      // Worker Name
      const nameCell = document.createElement('td');
      nameCell.textContent = worker.displayName || 'N/A';
      tr.appendChild(nameCell);
      
      // Email
      const emailCell = document.createElement('td');
      emailCell.textContent = worker.email || 'N/A';
      emailCell.style.fontSize = '12px';
      tr.appendChild(emailCell);
      
      // File Name
      const fileCell = document.createElement('td');
      fileCell.textContent = verification.fileName || 'N/A';
      fileCell.style.fontSize = '12px';
      tr.appendChild(fileCell);
      
      // Upload Date
      const dateCell = document.createElement('td');
      if (verification.uploadedAt) {
        const date = verification.uploadedAt.toDate ? verification.uploadedAt.toDate() : new Date(verification.uploadedAt);
        dateCell.textContent = date.toLocaleDateString('en-IN');
      } else {
        dateCell.textContent = 'N/A';
      }
      dateCell.style.fontSize = '12px';
      tr.appendChild(dateCell);
      
      // Status
      const statusCell = document.createElement('td');
      const statusBadge = document.createElement('span');
      statusBadge.className = 'status-badge status-pending';
      statusBadge.textContent = '⏳ Pending';
      statusCell.appendChild(statusBadge);
      tr.appendChild(statusCell);
      
      // Actions
      const actionsCell = document.createElement('td');
      actionsCell.style.display = 'flex';
      actionsCell.style.flexDirection = 'column';
      actionsCell.style.gap = '4px';
      
      // View Details Button
      const detailsBtn = document.createElement('button');
      detailsBtn.textContent = '📋 Details';
      detailsBtn.className = 'btn-view';
      detailsBtn.onclick = () => viewAadhaarDetails(workerId, worker, verification);
      actionsCell.appendChild(detailsBtn);
      
      // Approve Button
      const approveBtn = document.createElement('button');
      approveBtn.textContent = '✅ Approve';
      approveBtn.className = 'btn-approve';
      approveBtn.onclick = () => approveAadhaar(workerId, worker.displayName);
      actionsCell.appendChild(approveBtn);
      
      // Reject Button
      const rejectBtn = document.createElement('button');
      rejectBtn.textContent = '❌ Reject';
      rejectBtn.className = 'btn-reject';
      rejectBtn.onclick = () => rejectAadhaar(workerId, worker.displayName);
      actionsCell.appendChild(rejectBtn);
      
      tr.appendChild(actionsCell);
      tbody.appendChild(tr);
    });
  }, (error) => {
    console.error('Error listening to verifications:', error);
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding: 20px; color: red;">Error loading verifications</td></tr>';
  });
}

function viewAadhaarFile(fileData, fileName) {
  if (!fileData) {
    alert('File data not available');
    return;
  }
  
  // Open file in new tab
  const newWindow = window.open();
  if (newWindow) {
    newWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${fileName}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; }
          .info { background: #f0f0f0; padding: 15px; border-radius: 8px; margin-bottom: 20px; }
          .download-btn { 
            background: #6366f1; 
            color: white; 
            padding: 10px 20px; 
            border: none; 
            border-radius: 6px; 
            cursor: pointer; 
            font-size: 14px;
          }
          .download-btn:hover { background: #4f46e5; }
        </style>
      </head>
      <body>
        <div class="info">
          <h2>📄 ${fileName}</h2>
          <p><strong>Note:</strong> This is the Offline Aadhaar file uploaded by the worker.</p>
          <p>Use the download button below to save and verify the file with the Share Code provided by the worker.</p>
        </div>
        <button class="download-btn" onclick="downloadFile()">⬇️ Download File</button>
        <script>
          function downloadFile() {
            const link = document.createElement('a');
            link.href = '${fileData}';
            link.download = '${fileName}';
            link.click();
          }
        </script>
      </body>
      </html>
    `);
  }
}

function viewAadhaarDetails(workerId, worker, verification) {
  const extractedData = verification || {};
  
  const details = `
Aadhaar Verification Details:

Worker Name: ${worker.displayName || 'N/A'}
Worker Email: ${worker.email || 'N/A'}

Extracted Aadhaar Information:
• Name: ${extractedData.name || 'N/A'}
• Date of Birth: ${extractedData.dob || 'N/A'}
• Gender: ${extractedData.gender || 'N/A'}
• Contact: ${extractedData.contact || 'N/A'}
• Address: ${extractedData.address || 'N/A'}
• Masked Aadhaar: ${extractedData.maskedAadhaar || 'N/A'}

File Information:
• File Name: ${extractedData.fileName || 'N/A'}
• Upload Date: ${extractedData.uploadedAt?.toDate ? extractedData.uploadedAt.toDate().toLocaleString() : 'N/A'}
• Method: ${extractedData.method || 'N/A'}
  `;
  
  alert(details);
}

async function approveAadhaar(workerId, workerName) {
  if (!confirm(`Approve Aadhaar verification for ${workerName}?`)) return;
  
  try {
    const workerRef = doc(db, 'workers', workerId);
    await updateDoc(workerRef, {
      'verification.verified': true,
      'verification.verifiedAt': serverTimestamp(),
      'verification.verifiedBy': currentUser.uid,
      'status': 'approved'
    });
    alert(`✅ ${workerName}'s Aadhaar verified and account approved!`);
  } catch (error) {
    console.error('Error approving Aadhaar:', error);
    alert('Failed to approve: ' + error.message);
  }
}

async function rejectAadhaar(workerId, workerName) {
  const reason = prompt(`Reject Aadhaar for ${workerName}?\n\nEnter rejection reason (optional):`);
  if (reason === null) return; // Cancelled
  
  try {
    const workerRef = doc(db, 'workers', workerId);
    await updateDoc(workerRef, {
      'verification.verified': false,
      'verification.rejectedAt': serverTimestamp(),
      'verification.rejectedBy': currentUser.uid,
      'verification.rejectionReason': reason || 'Invalid Aadhaar document',
      'status': 'rejected'
    });
    alert(`❌ ${workerName}'s Aadhaar verification rejected.`);
  } catch (error) {
    console.error('Error rejecting Aadhaar:', error);
    alert('Failed to reject: ' + error.message);
  }
}

// ============================================================
// INITIALIZATION
// ============================================================

function initDashboard() {
  // Initialize tab navigation
  initTabNavigation();
  
  // Load overview section by default
  loadSection('overview');
  
  // Initialize refresh buttons
  initRefreshButtons();
  
  // Initialize other listeners
  listenAadhaarVerifications();
  listenChats();
}

// Initialize refresh buttons
function initRefreshButtons() {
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
}