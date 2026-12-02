// Fails (exit 1) while the legal pages still hold a placeholder to fill (<span class="legal-ph">[...]</span>) in
// i18n/locales/fr.json or en.json. Run it before merging to main: `npm run check:legal`.
// While a placeholder remains, the page is noindex (components/LegalDocument.vue) and out of the sitemap.
import { readFileSync } from 'node:fs'

let missing = 0
for (const lang of ['fr', 'en']) {
  const file = new URL(`../i18n/locales/${lang}.json`, import.meta.url)
  const legal = JSON.parse(readFileSync(file, 'utf8')).legal ?? {}
  for (const [doc, value] of Object.entries(legal)) {
    const found = JSON.stringify(value).match(/legal-ph\\">\[[^\]]*\]/g) || []
    for (const ph of found) {
      missing++
      console.log(`${lang}.json  legal.${doc}  ${ph.replace(/^legal-ph\\">/, '')}`)
    }
  }
}
if (missing) {
  console.error(`\n${missing} placeholder(s) left in the legal pages: fill them in fr.json AND en.json.`)
  process.exit(1)
}
console.log('Legal pages complete: no placeholder left.')
