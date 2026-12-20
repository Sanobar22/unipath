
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

export const sopApi = {
  // Get all SOP drafts
  getAll: (filters = {}) =>
    apiRequest(`/sops${buildQuery(filters)}`),

  // Get one SOP draft
  getById: (id) =>
    apiRequest(`/sops/${id}`),

  // Create a new SOP draft
  create: (data) =>
    apiRequest('/sops', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Update an existing SOP draft
  update: (id, data) =>
    apiRequest(`/sops/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  // Delete an SOP draft
  remove: (id) =>
    apiRequest(`/sops/${id}`, {
      method: 'DELETE',
    }),
};
