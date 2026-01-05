export const parseBooleanQuery = (value: any): boolean | undefined => {
  if (value === undefined || value === null || value === '') {
    return undefined; // Not provided
  }
  if (value === 'true' || value === '1') {
    return true;
  }
  if (value === 'false' || value === '0') {
    return false;
  }
  return undefined; // Invalid value
};