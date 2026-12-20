import { apiRequest } from './client.js';

export const dashboardApi = {
  getSummary: () => apiRequest('/dashboard/summary'),
};