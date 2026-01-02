// admin/sections/workers.js
// Workers management section for admin dashboard

import { loadWorkersData } from '../services/firestoreService.js';
import { renderWorkersTable } from '../ui/renderTables.js';

export async function loadWorkersSection() {
  try {
    // Load workers data
    const workers = await loadWorkersData();
    
    // Render workers table
    renderWorkersTable(workers);
    
    console.log('Workers section loaded successfully');
  } catch (error) {
    console.error('Error loading workers section:', error);
    document.getElementById('workers-content').innerHTML = '<p>Error loading workers data</p>';
  }
}