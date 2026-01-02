// admin/sections/sos.js
// SOS alerts management section for admin dashboard

import { loadSOSData } from '../services/firestoreService.js';
import { renderSOSTable } from '../ui/renderTables.js';

export async function loadSOSSection() {
  try {
    // Load SOS data
    const sosAlerts = await loadSOSData();
    
    // Render SOS table
    renderSOSTable(sosAlerts);
    
    console.log('SOS section loaded successfully');
  } catch (error) {
    console.error('Error loading SOS section:', error);
    document.getElementById('sos-content').innerHTML = '<p>Error loading SOS data</p>';
  }
}