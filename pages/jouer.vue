<!--
  /jouer (and /en/jouer): the onboarding funnel, "how to join the server".
  1. hero (dark band): h1, live players, the CTA that fits the visitor's system (launcher on Windows, CurseForge on
     macOS / Linux / ChromeOS, Discord on a phone), the IP chip and an in-page table of contents;
  2. #prerequis   requirements (Java account, computer, free) + the phone notice;
  3. #methode     launcher (Windows only, said honestly) vs CurseForge modpack, manual install folded in a <details>;
  4. #etapes      numbered steps, one tab per method (the method card buttons switch the tab);
  5. #ip          a recreated Minecraft "Add Server" screen (HTML/CSS) with the IP prefilled and a copy button;
  6. #depannage   troubleshooting accordion (also the FAQPage JSON-LD);
  7. #premiere-heure  first steps in game, linking to existing wiki pages;
  8. #aide        Discord help strip (dark band).
  Facts come from the old home (HeroBento), the home FAQ and WikiCta, plus the public launcher/modpack files of the
  VPS (launcher 0.4.4 = 121 838 137 bytes, modpack 1.21.1 NeoForge 21.1.266, ~420 MB, read on 2026-12-02).
  Texts: i18n namespace "play" (i18n/locales/fr.json + en.json).
