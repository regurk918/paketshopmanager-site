/// <reference types="astro/client" />

/** true = Seite ist gestartet und darf indexiert werden (SITE_LAUNCHED in astro.config.mjs). */
declare const __SITE_LAUNCHED__: boolean;

/** true = Build für die Vorschau mit Kontaktformular (KONTAKT_VORSCHAU=1, astro.config.mjs). */
declare const __KONTAKT_VORSCHAU__: boolean;
/** Turnstile-Site-Key aus TURNSTILE_SITE_KEY (nur lokale Tests), sonst leer. */
declare const __TURNSTILE_SITE_KEY__: string;

/** Öffentlicher PostHog-Projekt-Schlüssel aus POSTHOG_PROJECT_KEY (astro.config.mjs), sonst leer. */
declare const __POSTHOG_PROJECT_KEY__: string;
