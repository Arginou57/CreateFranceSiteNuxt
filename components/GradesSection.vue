<template>
  <section id="grades" class="grades-section">
    <h2 class="section-title">{{ t('grades.title') }}</h2>
    <p class="section-subtitle">{{ t('grades.subtitle') }}</p>
    <GoalBar />
    <div class="donate-notice">
      <span class="notice-icon">&#9888;</span>
      <span v-html="t('grades.notice')" />
    </div>
    <!-- one pseudo for the three cards: sent to PayPal with the subscription (custom_id), then to the Ranks mod -->
    <label class="pseudo-field" :class="{ invalid: pseudoError }">
      <span class="pseudo-label">{{ t('grades.pseudoLabel') }}</span>
      <input
        v-model.trim="pseudo"
        type="text"
        maxlength="16"
        autocomplete="nickname"
        spellcheck="false"
        :placeholder="t('grades.pseudoPlaceholder')"
        @input="pseudoError = false"
      >
      <span v-if="pseudoError" class="pseudo-error" role="alert">{{ t('grades.pseudoError') }}</span>
    </label>
    <div class="grades-container">
      <GradeCard
        v-for="grade in grades"
        :key="grade.planId"
        v-bind="grade"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
// shared with GradeCard.vue (PayPal buttons read it when clicked)
const pseudo = useState('grade-pseudo', () => '')
const pseudoError = useState('grade-pseudo-error', () => false)
// Rank names are the in-game tags ([Mecene], [Bienfaiteur], [Patron]) and the PayPal plan ids never change;
// the perks come from the locale files (grades.perks.<slug>).
const { t, tm, rt } = useI18n()
// each perk: { icon, text } (icon names: components/GradeCard.vue ICONS)
const perksOf = (slug: string) => (tm(`grades.perks.${slug}`) as unknown as any[]).map((p) => ({ icon: rt(p.icon), text: rt(p.text) }))

const gradeData = [
  {
    tier: 1,
    tierLabel: 'I',
    name: 'Mecene',
    slug: 'mecene',
    price: '2.99',
    image: '/images/mecene.webp',
    planId: 'P-0MC85129CX493101DNHDRBOA',
  },
  {
    tier: 2,
    tierLabel: 'II',
    name: 'Bienfaiteur',
    slug: 'bienfaiteur',
    price: '5.99',
    image: '/images/bienfaiteur.webp',
    planId: 'P-48M95932LE9502235NHDRDCY',
  },
  {
    tier: 3,
    tierLabel: 'III',
    name: 'Patron',
    slug: 'patron',
    price: '9.99',
    image: '/images/patron.webp',
    planId: 'P-3DT928258J300445TNHDRFMA',
    featured: true, // best seller (owner 2026-12-01)
  },
]
const grades = computed(() => gradeData.map((g) => ({ ...g, perks: perksOf(g.slug), tagline: t(`grades.tagline.${g.slug}`) })))

onMounted(() => {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        setTimeout(() => entry.target.classList.add('visible'), i * 100)
      }
    })
  }, { threshold: 0.1 })

  document.querySelectorAll('.grade-card').forEach(c => observer.observe(c))

})
</script>

<style scoped>
.grades-section { position: relative; z-index: 2; padding: 5rem 2rem; max-width: 1100px; margin: 0 auto; }

.grades-container { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1.5rem; align-items: start; }

.donate-notice {
    display: flex; align-items: center; gap: 0.6rem;
    background: rgba(242, 166, 90, 0.08); border: 1px solid rgba(242, 166, 90, 0.25);
    border-radius: 10px; padding: 0.8rem 1.2rem; margin-bottom: 2rem;
    font-size: 0.9rem; color: var(--text-secondary); line-height: 1.5;
    text-align: left;
}
.donate-notice .notice-icon { color: var(--mandarine); font-size: 1.2rem; flex-shrink: 0; }
.donate-notice :deep(strong) { color: var(--terre-cuite); }

.pseudo-field { display: flex; flex-direction: column; gap: 0.4rem; max-width: 360px; margin: 0 auto 2rem; text-align: left; }
.pseudo-label { font-size: 0.85rem; font-weight: 600; color: var(--text-primary); }
.pseudo-field input {
    font: inherit; font-size: 1rem; padding: 0.7rem 0.9rem; border-radius: 10px;
    background: var(--glass); border: 1px solid var(--glass-border); color: var(--text-primary);
    outline: none; transition: border-color 0.2s ease;
}
.pseudo-field input:focus { border-color: var(--terre-cuite); }
.pseudo-field.invalid input { border-color: #d9534f; }
.pseudo-error { font-size: 0.8rem; color: #d9534f; }


@media (max-width: 768px) {
    .grades-container { grid-template-columns: 1fr; max-width: 400px; margin: 0 auto; }
}
</style>
