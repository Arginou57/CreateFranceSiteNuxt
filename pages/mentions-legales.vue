<!-- Mentions légales (FR /mentions-legales, EN /en/mentions-legales): layout in components/LegalDocument.vue, texts in i18n legal.mentions.* -->
<template>
  <LegalDocument doc="mentions" />
</template>

<script setup lang="ts">
const { t } = useI18n()

useI18nSeo({
  paths: { fr: '/mentions-legales', en: '/en/mentions-legales' },
  title: t('legal.mentions.seoTitle'),
  description: t('legal.mentions.seoDescription'),
})
</script>
