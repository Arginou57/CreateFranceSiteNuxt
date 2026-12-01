<template>
  <!-- home: short version of the shop (the full page is /boutique); keeps the #grades anchor of the old links -->
  <section id="grades" class="teaser">
    <h2 class="section-title">{{ t('teaser.title') }}</h2>
    <p class="section-subtitle">{{ t('grades.subtitle') }}</p>
    <div class="teaser-grid">
      <NuxtLink v-for="g in GRADES" :key="g.slug" :to="`${shop}?grade=${g.slug}`" class="teaser-card" :class="{ featured: g.featured }">
        <span v-if="g.featured" class="teaser-badge">{{ t('grades.popular') }}</span>
        <span class="teaser-name">{{ g.name }}</span>
        <span class="teaser-price">{{ price(g.price) }} €<small>{{ t('teaser.perMonth') }}</small></span>
        <span class="teaser-impact">{{ t(`grades.impact.${g.slug}`) }}</span>
      </NuxtLink>
    </div>
    <NuxtLink :to="shop" class="teaser-cta">{{ t('teaser.cta') }} &rarr;</NuxtLink>
  </section>
</template>

<script setup lang="ts">
const { t, locale } = useI18n()
const localePath = useLocalePath()
const shop = computed(() => localePath('/boutique'))
const price = (p: string) => (locale.value === 'en' ? p : p.replace('.', ','))
const GRADES = [
  { slug: 'mecene', name: 'Mecene', price: '2.99' },
  { slug: 'bienfaiteur', name: 'Bienfaiteur', price: '5.99' },
  { slug: 'patron', name: 'Patron', price: '9.99', featured: true },
]
</script>

<style scoped>
.teaser { position: relative; z-index: 2; padding: 5rem 2rem; max-width: 1000px; margin: 0 auto; text-align: center; }
.teaser-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; margin: 2rem 0 1.8rem; }
.teaser-card {
  position: relative; display: flex; flex-direction: column; align-items: center; gap: 0.35rem; padding: 1.4rem 1rem;
  border-radius: 14px; background: var(--glass); border: 1px solid var(--glass-border); text-decoration: none;
  backdrop-filter: blur(12px); transition: border-color 0.25s ease, transform 0.25s ease;
}
.teaser-card:hover { border-color: rgba(212, 118, 78, 0.35); transform: translateY(-2px); }
.teaser-card.featured { border-color: rgba(212, 118, 78, 0.3); box-shadow: 0 0 24px rgba(212, 118, 78, 0.08); }
.teaser-badge {
  position: absolute; top: -0.6rem; left: 50%; transform: translateX(-50%); font-size: 0.6rem; font-weight: 700;
  letter-spacing: 1px; text-transform: uppercase; color: #fff; padding: 0.2rem 0.6rem; border-radius: 20px;
  background: linear-gradient(135deg, var(--terre-cuite), var(--mandarine));
}
.teaser-name { font-family: 'Orbitron', sans-serif; font-weight: 700; color: var(--text-primary); }
.teaser-price { font-family: 'Orbitron', sans-serif; font-weight: 900; font-size: 1.5rem; color: var(--terre-cuite); }
.teaser-price small { font-size: 0.75rem; font-weight: 400; color: var(--text-muted); }
.teaser-impact { font-size: 0.78rem; color: var(--text-secondary); }
.teaser-cta {
  display: inline-block; padding: 0.85rem 1.8rem; border-radius: 12px; font-weight: 700; color: #fff; text-decoration: none;
  background: linear-gradient(135deg, var(--terre-cuite), var(--mandarine)); box-shadow: 0 6px 20px rgba(212, 118, 78, 0.25);
}
.teaser-cta:hover { filter: brightness(1.08); }
@media (max-width: 768px) {
  .teaser { padding: 3.5rem 1rem; }
  .teaser-grid { grid-template-columns: 1fr; max-width: 360px; margin-left: auto; margin-right: auto; }
  .teaser-card { flex-direction: row; justify-content: space-between; flex-wrap: wrap; padding: 1rem 1.1rem; }
  .teaser-impact { width: 100%; text-align: left; }
  .teaser-badge { left: auto; right: 0.8rem; transform: none; }
}
</style>
