import axios from 'axios';
export const API_URL = 'http://192.168.100.100:5000/api';

const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export default apiClient;