// admin/ui/renderTables.js
// Tables renderer for admin dashboard

export function renderWorkersTable(workers) {
  const tbody = document.querySelector('#workers-table tbody');
  if (!tbody) return;

  tbody.innerHTML = '';

  if (!workers || workers.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9">No workers found</td></tr>';
    return;
  }

  workers.forEach(worker => {
    const row = document.createElement('tr');
    
    // Calculate rating display
    const rating = worker.ratingAvg ? `${'⭐'.repeat(Math.round(worker.ratingAvg))} ${worker.ratingAvg.toFixed(1)}/5 (${worker.ratingCount || 0})` : 'No ratings';
    
    // Get location
    const location = worker.location && worker.location.base ? 
      worker.location.base.city || `${worker.location.base.lat?.toFixed(4) || 'N/A'}, ${worker.location.base.lng?.toFixed(4) || 'N/A'}` : 
      'N/A';
    
    // Get last active
    const lastActive = worker.lastActive?.toDate ? worker.lastActive.toDate().toLocaleString() : 'Never';
    
    row.innerHTML = `
      <td>${escapeHtml(worker.displayName || worker.email || 'N/A')}</td>
      <td>${escapeHtml(worker.email || 'N/A')}</td>
      <td>${escapeHtml(worker.phone || 'N/A')}</td>
      <td>${escapeHtml(worker.skillType || worker.skills?.[0] || 'N/A')}</td>
      <td><span class="status-badge status-${worker.status || 'pending'}">${worker.status || 'N/A'}</span></td>
      <td><span class="status-badge ${worker.aadharVerified ? 'status-approved' : worker.aadharNumber ? 'status-pending' : 'status-rejected'}">${worker.aadharVerified ? 'Verified' : worker.aadharNumber ? 'Pending' : 'Not Provided'}</span></td>
      <td>${escapeHtml(location)}</td>
      <td>${lastActive}</td>
      <td>
        <div class="action-buttons">
          <button class="btn btn-secondary btn-sm view-worker-btn" data-action="view-worker-profile" data-id="${worker.id}">View</button>
          ${worker.status === 'pending' ? `<button class="btn btn-success btn-sm approve-worker-btn" data-id="${worker.id}" data-action="approve-worker">Approve</button><button class="btn btn-danger btn-sm reject-worker-btn" data-id="${worker.id}" data-action="reject-worker">Reject</button>` : ''}
          ${worker.status === 'approved' ? `<button class="btn btn-warning btn-sm" data-id="${worker.id}" data-action="suspend-worker">Suspend</button>` : ''}
          <button class="btn btn-primary btn-sm" data-id="${worker.id}" data-action="view-worker-location">Map</button>
          <button class="btn btn-secondary btn-sm" data-id="${worker.id}" data-action="view-worker-jobs">Jobs</button>
        </div>
      </td>
    `;
    
    tbody.appendChild(row);
  });
}

export function renderUsersTable(users) {
  const tbody = document.querySelector('#users-table tbody');
  if (!tbody) return;

  tbody.innerHTML = '';

  if (!users || users.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7">No users found</td></tr>';
    return;
  }

  users.forEach(user => {
    const row = document.createElement('tr');
    
    row.innerHTML = `
      <td>${escapeHtml(user.displayName || user.email || 'N/A')}</td>
      <td>${escapeHtml(user.email || 'N/A')}</td>
      <td>${escapeHtml(user.phone || 'N/A')}</td>
      <td><span class="status-badge status-${user.status || 'active'}">${user.status || 'active'}</span></td>
      <td>0</td>
      <td>${user.createdAt?.toDate ? user.createdAt.toDate().toLocaleString() : 'N/A'}</td>
      <td>
        <div class="action-buttons">
          <button class="btn btn-secondary btn-sm" onclick="window.viewUserDetails('${user.id}')">View</button>
          <button class="btn btn-warning btn-sm" data-id="${user.id}" data-action="block-user">Block</button>
          <button class="btn btn-primary btn-sm" data-id="${user.id}" data-action="view-user-jobs">Jobs</button>
        </div>
      </td>
    `;
    
    tbody.appendChild(row);
  });
}

