<!-- Mentions légales (FR /mentions-legales, EN /en/legal-notice): layout in components/LegalDocument.vue, texts in i18n legal.mentions.* -->
<template>
  <LegalDocument doc="mentions" />
</template>

<script setup lang="ts">
const { t } = useI18n()

useI18nSeo({
  paths: { fr: '/mentions-legales', en: '/en/legal-notice' },
  title: t('legal.mentions.seoTitle'),
  description: t('legal.mentions.seoDescription'),
})
</script>