-->
<template>
  <main class="play">
    <!-- 1. HERO -->
    <section class="play-hero surface-dark" aria-labelledby="jouer-titre">
      <GearCanvas side="right" :opacity="0.1" />
      <div class="container play-hero__inner">
        <div class="play-hero__text">
          <p class="eyebrow">{{ t('play.hero.eyebrow') }}</p>
          <h1 id="jouer-titre" class="play-hero__title">{{ t('play.hero.title') }}</h1>
          <p class="play-hero__lead">{{ t('play.hero.lead') }}</p>

          <div class="play-hero__status">
            <UiStatusPill
              :status="playersOnline === '--' ? 'loading' : 'online'"
              :label="playersOnline === '--' ? t('layout.status.online') : t('layout.status.playersOnline', { n: playersOnline })"
            />
          </div>

          <div class="play-hero__cta">
            <template v-if="os === 'mobile'">
              <UiButton variant="discord" size="lg" :href="DISCORD">
                <template #icon><svg viewBox="0 0 24 24" fill="currentColor"><path :d="DISCORD_ICON" /></svg></template>
                {{ t('play.hero.ctaDiscord') }}
              </UiButton>
              <UiButton variant="secondary" size="lg" href="#etapes">{{ t('play.hero.ctaSteps') }}</UiButton>
            </template>
            <template v-else-if="isNonWindowsDesktop">
              <UiButton variant="primary-dark" size="lg" :href="CURSEFORGE">
                {{ t('play.hero.ctaCurseforge') }}
                <template #icon-end><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7M9 7h8v8" /></svg></template>
              </UiButton>
              <UiButton variant="secondary" size="lg" href="#etapes" @click="method = 'curseforge'">{{ t('play.hero.ctaSteps') }}</UiButton>
            </template>
            <template v-else>
              <UiButton variant="primary-dark" size="lg" :href="LAUNCHER" download>
                <template #icon><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12" /><path d="M7 10l5 5 5-5" /><path d="M5 21h14" /></svg></template>
                {{ t('play.hero.ctaLauncher') }}
              </UiButton>
              <UiButton variant="secondary" size="lg" href="#etapes" @click="method = 'launcher'">{{ t('play.hero.ctaSteps') }}</UiButton>
            </template>
          </div>
          <p class="play-hero__meta">
            <template v-if="os === 'mobile'">{{ t('play.hero.ctaDiscordMeta') }}</template>
            <template v-else-if="isNonWindowsDesktop">{{ t('play.hero.ctaCurseforgeMeta', { os: osName }) }}</template>
            <!-- size of CreateFrance-Launcher-Setup.exe 0.4.4 (121.8 MB). TODO: update if a new launcher gets much bigger -->
            <template v-else>{{ t('play.hero.ctaLauncherMeta') }}</template>
          </p>

          <UiIpChip tone="dark" size="lg" class="play-hero__ip" />
        </div>

        <nav class="play-toc" :aria-label="t('play.hero.tocLabel')">
          <p class="play-toc__title">{{ t('play.hero.tocLabel') }}</p>
          <ol class="play-toc__list">
            <li v-for="(item, i) in toc" :key="item.id">
              <a :href="`#${item.id}`" class="play-toc__link">
                <span class="play-toc__num" aria-hidden="true">{{ i < 4 ? i + 1 : '·' }}</span>
                <span>{{ item.label }}</span>
              </a>
            </li>
          </ol>
        </nav>
      </div>
    </section>

    <!-- 2. PREREQUISITES -->
    <UiSection id="prerequis" :eyebrow="t('play.prereq.eyebrow')" :title="t('play.prereq.title')" :lead="t('play.prereq.lead')">
      <UiCard v-if="os === 'mobile'" tone="dark" class="play-mobile" padding="lg">
        <h3 class="play-card__title">{{ t('play.prereq.mobileTitle') }}</h3>
        <p>{{ t('play.prereq.mobileText') }}</p>
        <UiButton variant="discord" :href="DISCORD">
          <template #icon><svg viewBox="0 0 24 24" fill="currentColor"><path :d="DISCORD_ICON" /></svg></template>
          {{ t('play.prereq.mobileCta') }}
        </UiButton>
      </UiCard>
      <ul class="play-grid play-grid--3" role="list">
        <UiCard v-for="p in prereqs" :key="p.key" as="li" accent>
          <span class="play-icon" aria-hidden="true" v-html="p.icon" />
          <h3 class="play-card__title">{{ t(`play.prereq.${p.key}.title`) }}</h3>
          <p class="play-card__text">{{ t(`play.prereq.${p.key}.text`) }}</p>
        </UiCard>
      </ul>
    </UiSection>

    <!-- 3. METHOD CHOICE -->
    <UiSection id="methode" tone="white" :eyebrow="t('play.method.eyebrow')" :title="t('play.method.title')" :lead="t('play.method.lead')">
      <template v-if="os !== 'unknown'" #actions>
        <UiStatusPill tone="light" status="neutral" :label="t('play.method.detected', { os: osName })" />
      </template>

      <div class="play-grid play-grid--2">
        <!-- launcher -->
        <UiCard as="article" padding="lg" class="play-method" :class="{ 'is-dimmed': isNonWindowsDesktop }" aria-labelledby="methode-launcher">
          <p class="play-badges">
            <span v-if="!isNonWindowsDesktop" class="play-badge">{{ t('play.method.recommended') }}</span>
            <span v-if="os === 'windows'" class="play-badge play-badge--you">{{ t('play.method.forYou') }}</span>
          </p>
          <h3 id="methode-launcher" class="play-card__title">{{ t('play.method.launcher.title') }}</h3>
          <p class="play-card__text">{{ t('play.method.launcher.text') }}</p>
          <p class="play-method__meta">{{ t('play.method.launcher.meta') }}</p>
          <p v-if="isNonWindowsDesktop" class="play-note" role="note">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2 20h20L12 3z" /><path d="M12 10v4M12 17.5v.01" /></svg>
            <span>{{ t('play.method.launcher.notWindows', { os: osName }) }}</span>
          </p>
          <div class="play-method__actions">
            <UiButton :variant="isNonWindowsDesktop ? 'secondary' : 'primary-light'" :href="LAUNCHER" download>
              <template #icon><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12" /><path d="M7 10l5 5 5-5" /><path d="M5 21h14" /></svg></template>
              {{ t('play.method.launcher.cta') }}
            </UiButton>
            <UiButton variant="ghost" href="#etapes" @click="method = 'launcher'">{{ t('play.method.seeSteps') }}</UiButton>
          </div>
        </UiCard>

        <!-- CurseForge -->
        <UiCard as="article" padding="lg" class="play-method" aria-labelledby="methode-curseforge">
          <p class="play-badges">
            <span v-if="isNonWindowsDesktop" class="play-badge play-badge--you">{{ t('play.method.forYou') }}</span>
          </p>
          <h3 id="methode-curseforge" class="play-card__title">{{ t('play.method.curseforge.title') }}</h3>
          <p class="play-card__text">{{ t('play.method.curseforge.text') }}</p>
          <p class="play-method__meta">{{ t('play.method.curseforge.meta') }}</p>
          <div class="play-method__actions">
            <UiButton :variant="isNonWindowsDesktop ? 'primary-light' : 'secondary'" :href="CURSEFORGE">
              {{ t('play.method.curseforge.cta') }}
              <template #icon-end><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7M9 7h8v8" /></svg></template>
            </UiButton>
            <UiButton variant="ghost" href="#etapes" @click="method = 'curseforge'">{{ t('play.method.seeSteps') }}</UiButton>
          </div>
        </UiCard>
      </div>

      <details class="play-details">
        <summary>{{ t('play.method.manual.summary') }}</summary>
        <div class="play-details__body play-rich" v-html="t('play.method.manual.html')" />
      </details>
    </UiSection>

    <!-- 4. STEPS -->
    <UiSection id="etapes" :eyebrow="t('play.steps.eyebrow')" :title="t('play.steps.title')" :lead="t('play.steps.lead')">
      <div class="play-tabs" role="tablist" :aria-label="t('play.steps.tabsLabel')" @keydown="onTabKey">
        <button
          v-for="m in METHODS"
          :id="`onglet-${m}`"
          :key="m"
          ref="tabEls"
          type="button"
          role="tab"
          class="play-tab"
          :aria-selected="method === m"
          :aria-controls="`etapes-${m}`"
          :tabindex="method === m ? 0 : -1"
          @click="method = m"
        >
          {{ m === 'launcher' ? t('play.steps.tabLauncher') : t('play.steps.tabCurseforge') }}
        </button>
      </div>
      <div
        v-for="m in METHODS"
        v-show="method === m"
        :id="`etapes-${m}`"
        :key="m"
        role="tabpanel"
        :aria-labelledby="`onglet-${m}`"
        tabindex="0"
        class="play-tabpanel"
      >
        <ol class="play-steps">
          <li v-for="(s, i) in steps[m]" :key="i" class="play-step">
            <span class="play-step__num" aria-hidden="true">{{ i + 1 }}</span>
            <div class="play-step__body">
              <h3 class="play-step__title">{{ s.title }}</h3>
              <p class="play-step__text play-rich" v-html="s.text" />
            </div>
          </li>
        </ol>
        <div class="play-tabpanel__cta">
          <UiButton v-if="m === 'launcher'" variant="primary-light" :href="LAUNCHER" download>
            <template #icon><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12" /><path d="M7 10l5 5 5-5" /><path d="M5 21h14" /></svg></template>
            {{ t('play.method.launcher.cta') }}
          </UiButton>
          <UiButton v-else variant="primary-light" :href="CURSEFORGE">
            {{ t('play.method.curseforge.cta') }}
            <template #icon-end><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 17 17 7M9 7h8v8" /></svg></template>
          </UiButton>
        </div>
      </div>
    </UiSection>

    <!-- 5. ADD SERVER SCREEN -->
    <UiSection id="ip" tone="white" :eyebrow="t('play.server.eyebrow')" :title="t('play.server.title')" :lead="t('play.server.lead')">
      <div class="play-server">
        <div class="play-server__text">
          <h3 class="play-card__title">{{ t('play.server.howTitle') }}</h3>
          <ol class="play-how">
            <li v-for="(h, i) in how" :key="i" class="play-rich" v-html="h" />
          </ol>
          <p class="play-server__version">{{ t('play.server.version') }}</p>
        </div>

        <figure class="mc">
          <div class="mc-screen" translate="no">
            <p class="mc-title">{{ t('play.server.screen.title') }}</p>
            <div class="mc-field">
              <label class="mc-label" for="mc-nom">{{ t('play.server.screen.nameLabel') }}</label>
              <input id="mc-nom" class="mc-input" type="text" :value="t('play.server.screen.nameValue')" readonly>
            </div>
            <div class="mc-field">
              <label class="mc-label" for="mc-adresse">{{ t('play.server.screen.addrLabel') }}</label>
              <div class="mc-addr">
                <input id="mc-adresse" class="mc-input mc-input--addr" type="text" :value="ip" readonly @focus="selectAll">
                <button type="button" class="mc-btn mc-btn--copy" :class="{ 'is-done': copied }" :aria-label="t('layout.ip.copyAria', { ip })" @click="copy()">
                  {{ copied ? t('play.server.screen.copied') : t('play.server.screen.copy') }}
                </button>
              </div>
            </div>
            <span class="mc-btn mc-btn--wide" aria-hidden="true">{{ t('play.server.screen.packs') }}</span>
            <div class="mc-row" aria-hidden="true">
              <span class="mc-btn mc-btn--hint">{{ t('play.server.screen.done') }}</span>
              <span class="mc-btn">{{ t('play.server.screen.cancel') }}</span>
            </div>
            <span class="sr-only" role="status" aria-live="polite">{{ copied ? t('layout.ip.copied') : failed ? t('layout.ip.failed', { ip }) : '' }}</span>
          </div>
          <figcaption class="mc-caption">{{ t('play.server.screen.caption') }} {{ t('play.server.copyHint') }}</figcaption>
        </figure>
      </div>
    </UiSection>

    <!-- 6. TROUBLESHOOTING -->
    <UiSection id="depannage" width="narrow" :eyebrow="t('play.help.eyebrow')" :title="t('play.help.title')" :lead="t('play.help.lead')">
      <!-- TODO(owner): recommended RAM for the modpack (e.g. "6 Go minimum") and whether the Create France launcher has
           its own memory setting; whether the launcher updates the modpack by itself at each start (then say so in the
           "Version incompatible" answer); whether Windows SmartScreen warns on the unsigned .exe (then add an item). -->
      <div class="play-faq">
        <details v-for="(item, i) in helpItems" :key="i" class="play-faq__item">
          <summary class="play-faq__q">
            <span>{{ item.q }}</span>
            <svg class="play-faq__chev" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </summary>
          <p class="play-faq__a play-rich" v-html="item.a" />
        </details>
      </div>
    </UiSection>

    <!-- 7. FIRST HOUR -->
    <UiSection id="premiere-heure" tone="white" :eyebrow="t('play.firstHour.eyebrow')" :title="t('play.firstHour.title')" :lead="t('play.firstHour.lead')">
      <template #actions>
        <UiButton variant="secondary" :to="wikiHomePath(lang)">{{ t('play.firstHour.allWiki') }}</UiButton>
      </template>
      <div class="play-ponder">
        <span class="play-ponder__key" aria-hidden="true">W</span>
        <div>
          <h3 class="play-card__title">{{ t('play.firstHour.ponderTitle') }}</h3>
          <p class="play-rich" v-html="t('play.firstHour.ponderText')" />
        </div>
      </div>
      <ol class="play-grid play-grid--3 play-first">
        <UiCard v-for="(c, i) in firstHour" :key="c.key" as="li" interactive>
          <span class="play-first__num" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}</span>
          <h3 class="play-card__title">{{ t(`play.firstHour.cards.${c.key}.title`) }}</h3>
          <p class="play-card__text">{{ t(`play.firstHour.cards.${c.key}.text`) }}</p>
          <ul class="play-first__links" role="list">
            <li v-for="l in c.links" :key="l.fr">
              <NuxtLink :to="lang === 'en' ? `/en/wiki/${l.en}` : `/wiki/${l.fr}`" class="play-first__link">
                {{ lang === 'en' ? l.nameEn : l.nameFr }}<span class="play-first__arrow" aria-hidden="true">→</span>
              </NuxtLink>
            </li>
          </ul>
        </UiCard>
      </ol>
    </UiSection>

    <!-- 8. DISCORD HELP -->
    <UiSection id="aide" tone="dark" align="center" width="narrow" :eyebrow="t('play.discord.eyebrow')" :title="t('play.discord.title')" :lead="t('play.discord.lead')">
      <div class="play-help-cta">
        <UiButton variant="discord" size="lg" :href="DISCORD">
          <template #icon><svg viewBox="0 0 24 24" fill="currentColor"><path :d="DISCORD_ICON" /></svg></template>
          {{ t('play.discord.cta') }}
        </UiButton>
        <UiButton variant="secondary" size="lg" :to="wikiHomePath(lang)">{{ t('play.discord.wiki') }}</UiButton>
      </div>
      <div class="play-help-ip"><UiIpChip tone="dark" /></div>
    </UiSection>
  </main>