export function renderJobsTable(jobs) {
  const tbody = document.querySelector('#jobs-table tbody');
  if (!tbody) return;

  tbody.innerHTML = '';

  if (!jobs || jobs.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9">No jobs found</td></tr>';
    return;
  }

  jobs.forEach(job => {
    const row = document.createElement('tr');
    
    const createdDate = job.createdAt?.toDate ? job.createdAt.toDate().toLocaleString() : '-';
    const completedDate = job.completedAt?.toDate ? job.completedAt.toDate().toLocaleString() : '-';
    
    row.innerHTML = `
      <td>${job.id}</td>
      <td>${job.userId ? job.userId.substring(0, 8) + '...' : 'N/A'}</td>
      <td>${job.workerId ? job.workerId.substring(0, 8) + '...' : 'N/A'}</td>
      <td>${escapeHtml(job.category || job.jobCategory || 'N/A')}</td>
      <td>₹${job.price || 0}</td>
      <td><span class="status-badge status-${job.status || 'pending'}">${job.status || 'N/A'}</span></td>
      <td>${createdDate}</td>
      <td>${completedDate}</td>
      <td>
        <div class="action-buttons">
          ${job.status !== 'completed' ? `<button class="btn btn-success btn-sm" data-id="${job.id}" data-action="force-complete">Complete</button>` : ''}
          ${job.status !== 'cancelled' && job.status !== 'completed' ? `<button class="btn btn-danger btn-sm" data-id="${job.id}" data-action="cancel-job">Cancel</button>` : ''}
          <button class="btn btn-secondary btn-sm" data-id="${job.id}" data-action="view-job-details">View</button>
        </div>
      </td>
    `;
    
    tbody.appendChild(row);
  });
}

export function renderSOSTable(sosAlerts) {
  const container = document.getElementById('sos-alerts-container');
  if (!container) return;

  container.innerHTML = '';

  if (!sosAlerts || sosAlerts.length === 0) {
    container.innerHTML = '<p>No SOS alerts found</p>';
    return;
  }

  sosAlerts.forEach(alert => {
    const alertCard = document.createElement('div');
    alertCard.className = 'sos-alert-card';
    
    const createdAt = alert.createdAt?.toDate ? alert.createdAt.toDate().toLocaleString() : 'Unknown';
    
    alertCard.innerHTML = `
      <h4><i class="fas fa-exclamation-triangle"></i> SOS Alert - ${alert.status.toUpperCase()}</h4>
      <p><strong>Role:</strong> ${alert.role || 'unknown'}</p>
      <p><strong>User ID:</strong> ${alert.userId || 'unknown'}</p>
      ${alert.jobId ? `<p><strong>Job ID:</strong> ${alert.jobId}</p>` : ''}
      <p><strong>Message:</strong> ${escapeHtml(alert.message || 'No message')}</p>
      ${alert.location ? `<p><strong>Location:</strong> ${escapeHtml(alert.location)}</p>` : ''}
      <p><strong>Created:</strong> ${createdAt}</p>
      <p><strong>Status:</strong> <span class="status-badge status-${alert.status === 'open' ? 'open' : 'resolved'}">${alert.status || 'open'}</span></p>
      <div class="action-buttons">
        ${alert.status === 'open' ? `<button class="btn btn-success btn-sm" data-id="${alert.id}" data-action="resolve-sos">Resolve</button>` : ''}
        <button class="btn btn-secondary btn-sm" data-id="${alert.id}" data-action="view-sos-details">View Details</button>
      </div>
    `;
    
    container.appendChild(alertCard);
  });
}

