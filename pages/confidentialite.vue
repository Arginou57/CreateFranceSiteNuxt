<!-- Politique de confidentialité (FR /confidentialite, EN /en/privacy): layout in components/LegalDocument.vue, texts in i18n legal.privacy.* -->
<template>
  <LegalDocument doc="privacy" />
</template>

<script setup lang="ts">
const { t } = useI18n()

useI18nSeo({
  paths: { fr: '/confidentialite', en: '/en/privacy' },
  title: t('legal.privacy.seoTitle'),
  description: t('legal.privacy.seoDescription'),
})
</script>
