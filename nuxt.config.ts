import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  compatibilityDate: '2025-03-29',
  devtools: { enabled: false },

  modules: ['@nuxtjs/google-fonts', '@nuxtjs/i18n'],

  // Fonts are downloaded at build time and served from the site itself (download: true, no request to Google at runtime).
  // Theme D: Saira Condensed (headings, var(--font-heading)) + IBM Plex Sans (body, var(--font-body)).
  // DEPRECATED: Orbitron / Poppins stay only for the components not redone yet and the admin panel (pages/panel.vue);
  // browsers download a font file only when text uses it. Remove them once `grep -r "Orbitron\|Poppins" components pages`
  // only finds panel.vue (then keep Poppins 400/600 + Orbitron 700 for the panel, or move the panel to the new fonts).
  googleFonts: {
    families: {
      'Saira Condensed': [600, 700, 800],
      'IBM Plex Sans': [400, 500, 600, 700],
      Orbitron: [400, 700, 900],
      Poppins: [300, 400, 500, 600, 700],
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
  },

  // admin panel /panel (/admin is the modpack tool, routed by the VPS nginx): client-only page, never indexed or cached
  routeRules: {
    '/panel': { ssr: false, headers: { 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' } },
    '/api/admin/**': { headers: { 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-store' } },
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
