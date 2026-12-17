// Einstieg des Cloudflare Workers (main in wrangler.jsonc und wrangler.vorschau.jsonc). Nur der Standard-Export:
// Der Workers-Laufzeit gilt jeder weitere Export als eigener Einstiegspunkt. Die Logik steht in kontakt.ts.
import { bearbeite, type Env } from './kontakt.ts';

export default {
  fetch: (request: Request, env: Env): Promise<Response> => bearbeite(request, env),
};
