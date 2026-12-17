// Node entry for `npm run validate` (filled in with the content validator).
import { validateAll } from "./validate";
const errors = validateAll();
for (const e of errors) console.error("✗ " + e);
if (errors.length) { console.error(`\n${errors.length} content error(s)`); process.exit(1); }
console.log("✓ content valid");
