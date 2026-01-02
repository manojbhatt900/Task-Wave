// admin/sections/payments.js
// Payments management section for admin dashboard

import { loadPaymentsData } from '../services/firestoreService.js';
import { renderPaymentsTable } from '../ui/renderTables.js';

export async function loadPaymentsSection() {
  try {
    // Load payments data
    const payments = await loadPaymentsData();
    
    // Render payments table
    renderPaymentsTable(payments);
    
    console.log('Payments section loaded successfully');
  } catch (error) {
    console.error('Error loading payments section:', error);
    document.getElementById('payments-content').innerHTML = '<p>Error loading payments data</p>';
  }
}