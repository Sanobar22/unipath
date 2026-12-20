export const httpUrlValidator = {
  validator(value) {
    if (value === undefined || value === null || value === '') {
      return true;
    }
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  },
  message: 'URL must start with http:// or https://',
};
