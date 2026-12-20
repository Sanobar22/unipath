
import { apiRequest } from './client.js';

function buildQuery(filters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  });

  const query = params.toString();
  return query ? `?${query}` : '';
}

export const scholarshipsApi = {
  // Get all scholarships with optional filters
  getAll: (filters = {}) =>
    apiRequest(`/scholarships${buildQuery(filters)}`),

  // Get scholarship details
  getById: (id) =>
    apiRequest(`/scholarships/${id}`),

  // Create a scholarship
  create: (data) =>
    apiRequest('/scholarships', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Update scholarship information or application status
  update: (id, data) =>
    apiRequest(`/scholarships/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  // Delete a scholarship
  remove: (id) =>
    apiRequest(`/scholarships/${id}`, {
      method: 'DELETE',
    }),
};
