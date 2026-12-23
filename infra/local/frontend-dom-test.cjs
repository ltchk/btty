// Run DOM-only BTTY tests on retained images where optional node-canvas has
// no native binary. No drawing implementation is provided or tested here.
const Module = require('node:module');
process.env.NODE_ENV = 'test';
try {
  require('canvas');
} catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || !error.message.includes('canvas.node')) throw error;
  const filename = require.resolve('canvas');
  const optional = new Module(filename);
  optional.filename = filename;
  optional.loaded = true;
  optional.exports = {};
  require.cache[filename] = optional;
}
require('../../node_modules/jest/bin/jest.js');
