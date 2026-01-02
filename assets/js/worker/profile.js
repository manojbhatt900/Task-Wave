// assets/js/worker/profile.js
// Complete worker profile management system with enhanced features

import { auth, db } from "../core/firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { doc, getDoc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { fetchUserRecord } from "../core/auth-core.js";

let currentUser = null;
let currentLocation = null;

// Initialize profile page
onAuthStateChanged(auth, async (user) => {
  if (user) {
    currentUser = user;
    const rec = await fetchUserRecord(user.uid);
    if (rec && rec.data.role === 'worker') {
      loadProfileData(rec);
    }
  } else {
    window.location.href = '/worker/login.html';
  }
});

// Load profile data into form
async function loadProfileData(rec) {
  const data = rec.data;
  
  // Safely load profile data with validation
  const displayName = data.displayName || '';
  const bio = data.bio || '';
  const phone = data.phone || '';
  const address = data.address || '';
  const skillType = data.skillType || 'non-skilled';
  
  // Validate and set form values
  if (typeof displayName === 'string' && !displayName.toLowerCase().includes('rrr')) {
    document.getElementById('pf-name').value = displayName;
  } else {
    document.getElementById('pf-name').value = '';
  }
  
  if (typeof bio === 'string' && !bio.toLowerCase().includes('rrr')) {
    document.getElementById('pf-bio').value = bio;
  } else {
    document.getElementById('pf-bio').value = '';
  }
  
  if (typeof phone === 'string' && !phone.toLowerCase().includes('rrr')) {
    document.getElementById('pf-phone').value = phone;
  } else {
    document.getElementById('pf-phone').value = '';
  }
  
  if (typeof address === 'string' && !address.toLowerCase().includes('rrr')) {
    document.getElementById('pf-address').value = address;
  } else {
    document.getElementById('pf-address').value = '';
  }
  
  document.getElementById('pf-skillType').value = skillType;
  document.getElementById('pf-skills').value = Array.isArray(data.skills) ? data.skills.join(',') : '';
  
  // Load bank details
  const bankDetails = data.bankDetails || {};
  document.getElementById('pf-bank-name').value = bankDetails.accountHolderName || '';
  document.getElementById('pf-bank-account').value = bankDetails.accountNumber || '';
  document.getElementById('pf-bank-ifsc').value = bankDetails.ifscCode || '';
  document.getElementById('pf-bank-bankname').value = bankDetails.bankName || '';
  document.getElementById('pf-bank-branch').value = bankDetails.branchName || '';
  

  
  // Update profile display
  document.getElementById('worker-name').textContent = displayName || 'Worker Name';
  document.getElementById('worker-email').textContent = data.email || 'worker@example.com';
  
  const statusEl = document.getElementById('worker-status');
  const status = data.status || 'pending';
  statusEl.textContent = status.charAt(0).toUpperCase() + status.slice(1) + ' Approval';
  statusEl.className = `profile-status status-${status}`;
  
  // Show certificate block if skilled
  const certBlock = document.getElementById('certificate-block');
  if (certBlock) {
    certBlock.style.display = document.getElementById('pf-skillType').value === 'skilled' ? 'block' : 'none';
  }
}



// Toggle certificate block
document.getElementById('pf-skillType').addEventListener('change', (e) => {
  const certBlock = document.getElementById('certificate-block');
  if (certBlock) {
    certBlock.style.display = e.target.value === 'skilled' ? 'block' : 'none';
  }
});