</template>

<script setup lang="ts">
type Os = 'windows' | 'mac' | 'linux' | 'chromeos' | 'mobile' | 'unknown'
type Method = 'launcher' | 'curseforge'

const LAUNCHER = WIKI_LAUNCHER
const DISCORD = WIKI_DISCORD
const CURSEFORGE = 'https://www.curseforge.com/minecraft/modpacks/serveur-create-france-communauty-friends-coop'
const METHODS: Method[] = ['launcher', 'curseforge']
const DISCORD_ICON = 'M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.095 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z'

const { t, tm, rt } = useI18n()
const { playersOnline } = useServerStats()
const { ip, copied, failed, copy } = useCopyIp()

const { lang } = useI18nSeo({
  paths: { fr: '/jouer', en: '/en/jouer' },
  title: t('play.seo.title'),
  description: t('play.seo.description'),
})

// ---- visitor's system (client only: the server render shows the Windows / launcher version, the most common) ----
const os = ref<Os>('unknown')
const method = ref<Method>('launcher')
const isNonWindowsDesktop = computed(() => os.value === 'mac' || os.value === 'linux' || os.value === 'chromeos')
const osName = computed(() => t(`play.os.${os.value}`))

function detectOs(): Os {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string; mobile?: boolean } }
  const ua = nav.userAgent || ''
  const ipadOs = /Macintosh/.test(ua) && nav.maxTouchPoints > 1
  if (nav.userAgentData?.mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || ipadOs) return 'mobile'
  const p = (nav.userAgentData?.platform || ua).toLowerCase()
  if (p.includes('win')) return 'windows'
  if (p.includes('cros') || p.includes('chrome os')) return 'chromeos'
  if (p.includes('mac')) return 'mac'
  if (p.includes('linux') || p.includes('x11')) return 'linux'
  return 'unknown'
}

