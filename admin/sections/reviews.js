// admin/sections/reviews.js
// Reviews management section for admin dashboard

import { loadReviewsData } from '../services/firestoreService.js';
import { renderReviewsTable } from '../ui/renderTables.js';

export async function loadReviewsSection() {
  try {
    // Load reviews data
    const reviews = await loadReviewsData();
    
    // Render reviews table
    renderReviewsTable(reviews);
    
    console.log('Reviews section loaded successfully');
  } catch (error) {
    console.error('Error loading reviews section:', error);
    document.getElementById('reviews-content').innerHTML = '<p>Error loading reviews data</p>';
  }
}