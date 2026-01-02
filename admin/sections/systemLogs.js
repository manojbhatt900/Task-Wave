// admin/sections/systemLogs.js
// System logs management section for admin dashboard

import { loadLogsData } from '../services/firestoreService.js';
import { renderLogsTable } from '../ui/renderTables.js';

export async function loadSystemLogsSection() {
  try {
    // Load logs data
    const logs = await loadLogsData();
    
    // Render logs table
    renderLogsTable(logs);
    
    console.log('System logs section loaded successfully');
  } catch (error) {
    console.error('Error loading system logs section:', error);
    document.getElementById('logs-content').innerHTML = '<p>Error loading logs data</p>';
  }
}