onMounted(() => {
  os.value = detectOs()
  if (isNonWindowsDesktop.value) method.value = 'curseforge'
})

// ---- tabs (WAI-ARIA tabs: arrows / Home / End move between the two methods) ----
const tabEls = ref<HTMLButtonElement[]>([])
function onTabKey(e: KeyboardEvent) {
  const i = METHODS.indexOf(method.value)
  let next = -1
  if (e.key === 'ArrowRight') next = (i + 1) % METHODS.length
  else if (e.key === 'ArrowLeft') next = (i - 1 + METHODS.length) % METHODS.length
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = METHODS.length - 1
  if (next < 0) return
  e.preventDefault()
  method.value = METHODS[next]
  nextTick(() => tabEls.value[next]?.focus())
}

function selectAll(e: FocusEvent) {
  (e.target as HTMLInputElement).select()
}

// ---- content ----
const toc = computed(() => [
  { id: 'prerequis', label: t('play.hero.toc.prereq') },
  { id: 'methode', label: t('play.hero.toc.method') },
  { id: 'etapes', label: t('play.hero.toc.steps') },
  { id: 'ip', label: t('play.hero.toc.ip') },
  { id: 'depannage', label: t('play.hero.toc.help') },
  { id: 'premiere-heure', label: t('play.hero.toc.firstHour') },
])

