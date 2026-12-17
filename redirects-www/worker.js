// www.paketshopmanager.app → paketshopmanager.app, gleicher Pfad und gleiche Parameter (301).
// Eine Adresse für Google und für das Kontaktformular (Turnstile kennt nur die Hauptdomain).
export default {
  fetch(request) {
    const url = new URL(request.url);
    url.hostname = 'paketshopmanager.app';
    url.protocol = 'https:';
    url.port = '';
    return new Response(null, {
      status: 301,
      headers: { Location: url.toString(), 'Cache-Control': 'public, max-age=86400' },
    });
  },
};
