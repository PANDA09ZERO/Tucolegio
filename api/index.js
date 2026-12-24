// Entrada de Vercel: la misma API de Express que en un servidor propio, sin server.ts.
module.exports = require('../backend/dist/app').default;