const ICON = (d: string) => `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`
const prereqs = [
  { key: 'account', icon: ICON('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>') },
  { key: 'pc', icon: ICON('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>') },
  { key: 'free', icon: ICON('<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>') },
]

const list = (key: string) => (tm(key) as unknown as unknown[]).map((x) => rt(x as any))
const pairs = <K extends string>(key: string, a: K, b: K) =>
  (tm(key) as unknown as Record<K, unknown>[]).map((x) => ({ [a]: rt(x[a] as any), [b]: rt(x[b] as any) }) as Record<K, string>)

const steps = computed<Record<Method, { title: string; text: string }[]>>(() => ({
  launcher: pairs('play.steps.launcher', 'title', 'text'),
  curseforge: pairs('play.steps.curseforge', 'title', 'text'),
}))
const how = computed(() => list('play.server.how'))
const helpItems = computed(() => pairs('play.help.items', 'q', 'a'))

// existing wiki pages (content/wiki/<fr>.json, en.slugEn = <en>)
const firstHour = [
  { key: 'rotation', links: [
    { fr: 'manivelle', en: 'hand-crank', nameFr: 'Manivelle', nameEn: 'Hand Crank' },
    { fr: 'roue-a-eau', en: 'water-wheel', nameFr: 'Roue à eau', nameEn: 'Water Wheel' },
  ] },
  { key: 'transmission', links: [
    { fr: 'roue-dentee', en: 'cogwheel', nameFr: 'Roue dentée', nameEn: 'Cogwheel' },
  ] },
  { key: 'tools', links: [
    { fr: 'cle', en: 'wrench', nameFr: 'Clé', nameEn: 'Wrench' },
    { fr: 'lunettes-d-ingenieur', en: 'engineers-goggles', nameFr: "Lunettes d'ingénieur", nameEn: "Engineer's Goggles" },
  ] },
  { key: 'materials', links: [
    { fr: 'minerai-de-zinc', en: 'zinc-ore', nameFr: 'Minerai de zinc', nameEn: 'Zinc Ore' },
    { fr: 'materiaux', en: 'create-materials', nameFr: 'Matériaux de Create', nameEn: 'Create materials' },
  ] },
  { key: 'machine', links: [
    { fr: 'presse-mecanique', en: 'mechanical-press', nameFr: 'Presse mécanique', nameEn: 'Mechanical Press' },
    { fr: 'tapis-roulant', en: 'conveyor-belt', nameFr: 'Tapis roulant', nameEn: 'Mechanical Belt' },
  ] },
]

// ---- structured data: HowTo (launcher method) + FAQPage (troubleshooting), in the page language ----
const strip = (s: string) => s.replace(/<[^>]+>/g, '')
const pageUrl = `https://create-france.com${lang === 'en' ? '/en/jouer' : '/jouer'}`
useHead({
  script: [{
    key: 'ld-jouer',
    type: 'application/ld+json',
    innerHTML: computed(() => JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'HowTo',
          '@id': `${pageUrl}#howto`,
          name: t('play.seo.howtoName'),
          description: t('play.seo.howtoDescription'),
          inLanguage: lang === 'en' ? 'en' : 'fr-FR',
          tool: [{ '@type': 'HowToTool', name: 'Minecraft Java Edition' }],
          step: steps.value.launcher.map((s, i) => ({
            '@type': 'HowToStep',
            position: i + 1,
            name: s.title,
            text: strip(s.text),
            url: `${pageUrl}#etapes`,
          })),
        },
        {
          '@type': 'FAQPage',
          '@id': `${pageUrl}#depannage`,
          inLanguage: lang === 'en' ? 'en' : 'fr-FR',
          mainEntity: helpItems.value.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: strip(f.a) },
          })),
        },
      ],
    })),
  }],
})
</script>

