
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/',
  headers: {
    'Content-Type': 'application/json',
  },
});

export const analyzeRoutes = async (tripData) => {
  const response = await api.post('routes/analyze/', tripData);
  return response.data;
};

export default api;
