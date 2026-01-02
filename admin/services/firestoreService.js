// admin/services/firestoreService.js
// Firestore data service for admin dashboard

import { db } from '../../assets/js/core/firebase.js';
import {
  collection,
  query,
  where,
  getDocs,
  getCountFromServer,
  orderBy,
  limit,
  doc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
  addDoc,
  getDoc
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

// Load workers data
export async function loadWorkersData() {
  try {
    const q = query(collection(db, 'workers'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    
    const workers = [];
    snapshot.forEach(doc => {
      workers.push({
        id: doc.id,
        ...doc.data()
      });
    });
    
    return workers;
  } catch (error) {
    console.error('Error loading workers:', error);
    throw error;
  }
}

// Load users data
export async function loadUsersData() {
  try {
    const q = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    
    const users = [];
    snapshot.forEach(doc => {
      users.push({
        id: doc.id,
        ...doc.data()
      });
    });
    
    return users;
  } catch (error) {
    console.error('Error loading users:', error);
    throw error;
  }
}

// Load jobs data
export async function loadJobsData() {
  try {
    const q = query(collection(db, 'jobs'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    
    const jobs = [];
    snapshot.forEach(doc => {
      jobs.push({
        id: doc.id,
        ...doc.data()
      });
    });
    
    return jobs;
  } catch (error) {
    console.error('Error loading jobs:', error);
    throw error;
  }
}

// Load SOS data
export async function loadSOSData() {
  try {
    const q = query(collection(db, 'sosAlerts'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    
    const sosAlerts = [];
    snapshot.forEach(doc => {
      sosAlerts.push({
        id: doc.id,
        ...doc.data()
      });
    });
    
    return sosAlerts;
  } catch (error) {
    console.error('Error loading SOS alerts:', error);
    throw error;
  }
}

// Load reviews data
export async function loadReviewsData() {
  try {
    const q = query(collection(db, 'jobs'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    
    const reviews = [];
    snapshot.forEach(doc => {
      const data = doc.data();
      if (data.rating && data.rating > 0) {
        reviews.push({
          id: doc.id,
          ...data
        });
      }
    });
    
    return reviews;
  } catch (error) {
    console.error('Error loading reviews:', error);
    // Return empty array instead of throwing to prevent dashboard crash
    return [];
  }
}

// Load payments data
export async function loadPaymentsData() {
  try {
    const q = query(collection(db, 'payments'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    
    const payments = [];
    snapshot.forEach(doc => {
      payments.push({
        id: doc.id,
        ...doc.data()
      });
    });
    
    return payments;
  } catch (error) {
    console.error('Error loading payments:', error);
    // Return empty array instead of throwing to prevent dashboard crash
    return [];
  }
}

// Load logs data
export async function loadLogsData() {
  try {
    // Use 'createdAt' instead of 'timestamp' to avoid permission issues
    const q = query(collection(db, 'adminLogs'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    
    const logs = [];
    snapshot.forEach(doc => {
      logs.push({
        id: doc.id,
        ...doc.data()
      });
    });
    
    return logs;
  } catch (error) {
    console.error('Error loading logs:', error);
    // Return empty array instead of throwing to prevent dashboard crash
    return [];
  }
}

// Update worker status
export async function updateWorkerStatus(workerId, status) {
  try {
    const workerRef = doc(db, 'workers', workerId);
    await updateDoc(workerRef, {
      status: status,
      updatedAt: serverTimestamp()
    });
    
    return true;
  } catch (error) {
    console.error('Error updating worker status:', error);
    throw error;
  }
}

// Approve worker
export async function approveWorker(workerId) {
  try {
    const workerRef = doc(db, 'workers', workerId);
    await updateDoc(workerRef, {
      status: 'approved',
      updatedAt: serverTimestamp()
    });
    
    return true;
  } catch (error) {
    console.error('Error approving worker:', error);
    throw error;
  }
}

// Reject worker
export async function rejectWorker(workerId) {
  try {
    const workerRef = doc(db, 'workers', workerId);
    await updateDoc(workerRef, {
      status: 'rejected',
      updatedAt: serverTimestamp()
    });
    
    return true;
  } catch (error) {
    console.error('Error rejecting worker:', error);
    throw error;
  }
}

// Suspend worker
export async function suspendWorker(workerId) {
  try {
    const workerRef = doc(db, 'workers', workerId);
    await updateDoc(workerRef, {
      status: 'suspended',
      updatedAt: serverTimestamp()
    });
    
    return true;
  } catch (error) {
    console.error('Error suspending worker:', error);
    throw error;
  }
}

// Update SOS status
export async function updateSOSStatus(sosId, status) {
  try {
    const sosRef = doc(db, 'sosAlerts', sosId);
    await updateDoc(sosRef, {
      status: status,
      resolvedAt: serverTimestamp()
    });
    
    return true;
  } catch (error) {
    console.error('Error updating SOS status:', error);
    throw error;
  }
}

// Get single worker data
export async function getWorkerData(workerId) {
  try {
    const workerRef = doc(db, 'workers', workerId);
    const workerSnap = await getDoc(workerRef);
    
    if (!workerSnap.exists()) {
      throw new Error('Worker not found');
    }
    
    return {
      id: workerSnap.id,
      ...workerSnap.data()
    };
  } catch (error) {
    console.error('Error getting worker data:', error);
    throw error;
  }
}

// Update job status
export async function updateJobStatus(jobId, status) {
  try {
    const jobRef = doc(db, 'jobs', jobId);
    await updateDoc(jobRef, {
      status: status,
      updatedAt: serverTimestamp()
    });
    
    return true;
  } catch (error) {
    console.error('Error updating job status:', error);
    throw error;
  }
}

