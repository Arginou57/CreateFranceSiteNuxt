import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'

// The legal pages are linked only once the owner's facts are all filled in (no <span class="legal-ph"> left in
// fr.json and en.json, see scripts/check-legal.mjs). Same rule as the sitemap (server/routes/sitemap.xml.ts).
const legalComplete = ['fr', 'en'].every((l) =>
  !JSON.stringify(JSON.parse(readFileSync(new URL(`./i18n/locales/${l}.json`, import.meta.url), 'utf8')).legal ?? {}).includes('legal-ph'))

export default defineNuxtConfig({
  compatibilityDate: '2025-03-29',
  devtools: { enabled: false },

  modules: ['@nuxtjs/google-fonts', '@nuxtjs/i18n'],

  // Fonts are downloaded at build time and served from the site itself (download: true, no request to Google at runtime).
  // Theme D: Saira Condensed (headings, var(--font-heading)) + IBM Plex Sans (body, var(--font-body)).
  // Orbitron 700 / Poppins 400-700 are only used by the admin panel (pages/panel.vue, old dark theme); the public pages
  // never download them (a browser fetches a font file only when some text uses it).
  // The CLS of the font swap is limited by the calibrated "… Fallback" faces at the end of assets/css/main.css.
  googleFonts: {
    families: {
      'Saira Condensed': [600, 700, 800],
      'IBM Plex Sans': [400, 500, 600, 700],
      Orbitron: [700],
      Poppins: [400, 500, 600, 700],
    },
    display: 'swap',
    download: true,
    subsets: ['latin', 'latin-ext'],
  },

  css: ['~/assets/css/main.css'],

  runtimeConfig: {
    // Clé API CurseForge (console.curseforge.com) — surchargée par
    // la variable d'environnement NUXT_CURSEFORGE_API_KEY sur le serveur.
    curseforgeApiKey: '',
    // Grades sold on the site (PayPal subscriptions) → Ranks mod (server/utils/gradeOrders.ts). Each one is overridden
    // by its NUXT_* environment variable on the VPS (GitHub Actions secrets, .github/workflows/deploy.yml).
    paypalApiBase: 'https://api-m.paypal.com', // NUXT_PAYPAL_API_BASE (https://api-m.sandbox.paypal.com for tests)
    paypalClientId: 'AS93E-_QKCB8stw2HU5dxk4c6WjAI_Qbyp8fa5iIoPbHEtXPfhLmpP4qPgccCVIw5k4PK10gGz78eopO', // public, same as the buttons
    paypalClientSecret: '', // NUXT_PAYPAL_CLIENT_SECRET
    paypalWebhookId: '', // NUXT_PAYPAL_WEBHOOK_ID (developer.paypal.com → Live → Default App → Webhooks)
    ranksToken: '', // NUXT_RANKS_TOKEN: shared with config/ranks-boutique-web.json on the Minecraft server
    discordGradesWebhook: '', // NUXT_DISCORD_GRADES_WEBHOOK (optional staff channel)
    gradesDataFile: '.data/grade-orders.json', // NUXT_GRADES_DATA_FILE, relative to the app folder, outside git
    // Admin panel /panel (server/utils/adminAuth.ts): first password; once changed from the panel, its hash wins
    adminPassword: '', // NUXT_ADMIN_PASSWORD
    paypalHistoryStart: '2025-01', // NUXT_PAYPAL_HISTORY_START: first month read from PayPal's transaction history
    public: {
      legalComplete, // false while a legal placeholder remains: footer and shop links to the legal pages are hidden
    },
  },

  // admin panel /panel (/admin is the modpack tool, routed by the VPS nginx): client-only page, never indexed or cached
  routeRules: {
    '/panel': { ssr: false, headers: { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' } },
    '/api/admin/**': { headers: { 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-store' } },
    // English URLs of the redesigned pages now use English words (i18n.customRoutes below): the first French-slug
    // versions, never indexed, redirect permanently
    '/en/jouer': { redirect: { to: '/en/play', statusCode: 301 } },
    '/en/communaute': { redirect: { to: '/en/community', statusCode: 301 } },
    '/en/cgv': { redirect: { to: '/en/terms', statusCode: 301 } },
    '/en/mentions-legales': { redirect: { to: '/en/legal-notice', statusCode: 301 } },
    '/en/confidentialite': { redirect: { to: '/en/privacy', statusCode: 301 } },
  },

  // Bilingue : français par défaut sans préfixe (/, /wiki/presse-mecanique), anglais sous /en (/en, /en/wiki/mechanical-press).
  // Pas de détection de la langue du navigateur ni de redirection : Google crawle sans langue, chaque URL reste stable.
  // Le titre, la description, la canonical, les hreflang et og:locale sont posés page par page (composables/useI18nSeo.ts),
  // <html lang> et les données structurées du site dans app.vue.
  i18n: {
    baseUrl: 'https://create-france.com',
    strategy: 'prefix_except_default',
    defaultLocale: 'fr',
    locales: [
      { code: 'fr', language: 'fr-FR', name: 'Français', file: 'fr.json' },
      { code: 'en', language: 'en', name: 'English', file: 'en.json' },
    ],
    langDir: 'locales',
    // one chunk per language, loaded only for the active locale (a French visitor no longer downloads the English texts)
    lazy: true,
    // English URLs in English (the French ones stay as they are). Use localePath('jouer') (route name) for these pages.
    // Keep server/routes/sitemap.xml.ts and the `paths` of useI18nSeo in each page in sync.
    customRoutes: 'config',
    pages: {
      jouer: { fr: '/jouer', en: '/play' },
      communaute: { fr: '/communaute', en: '/community' },
      cgv: { fr: '/cgv', en: '/terms' },
      'mentions-legales': { fr: '/mentions-legales', en: '/legal-notice' },
      confidentialite: { fr: '/confidentialite', en: '/privacy' },
    },
    detectBrowserLanguage: false,
    trailingSlash: false,
    vueI18n: './i18n.config.ts',
    // messages with HTML (FAQ, notices) are rendered with v-html: allow HTML in locale files
    compilation: { strictMessage: false, escapeHtml: false },
    bundle: { optimizeTranslationDirective: false },
  },

  // sitemap generated from content/wiki/*.json by server/routes/sitemap.xml.ts
  nitro: {
    serverAssets: [{ baseName: 'wiki', dir: fileURLToPath(new URL('./content/wiki', import.meta.url)) }],
  },

  app: {
    head: {
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { property: 'og:site_name', content: 'Create France' },
        { name: 'twitter:card', content: 'summary_large_image' },
      ],
      link: [
        { rel: 'icon', type: 'image/png', href: '/favicon.png' },
        { rel: 'icon', href: '/favicon.ico', sizes: 'any' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },
})
