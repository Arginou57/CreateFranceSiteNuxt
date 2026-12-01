<template>
  <nav class="wnav" :aria-label="t('wiki.nav.title')">
    <div v-for="m in tree" :key="m.id" class="wnav-mod" :class="{ current: m.id === currentMod }">
      <NuxtLink :to="{ path: home, query: { mod: m.id } }" class="wnav-mod-head">
        <img :src="wikiItemIcon(m.icon)!" alt="" width="28" height="28" loading="lazy">
        <span>{{ m.name }}</span>
        <small>{{ m.count }}</small>
      </NuxtLink>
      <ul v-if="m.id === currentMod" class="wnav-cats">
        <li v-for="c in m.cats" :key="c.id">
          <details :open="c.id === currentCategory">
            <summary :class="{ current: c.id === currentCategory }">
              <img v-if="c.icon" :src="wikiItemIcon(c.icon)!" alt="" width="20" height="20" loading="lazy">
              <span>{{ c.id === m.id ? t('wiki.allPages') : c.name }}</span> <small>{{ c.pages.length }}</small>
            </summary>
            <ul class="wnav-pages">
              <li v-for="p in c.pages" :key="p.slug">
                <NuxtLink :to="p.path" :aria-current="p.slug === currentSlug ? 'page' : undefined">
                  <img :src="wikiItemIcon(p.blockId)!" alt="" width="20" height="20" loading="lazy">
                  <span>{{ p.name }}</span>
                </NuxtLink>
              </li>
            </ul>
          </details>
        </li>
      </ul>
    </div>
  </nav>
</template>

<script setup lang="ts">
import type { WikiLocale, WikiNavMod } from '~/utils/wiki'

// mods > categories > pages, from the server (the categories are listed for the current mod only)
const props = defineProps<{ lang: WikiLocale; mods: WikiNavMod[]; currentSlug?: string; currentCategory?: string; currentMod?: string }>()
const { t } = useI18n()
const home = computed(() => wikiHomePath(props.lang))
const tree = computed(() => props.mods)
</script>

<style scoped>
/* light sidebar (desktop) / collapsible panel (mobile), see WikiArticle */
.wnav { font-size: var(--fs-sm); }
.wnav-mod + .wnav-mod { margin-top: 2px; }
.wnav-mod-head {
  display: flex; align-items: center; gap: var(--space-2); min-height: 40px; padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-sm); text-decoration: none; color: var(--color-text);
  font-family: var(--font-heading); font-size: var(--fs-base); font-weight: var(--fw-semibold); letter-spacing: 0.02em; line-height: 1.2;
}
.wnav-mod-head:hover { background: var(--color-surface); color: var(--color-text); }
.wnav-mod.current .wnav-mod-head { color: var(--color-heading); background: var(--color-surface); box-shadow: inset 3px 0 0 var(--color-accent); }
.wnav-mod-head img { width: 28px; height: 28px; flex: none; }
.wnav-mod-head span { flex: 1; min-width: 0; }
.wnav-mod-head small, summary small {
  font-family: var(--font-body); font-size: var(--fs-xs); font-weight: var(--fw-regular); color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
}
.wnav-cats { list-style: none; margin: var(--space-1) 0 var(--space-3) var(--space-4); padding-left: var(--space-2); border-left: 1px solid var(--color-border); }
summary {
  list-style: none; cursor: pointer; display: flex; align-items: center; gap: var(--space-2); min-height: 36px;
  padding: var(--space-1) var(--space-2); border-radius: var(--radius-sm); color: var(--color-text);
}
summary::-webkit-details-marker { display: none; }
summary::after {
  content: ''; flex: none; width: 7px; height: 7px; margin: 0 var(--space-1) 0 var(--space-1);
  border-right: 2px solid var(--color-text-muted); border-bottom: 2px solid var(--color-text-muted);
  transform: rotate(-45deg); transition: transform var(--dur-fast) var(--ease-out);
}
details[open] > summary::after { transform: rotate(45deg); }
summary > span { flex: 1; min-width: 0; }
summary:hover { background: var(--color-surface); }
summary.current { font-weight: var(--fw-semibold); color: var(--color-heading); }
summary img, .wnav-pages img { width: 20px; height: 20px; flex: none; }
.wnav-pages { list-style: none; margin: 2px 0 var(--space-2) var(--space-2); }
.wnav-pages a {
  display: flex; align-items: center; gap: var(--space-2); min-height: 32px; padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-sm); text-decoration: none; color: var(--color-text-muted); line-height: var(--lh-snug);
}
.wnav-pages a:hover { color: var(--color-text); background: var(--color-surface); }
.wnav-pages a[aria-current] {
  color: var(--color-heading); background: var(--color-surface); font-weight: var(--fw-semibold);
  box-shadow: inset 3px 0 0 var(--color-accent);
}
/* touch screens: 44px rows */
@media (pointer: coarse) {
  .wnav-mod-head, summary, .wnav-pages a { min-height: var(--tap); }
}
</style>
