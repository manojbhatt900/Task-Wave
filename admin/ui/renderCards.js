// admin/ui/renderCards.js
// Stats cards renderer for admin dashboard

export function renderStatsCards(stats) {
  // Update individual card elements instead of replacing the whole container
  
  // Update Total Users
  const totalUsersEl = document.getElementById('total-users');
  if (totalUsersEl) totalUsersEl.textContent = stats.totalUsers || 0;
  
  // Update Total Workers
  const totalWorkersEl = document.getElementById('total-workers');
  if (totalWorkersEl) totalWorkersEl.textContent = stats.totalWorkers || 0;
  
  // Update Active Workers
  const activeWorkersEl = document.getElementById('active-workers');
  if (activeWorkersEl) activeWorkersEl.textContent = stats.activeWorkers || 0;
  
  // Update Pending Approvals
  const pendingApprovalsEl = document.getElementById('pending-workers-count');
  if (pendingApprovalsEl) pendingApprovalsEl.textContent = stats.pendingApprovals || 0;
  
  // Update Total Jobs
  const totalJobsEl = document.getElementById('total-jobs');
  if (totalJobsEl) totalJobsEl.textContent = stats.totalJobs || 0;
  
  // Update SOS Alerts
  const sosAlertsEl = document.getElementById('open-sos-count');
  if (sosAlertsEl) sosAlertsEl.textContent = stats.openSOS || 0;
  
  // Update Completed Jobs
  const completedJobsEl = document.getElementById('completed-jobs');
  if (completedJobsEl) completedJobsEl.textContent = stats.completedJobs || 0;
  
  // Update Total Earnings
  const totalEarningsEl = document.getElementById('total-earnings');
  if (totalEarningsEl) totalEarningsEl.textContent = `₹${stats.totalEarnings || 0}`;
  
  // Update Active Jobs
  const activeJobsEl = document.getElementById('active-jobs');
  if (activeJobsEl) activeJobsEl.textContent = stats.totalJobs - stats.completedJobs || 0;
}