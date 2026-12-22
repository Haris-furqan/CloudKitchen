export { api } from '../api';
export { useSocketContext as useSocket } from '../context/SocketContext';
export const API = '/api';

export function errorStatus(err) {
  if (!err) return undefined;
  return err.status ?? err.statusCode ?? (err.response && err.response.status);
}

export function errorMessage(err, fallback = 'Something went wrong') {
  if (!err) return fallback;
  return (
    (err.data && err.data.error) ||
    (err.response && err.response.data && err.response.data.error) ||
    err.message ||
    fallback
  );
}

export const isConflict = (err) => errorStatus(err) === 409;
export const isForbidden = (err) => errorStatus(err) === 403;
