// admin/sections/jobs.js
// Jobs management section for admin dashboard

import { loadJobsData } from '../services/firestoreService.js';
import { renderJobsTable } from '../ui/renderTables.js';

export async function loadJobsSection() {
  try {
    // Load jobs data
    const jobs = await loadJobsData();
    
    // Render jobs table
    renderJobsTable(jobs);
    
    console.log('Jobs section loaded successfully');
  } catch (error) {
    console.error('Error loading jobs section:', error);
    document.getElementById('jobs-content').innerHTML = '<p>Error loading jobs data</p>';
  }
}