export function renderReviewsTable(reviews) {
  const tbody = document.querySelector('#reviews-table tbody');
  if (!tbody) return;

  tbody.innerHTML = '';

  if (!reviews || reviews.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7">No reviews found</td></tr>';
    return;
  }

  reviews.forEach(review => {
    const row = document.createElement('tr');
    
    const createdDate = review.reviewedAt?.toDate ? review.reviewedAt.toDate().toLocaleString() : '-';
    
    row.innerHTML = `
      <td>${escapeHtml(review.jobTitle || review.title || 'N/A')}</td>
      <td><div class="status-badge status-${review.rating >= 4 ? 'approved' : review.rating >= 3 ? 'pending' : 'rejected'}">${'⭐'.repeat(review.rating)} ${review.rating}/5</div></td>
      <td>${escapeHtml(review.review || 'No review text')}</td>
      <td>${review.userId ? review.userId.substring(0, 8) + '...' : 'N/A'}</td>
      <td>${review.workerId ? review.workerId.substring(0, 8) + '...' : 'N/A'}</td>
      <td>${createdDate}</td>
      <td>
        <div class="action-buttons">
          <button class="btn btn-danger btn-sm" data-id="${review.id}" data-action="delete-review">Delete</button>
          <button class="btn btn-secondary btn-sm" data-id="${review.id}" data-action="view-review-details">View</button>
        </div>
      </td>
    `;
    
    tbody.appendChild(row);
  });
}

export function renderPaymentsTable(payments) {
  const tbody = document.querySelector('#payments-table tbody');
  if (!tbody) return;

  tbody.innerHTML = '';

  if (!payments || payments.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6">No payments found</td></tr>';
    return;
  }

  payments.forEach(payment => {
    const row = document.createElement('tr');
    
    const processedDate = payment.processedAt?.toDate ? payment.processedAt.toDate().toLocaleString() : '-';
    
    row.innerHTML = `
      <td>${payment.workerId || 'N/A'}</td>
      <td>${payment.jobId || 'N/A'}</td>
      <td>₹${payment.amount || 0}</td>
      <td><span class="status-badge status-${payment.status || 'pending'}">${payment.status || 'pending'}</span></td>
      <td>${processedDate}</td>
      <td>
        <div class="action-buttons">
          <button class="btn btn-success btn-sm" data-id="${payment.id}" data-action="process-payment">Process</button>
          <button class="btn btn-secondary btn-sm" data-id="${payment.id}" data-action="view-payment-details">View</button>
        </div>
      </td>
    `;
    
    tbody.appendChild(row);
  });
}

export function renderLogsTable(logs) {
  const tbody = document.querySelector('#logs-table tbody');
  if (!tbody) return;

  tbody.innerHTML = '';

  if (!logs || logs.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5">No logs found</td></tr>';
    return;
  }

  logs.forEach(log => {
    const row = document.createElement('tr');
    
    const timestamp = log.timestamp?.toDate ? log.timestamp.toDate().toLocaleString() : '-';
    
    row.innerHTML = `
      <td>${timestamp}</td>
      <td><span class="status-badge status-${log.level || 'info'}">${log.level || 'info'}</span></td>
      <td>${escapeHtml(log.message || 'N/A')}</td>
      <td>${log.userId || 'N/A'}</td>
      <td>
        <div class="action-buttons">
          <button class="btn btn-secondary btn-sm" data-id="${log.id}" data-action="view-log-details">View</button>
        </div>
      </td>
    `;
    
    tbody.appendChild(row);
  });
}

