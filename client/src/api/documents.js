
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

export const documentsApi = {
  // Get all documents with optional filters
  getAll: (filters = {}) =>
    apiRequest(`/documents${buildQuery(filters)}`),

  // Get one document
  getById: (id) =>
    apiRequest(`/documents/${id}`),

  // Create a document
  create: (data) =>
    apiRequest('/documents', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Update a document
  update: (id, data) =>
    apiRequest(`/documents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  // Delete a document
  remove: (id) =>
    apiRequest(`/documents/${id}`, {
      method: 'DELETE',
    }),

  // Add default global documents
  seedDefaults: () =>
    apiRequest('/documents/defaults', {
      method: 'POST',
    }),
};
