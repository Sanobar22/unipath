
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

export const recommendersApi = {
  // Recommender contact management
  getAll: (filters = {}) =>
    apiRequest(`/recommenders${buildQuery(filters)}`),

  getById: (id) =>
    apiRequest(`/recommenders/${id}`),

  create: (data) =>
    apiRequest('/recommenders', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  update: (id, data) =>
    apiRequest(`/recommenders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  remove: (id, cascade = false) =>
    apiRequest(`/recommenders/${id}?cascade=${cascade}`, {
      method: 'DELETE',
    }),

  // Recommendation letter request tracking
  getRequests: (filters = {}) =>
    apiRequest(`/recommendations${buildQuery(filters)}`),

  getRequestById: (id) =>
    apiRequest(`/recommendations/${id}`),

  createRequest: (data) =>
    apiRequest('/recommendations', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateRequest: (id, data) =>
    apiRequest(`/recommendations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  logReminder: (id) =>
    apiRequest(`/recommendations/${id}/remind`, {
      method: 'POST',
    }),

  removeRequest: (id) =>
    apiRequest(`/recommendations/${id}`, {
      method: 'DELETE',
    }),
};
