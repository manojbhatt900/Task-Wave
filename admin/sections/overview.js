// admin/sections/overview.js
// Overview section for admin dashboard

import { getFirestoreStats } from '../services/statsService.js';
import { renderStatsCards } from '../ui/renderCards.js';

export async function loadOverviewSection() {
  try {
    // Get stats data
    const stats = await getFirestoreStats();
    
    // Render stats cards
    renderStatsCards(stats);
    
    console.log('Overview section loaded successfully');
  } catch (error) {
    console.error('Error loading overview section:', error);
    const container = document.getElementById('overview-content');
    if (container) {
      container.innerHTML = '<p>Error loading overview data</p>';
    }
  }
}