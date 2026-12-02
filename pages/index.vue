<template>
  <main class="home">
    <HomeHero />
    <HomeSteps />
    <ServerFeatures />
    <HomeWiki />
    <GallerySection />
    <GradesTeaser />
    <HomeBombs />
    <ServerFaq />
    <HomeDiscord />
  </main>
</template>

<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()
// old links (in-game "Acheter des Super clefs", launcher, Discord) point at /#grades: the shop has its own page now
onMounted(() => {
  if (window.location.hash === '#grades') navigateTo(localePath('/boutique'), { replace: true })
})

useI18nSeo({
  paths: { fr: '/', en: '/en' },
  title: t('seo.home.title'),
  description: t('seo.home.description'),
})
</script>
