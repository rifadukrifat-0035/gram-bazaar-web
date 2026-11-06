import { z } from "zod";

/**
 * Configure Zod runtime for restrictive Content-Security-Policy (CSP) environments.
 *
 * In Zod v4, the default runtime probes whether eval/new Function is permitted
 * to decide whether to JIT-compile schemas. On strict-CSP pages where 'unsafe-eval'
 * is omitted, that probe throws or triggers a browser securitypolicyviolation event.
 * Setting `jitless: true` informs Zod at startup to run strictly in interpreter
 * mode without ever attempting `new Function("")`.
 */
z.config({ jitless: true });

export { z };
export default z;
