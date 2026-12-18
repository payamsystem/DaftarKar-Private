import { z } from 'zod';

// Zod 4's runtime JIT probes/uses new Function, which strict script-src must not allow.
// jitless keeps validation on the interpreter path; do not add unsafe-eval to the Web CSP.
z.config({ jitless: true });
