<!-- Home: what the server is about. Keeps the #serveur anchor (footer link /#serveur). -->
<template>
  <UiSection
    id="serveur"
    tone="white"
    :eyebrow="t('home2.features.eyebrow')"
    :title="t('home2.features.title')"
    :lead="t('features.subtitle')"
  >
    <div class="features">
      <figure class="features__media">
        <img
          src="/images/serveur-bg.webp"
          :alt="t('home2.features.imageAlt')"
          width="1600"
          height="841"
          loading="lazy"
          decoding="async"
        >
      </figure>
      <ul class="features__list">
        <li v-for="feature in features" :key="feature.title" class="feature">
          <img :src="feature.icon" alt="" width="128" height="128" class="feature__icon" loading="lazy" decoding="async">
          <div class="feature__body">
            <h3 class="feature__title">{{ feature.title }}</h3>
            <p class="feature__text">{{ feature.description }}</p>
          </div>
        </li>
      </ul>
    </div>
    <p class="features__tagline">{{ t('home2.features.tagline') }}</p>
  </UiSection>
</template>

<script setup lang="ts">
const { t, tm, rt } = useI18n()
// 128px variants of the 240px icons (shown at 52-64px)
const icons = ['/images/icon-construisez-128.webp', '/images/icon-explorez-128.webp', '/images/icon-communaute-128.webp']
const features = computed(() =>
  (tm('features.items') as unknown as { title: unknown; description: unknown }[]).map((f, i) => ({
    title: rt(f.title as any),
    description: rt(f.description as any),
    icon: icons[i],
  })),
)
</script>

<style scoped>
.features {
  display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: var(--space-7); align-items: center;
}
.features__media {
  margin: 0; border-radius: var(--radius-md); overflow: hidden; border: 1px solid var(--c-sand-300);
  aspect-ratio: 1600 / 841; background: var(--c-paper-200);
}
.features__media img { width: 100%; height: 100%; object-fit: cover; display: block; }

.features__list { list-style: none; display: flex; flex-direction: column; gap: var(--space-4); }
.feature {
  display: flex; align-items: flex-start; gap: var(--space-4);
  padding: var(--space-4) var(--space-5); border-radius: var(--radius-md);
  background: var(--c-paper); border: 1px solid var(--c-paper-200);
}
.features__tagline {
  margin-top: var(--space-6); font-family: var(--font-heading); font-size: var(--fs-xl); font-weight: var(--fw-bold);
  text-transform: uppercase; letter-spacing: 0.02em; color: var(--c-copper-dark); text-align: center;
}
.feature__icon { width: 64px; height: 64px; flex: none; object-fit: contain; }
.feature__body { min-width: 0; }
.feature__title {
  font-size: var(--fs-lg); font-weight: var(--fw-bold); text-transform: uppercase; letter-spacing: 0.03em;
  color: var(--c-ink);
}
.feature__text { margin-top: var(--space-1); color: var(--c-ink-muted); line-height: var(--lh-body); }

@media (max-width: 959px) {
  .features { grid-template-columns: 1fr; gap: var(--space-5); }
}
@media (max-width: 479px) {
  .feature { padding: var(--space-4); gap: var(--space-3); }
  .feature__icon { width: 52px; height: 52px; }
}
</style>