<style scoped>
/* ---------- hero ---------- */
.play-hero {
  position: relative; overflow: hidden; isolation: isolate;
  background: var(--color-bg); color: var(--color-text);
  padding-block: clamp(40px, 6vw, 80px);
  border-bottom: 1px solid var(--color-dark-line);
}
.play-hero :deep(.gear-deco) { z-index: -1; }
.play-hero__inner {
  display: grid; gap: var(--space-7);
  grid-template-columns: minmax(0, 1fr) minmax(220px, 280px); align-items: start;
}
.play-hero__title {
  margin-top: var(--space-2); font-size: var(--fs-3xl); font-weight: var(--fw-black);
  line-height: var(--lh-tight); text-transform: uppercase; letter-spacing: 0.01em;
}
.play-hero__lead { margin-top: var(--space-4); max-width: 60ch; font-size: var(--fs-md); color: var(--color-text-muted); }
.play-hero__status { margin-top: var(--space-5); }
.play-hero__cta { display: flex; flex-wrap: wrap; gap: var(--space-3); margin-top: var(--space-5); }
.play-hero__meta { margin-top: var(--space-3); font-size: var(--fs-sm); color: var(--color-text-muted); max-width: 60ch; }
.play-hero__ip { margin-top: var(--space-5); }

.play-toc {
  border: 1px solid var(--color-dark-line); border-radius: var(--radius-md);
  background: var(--color-dark-raised); padding: var(--space-4);
}
.play-toc__title {
  font-family: var(--font-heading); font-size: var(--fs-sm); font-weight: var(--fw-semibold);
  text-transform: uppercase; letter-spacing: var(--tracking-caps); color: var(--color-text-muted);
  margin-bottom: var(--space-2);
}
.play-toc__list { list-style: none; display: grid; gap: var(--space-1); }
.play-toc__link {
  display: flex; align-items: center; gap: var(--space-3); min-height: var(--tap);
  padding: 0 var(--space-2); border-radius: var(--radius-sm);
  color: var(--color-text); text-decoration: none; font-weight: var(--fw-medium);
}
.play-toc__link:hover { background: var(--color-dark-line); color: var(--color-text); }
.play-toc__num {
  display: inline-grid; place-items: center; width: 26px; height: 26px; flex: none;
  border-radius: 50%; border: 1px solid var(--color-brass); color: var(--color-brass);
  font-family: var(--font-heading); font-weight: var(--fw-bold); font-size: var(--fs-sm);
}

/* ---------- shared bits ---------- */
.play-grid { display: grid; gap: var(--space-5); list-style: none; }
.play-grid--2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.play-grid--3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.play-card__title {
  font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold);
  line-height: var(--lh-heading); text-transform: uppercase; letter-spacing: 0.02em;
}
.play-card__text { color: var(--color-text-muted); }
.play-icon { color: var(--color-accent); line-height: 0; }

.play-rich :deep(a) { color: var(--color-link); text-decoration: underline; text-underline-offset: 2px; }
.play-rich :deep(a:hover) { color: var(--color-link-hover); }
.play-rich :deep(strong) { color: var(--color-text); font-weight: var(--fw-semibold); }
.play-rich :deep(code) {
  padding: 1px 6px; border-radius: 4px; background: var(--color-surface-muted); color: var(--color-text);
  font-size: 0.88em; overflow-wrap: anywhere;
}
.play-rich :deep(kbd) {
  display: inline-block; min-width: 1.6em; padding: 0 6px; border: 1px solid var(--color-border);
  border-bottom-width: 2px; border-radius: 4px; background: var(--color-surface); font-family: var(--font-mono);
  font-size: 0.9em; text-align: center;
}

.play-mobile { margin-bottom: var(--space-5); }
.play-mobile :deep(.ui-card__body) { align-items: flex-start; }

/* ---------- method ---------- */
.play-method { height: 100%; }
.play-method :deep(.ui-card__body) { gap: var(--space-3); }
.play-method.is-dimmed { background: var(--color-bg); box-shadow: none; }
.play-badges { display: flex; flex-wrap: wrap; gap: var(--space-2); min-height: 26px; }
.play-badge {
  display: inline-flex; align-items: center; min-height: 26px; padding: 0 var(--space-3);
  border-radius: var(--radius-pill); background: var(--c-copper); color: var(--c-white);
  font-size: var(--fs-xs); font-weight: var(--fw-semibold); text-transform: uppercase; letter-spacing: var(--tracking-caps);
}
.play-badge--you { background: var(--c-emerald-dark); }
.play-method__meta { font-size: var(--fs-sm); font-weight: var(--fw-semibold); color: var(--color-accent-text); }
.play-method__actions { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: auto; padding-top: var(--space-3); }
.play-note {
  display: flex; gap: var(--space-2); align-items: flex-start; padding: var(--space-3);
  border-radius: var(--radius-sm); border: 1px solid var(--c-brass); background: color-mix(in srgb, var(--c-brass) 14%, var(--c-white));
  color: var(--c-ink); font-size: var(--fs-sm);
}
.play-note svg { flex: none; color: var(--c-brass-dark); margin-top: 1px; }

