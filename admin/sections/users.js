// admin/sections/users.js
// Users management section for admin dashboard

import { loadUsersData } from '../services/firestoreService.js';
import { renderUsersTable } from '../ui/renderTables.js';

export async function loadUsersSection() {
  try {
    // Load users data
    const users = await loadUsersData();
    
    // Render users table
    renderUsersTable(users);
    
    console.log('Users section loaded successfully');
  } catch (error) {
    console.error('Error loading users section:', error);
    document.getElementById('users-content').innerHTML = '<p>Error loading users data</p>';
  }
}