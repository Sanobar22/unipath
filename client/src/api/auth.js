import { apiRequest } from './client.js';

export const authApi = {
  health: () => apiRequest('/health'),
  register: (data) =>
    apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  login: (data) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getMe: () => apiRequest('/auth/me'),
  updateMe: (data) =>
    apiRequest('/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
};