.play-details {
  margin-top: var(--space-5); border: 1px solid var(--color-border); border-radius: var(--radius-md);
  background: var(--color-bg);
}
.play-details summary, .play-faq__q {
  display: flex; align-items: center; justify-content: space-between; gap: var(--space-4);
  min-height: var(--tap); padding: var(--space-3) var(--space-5); cursor: pointer; list-style: none;
  font-weight: var(--fw-semibold);
}
.play-details summary::-webkit-details-marker, .play-faq__q::-webkit-details-marker { display: none; }
.play-details summary::after { content: '+'; font-size: var(--fs-lg); color: var(--color-accent-text); line-height: 1; }
.play-details[open] summary::after { content: '−'; }
.play-details__body { padding: 0 var(--space-5) var(--space-5); max-width: var(--prose); }
.play-details__body :deep(> * + *) { margin-top: var(--space-3); }
.play-details__body :deep(ol) { padding-left: 1.4em; display: grid; gap: var(--space-2); }

/* ---------- steps ---------- */
.play-tabs {
  display: inline-flex; gap: var(--space-1); padding: var(--space-1); margin-bottom: var(--space-6);
  border: 1px solid var(--color-border); border-radius: var(--radius-sm); background: var(--color-surface);
}
.play-tab {
  min-height: var(--tap); padding: 0 var(--space-5); border: 0; border-radius: calc(var(--radius-sm) - 2px);
  background: transparent; color: var(--color-text-muted); font-weight: var(--fw-semibold);
}
.play-tab:hover { color: var(--color-text); }
.play-tab[aria-selected='true'] { background: var(--c-slate-900); color: var(--c-paper); }
.play-tabpanel:focus-visible { outline-offset: 6px; }
.play-steps { list-style: none; display: grid; gap: var(--space-4); grid-template-columns: repeat(4, minmax(0, 1fr)); counter-reset: none; }
.play-step {
  display: flex; flex-direction: column; gap: var(--space-3); padding: var(--space-5);
  background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-md);
  box-shadow: var(--shadow-card);
}
.play-step__num {
  font-family: var(--font-heading); font-size: var(--fs-2xl); font-weight: var(--fw-black); line-height: 1;
  color: var(--color-accent);
}
.play-step__title { font-family: var(--font-heading); font-size: var(--fs-lg); font-weight: var(--fw-bold); text-transform: uppercase; letter-spacing: 0.02em; }
.play-step__text { margin-top: var(--space-2); color: var(--color-text-muted); }
.play-tabpanel__cta { margin-top: var(--space-5); }

/* ---------- add-server screen ---------- */
.play-server { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: var(--space-7); align-items: center; }
.play-how { margin-top: var(--space-3); padding-left: 1.4em; display: grid; gap: var(--space-2); }
.play-how li::marker { color: var(--color-accent-text); font-weight: var(--fw-bold); }
.play-server__version { margin-top: var(--space-4); font-size: var(--fs-sm); color: var(--color-text-muted); }