// Helper function to escape HTML
function escapeHtml(text) {
  if (typeof text !== 'string') return String(text);
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Function to render worker profile modal
export function renderWorkerProfileModal(worker) {
  // Create modal if it doesn't exist
  let modal = document.getElementById('worker-profile-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'worker-profile-modal';
    modal.className = 'modal';
    modal.innerHTML = `
      <div class="modal-content large-modal">
        <div class="modal-header">
          <h3>Worker Profile Details</h3>
          <span class="close" id="close-worker-modal">&times;</span>
        </div>
        <div class="modal-body" id="worker-profile-details">
          <!-- Worker profile details will be loaded here -->
        </div>
        <div class="modal-footer">
          <button class="btn btn-success" id="approve-worker-btn">Approve</button>
          <button class="btn btn-danger" id="reject-worker-btn">Reject</button>
          <button class="btn btn-warning" id="suspend-worker-btn">Suspend</button>
          <button class="btn btn-secondary" id="close-modal-btn">Close</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    
    // Add event listener to close button
    document.getElementById('close-worker-modal').addEventListener('click', () => {
      modal.style.display = 'none';
    });
    
    // Add event listener to close modal button
    document.getElementById('close-modal-btn').addEventListener('click', () => {
      modal.style.display = 'none';
    });
    
    // Close modal when clicking outside
    window.addEventListener('click', (event) => {
      if (event.target === modal) {
        modal.style.display = 'none';
      }
    });
  }
  
  // Update modal content with worker data
  const profileDetails = document.getElementById('worker-profile-details');
  
  // Format Aadhaar status - check for both old and new structure
  const aadhaarStatus = worker.aadhaar?.status || (worker.aadharVerified ? 'verified' : worker.aadharNumber ? 'pending' : worker.aadhaar?.xmlUploaded ? 'pending' : 'not-provided');
  const aadhaarStatusClass = worker.aadhaar?.status || worker.aadharVerified ? 'status-approved' : worker.aadharNumber || worker.aadhaar?.xmlUploaded ? 'status-pending' : 'status-rejected';
  
  // Format profile status
  const profileStatus = worker.status || 'pending';
  const profileStatusClass = `status-${profileStatus}`;
  
  // Format bank details - check for both old and new structure
  const bankDetails = worker.bank || worker.bankDetails || {};
  
  // Format location
  const location = worker.location ? 
    `${worker.location.lat?.toFixed(6) || 'N/A'}, ${worker.location.lng?.toFixed(6) || 'N/A'}` : 
    'N/A';
  
  // Format profile image
  const profileImage = worker.profilePhoto || worker.photo || worker.profileImageUrl || null;
  
  // Format Aadhaar image
  const aadhaarImage = worker.aadhaarImage || worker.aadharImage || worker.aadharFrontImage || null;
  
  // Format bank verification image
  const bankVerificationImage = worker.bankVerificationImage || worker.bankPassbookImage || worker.bankChequeImage || null;
  
  profileDetails.innerHTML = `
    <div class="worker-profile-card">
      <div class="profile-header">
        <div class="profile-image-section">
          <h4>Profile Image</h4>
          <div class="image-container">
            ${profileImage ? `<img src="${profileImage}" alt="Profile Image" class="profile-img" onerror="this.onerror=null; this.src='https://via.placeholder.com/150/cccccc/666666?text=No+Image';">` : `<div class="no-image-placeholder">No Profile Image</div>`}
          </div>
        </div>
        
        <div class="profile-basic-info">
          <h4>Basic Information</h4>
          <div class="info-grid">
            <div class="info-item">
              <label>Full Name:</label>
              <span>${escapeHtml(worker.displayName || worker.name || 'N/A')}</span>
            </div>
            <div class="info-item">
              <label>Email:</label>
              <span>${escapeHtml(worker.email || 'N/A')}</span>
            </div>
            <div class="info-item">
              <label>Phone:</label>
              <span>${escapeHtml(worker.phone || 'N/A')}</span>
            </div>
            <div class="info-item">
              <label>Address:</label>
              <span>${escapeHtml(worker.address || 'N/A')}</span>
            </div>
          </div>
        </div>
      </div>
      
      <div class="profile-section">
        <h4>Skills & Profile</h4>
        <div class="info-grid">
          <div class="info-item">
            <label>Skill Type:</label>
            <span>${escapeHtml(worker.skillType || 'N/A')}</span>
          </div>
          <div class="info-item">
            <label>Skills:</label>
            <span>${worker.skills && Array.isArray(worker.skills) ? escapeHtml(worker.skills.join(', ')) : 'N/A'}</span>
          </div>
          <div class="info-item">
            <label>Bio:</label>
            <span>${escapeHtml(worker.bio || 'N/A')}</span>
          </div>
          <div class="info-item">
            <label>Profile Status:</label>
            <span class="status-badge ${profileStatusClass}">${profileStatus}</span>
          </div>
        </div>
      </div>
      
      <div class="profile-section">
        <div class="section-row">
          <div class="verification-section">
            <h4>Aadhaar Verification</h4>
            <div class="info-grid">
              <div class="info-item">
                <label>Aadhaar Status:</label>
                <span class="status-badge ${aadhaarStatusClass}">${escapeHtml(aadhaarStatus)}</span>
              </div>
              <div class="info-item">
                <label>Aadhaar Verified:</label>
                <span>${worker.aadhaar?.status === 'verified' || worker.aadharVerified ? 'Yes' : 'No'}</span>
              </div>
              <div class="info-item">
                <label>Verification Date:</label>
                <span>${worker.aadhaar?.verifiedAt?.toDate ? worker.aadhaar.verifiedAt.toDate().toLocaleString() : worker.aadharVerifiedAt?.toDate ? worker.aadharVerifiedAt.toDate().toLocaleString() : 'N/A'}</span>
              </div>
              <div class="info-item">
                <label>Verified By:</label>
                <span>${escapeHtml(worker.aadhaar?.verifiedBy || worker.aadharVerifiedBy || 'N/A')}</span>
              </div>
              <div class="info-item">
                <label>XML Uploaded:</label>
                <span>${worker.aadhaar?.xmlUploaded ? 'Yes' : 'No'}</span>
              </div>
              <div class="info-item">
                <label>Uploaded At:</label>
                <span>${worker.aadhaar?.uploadedAt?.toDate ? worker.aadhaar.uploadedAt.toDate().toLocaleString() : 'N/A'}</span>
              </div>
              <div class="info-item">
                <label>Verified At:</label>
                <span>${worker.aadhaar?.verifiedAt?.toDate ? worker.aadhaar.verifiedAt.toDate().toLocaleString() : 'N/A'}</span>
              </div>
            </div>
          </div>
          
          <div class="image-section">
            <h4>Aadhaar Verification</h4>
            <div class="image-container">
              ${worker.aadhaar?.xmlUploaded ? 
                `<div class="no-image-placeholder">
                  <p>Offline Aadhaar XML Uploaded</p>
                  <p><strong>Name:</strong> ${escapeHtml(worker.aadhaar.name || 'N/A')}</p>
                  <p><strong>DOB:</strong> ${escapeHtml(worker.aadhaar.dob || 'N/A')}</p>
                  <p><strong>Gender:</strong> ${escapeHtml(worker.aadhaar.gender || 'N/A')}</p>
                  <p><strong>Masked Aadhaar:</strong> ${escapeHtml(worker.aadhaar.maskedAadhaar || 'N/A')}</p>
                </div>` : 
                (aadhaarImage ? `<img src="${aadhaarImage}" alt="Aadhaar Image" class="document-img" onerror="this.onerror=null; this.src='https://via.placeholder.com/300x200/cccccc/666666?text=Aadhaar+Image';">` : `<div class="no-image-placeholder">No Aadhaar Document</div>`)
              }
            </div>
          </div>
        </div>
      </div>
      
      <div class="profile-section">
        <div class="section-row">
          <div class="bank-details-section">
            <h4>Bank Details</h4>
            <div class="info-grid">
              <div class="info-item">
                <label>Account Holder:</label>
                <span>${escapeHtml(bankDetails.accountHolderName || bankDetails.accountHolder || 'N/A')}</span>
              </div>
              <div class="info-item">
                <label>Account Number:</label>
                <span>${bankDetails.accountNumber ? '****' + escapeHtml(bankDetails.accountNumber.slice(-4)) : (bankDetails.accountNumberMasked || 'N/A')}</span>
              </div>
              <div class="info-item">
                <label>IFSC Code:</label>
                <span>${escapeHtml(bankDetails.ifscCode || bankDetails.ifsc || 'N/A')}</span>
              </div>
              <div class="info-item">
                <label>Bank Name:</label>
                <span>${escapeHtml(bankDetails.bankName || bankDetails.bankName || 'N/A')}</span>
              </div>
              <div class="info-item">
                <label>Branch:</label>
                <span>${escapeHtml(bankDetails.branchName || bankDetails.branch || 'N/A')}</span>
              </div>
            </div>
          </div>
          
          <div class="image-section">
            <h4>Bank Verification Image</h4>
            <div class="image-container">
              ${bankVerificationImage ? `<img src="${bankVerificationImage}" alt="Bank Verification" class="document-img" onerror="this.onerror=null; this.src='https://via.placeholder.com/300x200/cccccc/666666?text=Bank+Image';">` : `<div class="no-image-placeholder">No Bank Image</div>`}
            </div>
          </div>
        </div>
      </div>
      
      <div class="profile-section">
        <h4>Location & Rating</h4>
        <div class="info-grid">
          <div class="info-item">
            <label>Current Location:</label>
            <span>${location}</span>
          </div>
          <div class="info-item">
            <label>Rating:</label>
            <span>${worker.ratingAvg ? '⭐ ' + worker.ratingAvg.toFixed(1) + ' (' + (worker.ratingCount || 0) + ' reviews)' : 'No ratings'}</span>
          </div>
          <div class="info-item">
            <label>Completed Jobs:</label>
            <span>${worker.completedJobs || 0}</span>
          </div>
          <div class="info-item">
            <label>Created:</label>
            <span>${worker.createdAt?.toDate ? worker.createdAt.toDate().toLocaleString() : 'N/A'}</span>
          </div>
        </div>
      </div>
    </div>
  `;
  
  // Set worker ID as data attribute for buttons
  modal.setAttribute('data-worker-id', worker.id);
  
  // Add event listeners for action buttons
  document.getElementById('approve-worker-btn').onclick = async () => {
    if (confirm(`Approve worker ${worker.displayName || worker.id}?`)) {
      try {
        const { approveWorker } = await import('../services/firestoreService.js');
        await approveWorker(worker.id);
        alert('Worker approved successfully');
        modal.style.display = 'none';
        // Reload the workers table to reflect changes
        const { loadWorkersSection } = await import('../sections/workers.js');
        await loadWorkersSection();
      } catch (error) {
        console.error('Error approving worker:', error);
        alert('Error approving worker: ' + error.message);
      }
    }
  };
  
  document.getElementById('reject-worker-btn').onclick = async () => {
    if (confirm(`Reject worker ${worker.displayName || worker.id}?`)) {
      try {
        const { rejectWorker } = await import('../services/firestoreService.js');
        await rejectWorker(worker.id);
        alert('Worker rejected successfully');
        modal.style.display = 'none';
        // Reload the workers table to reflect changes
        const { loadWorkersSection } = await import('../sections/workers.js');
        await loadWorkersSection();
      } catch (error) {
        console.error('Error rejecting worker:', error);
        alert('Error rejecting worker: ' + error.message);
      }
    }
  };
  
  document.getElementById('suspend-worker-btn').onclick = async () => {
    if (confirm(`Suspend worker ${worker.displayName || worker.id}?`)) {
      try {
        const { updateWorkerStatus } = await import('../services/firestoreService.js');
        await updateWorkerStatus(worker.id, 'suspended');
        alert('Worker suspended successfully');
        modal.style.display = 'none';
        // Reload the workers table to reflect changes
        const { loadWorkersSection } = await import('../sections/workers.js');
        await loadWorkersSection();
      } catch (error) {
        console.error('Error suspending worker:', error);
        alert('Error suspending worker: ' + error.message);
      }
    }
  };
  
  // Show modal
  modal.style.display = 'block';
}