// Node runs the tests against the exact binary bundled by esbuild.
module.exports = require('node:fs').readFileSync(require('node:path').join(__dirname, '../dist/sandtype.wasm'))