.mc { margin: 0; }
/* Minecraft's options background: dark dirt, drawn as a 2-tone pixel checker (not an image) */
.mc-screen {
  --mc-text: #FFFFFF; --mc-label: #B8B8B8; --mc-shadow: #3F3F3F;
  display: grid; gap: var(--space-4); padding: var(--space-6) var(--space-5);
  border-radius: var(--radius-md); border: 1px solid var(--c-slate-700);
  background-color: #2E241C;
  background-image: conic-gradient(#3A2D23 25%, #2E241C 0 50%, #3A2D23 0 75%, #2E241C 0);
  background-size: 16px 16px;
  font-family: var(--font-mono); color: var(--mc-text); text-shadow: 2px 2px 0 var(--mc-shadow);
}
.mc-title { text-align: center; font-weight: 700; font-size: var(--fs-base); }
.mc-field { display: grid; gap: var(--space-1); }
.mc-label { color: var(--mc-label); font-size: var(--fs-sm); }
.mc-addr { display: flex; gap: var(--space-2); }
.mc-input {
  width: 100%; min-width: 0; min-height: var(--tap); padding: 0 var(--space-3);
  background: #000; border: 2px solid #A0A0A0; border-radius: 0; color: #E0E0E0;
  font-family: var(--font-mono); font-size: var(--fs-base); text-shadow: none;
}
.mc-input--addr { color: #FFFFFF; font-weight: 700; }
.mc-input:focus { outline: none; border-color: #FFFFFF; }
.mc-input:focus-visible { outline: 2px solid var(--c-brass); outline-offset: 2px; border-radius: 0; }
.mc-btn {
  display: inline-flex; align-items: center; justify-content: center; min-height: var(--tap); padding: 0 var(--space-4);
  background: #6F6F6F; color: var(--mc-text); font-family: var(--font-mono); font-size: var(--fs-sm); font-weight: 700;
  border: 2px solid #000; box-shadow: inset 2px 2px 0 #A8A8A8, inset -2px -2px 0 #4A4A4A; border-radius: 0;
  text-shadow: 2px 2px 0 var(--mc-shadow); user-select: none; white-space: nowrap;
}
.mc-btn--wide { width: 100%; }
.mc-btn--copy { flex: none; cursor: pointer; background: #7E7E7E; }
.mc-btn--copy:hover { background: #8B8BC8; box-shadow: inset 2px 2px 0 #BDBDF0, inset -2px -2px 0 #5A5A9A; }
.mc-btn--copy.is-done { background: #2B7549; box-shadow: inset 2px 2px 0 #5AB885, inset -2px -2px 0 #1E5434; }
.mc-btn--copy:focus-visible { outline: 2px solid var(--c-brass); outline-offset: 2px; border-radius: 0; }
.mc-row { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2); }
.mc-btn--hint { outline: 2px solid #FFFFFF; outline-offset: -2px; }
.mc-caption { margin-top: var(--space-3); font-size: var(--fs-sm); color: var(--color-text-muted); }

/* ---------- troubleshooting ---------- */
.play-faq { display: grid; gap: var(--space-3); }
.play-faq__item {
  border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface);
  transition: border-color var(--dur-base) var(--ease-out);
}
.play-faq__item[open] { border-color: var(--color-accent); }
.play-faq__q { font-family: var(--font-body); font-size: var(--fs-base); color: var(--color-heading); }
.play-faq__q:hover { color: var(--color-accent-text); }
.play-faq__chev { flex: none; color: var(--color-accent-text); transition: transform var(--dur-base) var(--ease-out); }
.play-faq__item[open] .play-faq__chev { transform: rotate(180deg); }
.play-faq__a { padding: 0 var(--space-5) var(--space-5); color: var(--color-text-muted); max-width: var(--prose); }

/* ---------- first hour ---------- */
.play-ponder {
  display: flex; gap: var(--space-5); align-items: center; margin-bottom: var(--space-6); padding: var(--space-5);
  border-radius: var(--radius-md); background: var(--color-bg); border: 1px solid var(--color-border);
}
.play-ponder p { color: var(--color-text-muted); margin-top: var(--space-1); }
.play-ponder__key {
  display: grid; place-items: center; flex: none; width: 64px; height: 64px;
  border-radius: var(--radius-sm); background: var(--c-slate-900); color: var(--c-brass);
  font-family: var(--font-heading); font-size: var(--fs-2xl); font-weight: var(--fw-black);
  box-shadow: inset 0 -4px 0 var(--c-slate-700);
}
.play-first { counter-reset: none; }
.play-first__num { font-family: var(--font-heading); font-weight: var(--fw-black); font-size: var(--fs-xl); color: var(--color-accent); line-height: 1; }
.play-first__links { list-style: none; display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-4); margin-top: auto; }
.play-first__link {
  display: inline-flex; align-items: center; min-height: var(--tap);
  color: var(--color-link); font-weight: var(--fw-semibold); text-decoration: none;
}
.play-first__arrow { margin-left: 0.3em; }
.play-first__link:hover { color: var(--color-link-hover); text-decoration: underline; }

/* ---------- Discord help ---------- */
.play-help-cta { display: flex; flex-wrap: wrap; justify-content: center; gap: var(--space-3); }
.play-help-ip { display: flex; justify-content: center; margin-top: var(--space-5); }

/* ---------- responsive ---------- */
@media (max-width: 1199px) {
  .play-steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 959px) {
  .play-hero__inner { grid-template-columns: minmax(0, 1fr); gap: var(--space-6); }
  .play-toc__list { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .play-grid--3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .play-server { grid-template-columns: 1fr; gap: var(--space-6); }
}
@media (max-width: 767px) {
  .play-grid--2, .play-grid--3, .play-steps { grid-template-columns: 1fr; }
  .play-hero__cta > *, .play-method__actions > .ui-btn { flex: 1 1 100%; white-space: normal; }
  .play-badges:empty { display: none; }
  .play-hero__ip { display: flex; width: 100%; }
  .play-tabs { display: flex; }
  .play-tab { flex: 1; }
  .play-step { flex-direction: row; align-items: flex-start; gap: var(--space-4); padding: var(--space-4); }
  .play-step__num { font-size: var(--fs-xl); min-width: 1.2em; }
  .play-ponder { align-items: flex-start; padding: var(--space-4); gap: var(--space-4); }
  .play-ponder__key { width: 52px; height: 52px; font-size: var(--fs-xl); }
  .play-details summary, .play-faq__q { padding-inline: var(--space-4); }
  .play-details__body, .play-faq__a { padding-inline: var(--space-4); }
  .mc-screen { padding: var(--space-5) var(--space-4); }
  .mc-addr { flex-direction: column; }
  .play-help-cta > * { flex: 1 1 100%; }
}
@media (max-width: 479px) {
  /* the large IP chip would cut the address at 390px: same size as the md chip there */
  .play-hero__ip { gap: var(--space-3); }
  .play-hero__ip :deep(.ui-ip__addr) { font-size: var(--fs-base); }
}
</style>
