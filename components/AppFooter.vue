<!--
  Site footer, theme D (dark slate band). Brand + tagline + TopModdedServers vote badge, link columns
  (server / community), legal links (Mentions légales · CGV · Confidentialité) and the "non affilié à Mojang" line.
  The #serveur and #galerie anchors live on the home page: keep those ids when rebuilding its sections.
-->
<template>
  <footer class="site-footer surface-dark">
    <div class="container">
      <div class="site-footer__grid">
        <div class="site-footer__brand">
          <NuxtLink :to="localePath('/')" class="site-footer__logo">
            <img src="/images/logo-72.webp" alt="" width="40" height="40" loading="lazy">
            <span>Create France</span>
          </NuxtLink>
          <p class="site-footer__tagline">{{ t('footer.tagline') }}</p>
          <p class="site-footer__ip">
            <span class="site-footer__ip-label">{{ t('layout.ip.label') }}</span>
            <code translate="no">play.create-france.com</code>
          </p>
          <a
            href="https://topmoddedservers.com/serveur/create-france/vote"
            target="_blank"
            rel="noopener"
            class="site-footer__badge"
            :title="t('footer.badgeTitle')"
          >
            <img
              src="https://topmoddedservers.com/badge/create-france.svg"
              :alt="t('footer.badgeAlt')"
              width="330"
              height="64"
              loading="lazy"
            >
          </a>
        </div>

        <nav class="site-footer__col" aria-labelledby="footer-server">
          <h2 id="footer-server" class="site-footer__heading">{{ t('footer.links') }}</h2>
          <ul>
            <li><NuxtLink :to="localePath('jouer')">{{ t('layout.nav.play') }}</NuxtLink></li>
            <li><a :href="`${home}#serveur`">{{ t('footer.server') }}</a></li>
            <li><a :href="`${home}#galerie`">{{ t('nav.gallery') }}</a></li>
            <li><NuxtLink :to="localePath('/wiki')">{{ t('footer.wiki') }}</NuxtLink></li>
            <li><NuxtLink :to="localePath('/boutique')">{{ t('footer.shop') }}</NuxtLink></li>
            <li><a href="https://www.curseforge.com/minecraft/modpacks/serveur-create-france-communauty-friends-coop" target="_blank" rel="noopener">CurseForge</a></li>
          </ul>
        </nav>

        <nav class="site-footer__col" aria-labelledby="footer-community">
          <h2 id="footer-community" class="site-footer__heading">{{ t('footer.community') }}</h2>
          <ul>
            <li><NuxtLink :to="localePath('communaute')">{{ t('layout.nav.community') }}</NuxtLink></li>
            <li><a href="https://discord.gg/JW7XQKPpVC" target="_blank" rel="noopener">Discord</a></li>
            <li><a href="https://topmoddedservers.com/serveur/create-france/vote" target="_blank" rel="noopener">{{ t('footer.vote') }}</a></li>
            <li><a href="https://topmoddedservers.com/serveurs/create" target="_blank" rel="noopener">{{ t('footer.ranking') }}</a></li>
            <li><a href="https://www.liste-serveurs-minecraft.org/serveur-minecraft/serveur-create-france/" target="_blank" rel="noopener">liste-serveurs.org</a></li>
          </ul>
        </nav>
      </div>

      <div class="site-footer__bottom">
        <nav v-if="legalReady" :aria-label="t('layout.footer.legalNav')">
          <ul class="site-footer__legal">
            <li><NuxtLink :to="localePath('mentions-legales')">{{ t('layout.footer.legal') }}</NuxtLink></li>
            <li><NuxtLink :to="localePath('cgv')">{{ t('layout.footer.cgv') }}</NuxtLink></li>
            <li><NuxtLink :to="localePath('confidentialite')">{{ t('layout.footer.privacy') }}</NuxtLink></li>
          </ul>
        </nav>
        <p class="site-footer__rights">{{ t('footer.rights', { year: currentYear }) }}</p>
      </div>
    </div>
  </footer>
</template>

<script setup lang="ts">
const legalReady = useRuntimeConfig().public.legalComplete
const { t, locale } = useI18n()
const localePath = useLocalePath()
const home = computed(() => (locale.value === 'en' ? '/en' : '/'))
const currentYear = new Date().getFullYear()
</script>

<style scoped>
.site-footer {
  position: relative; background: var(--c-slate-900); color: var(--c-paper);
  border-top: 3px solid var(--c-brass);
  padding-top: var(--space-8);
}

.site-footer__grid {
  display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr); gap: var(--space-7);
  padding-bottom: var(--space-7);
}

.site-footer__logo { display: inline-flex; align-items: center; gap: var(--space-3); color: var(--c-paper); text-decoration: none; min-height: var(--tap); }
.site-footer__logo:hover { color: var(--c-paper); }
.site-footer__logo img { width: 40px; height: 40px; border-radius: var(--radius-sm); }
.site-footer__logo span { font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold); text-transform: uppercase; letter-spacing: 0.04em; }
.site-footer__tagline { margin-top: var(--space-3); max-width: 42ch; color: var(--c-mist); font-size: var(--fs-sm); line-height: var(--lh-body); }
.site-footer__ip { display: flex; align-items: baseline; gap: var(--space-2); margin-top: var(--space-4); font-size: var(--fs-sm); }
.site-footer__ip-label { font-family: var(--font-heading); text-transform: uppercase; letter-spacing: var(--tracking-caps); color: var(--c-mist); font-weight: var(--fw-semibold); }
.site-footer__ip code { color: var(--c-brass); font-weight: 600; user-select: all; }

.site-footer__badge { display: inline-block; margin-top: var(--space-5); }
.site-footer__badge img { display: block; max-width: 100%; height: auto; border-radius: var(--radius-sm); }

.site-footer__heading {
  font-family: var(--font-heading); font-size: var(--fs-sm); font-weight: var(--fw-semibold);
  text-transform: uppercase; letter-spacing: 0.1em; color: var(--c-brass); margin-bottom: var(--space-3);
}
.site-footer__col ul { list-style: none; display: grid; gap: var(--space-1); }
.site-footer__col a {
  display: inline-flex; align-items: center; min-height: 36px;
  color: var(--c-mist); text-decoration: none; font-size: var(--fs-sm);
}
.site-footer__col a:hover { color: var(--c-paper); text-decoration: underline; }

.site-footer__bottom {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-3) var(--space-6);
  padding: var(--space-5) 0 var(--space-6); border-top: 1px solid var(--c-slate-700);
}
.site-footer__legal { list-style: none; display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-5); }
.site-footer__legal a { display: inline-flex; align-items: center; min-height: 36px; color: var(--c-paper); font-size: var(--fs-sm); text-decoration: none; }
.site-footer__legal a:hover { color: var(--c-brass); text-decoration: underline; }
.site-footer__rights { color: var(--c-mist); font-size: var(--fs-xs); }

@media (pointer: coarse), (max-width: 767px) {
  .site-footer__col a, .site-footer__legal a { min-height: var(--tap); }
}

@media (max-width: 767px) {
  .site-footer { padding-top: var(--space-7); }
  .site-footer__grid { grid-template-columns: 1fr 1fr; gap: var(--space-6) var(--space-5); }
  .site-footer__brand { grid-column: 1 / -1; }
  .site-footer__bottom { flex-direction: column; align-items: flex-start; }
}
</style>
