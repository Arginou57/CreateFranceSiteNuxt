<!-- Conditions générales de vente (FR /cgv, EN /en/cgv): layout in components/LegalDocument.vue, texts in i18n legal.cgv.* -->
<template>
  <LegalDocument doc="cgv" />
</template>

<script setup lang="ts">
const { t } = useI18n()

useI18nSeo({
  paths: { fr: '/cgv', en: '/en/cgv' },
  title: t('legal.cgv.seoTitle'),
  description: t('legal.cgv.seoDescription'),
})
</script>
