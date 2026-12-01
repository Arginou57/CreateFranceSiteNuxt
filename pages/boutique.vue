<template>
  <div class="shop-page">
    <header class="shop-head">
      <h1 class="section-title">{{ t('shop.title') }}</h1>
      <p class="section-subtitle">{{ t('grades.subtitle') }}</p>
      <GoalBar />
    </header>

    <GradesSection page />

    <BombPacks />

    <section class="shop-faq" aria-labelledby="shop-faq-title">
      <h2 id="shop-faq-title" class="faq-title">{{ t('shop.faqTitle') }}</h2>
      <div class="faq-list">
        <details v-for="(item, i) in faq" :key="item.q" class="faq-item" :open="i === 0">
          <summary>{{ item.q }}</summary>
          <p v-html="item.a" />
        </details>
      </div>
      <p class="parents" v-html="t('shop.parents')" />
    </section>
  </div>
</template>

<script setup lang="ts">
// The shop (owner 2026-12-01): its own URL (shared on Discord, in game, in the launcher), the grades and their FAQ.
// The home page only shows a teaser (components/GradesTeaser.vue); old links to /#grades are sent here.
const { t, tm, rt } = useI18n()
const faq = computed(() =>
  (tm('shop.faq') as unknown as { q: unknown; a: unknown }[]).map((f) => ({ q: rt(f.q as any), a: rt(f.a as any) })),
)

useI18nSeo({
  paths: { fr: '/boutique', en: '/en/boutique' },
  title: t('seoShop.title'),
  description: t('seoShop.description'),
})
</script>

<style scoped>
.shop-page { position: relative; z-index: 2; padding-top: 6.5rem; }
.shop-head { max-width: 1100px; margin: 0 auto; padding: 0 2rem; text-align: center; }
.shop-head :deep(.section-title) { margin-bottom: 0.6rem; }
.shop-page :deep(.grades-section) { padding-top: 1.5rem; }

.shop-faq { max-width: 900px; margin: 0 auto; padding: 1rem 2rem 5rem; }
.faq-title { font-family: 'Orbitron', sans-serif; font-size: 1.2rem; color: var(--terre-cuite-light); text-align: center; margin-bottom: 1.2rem; }
.faq-list { display: flex; flex-direction: column; gap: 0.7rem; }
.faq-item {
  background: var(--glass); border: 1px solid var(--glass-border); border-radius: 12px;
  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); padding: 0 1.2rem; transition: border-color 0.3s;
}
.faq-item[open], .faq-item:hover { border-color: rgba(212, 118, 78, 0.3); }
.faq-item summary {
  cursor: pointer; list-style: none; padding: 1rem 0; font-family: 'Orbitron', sans-serif; font-size: 0.85rem;
  font-weight: 700; color: var(--terre-cuite); display: flex; justify-content: space-between; align-items: center; gap: 1rem;
}
.faq-item summary::-webkit-details-marker { display: none; }
.faq-item summary::after { content: '+'; font-size: 1.2rem; color: var(--terre-cuite-light); transition: transform 0.3s; }
.faq-item[open] summary::after { transform: rotate(45deg); }
.faq-item p { color: var(--text-secondary); line-height: 1.7; font-size: 0.9rem; padding: 0 0 1.1rem; margin: 0; }
.faq-item p :deep(a), .parents :deep(a) { color: var(--mandarine); }
.faq-item p :deep(strong), .parents :deep(strong) { color: var(--text-primary); }
.parents {
  margin-top: 1.5rem; padding: 1rem 1.2rem; border-radius: 12px; font-size: 0.85rem; line-height: 1.65;
  color: var(--text-secondary); background: rgba(242, 166, 90, 0.06); border: 1px solid rgba(242, 166, 90, 0.2);
}
@media (max-width: 768px) {
  .shop-page { padding-top: 5rem; }
  .shop-head { padding: 0 1rem; }
  .shop-faq { padding: 0.5rem 1rem 4rem; }
}
</style>
