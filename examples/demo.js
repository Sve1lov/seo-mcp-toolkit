import { auditHtml } from '../src/audit.js';
console.log(JSON.stringify(auditHtml('<title>Tea shop</title><h1>Tea</h1><meta name="robots" content="noindex">', 'https://example.com/tea'), null, 2));
