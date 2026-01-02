// admin/services/statsService.js
// Stats service for admin dashboard

import { db } from '../../assets/js/core/firebase.js';
import {
  collection,
  query,
  where,
  getCountFromServer,
  getDocs
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js';

export async function getFirestoreStats() {
  try {
    // Get counts from different collections
    const [
      usersCount,
      workersCount,
      jobsCount,
      sosCount,
      completedJobsCount
    ] = await Promise.all([
      getCountFromServer(query(collection(db, 'users'))),
      getCountFromServer(query(collection(db, 'workers'))),
      getCountFromServer(query(collection(db, 'jobs'))),
      getCountFromServer(query(collection(db, 'sosAlerts'), where('status', '==', 'open'))),
      getCountFromServer(query(collection(db, 'jobs'), where('status', '==', 'completed')))
    ]);

    // Get admin stats
    let adminStats = { totalEarnings: 0, totalJobs: 0 };
    try {
      const statsSnap = await getDocs(query(collection(db, 'adminStats')));
      if (!statsSnap.empty) {
        const statsDoc = statsSnap.docs[0];
        adminStats = statsDoc.data();
      }
    } catch (error) {
      console.warn('Could not load admin stats:', error);
    }

    // Calculate active workers (approved and recently active)
    const activeWorkersQuery = query(
      collection(db, 'workers'),
      where('status', '==', 'approved')
    );
    const activeWorkersCount = await getCountFromServer(activeWorkersQuery);

    // Calculate pending approvals
    const pendingQuery = query(
      collection(db, 'workers'),
      where('status', '==', 'pending')
    );
    const pendingCount = await getCountFromServer(pendingQuery);

    return {
      totalUsers: usersCount.data().count,
      totalWorkers: workersCount.data().count,
      totalJobs: jobsCount.data().count,
      openSOS: sosCount.data().count,
      completedJobs: completedJobsCount.data().count,
      totalEarnings: adminStats.totalEarnings || 0,
      activeWorkers: activeWorkersCount.data().count,
      pendingApprovals: pendingCount.data().count
    };
  } catch (error) {
    console.error('Error getting stats:', error);
    throw error;
  }
}