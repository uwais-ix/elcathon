const apiTarget = process.env.ELCATHON_API_URL || process.env.E2E_API_URL || 'http://127.0.0.1:8080';

module.exports = {
  '/api': {
    target: apiTarget,
    secure: false,
    changeOrigin: true,
  },
  '/actuator': {
    target: apiTarget,
    secure: false,
    changeOrigin: true,
  },
};
