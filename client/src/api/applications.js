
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

export const applicationsApi = {
  // Get all applications with optional search and filters
  getAll: (filters = {}) =>
    apiRequest(`/applications${buildQuery(filters)}`),

  // Get one application's full details
  getById: (id) =>
    apiRequest(`/applications/${id}`),

  // Create a new application
  create: (data) =>
    apiRequest('/applications', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Update application information
  update: (id, data) =>
    apiRequest(`/applications/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  // Change application status
  updateStatus: (id, data) =>
    apiRequest(`/applications/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  // Archive an application
  archive: (id) =>
    apiRequest(`/applications/${id}/archive`, {
      method: 'PATCH',
    }),

  // Restore an archived application
  restore: (id) =>
    apiRequest(`/applications/${id}/restore`, {
      method: 'PATCH',
    }),

  // Permanently delete an application
  remove: (id) =>
    apiRequest(`/applications/${id}`, {
      method: 'DELETE',
    }),

  // Compare between 2 and 4 applications
  compare: (ids) =>
    apiRequest(`/applications/compare?ids=${ids.join(',')}`),
};