// Form submission
document.getElementById('profile-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const messageEl = document.getElementById('profile-message');
  messageEl.className = 'alert alert-error';
  messageEl.textContent = 'Saving profile...';
  
  try {
    if (!currentUser) throw new Error('User not authenticated');
    
    // Get form values
    const displayName = document.getElementById('pf-name').value.trim();
    const bio = document.getElementById('pf-bio').value.trim();
    const phone = document.getElementById('pf-phone').value.trim();
    const address = document.getElementById('pf-address').value.trim();
    const skillType = document.getElementById('pf-skillType').value;
    const skills = document.getElementById('pf-skills').value.split(',').map(s => s.trim()).filter(Boolean);
    
    // Clean phone number - remove any non-digit characters and validate
    const cleanPhone = phone.replace(/\D/g, '');
    
    // Bank details
    const bankDetails = {
      accountHolderName: document.getElementById('pf-bank-name').value.trim(),
      accountNumber: document.getElementById('pf-bank-account').value.trim(),
      ifscCode: document.getElementById('pf-bank-ifsc').value.trim().toUpperCase(),
      bankName: document.getElementById('pf-bank-bankname').value.trim(),
      branchName: document.getElementById('pf-bank-branch').value.trim(),
      updatedAt: serverTimestamp()
    };
    

    
    // Validation
    if (!displayName) throw new Error('Display name is required');
    if (displayName.length > 100) throw new Error('Display name must be less than 100 characters');
    if (!address) throw new Error('Address is required');
    if (address.length > 500) throw new Error('Address must be less than 500 characters');
    
    // Check for invalid address content
    if (address.toLowerCase().includes('rrr') || address.toLowerCase().includes('yes')) {
      throw new Error('Invalid address format');
    }
    
    if (bio && bio.length > 1000) throw new Error('Bio must be less than 1000 characters');
    
    if (phone && cleanPhone.length > 0) {
      if (cleanPhone.length !== 10) {
        throw new Error('Phone number must be 10 digits');
      }
      if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
        throw new Error('Please enter a valid 10-digit phone number starting with 6, 7, 8, or 9');
      }
    }
    
    // Additional validation for phone to check for invalid content
    if (phone && (phone.toLowerCase().includes('rrr') || phone.toLowerCase().includes('yes'))) {
      throw new Error('Invalid phone number format');
    }
    
    if (!bankDetails.accountHolderName) throw new Error('Account holder name is required');
    if (!bankDetails.accountNumber || bankDetails.accountNumber.length < 9) throw new Error('Valid account number is required');
    if (!bankDetails.ifscCode || bankDetails.ifscCode.length !== 11 || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(bankDetails.ifscCode)) throw new Error('Valid IFSC code is required (e.g., SBIN0001234)');
    if (skills.length > 20) throw new Error('Maximum 20 skills allowed');
    for (const skill of skills) {
      if (skill.length > 50) throw new Error('Each skill name must be less than 50 characters');
    }
    
    const workerRef = doc(db, 'workers', currentUser.uid);
    
    // Update profile with error handling
    try {
      await updateDoc(workerRef, {
        displayName,
        bio: bio || null,
        phone: phone || null,
        address,
        skillType,
        skills,
        bankDetails,
        profileCompleted: true,
        profileUpdatedAt: serverTimestamp()
      });
    } catch (dbErr) {
      console.error('Database update error:', dbErr);
      
      // Provide more specific error messages
      if (dbErr.code === 'permission-denied') {
        throw new Error('Permission denied: You do not have permission to update this profile.');
      } else if (dbErr.code === 'unavailable') {
        throw new Error('Service unavailable: Please check your connection and try again.');
      } else {
        throw new Error('Failed to save profile: ' + (dbErr.message || 'Unknown error'));
      }
    }
    
    messageEl.className = 'alert alert-success';
    messageEl.textContent = 'Profile updated successfully!';
    
    // Update display
    document.getElementById('worker-name').textContent = displayName;
    
    setTimeout(() => {
      messageEl.textContent = '';
      messageEl.className = '';
    }, 3000);

  } catch (err) {
    messageEl.textContent = 'Error: ' + err.message;
    console.error('Profile update error:', err);
  }
});

// Cancel button
document.getElementById('pf-cancel').addEventListener('click', () => {
  const messageEl = document.getElementById('profile-message');
  messageEl.textContent = '';
  messageEl.className = '';
});

// Logout functionality
document.getElementById('logout-btn')?.addEventListener('click', async () => {
  try {
    await auth.signOut();
    window.location.href = '/worker/login.html';
  } catch (err) {
    console.error('Logout error:', err);
  }
});

// File upload preview for profile photo
document.getElementById('pf-photo')?.addEventListener('change', function(e) {
  const file = e.target.files[0];
  if (file) {
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      alert('Please upload a valid image file (JPEG, PNG, or WebP)');
      e.target.value = '';
      return;
    }
    
    if (file.size > 5 * 1024 * 1024) { // 5MB
      alert('File size must be less than 5MB');
      e.target.value = '';
      return;
    }
  }
});

// File upload preview for certificate
document.getElementById('pf-certificate')?.addEventListener('change', function(e) {
  const file = e.target.files[0];
  if (file) {
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
      alert('Please upload a valid file (JPEG, PNG, or PDF)');
      e.target.value = '';
      return;
    }
    
    if (file.size > 5 * 1024 * 1024) { // 5MB
      alert('File size must be less than 5MB');
      e.target.value = '';
      return;
    }
  }
});

// File upload preview for Aadhaar
document.getElementById('pf-offline-aadhaar')?.addEventListener('change', function(e) {
  const file = e.target.files[0];
  if (file) {
    const fileName = file.name.toLowerCase();
    if (!fileName.endsWith('.zip') && !fileName.endsWith('.xml')) {
      alert('Please upload a valid file (ZIP or XML)');
      e.target.value = '';
      return;
    }
    
    if (file.size > 5 * 1024 * 1024) { // 5MB
      alert('File size must be less than 5MB');
      e.target.value = '';
      return;
    }
  }
});