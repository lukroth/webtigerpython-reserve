// Empty stand-in for Node built-ins (fs, path, crypto, url, vm, child_process) that
// pyodide.js and sql-wasm.js only reference on Node-only code paths never taken in the
// browser. Aliasing here avoids Vite's "externalized for browser compatibility" warning.
export default {};
