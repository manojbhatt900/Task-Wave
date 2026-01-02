// assets/js/user/profile.js
// Complete user profile management system with payment functionality

import { auth, db } from "../core/firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { doc, getDoc, updateDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-functions.js";
import { fetchUserRecord } from "../core/auth-core.js";

let currentUser = null;
let currentLocation = null;

// Initialize profile page
onAuthStateChanged(auth, async (user) => {
  if (user) {
    currentUser = user;
    const rec = await fetchUserRecord(user.uid);
    if (rec && rec.data.role === 'user') {
      loadProfileData(rec);
      loadPaymentData(user.uid);
    }
  } else {
    window.location.href = '/user/login.html';
  }
});

// Load profile data into form
async function loadProfileData(rec) {
  const data = rec.data;
  
  // Safely load profile data with validation
  const displayName = data.displayName || '';
  const phone = data.phone || '';
  const address = data.address || '';
  const language = data.language || 'en';
  
  // Validate and set form values
  if (typeof displayName === 'string' && !displayName.toLowerCase().includes('rrr')) {
    document.getElementById('pf-name').value = displayName;
  } else {
    document.getElementById('pf-name').value = '';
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
  
  document.getElementById('pf-language').value = language;
  
  // Load location
  if (data.location && typeof data.location.lat === 'number' && typeof data.location.lng === 'number') {
    document.getElementById('pf-location').value = `${data.location.lat.toFixed(6)}, ${data.location.lng.toFixed(6)}`;
    currentLocation = { lat: data.location.lat, lng: data.location.lng };
  } else {
    document.getElementById('pf-location').value = '';
  }
  
  // Update profile display
  document.getElementById('user-name').textContent = displayName || 'User Name';
  document.getElementById('user-email').textContent = data.email || 'user@example.com';
  
  const statusEl = document.getElementById('user-status');
  const status = data.status || 'active';
  statusEl.textContent = status.charAt(0).toUpperCase() + status.slice(1);
  statusEl.className = `profile-status status-${status}`;
}

// Load payment data
async function loadPaymentData(userId) {
  try {
    const userRef = doc(db, 'users', userId);
    const userDoc = await getDoc(userRef);
    
    if (userDoc.exists()) {
      const userData = userDoc.data();
      const balance = userData.walletBalance || 0;
      document.getElementById('current-balance').textContent = `₹${balance.toFixed(2)}`;
    }
  } catch (err) {
    console.error('Error loading payment data:', err);
  }
}

// Fetch location
document.getElementById('pf-fetch-location').addEventListener('click', async () => {
  const locationInput = document.getElementById('pf-location');
  if (!navigator.geolocation) {
    locationInput.value = 'Location not supported';
    return;
  }
  
  locationInput.value = 'Fetching...';
  
  try {
    const position = await new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000
      });
    });
    
    const lat = position.coords.latitude;
    const lng = position.coords.longitude;
    locationInput.value = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    currentLocation = { lat, lng };
    
    // Show success message
    const messageEl = document.getElementById('profile-message');
    messageEl.className = 'alert alert-success';
    messageEl.textContent = 'Location fetched successfully!';
    
    setTimeout(() => {
      messageEl.textContent = '';
      messageEl.className = '';
    }, 3000);
    
  } catch (err) {
    console.error('Location error:', err);
    let errorMessage = 'Location access denied';
    
    if (err.code === 1) {
      errorMessage = 'Location access denied by user';
    } else if (err.code === 2) {
      errorMessage = 'Unable to determine location';
    } else if (err.code === 3) {
      errorMessage = 'Location request timed out';
    } else {
      errorMessage = 'Location service unavailable';
    }
    
    locationInput.value = errorMessage;
    
    // Show error message
    const messageEl = document.getElementById('profile-message');
    messageEl.className = 'alert alert-error';
    messageEl.textContent = errorMessage;
    
    setTimeout(() => {
      messageEl.textContent = '';
      messageEl.className = '';
    }, 5000);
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
    const phone = document.getElementById('pf-phone').value.trim();
    const address = document.getElementById('pf-address').value.trim();
    const language = document.getElementById('pf-language').value;
    
    // Clean phone number - remove any non-digit characters and validate
    const cleanPhone = phone.replace(/\D/g, '');
    
    // Parse location
    const locationStr = document.getElementById('pf-location').value;
    let location = null;
    if (locationStr && locationStr.includes(',')) {
      const parts = locationStr.split(',').map(part => part.trim()).filter(part => part);
      if (parts.length === 2) {
        const [lat, lng] = parts.map(Number);
        if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
          location = { lat, lng, updatedAt: serverTimestamp() };
          currentLocation = { lat, lng };
        }
      }
    }
    
    // Validation
    if (!displayName) throw new Error('Display name is required');
    if (displayName.length > 100) throw new Error('Display name must be less than 100 characters');
    if (!address) throw new Error('Address is required');
    if (address.length > 500) throw new Error('Address must be less than 500 characters');
    
    // Check for invalid address content
    if (address.toLowerCase().includes('rrr') || address.toLowerCase().includes('yes')) {
      throw new Error('Invalid address format');
    }
    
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
    
    const userRef = doc(db, 'users', currentUser.uid);
    
    // Update profile with error handling
    try {
      await updateDoc(userRef, {
        displayName,
        phone: phone || null,
        address,
        language,
        location,
        profileUpdatedAt: serverTimestamp()
      });
      
      messageEl.className = 'alert alert-success';
      messageEl.textContent = 'Profile updated successfully!';
      
      // Update display
      document.getElementById('user-name').textContent = displayName;
      
      setTimeout(() => {
        messageEl.textContent = '';
        messageEl.className = '';
      }, 3000);
    } catch (dbErr) {
      console.error('Database update error:', dbErr);
      
      // Provide more specific error messages
      if (dbErr.code === 'permission-denied') {
        messageEl.textContent = 'Permission denied: You do not have permission to update this profile.';
      } else if (dbErr.code === 'unavailable') {
        messageEl.textContent = 'Service unavailable: Please check your connection and try again.';
      } else {
        messageEl.textContent = 'Failed to save profile: ' + (dbErr.message || 'Unknown error');
      }
      
      messageEl.className = 'alert alert-error';
      
      // Re-throw to be caught by outer catch
      throw dbErr;
    }

  } catch (err) {
    messageEl.textContent = 'Error: ' + err.message;
    console.error('Profile update error:', err);
  }
});

// Add money button
document.getElementById('add-money-btn').addEventListener('click', async () => {
  const amountInput = document.getElementById('payment-amount');
  const amount = parseFloat(amountInput.value);
  
  if (!amount || amount <= 0) {
    alert('Please enter a valid amount');
    return;
  }
  
  if (amount < 10) {
    alert('Minimum amount is ₹10');
    return;
  }
  
  if (amount > 100000) {
    alert('Maximum amount is ₹1,00,000');
    return;
  }
  
  try {
    const functions = getFunctions();
    const createPaymentOrder = httpsCallable(functions, 'createPaymentOrder');
    
    const result = await createPaymentOrder({
      amount: amount,
      currency: "INR",
      purpose: "Wallet top-up"
    });
    
    if (result.data.success) {
      // Initialize Razorpay checkout
      const options = {
        key: process.env.RAZORPAY_KEY_ID || "rzp_test_12345678901234", // Replace with your actual key
        amount: result.data.amount,
        currency: result.data.currency,
        name: "TaskWave",
        description: "Wallet Top-up",
        order_id: result.data.orderId,
        handler: async function(response) {
          // Verify payment
          try {
            const verifyPayment = httpsCallable(functions, 'verifyPayment');
            const verifyResult = await verifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            });
            
            if (verifyResult.data.success) {
              alert('Payment successful! Amount added to wallet.');
              // Reload payment data
              if (currentUser) {
                loadPaymentData(currentUser.uid);
              }
            }
          } catch (error) {
            console.error('Payment verification error:', error);
            alert('Payment verification failed. Please contact support.');
          }
        },
        prefill: {
          name: currentUser?.displayName || '',
          email: currentUser?.email || ''
        },
        theme: {
          color: "#6366f1"
        }
      };
      
      const rzp = new window.Razorpay(options);
      rzp.open();
    }
  } catch (err) {
    console.error('Payment creation error:', err);
    alert('Error creating payment: ' + err.message);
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
    window.location.href = '/user/login.html';
  } catch (err) {
    console.error('Logout error:', err);
  }
});

// Load Razorpay script dynamically if not already loaded
if (typeof window.Razorpay === 'undefined') {
  const script = document.createElement('script');
  script.src = 'https://checkout.razorpay.com/v1/checkout.js';
  document.head.appendChild(script);
}