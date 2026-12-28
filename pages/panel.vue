<template>
  <div class="adm">
    <!-- login -->
    <div v-if="state === 'login' || state === 'loading'" class="login-wrap">
      <form class="login card" @submit.prevent="doLogin">
        <img src="/favicon.png" alt="" class="login-logo">
        <h1>Administration</h1>
        <p class="muted">Create France</p>
        <input v-model="password" type="password" placeholder="Mot de passe" autocomplete="current-password" :disabled="state === 'loading'" autofocus>
        <input v-if="needCode" ref="codeInput" v-model="code" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7"
               placeholder="Code à 6 chiffres (application 2FA)" :disabled="state === 'loading'">
        <button class="btn primary" :disabled="state === 'loading' || !password || (needCode && code.replace(/\s/g, '').length !== 6)">{{ state === 'loading' ? '…' : 'Se connecter' }}</button>
        <p v-if="loginError" class="error" role="alert">{{ loginError }}</p>
      </form>
    </div>

    <template v-else>
      <header class="top">
        <div class="brand"><img src="/favicon.png" alt=""><span>Create France</span><small>Administration</small></div>
        <nav class="tabs" role="tablist">
          <button v-for="t in TABS" :key="t.id" role="tab" :aria-selected="tab === t.id" :class="{ on: tab === t.id }" @click="tab = t.id">
            {{ t.label }}<span v-if="t.id === 'subs' && data?.unlinked" class="pill warn">{{ data.unlinked }}</span>
          </button>
        </nav>
        <button class="btn ghost" @click="doLogout">Déconnexion</button>
      </header>

      <main class="body">
        <p v-if="loadError" class="banner bad">{{ loadError }}</p>

        <!-- ============ DASHBOARD ============ -->
        <section v-if="tab === 'dash'">
          <!-- dashboard (owner 2026-12-10, approved mockup): where I stand this month -> money over time -> who pays
               what -> what is coming (renewal calendar) -> what to do (to fix, server, recent activity) -->
          <div class="dash-head">
            <div>
              <h2>Tableau de bord</h2>
              <p class="muted small">{{ todayLong }}{{ data ? ' · données PayPal à jour ' + ago(data.generatedAt) : '' }}</p>
            </div>
            <button class="btn ghost small" :disabled="refreshing" @click="load(true)">{{ refreshing ? 'Actualisation…' : 'Actualiser depuis PayPal' }}</button>
          </div>

          <div v-if="data" class="alerts">
            <p v-if="twoFactor === false" class="banner warn">
              La double authentification n'est pas activée : avec le seul mot de passe, quelqu'un qui le devine voit tous les abonnés et leurs e-mails.
              <a href="#" @click.prevent="tab = 'settings'">L'activer (QR code)</a>
            </p>
            <p v-if="data.paypal.error" class="banner warn">
              Historique PayPal indisponible ({{ data.paypal.error.message }}) : seuls les paiements vus par le webhook sont comptés.
              <template v-if="data.paypal.error.status === 403">Activez <strong>Transaction search</strong> dans developer.paypal.com → Live → Default App → Features.</template>
            </p>
            <p v-if="ranksDown" class="banner warn">
              Le serveur Minecraft n'a pas contacté le site depuis {{ data.ranksLastPoll ? ago(data.ranksLastPoll) : 'le dernier redémarrage du site' }} : les livraisons attendent.
            </p>
          </div>
          <p v-if="!data" class="muted">Chargement…</p>

          <template v-if="data">
            <!-- 1. where I stand this month -->
            <div class="d-kpis">
              <div class="d-kpi lead">
                <span class="k-label">Perçu en {{ monthWord }}</span>
                <span class="k-value">{{ eur(data.thisMonth.net) }}</span>
                <span class="k-sub">net, après frais PayPal · {{ data.thisMonth.payments }} paiement(s)</span>
                <span class="k-sub" :class="sameDayDelta >= 0 ? 'd-up' : 'd-down'">{{ sameDayDelta >= 0 ? '▲ +' : '▼ −' }}{{ eur(Math.abs(sameDayDelta)) }} par rapport au {{ dayNum }} {{ prevMonthWord }}</span>
              </div>
              <div class="d-kpi">
                <span class="k-label">Ligne rouge ({{ eur(data.monthlyCost) }})</span>
                <span class="k-value">{{ Math.floor(goalPct) }} %</span>
                <div class="meter" role="meter" :aria-valuenow="Math.round(goalPct)" aria-valuemin="0" aria-valuemax="100" aria-label="Frais du serveur couverts ce mois-ci"><div class="fill" :style="{ width: Math.min(100, goalPct) + '%' }" /></div>
                <span class="k-sub">{{ goalPct >= 100 ? 'frais du serveur couverts ✓' : 'il manque ' + eur(data.monthlyCost - data.thisMonth.net) + ' ce mois-ci' }}</span>
                <span v-if="data.publicGoal" class="k-sub">objectif public : {{ Math.min(100, Math.floor(Math.max(0, data.thisMonth.net) / data.publicGoal * 100)) }} % de {{ eur(data.publicGoal) }}</span>
              </div>
              <div class="d-kpi">
                <span class="k-label">Projection fin {{ monthWord }}</span>
                <span class="k-value">≈ {{ eur(projection) }}</span>
                <span class="k-sub">si les {{ dueThisMonth.length }} renouvellement(s) prévus passent</span>
                <span class="k-sub" :class="projection >= data.monthlyCost ? 'd-up' : 'd-warn'">{{ data.monthlyCost ? Math.round(projection / data.monthlyCost * 100) : 0 }} % de la ligne rouge</span>
              </div>
              <div class="d-kpi">
                <span class="k-label">Abonnés actifs</span>
                <span class="k-value">{{ data.activeCount }}</span>
                <span class="k-sub">{{ eur(data.mrr) }} par mois attendus</span>
                <span class="k-sub"><span class="d-up">+{{ newThisMonth }} nouveau(x)</span> ce mois-ci<template v-if="data.unpaidCount"> · <span class="d-warn">{{ data.unpaidCount }} impayé(s)</span></template></span>
              </div>
            </div>

            <!-- 2. money over time -->
            <div class="d-row two">
              <section class="d-card">
                <div class="d-card-head">
                  <h3>Revenus par mois <span class="muted small">net, après frais</span></h3>
                  <div class="d-legend">
                    <span><i class="sw" style="background: #D4764E" />Abonnements</span>
                    <span><i class="sw" style="background: #9085e9" />Boutique</span>
                    <span><i class="sw dash" />Ligne rouge</span>
                    <select v-model.number="monthsShown" aria-label="Période" class="d-period"><option :value="6">6 mois</option><option :value="12">12 mois</option></select>
                  </div>
                </div>
                <div class="mchart" role="img" :aria-label="'Revenus nets par mois, ligne rouge ' + eur(data.monthlyCost)">
                  <div v-for="g in mGrid" :key="g" class="m-grid" :style="{ bottom: g / mMax * 100 + '%' }"><span>{{ g }} €</span></div>
                  <div v-if="data.monthlyCost" class="m-red" :style="{ bottom: Math.min(100, data.monthlyCost / mMax * 100) + '%' }"><span>Ligne rouge {{ eur(data.monthlyCost) }}</span></div>
                  <div class="m-bars">
                    <button v-for="m in shownMonths" :key="m.month" type="button" class="m-slot" :class="{ picked: detail?.month === m.month }"
                            :aria-label="monthName(m.month) + ' : ' + eur(m.net)"
                            @mouseenter="hoverMonth = m.month" @mouseleave="hoverMonth = null" @focus="hoverMonth = m.month" @blur="hoverMonth = null" @click="openMonth(m.month)">
                      <span class="m-stack" :class="{ est: m.estimated && m.estimated === m.payments }" :style="{ height: Math.max(0, m.net) / mMax * 100 + '%' }">
                        <span v-if="m.net > 0" class="m-val">{{ Math.round(m.net) }} €</span>
                        <span v-if="m.shopNet > 0" class="m-shop" :style="{ height: Math.min(100, m.shopNet / Math.max(m.net, 0.01) * 100) + '%' }" />
                        <span class="m-sub" />
                      </span>
                      <span class="m-label">{{ monthShort(m.month) }}</span>
                      <span v-if="hoverMonth === m.month" class="tip">
                        <strong>{{ monthName(m.month) }}</strong>
                        <span><i class="sw" style="background: #D4764E" />Abonnements {{ eur(m.net - m.shopNet) }}</span>
                        <span><i class="sw" style="background: #9085e9" />Boutique {{ eur(m.shopNet) }}</span>
                        <span class="muted">Total {{ eur(m.net) }} · {{ data.monthlyCost ? Math.round(m.net / data.monthlyCost * 100) : 0 }} % de la ligne rouge</span>
                        <span class="muted">{{ m.payments }} paiement(s) · clic : le détail</span>
                      </span>
                    </button>
                  </div>
                </div>
                <p class="muted small">Clique sur un mois pour voir chaque transaction PayPal, comptée ou non, et pourquoi.</p>
              </section>

              <section class="d-card">
                <div class="d-card-head">
                  <h3>{{ monthCap }}, jour par jour <span class="muted small">cumulé, net</span></h3>
                  <div class="d-legend">
                    <span><i class="sw line" />Perçu</span>
                    <span><i class="sw line dashed" />Prévu</span>
                    <span><i class="sw line grey" />{{ prevMonthCap }}</span>
                  </div>
                </div>
                <div class="dchart" role="img" :aria-label="'Cumul du mois : ' + eur(data.thisMonth.net) + ' au ' + dayNum + ', environ ' + eur(projection) + ' prévus à la fin du mois'">
                  <div v-for="g in dGrid" :key="g" class="m-grid" :style="{ bottom: g / dMax * 100 + '%' }"><span>{{ g }} €</span></div>
                  <svg class="d-svg" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">
                    <path :d="dPaths.prev" fill="none" stroke="#8C7E74" stroke-width="1.5" stroke-dasharray="2 5" vector-effect="non-scaling-stroke" />
                    <path :d="dPaths.area" fill="rgba(212,118,78,0.14)" />
                    <path :d="dPaths.actual" fill="none" stroke="#D4764E" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
                    <path :d="dPaths.forecast" fill="none" stroke="#D4764E" stroke-width="2" stroke-dasharray="6 5" vector-effect="non-scaling-stroke" />
                  </svg>
                  <span class="d-today" :style="{ left: dX(dayNum) + '%', bottom: dY(cumThis[dayNum - 1]) + '%' }" />
                  <div class="d-hits">
                    <span v-for="d in daysInMonth" :key="d" class="d-hit" @mouseenter="hoverDay = d" @mouseleave="hoverDay = 0" />
                  </div>
                  <template v-if="hoverDay">
                    <span class="d-cross" :style="{ left: dX(hoverDay) + '%' }" />
                    <span class="tip d-tip" :style="{ left: Math.min(70, Math.max(18, dX(hoverDay))) + '%' }">
                      <strong>{{ hoverDay }} {{ monthWord }}{{ hoverDay === dayNum ? " (aujourd'hui)" : hoverDay > dayNum ? ' (prévu)' : '' }}</strong>
                      <span>{{ hoverDay > dayNum ? 'Cumul prévu' : 'Cumul perçu' }} : {{ eur(hoverDay > dayNum ? cumForecast[hoverDay - 1] : cumThis[hoverDay - 1]) }}</span>
                      <span class="muted">{{ hoverDay > dayNum ? (dueByDay[hoverDay] ? 'Renouvellements : ' + eur(dueByDay[hoverDay]) : 'Aucun renouvellement') : (data.days.this[hoverDay - 1] ? 'Reçu ce jour : ' + eur(data.days.this[hoverDay - 1]) : 'Rien reçu ce jour') }}</span>
                      <span class="muted">{{ prevMonthCap }} au {{ hoverDay }} : {{ eur(cumPrev[hoverDay - 1]) }}</span>
                    </span>
                  </template>
                  <div class="d-ticks"><span v-for="d in dTicks" :key="d" :style="{ left: dX(d) + '%' }">{{ d }}</span></div>
                </div>
              </section>
            </div>

            <!-- detail of a month (click on a bar) -->
            <div v-if="detail" class="card month-detail">
              <div class="head-row">
                <h3>Détail de {{ monthName(detail.month) }}</h3>
                <button class="btn ghost small" @click="detail = null">Fermer</button>
              </div>
              <p v-if="!detail.historyOk" class="banner warn">Historique PayPal indisponible : seuls les paiements vus par le webhook apparaissent.</p>
              <div class="table-wrap">
                <table>
                  <thead><tr><th>Date</th><th>Joueur / payeur</th><th>Grade</th><th>Type</th><th>Brut</th><th>Frais</th><th>Compté</th></tr></thead>
                  <tbody>
                    <tr v-for="r in detail.rows" :key="r.id" :class="{ ignored: !r.counted }">
                      <td>{{ dateTime(r.time) }}</td>
                      <td><strong v-if="r.pseudo">{{ r.pseudo }}</strong><span v-else class="muted">{{ r.payer || '—' }}</span>
                        <div class="id">{{ r.sub || r.id }}</div></td>
                      <td>{{ r.tier || '—' }}</td>
                      <td class="small">{{ EVENT[r.event] || r.event }}<span v-if="r.source === 'webhook'" class="muted"> (webhook)</span></td>
                      <td class="num">{{ r.gross.toFixed(2) }} {{ r.currency }}</td>
                      <td class="num">{{ r.fee.toFixed(2) }}</td>
                      <td><span class="status" :data-status="r.counted ? 'ACTIVE' : 'CANCELLED'">{{ r.counted ? 'Oui' : 'Non' }}</span>
                        <div v-if="r.reason" class="small muted">{{ r.reason }}</div></td>
                    </tr>
                    <tr v-if="!detail.rows.length"><td colspan="7" class="muted">Aucune transaction PayPal ce mois-là.</td></tr>
                  </tbody>
                  <tfoot v-if="detail.rows.length">
                    <tr><td colspan="4">Total compté ({{ detail.rows.filter((r: any) => r.counted).length }} transaction(s))</td>
                      <td class="num">{{ sum(detail.rows.filter((r: any) => r.counted), 'gross') }}</td><td class="num">{{ sum(detail.rows.filter((r: any) => r.counted), 'fee') }}</td><td /></tr>
                    <tr class="muted"><td colspan="4">Ignoré ({{ detail.rows.filter((r: any) => !r.counted).length }} transaction(s))</td>
                      <td class="num">{{ sum(detail.rows.filter((r: any) => !r.counted), 'gross') }}</td><td class="num">{{ sum(detail.rows.filter((r: any) => !r.counted), 'fee') }}</td><td /></tr>
                  </tfoot>
                </table>
              </div>
              <template v-if="detail.notPaid.length">
                <h3 class="np-title">Abonnés actifs sans paiement compté ce mois-là ({{ detail.notPaid.length }})</h3>
                <ul class="plain small">
                  <li v-for="n in detail.notPaid" :key="n.sub"><strong>{{ n.pseudo || n.payer || n.sub }}</strong> — {{ n.tier }} · abonné depuis {{ date(n.since) }} · dernier paiement {{ date(n.lastPayment) }}</li>
                </ul>
              </template>
            </div>

            <!-- 3. who pays what -->
            <div class="d-row three">
              <section class="d-card">
                <h3>Par grade <span class="muted small">par mois, abonnés actifs</span></h3>
                <div v-for="t in tierRows" :key="t.tier" class="hbar">
                  <div class="hbar-top"><strong>{{ t.name }}</strong><span class="muted">{{ t.count }} abonné(s) · <span class="strong">{{ eur(t.money) }}</span></span></div>
                  <div class="hbar-track"><div class="hbar-fill" :style="{ width: t.pct + '%' }" /></div>
                </div>
                <p v-if="tierRows.length && tierRows[0].money" class="muted small">{{ tierRows[0].name }} fait {{ tierRows[0].moneyShare }} % du revenu avec {{ tierRows[0].countShare }} % des abonnés.</p>
              </section>

              <section class="d-card">
                <h3>Paiements d'abonnement <span class="muted small">par mois</span></h3>
                <div class="cchart">
                  <div v-for="m in subCounts" :key="m.month" class="c-slot" :title="monthName(m.month) + ' : ' + m.n + ' paiement(s)'">
                    <span class="c-bar" :style="{ height: m.n / subCountMax * 100 + '%' }"><span class="c-val">{{ m.n || '' }}</span></span>
                    <span class="c-label">{{ monthShort(m.month) }}</span>
                  </div>
                </div>
              </section>

              <section class="d-card">
                <h3>Boutique en {{ monthWord }} <span class="muted small">hors grades</span></h3>
                <div v-for="k in shopRows" :key="k.name" class="hbar">
                  <div class="hbar-top"><strong>{{ k.name }}</strong><span class="muted">{{ k.count }} · <span class="strong">{{ eur(k.net) }}</span></span></div>
                  <div class="hbar-track"><div class="hbar-fill shop" :style="{ width: k.pct + '%' }" /></div>
                </div>
                <p class="muted small d-sep">{{ lastPurchase }}</p>
                <details v-if="data.shop.purchases.length" class="d-more">
                  <summary>Voir les {{ data.shop.purchases.length }} achat(s) et leur livraison</summary>
                  <div v-for="b in data.shop.purchases" :key="b.id" class="pay-line">
                    <span>{{ dateTime(b.time) }} · <strong>{{ b.pseudo || '—' }}</strong> · {{ b.label }}</span>
                    <span :class="b.delivery === 'failed' ? 'error' : b.delivery === 'pending' ? 'd-warn' : 'muted'">{{ b.delivery === 'done' ? 'livré' : b.delivery === 'failed' ? 'échec' : b.delivery === 'pending' ? 'en attente' : '—' }}</span>
                  </div>
                </details>
              </section>
            </div>

            <!-- 4. what is coming, what to do -->
            <div class="d-row cal">
              <section class="d-card">
                <div class="d-card-head">
                  <h3>Calendrier des renouvellements <span class="muted small">{{ monthWord }} {{ now0.getFullYear() }}</span></h3>
                  <div class="d-legend">
                    <span><i class="sw" style="background: rgba(143,174,139,0.45)" />Payé</span>
                    <span><i class="sw" style="background: rgba(212,118,78,0.6)" />Prévu</span>
                    <span><i class="sw ring" />Échec</span>
                  </div>
                </div>
                <div class="cal-grid">
                  <span v-for="w in WEEKDAYS" :key="w" class="cal-wd">{{ w }}</span>
                  <span v-for="n in calOffset" :key="'e' + n" />
                  <button v-for="c in calDays" :key="c.day" type="button" class="cal-day" :class="[c.state, { today: c.day === dayNum, sel: c.day === calDay }]"
                          :style="c.bg ? { background: c.bg } : {}" :aria-label="c.aria" @click="calDay = c.day">
                    <span class="cd-n">{{ c.day }}</span><span class="cd-a">{{ c.total ? Math.round(c.total) + ' €' : '' }}</span>
                  </button>
                </div>
                <div class="cal-detail">
                  <strong>{{ calDay }} {{ monthWord }}{{ calDay === dayNum ? " (aujourd'hui)" : '' }} · {{ calItems.length ? calItems.length + ' renouvellement(s)' : 'aucun renouvellement' }}</strong>
                  <button v-for="i in calItems" :key="i.key" type="button" class="pay-line link" @click="openSub(i.sub)">
                    <span>{{ i.who }} <span class="muted">· {{ i.tier }}</span></span>
                    <span class="strong" :class="i.state === 'ok' ? 'okText' : i.state === 'fail' ? 'd-warn' : ''">{{ eur(i.amount) }}{{ i.state === 'ok' ? ' ✓' : i.state === 'fail' ? ' · échec' : ' · prévu' }}</span>
                  </button>
                </div>
              </section>

              <div class="d-side">
                <section class="d-card todo" :class="{ calm: !todoTotal }">
                  <div class="d-card-head"><h3>À traiter · {{ todoTotal }}</h3><a href="#" @click.prevent="tab = 'subs'; filter = 'todo'">Ouvrir dans Abonnés →</a></div>
                  <span class="todo-line"><span>Abonnés sans pseudo lié</span><strong>{{ subStats.unlinked }}</strong></span>
                  <span class="todo-line"><span>Paiements en échec (PayPal réessaie)</span><strong>{{ subStats.unpaid }}</strong></span>
                  <span v-if="subStats.issues" class="todo-line"><span>Montées de grade à vérifier</span><strong>{{ subStats.issues }}</strong></span>
                  <span class="todo-line" :class="{ off: !failedDeliveries }"><span>Livraisons en jeu en échec ce mois-ci</span><strong>{{ failedDeliveries }}</strong></span>
                  <span class="todo-line" :class="{ off: !owed.length }"><span>Paiements sans toutes leurs bombes</span><strong>{{ owed.length }}</strong></span>
                  <span class="muted small">Un même abonné peut être sur plusieurs lignes.</span>
                </section>

                <!-- grade payments whose bombs did not reach the game (server/utils/paymentCheck.ts) -->
                <section v-if="owed.length || owedMsg || data.paymentCheck.missed" class="d-card todo">
                  <h3>Bombes non livrées · {{ owed.length }}</h3>
                  <p v-if="data.paymentCheck.missed" class="small d-warn owed-text">PayPal ne prévient plus le site : {{ data.paymentCheck.missed }} paiement(s) retrouvé(s) par la vérification automatique depuis le {{ data.paymentCheck.lastWebhookPayment ? dateTime(data.paymentCheck.lastWebhookPayment) : '—' }}. Le webhook PayPal est à réparer.</p>
                  <div v-for="o in owed" :key="o.sale" class="owed">
                    <button type="button" class="owed-who" @click="openSub(o.sub)"><strong>{{ o.pseudo || o.payer || o.sub }}</strong> <span class="muted">· {{ o.tier }} payé le {{ dateTime(o.time) }}</span></button>
                    <span class="small">Il manque : {{ o.missing.join(', ') }}</span>
                    <span v-if="o.failed" class="small error">Échec en jeu : {{ o.failed }}</span>
                    <span v-if="!o.active" class="small d-warn">Abonnement arrêté : vérifie qu'il n'a pas été remboursé</span>
                    <div class="owed-acts">
                      <button v-if="o.pseudo" type="button" class="btn small primary" :disabled="!!settling" @click="settle(o, 'send')">Envoyer</button>
                      <span v-else class="small d-warn">Pseudo à lier d'abord</span>
                      <button type="button" class="btn small" :disabled="!!settling" @click="settle(o, 'given')">Déjà donné</button>
                    </div>
                  </div>
                  <p v-if="owed.length" class="muted small owed-text">Avant d'envoyer, vérifie que le staff ne les a pas déjà données en jeu.</p>
                  <p v-if="owedMsg" class="banner" :class="owedMsg.ok ? 'ok' : 'bad'">{{ owedMsg.text }}</p>
                </section>

                <section class="d-card">
                  <h3>Serveur Minecraft</h3>
                  <div class="srv">
                    <span><span class="srv-v"><i class="sdot" :data-s="ranksDown ? 'warn' : 'ok'" />{{ ranksDown ? 'Pas de contact' : 'Relié' }}</span>{{ data.ranksLastPoll ? 'contact ' + ago(data.ranksLastPoll) : 'aucun contact' }}</span>
                    <span><span class="srv-v">{{ data.pendingCommands }}</span>livraison(s) en attente</span>
                    <span><span class="srv-v">{{ players ? players.players + ' / ' + players.max : '—' }}</span>joueurs en ligne</span>
                  </div>
                </section>

                <section class="d-card">
                  <h3>Activité récente</h3>
                  <p v-if="!feed.length" class="muted small">Rien pour l'instant.</p>
                  <div v-for="f in feed" :key="f.key" class="feed-line">
                    <i class="fdot" :style="{ background: f.color }" aria-hidden="true" />
                    <span class="feed-text">{{ f.text }}</span>
                    <span class="feed-when">{{ f.when }}</span>
                  </div>
                </section>
              </div>
            </div>
          </template>
        </section>

        <!-- ============ SUBSCRIBERS ============ -->
        <section v-if="tab === 'subs'">
          <!-- subscribers (owner 2026-12-10): a clean list without buttons, one view at a time, the actions in the card
               of the selected subscriber (right side; full screen on phones) -->
          <div class="subs-head">
            <div>
              <h2>Abonnés</h2>
              <p v-if="data" class="muted small">{{ subStats.live }} abonnement(s) en cours · {{ eur(data.mrr) }} attendus par mois</p>
            </div>
            <label class="subs-search">
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              <input v-model="search" type="search" placeholder="Rechercher un pseudo, un nom, un e-mail, un I-…" aria-label="Rechercher un abonné">
            </label>
          </div>
          <p v-if="!data" class="muted">Chargement…</p>
          <template v-else>
            <div class="subs-kpis">
              <div class="kpi"><span class="k-label">En cours</span><span class="k-value">{{ subStats.live }}</span>
                <span class="k-sub">{{ data.byTier.Patron || 0 }} Patron · {{ data.byTier.Bienfaiteur || 0 }} Bienfaiteur · {{ data.byTier.Mecene || 0 }} Mécène</span></div>
              <div class="kpi"><span class="k-label">Renouvellements restants en {{ monthWord }}</span><span class="k-value">{{ subStats.toRenew }} · {{ eur(subStats.toRenewSum) }}</span>
                <span class="k-sub">{{ subStats.soon ? `dont ${subStats.soon} d'ici 2 jours` : 'aucun d\'ici 2 jours' }}</span></div>
              <div class="kpi"><span class="k-label">Déjà payé ce mois-ci</span><span class="k-value">{{ subStats.paid }} · {{ eur(subStats.paidSum) }}</span>
                <span class="k-sub">{{ subStats.upgrades ? `dont ${subStats.upgrades} montée(s) de grade` : 'abonnements renouvelés ce mois' }}</span></div>
              <button type="button" class="kpi warn" :class="{ zero: !subStats.todo }" @click="filter = 'todo'">
                <span class="k-label">À traiter</span><span class="k-value">{{ subStats.todo }}</span>
                <span class="k-sub">{{ subStats.unpaid }} impayé(s) · {{ subStats.unlinked }} sans pseudo{{ subStats.issues ? ` · ${subStats.issues} montée(s) à vérifier` : '' }}</span>
              </button>
            </div>

            <div class="subs-bar">
              <div class="subs-views" role="tablist" aria-label="Vues">
                <button v-for="v in subViews" :key="v.id" type="button" role="tab" :aria-selected="filter === v.id" :class="{ on: filter === v.id, warn: v.id === 'todo' && v.n }" @click="filter = v.id">
                  {{ v.label }} <span class="count">{{ v.n }}</span>
                </button>
              </div>
              <label class="subs-sort">Trier par
                <select v-model="subSort">
                  <option value="renew">Prochain paiement</option>
                  <option value="grade">Grade</option>
                  <option value="since">Ancienneté</option>
                  <option value="total">Total versé</option>
                  <option value="name">Pseudo</option>
                </select>
              </label>
            </div>

            <div class="subs-layout" :class="{ open: !!selSub }">
              <div class="subs-table" role="table" aria-label="Abonnés">
                <div class="srow shead" role="row">
                  <span role="columnheader">Joueur</span><span role="columnheader">Grade</span><span role="columnheader">Statut</span>
                  <span role="columnheader">Prochain paiement</span><span role="columnheader">Versé</span><span />
                </div>
                <button v-for="s in shownSubs" :key="s.id" type="button" role="row" class="srow" :class="{ sel: selId === s.id, ended: !isLive(s) }" @click="selId = s.id">
                  <span class="who">
                    <img v-if="s.pseudo" :src="`https://mc-heads.net/avatar/${s.pseudo}/32`" alt="" width="32" height="32" class="head" loading="lazy">
                    <span v-else class="head none" aria-hidden="true">?</span>
                    <span class="who-text"><span class="name" :class="{ missing: !s.pseudo }">{{ s.pseudo || 'Pseudo à lier' }}</span><span class="sub">{{ s.payerName || '—' }}</span></span>
                  </span>
                  <span class="cell"><span class="line"><i class="tdot" :data-tier="s.tier" aria-hidden="true" />{{ tierLabel(s.tier) }}</span><span class="sub">{{ eur(s.price) }} / mois</span></span>
                  <span class="cell"><span class="line"><i class="sdot" :data-s="subState(s).key" aria-hidden="true" /><span :class="`st-${subState(s).key}`">{{ subState(s).label }}</span></span>
                    <span v-if="s.upgradedFrom" class="sub up-note">↑ montée depuis {{ tierLabel(s.upgradedFrom) }}</span></span>
                  <span class="cell"><span class="line strong">{{ isLive(s) ? (s.nextBilling ? date(s.nextBilling) : '—') : date(s.lastPayment) }}</span>
                    <span class="sub" :class="renewClass(s)">{{ renewLabel(s) }}</span></span>
                  <span class="cell"><span class="line strong">{{ eur(s.total) }}</span><span class="sub">{{ s.months }} mois</span></span>
                  <svg class="chev" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6" /></svg>
                </button>
                <p v-if="!shownSubs.length" class="muted empty">Aucun abonné ne correspond.</p>
              </div>

              <!-- card of the selected subscriber: everything you can do with him -->
              <aside v-if="selSub" class="sub-card" aria-label="Fiche de l'abonné">
                <div class="sc-head">
                  <img v-if="selSub.pseudo" :src="`https://mc-heads.net/avatar/${selSub.pseudo}/52`" alt="" width="52" height="52" class="head big">
                  <span v-else class="head big none" aria-hidden="true">?</span>
                  <div class="sc-title">
                    <span class="name" :class="{ missing: !selSub.pseudo }">{{ selSub.pseudo || 'Pseudo à lier' }}</span>
                    <span class="sub"><i class="tdot" :data-tier="selSub.tier" aria-hidden="true" />{{ tierLabel(selSub.tier) }} · {{ eur(selSub.price) }} / mois</span>
                  </div>
                  <button type="button" class="icon-btn" aria-label="Fermer la fiche" @click="selId = ''">
                    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
                  </button>
                </div>

                <form v-if="!selSub.pseudo && isLive(selSub)" class="sc-alert" @submit.prevent="linkSub(selSub.id)">
                  <span>Aucun pseudo lié : le grade n'est pas renouvelé en jeu.</span>
                  <span class="sc-link">
                    <input v-model="linkInput[selSub.id]" placeholder="Pseudo Minecraft" maxlength="16" spellcheck="false" aria-label="Pseudo Minecraft à lier">
                    <button class="btn small primary" :disabled="linking === selSub.id || !(linkInput[selSub.id] || '').trim()">Lier</button>
                  </span>
                </form>
                <p v-if="selSub.unpaid && isLive(selSub)" class="sc-alert">Paiement en échec : PayPal réessaie, le grade reste en jeu quelques jours.</p>
                <p v-if="selSub.upgradeIssue" class="sc-alert">Montée de grade à vérifier : {{ selSub.upgradeIssue === 'payer' ? 'payée par un autre compte PayPal' : selSub.upgradeIssue === 'cancel' ? "l'ancien abonnement n'a pas pu être résilié" : selSub.upgradeIssue }}.</p>
                <p v-if="linkMsg && linkMsgSub === selSub.id" class="banner" :class="linkMsg.ok ? 'ok' : 'bad'">{{ linkMsg.text }}</p>

                <section>
                  <h3>Abonnement</h3>
                  <dl>
                    <dt>Statut</dt><dd><i class="sdot" :data-s="subState(selSub).key" aria-hidden="true" />{{ subState(selSub).label }}</dd>
                    <dt>{{ isLive(selSub) ? 'Prochain paiement' : 'Dernier paiement' }}</dt>
                    <dd>{{ isLive(selSub) ? date(selSub.nextBilling) : date(selSub.lastPayment) }} <span class="muted">{{ renewLabel(selSub) }}</span></dd>
                    <dt>Abonné depuis</dt><dd>{{ date(selSub.since) }}</dd>
                    <dt>Mois payés</dt><dd>{{ selSub.months }}</dd>
                    <dt>Total versé</dt><dd class="strong">{{ eur(selSub.total) }}</dd>
                  </dl>
                  <p v-if="selSub.upgradedFrom" class="small up-note">↑ Montée de grade depuis {{ tierLabel(selSub.upgradedFrom) }} : la différence a été payée, l'ancien abonnement est résilié.</p>
                  <p v-if="selSub.upgradedTo" class="small muted">Remplacé par {{ selSub.upgradedTo }} (montée de grade).</p>
                </section>

                <section>
                  <h3>Compte PayPal</h3>
                  <dl>
                    <dt>Payeur</dt><dd>{{ selSub.payerName || '—' }}</dd>
                    <dt>E-mail</dt><dd class="wrap">{{ selSub.payerEmail || '—' }}</dd>
                    <dt>Abonnement</dt><dd class="idline"><code>{{ selSub.id }}</code>
                      <button type="button" class="icon-btn sm" :aria-label="copied === selSub.id ? 'Copié' : 'Copier l\'identifiant'" @click="copyId(selSub.id)">
                        <svg v-if="copied !== selSub.id" aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h8" /></svg>
                        <svg v-else aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M20 6 9 17l-5-5" /></svg>
                      </button></dd>
                  </dl>
                </section>

                <section>
                  <h3>Derniers paiements</h3>
                  <p v-if="!selSub.payments?.length" class="muted small">Aucun paiement connu.</p>
                  <div v-for="p in selSub.payments" :key="p.time + p.gross" class="pay-line">
                    <span>{{ date(p.time) }} <span class="muted">· {{ p.refund ? 'remboursement' : p.estimated ? 'reconstitué' : 'paiement' }}</span></span>
                    <span class="strong">{{ eur(p.gross) }}</span>
                  </div>
                </section>

                <div class="sc-actions">
                  <button v-if="selSub.pseudo" type="button" class="btn ghost" @click="giveTo(selSub.pseudo)">Offrir des Super clefs ou des bombes</button>
                  <a class="btn ghost" href="https://www.paypal.com/billing/subscriptions" target="_blank" rel="noopener">Ouvrir les abonnements PayPal ↗</a>
                </div>
              </aside>
            </div>
          </template>
          <p v-if="linkMsg && !linkMsgSub" class="banner" :class="linkMsg.ok ? 'ok' : 'bad'">{{ linkMsg.text }}</p>
          <form class="card import" @submit.prevent="importSubs">
            <h3>Ajouter des abonnés par leur identifiant PayPal</h3>
            <p class="muted small">Sur paypal.com → Gérer les abonnements → Abonnements, copiez les identifiants <code>I-…</code> (un ou plusieurs, n'importe quel
              format : le texte copié de la page convient). Le panneau lit leurs détails chez PayPal : payeur, début, mois payés, échéance.</p>
            <textarea v-model="importText" rows="3" placeholder="I-ABC123DEF456 I-…" spellcheck="false" />
            <button class="btn primary" :disabled="importing || !/I-[A-Za-z0-9]{6,}/.test(importText)">{{ importing ? 'Lecture chez PayPal…' : 'Ajouter' }}</button>
          </form>
          <p class="muted small">« Lier » relie un abonnement à un pseudo Minecraft : si l'abonnement est actif, le grade part aussitôt vers le serveur (même joueur hors ligne).</p>
        </section>

        <!-- ============ SERVER / GRADES ============ -->
        <section v-if="tab === 'server'">
          <div class="head-row"><h2>Grades envoyés au serveur</h2></div>
          <div v-if="data" class="tiles small-tiles">
            <div class="tile"><span class="label">Dernier contact du serveur</span><span class="value sm">{{ data.ranksLastPoll ? ago(data.ranksLastPoll) : 'aucun depuis le redémarrage du site' }}</span></div>
            <div class="tile"><span class="label">Grades en attente</span><span class="value sm">{{ data.pendingCommands }}</span><span class="sub">récupérés toutes les 90 s</span></div>
          </div>
          <!-- send Super clefs / bombs without a payment (delivery test, goodwill gesture): server/api/admin/give.post.ts -->
          <form class="card give-form" @submit.prevent="give">
            <h3>Offrir au serveur</h3>
            <p class="muted small">Envoie des Super clefs ou des bombes à un joueur, sans paiement (test de livraison, geste commercial). Livré en jeu d'ici 90 s, même hors ligne. Prévenu sur Discord.</p>
            <div class="give-row">
              <input v-model.trim="giveForm.pseudo" placeholder="Pseudo" maxlength="16" spellcheck="false" aria-label="Pseudo du joueur" required>
              <select v-model="giveForm.kind" aria-label="Quoi">
                <option value="superkey">Super clefs</option>
                <option value="bomb">Bombes</option>
              </select>
              <select v-if="giveForm.kind === 'bomb'" v-model="giveForm.power" aria-label="Puissance">
                <option value="petite">Petite</option>
                <option value="moyenne">Moyenne</option>
                <option value="grosse">Grosse</option>
              </select>
              <input v-model.number="giveForm.count" type="number" min="1" max="64" aria-label="Quantité" class="give-count">
              <button class="btn small primary" :disabled="giving">{{ giving ? 'Envoi…' : 'Envoyer' }}</button>
            </div>
            <p v-if="giveMsg" class="banner" :class="giveMsg.ok ? 'ok' : 'bad'">{{ giveMsg.text }}</p>
          </form>
          <div v-if="data" class="table-wrap card">
            <table>
              <thead><tr><th>Date</th><th>Joueur</th><th>Action</th><th>Origine</th><th>Résultat</th></tr></thead>
              <tbody>
                <tr v-for="c in data.commands" :key="c.id">
                  <td>{{ dateTime(c.createdAt) }}</td>
                  <td><strong>{{ c.pseudo }}</strong></td>
                  <td>{{ c.action === 'set' ? `${c.tier} pour ${c.days} j` + (c.months ? ` · ${c.months} mois cumulés` : '')
                    : c.action === 'gift' ? `offre Mécène 1 mois à ${c.friend || '(choix en jeu)'}`
                    : c.action === 'bomb' ? `${c.days || 1} bombe(s) ${c.tier || 'grosse'} à lancer`
                    : c.action === 'superkey' ? `${c.days || 1} Super clef(s)` : 'retrait du grade' }}</td>
                  <td class="small muted">{{ REASON[c.reason] || c.reason }}</td>
                  <td>
                    <span v-if="!c.doneAt" class="status" data-status="PENDING">En attente</span>
                    <span v-else class="status" :data-status="c.ok ? 'ACTIVE' : 'CANCELLED'">{{ c.ok ? 'Appliqué' : 'Échec' }}</span>
                    <div v-if="c.message" class="small muted">{{ c.message }}</div>
                  </td>
                </tr>
                <tr v-if="!data.commands.length"><td colspan="5" class="muted">Aucun grade envoyé pour l'instant.</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <!-- ============ MODPACK & LAUNCHER ============ -->
        <section v-if="tab === 'modpack'">
          <div class="head-row"><h2>Modpack &amp; launcher</h2></div>
          <p v-if="!launcher" class="muted">Chargement…</p>
          <div v-else class="tiles">
            <div class="tile">
              <span class="label">Modpack en ligne</span>
              <template v-if="launcher.modpack">
                <span class="value sm">Publié {{ dateTime(launcher.modpack.publishedAt) }}</span>
                <span class="sub">Minecraft {{ launcher.modpack.minecraft }} · {{ launcher.modpack.loader }} {{ launcher.modpack.loaderVersion }}</span>
                <span class="sub">{{ launcher.modpack.mods }} mods ({{ launcher.modpack.fromCurseForge }} depuis CurseForge) · {{ launcher.modpack.configs }} configs · {{ launcher.modpack.sizeMb }} Mo</span>
              </template>
              <span v-else class="sub">Manifest illisible</span>
            </div>
            <div class="tile">
              <span class="label">Launcher Create France</span>
              <template v-if="launcher.launcher">
                <span class="value sm">Windows {{ launcher.launcher.version }}</span>
                <span class="sub">sortie le {{ date(launcher.launcher.releasedAt) }}</span>
              </template>
              <span v-else class="sub">latest.yml illisible</span>
              <span v-if="launcher.launcherLinux" class="sub">Linux {{ launcher.launcherLinux.version }} · sortie le {{ date(launcher.launcherLinux.releasedAt) }}</span>
            </div>
          </div>
          <div v-if="launcher" class="card actions">
            <a class="btn ghost" :href="launcher.links.pterodactyl" target="_blank" rel="noopener">Panel du serveur (Pterodactyl) ↗</a>
            <a class="btn ghost" :href="launcher.links.launcherDownload" target="_blank" rel="noopener">Télécharger le launcher ↗</a>
            <p class="muted small">Modpack et launcher se gèrent ci-dessous, avec la connexion de ce panneau (mot de passe + 2FA). Rien ne change pour les joueurs avant « Publier ».</p>
          </div>
          <iframe ref="modpackFrame" src="/admin/" title="Gestion du modpack et du launcher" class="modpack-frame" scrolling="no" @load="fitFrame" />
        </section>

        <!-- ============ SETTINGS ============ -->
        <section v-if="tab === 'settings'">
          <div class="head-row"><h2>Réglages</h2></div>

          <h3 class="group-title">Objectifs et offres</h3>
          <div class="settings-grid">
            <form class="card set-card" @submit.prevent="saveCost">
              <header class="set-head">
                <h3>Ligne rouge et objectif public</h3>
              </header>
              <p class="muted small">La ligne rouge (interne) est ce que les abonnements doivent couvrir chaque mois. L'objectif public est la jauge
                affichée aux joueurs sur le site.</p>
              <div class="fields two">
                <label class="field">
                  <span class="field-label">Frais réels du serveur</span>
                  <span class="suffixed"><input v-model.number="costInput" type="number" min="0" step="0.01"><span>€ / mois</span></span>
                  <span class="field-hint">Tableau de bord et graphique</span>
                </label>
                <label class="field">
                  <span class="field-label">Objectif public du site</span>
                  <span class="suffixed"><input v-model.number="goalInput" type="number" min="0" step="1"><span>€ / mois</span></span>
                  <span class="field-hint">Jauge de l'accueil et des grades</span>
                </label>
              </div>
              <footer class="set-foot">
                <p v-if="costMsg" :class="costMsg.ok ? 'okText' : 'error'">{{ costMsg.text }}</p>
                <button class="btn primary" :disabled="!(costInput >= 0) || !(goalInput >= 0)">Enregistrer</button>
              </footer>
            </form>

            <form class="card set-card" @submit.prevent="savePromo">
              <header class="set-head">
                <h3>Offre de Noël</h3>
                <span class="status" :data-status="promoForm.enabled ? 'ACTIVE' : 'PENDING'">{{ promoForm.enabled ? 'Activée' : 'Désactivée' }}</span>
              </header>
              <p class="muted small">Chaque paiement Patron (nouvel abonnement ou renouvellement) entre ces dates offre 1 mois de Mécène à un ami :
                celui indiqué sur le site, sinon l'acheteur le choisit en jeu avec /rank parrain.</p>
              <label class="switch">
                <input v-model="promoForm.enabled" type="checkbox">
                <span class="knob" aria-hidden="true" />
                <span>Offre active (le champ « ami » apparaît sur la carte Patron)</span>
              </label>
              <div class="fields two">
                <label class="field"><span class="field-label">Début</span><input v-model="promoForm.start" type="date"></label>
                <label class="field"><span class="field-label">Fin (incluse)</span><input v-model="promoForm.end" type="date"></label>
              </div>
              <footer class="set-foot">
                <p v-if="promoMsg" :class="promoMsg.ok ? 'okText' : 'error'">{{ promoMsg.text }}</p>
                <button class="btn primary">Enregistrer l'offre</button>
              </footer>
            </form>
          </div>

          <h3 class="group-title">Sécurité</h3>
          <div class="settings-grid">
            <div class="card set-card">
              <header class="set-head">
                <h3>Double authentification (2FA)</h3>
                <span class="status" :data-status="twoFactor ? 'ACTIVE' : 'PENDING'">{{ twoFactor ? 'Activée' : 'Désactivée' }}</span>
              </header>
              <template v-if="!twoFactor">
                <p class="muted small">La connexion demandera le mot de passe <strong>et</strong> le code à 6 chiffres de votre application
                  (Google Authenticator, Microsoft Authenticator, Authy…).</p>
                <footer v-if="!totp" class="set-foot">
                  <button class="btn primary" @click="startTotp">Activer : afficher le QR code</button>
                </footer>
                <div v-else class="totp-setup">
                  <img :src="totp.qr" alt="QR code à scanner avec l'application d'authentification" class="qr">
                  <div class="totp-steps">
                    <p class="small"><strong>1.</strong> Dans l'application, ajoutez un compte et scannez le QR code.</p>
                    <p class="muted small">Impossible de scanner ? Clé à saisir : <code class="key">{{ totp.secret }}</code></p>
                    <p class="small"><strong>2.</strong> Entrez le code affiché :</p>
                    <form class="row" @submit.prevent="enableTotp">
                      <input v-model="totpCode" class="code-input" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="123456">
                      <button class="btn primary" :disabled="totpCode.replace(/\s/g, '').length !== 6">Activer</button>
                    </form>
                  </div>
                </div>
              </template>
              <form v-else @submit.prevent="disableTotp">
                <p class="muted small">Pour changer de téléphone : désactivez avec le mot de passe et le code actuel, puis réactivez.
                  Téléphone perdu : sur le VPS, retirer « totp » de <code>.data/admin.json</code> puis redémarrer le site.</p>
                <div class="fields two">
                  <label class="field"><span class="field-label">Mot de passe</span><input v-model="off.password" type="password" autocomplete="current-password"></label>
                  <label class="field"><span class="field-label">Code 2FA actuel</span><input v-model="off.code" class="code-input" inputmode="numeric" autocomplete="one-time-code" maxlength="7"></label>
                </div>
                <footer class="set-foot">
                  <button class="btn ghost" :disabled="!off.password || off.code.replace(/\s/g, '').length !== 6">Désactiver la 2FA</button>
                </footer>
              </form>
              <p v-if="totpMsg" :class="totpMsg.ok ? 'okText' : 'error'">{{ totpMsg.text }}</p>
            </div>

            <form class="card set-card" @submit.prevent="changePw">
              <header class="set-head"><h3>Mot de passe du panneau</h3></header>
              <div class="fields">
                <label class="field"><span class="field-label">Mot de passe actuel</span><input v-model="pw.current" type="password" autocomplete="current-password"></label>
              </div>
              <div class="fields two">
                <label class="field"><span class="field-label">Nouveau (10 caractères min.)</span><input v-model="pw.next" type="password" autocomplete="new-password"></label>
                <label class="field"><span class="field-label">Confirmation</span><input v-model="pw.again" type="password" autocomplete="new-password"></label>
              </div>
              <p v-if="pw.again && pw.next !== pw.again" class="error">Les deux nouveaux mots de passe sont différents.</p>
              <footer class="set-foot">
                <p class="muted small">Les autres navigateurs connectés seront déconnectés.</p>
                <button class="btn primary" :disabled="!pw.current || pw.next.length < 10 || pw.next !== pw.again">Changer</button>
              </footer>
              <p v-if="pwMsg" :class="pwMsg.ok ? 'okText' : 'error'">{{ pwMsg.text }}</p>
            </form>
          </div>
        </section>
      </main>
    </template>
  </div>
</template>

<script setup lang="ts">
defineI18nRoute(false) // /panel only, no /en/panel
useHead({ title: 'Administration — Create France', meta: [{ name: 'robots', content: 'noindex, nofollow' }] })

const TABS = [
  { id: 'dash', label: 'Tableau de bord' },
  { id: 'subs', label: 'Abonnés' },
  { id: 'server', label: 'Grades en jeu' },
  { id: 'modpack', label: 'Modpack & launcher' },
  { id: 'settings', label: 'Réglages' },
]
const STATUS: Record<string, string> = {
  ACTIVE: 'Actif', CANCELLED: 'Résilié', SUSPENDED: 'Suspendu', EXPIRED: 'Expiré', APPROVED: 'Approuvé', APPROVAL_PENDING: 'En attente', UNKNOWN: 'Inconnu',
}
const EVENT: Record<string, string> = {
  T0002: 'Paiement d\'abonnement', T0000: 'Paiement reçu', T0001: 'Paiement groupé', T0003: 'Paiement pré-approuvé',
  T0006: 'Paiement PayPal (checkout)', T0007: 'Paiement sur le site', T0011: 'Paiement mobile', T0013: 'Don',
  T1107: 'Remboursement', T1106: 'Annulation de paiement', T1201: 'Litige / rétrofacturation', T0400: 'Virement vers la banque',
  T0300: 'Approvisionnement', T0200: 'Conversion de devise', T1900: 'Ajustement',
}
const REASON: Record<string, string> = {
  BOMBE: 'bombe du mois (grade)',
  BOUTIQUE: 'achat boutique (bombes)',
  BOUTIQUE_SUPERCLEF: 'achat boutique (Super clefs)',
  BROWSER_CONFIRM: 'achat sur le site', 'BILLING.SUBSCRIPTION.ACTIVATED': 'abonnement activé', 'PAYMENT.SALE.COMPLETED': 'paiement mensuel',
  'BILLING.SUBSCRIPTION.UPDATED': 'abonnement modifié', 'BILLING.SUBSCRIPTION.RE-ACTIVATED': 'abonnement réactivé',
  'PAYMENT.SALE.REFUNDED': 'remboursement', 'PAYMENT.SALE.REVERSED': 'litige', STAFF_LINK: 'liaison en jeu', ADMIN_LINK: 'liaison depuis le panneau',
  NOEL: 'cadeau de Noël',
  ADMIN_GIFT: 'offert depuis le panneau',
  UPGRADE: 'montée de grade (différence payée)',
}

const state = ref<'loading' | 'login' | 'in'>('loading')
const tab = ref('dash')
const password = ref('')
const loginError = ref('')
const data = ref<any>(null)
const loadError = ref('')
const refreshing = ref(false)
const players = ref<{ players: number; max: number } | null>(null)
const launcher = ref<any>(null)
const search = ref('')
const filter = ref('live')
// "now" of the panel, refreshed with each data load: a page left open follows midnight and the change of month
const clock = ref(Date.now())
const linkInput = reactive<Record<string, string>>({})
const linking = ref('')
const detail = ref<any>(null)
const linkMsg = ref<{ ok: boolean; text: string } | null>(null)
const linkMsgSub = ref('') // subscription the message is about ('' = the import form)
const pw = reactive({ current: '', next: '', again: '' })
const pwMsg = ref<{ ok: boolean; text: string } | null>(null)
const needCode = ref(false)
const code = ref('')
const codeInput = ref<HTMLInputElement | null>(null)
const twoFactor = ref<boolean | undefined>(undefined)
const totp = ref<{ qr: string; secret: string } | null>(null)
const totpCode = ref('')
const totpMsg = ref<{ ok: boolean; text: string } | null>(null)
const off = reactive({ password: '', code: '' })
const importText = ref('')
const costInput = ref<number>(135)
const costMsg = ref<{ ok: boolean; text: string } | null>(null)
const goalInput = ref<number>(165)
const promoForm = reactive({ enabled: false, start: '2026-12-01', end: '2027-01-06' })
const promoMsg = ref<{ ok: boolean; text: string } | null>(null)
const importing = ref(false)
const giveForm = reactive({ pseudo: '', kind: 'superkey', power: 'petite', count: 1 })
const giving = ref(false)
const giveMsg = ref<{ ok: boolean; text: string } | null>(null)

async function give() {
  giveMsg.value = null
  giving.value = true
  try {
    const r = await $fetch<{ id: string }>('/api/admin/give', { method: 'POST', body: { ...giveForm } })
    const what = giveForm.kind === 'superkey' ? `${giveForm.count} Super clef(s)` : `${giveForm.count} bombe(s) ${giveForm.power}`
    giveMsg.value = { ok: true, text: `${what} envoyée(s) à ${giveForm.pseudo} (${r.id}) : « Appliqué » d'ici 90 s dans le tableau ci-dessous.` }
    await load(false)
  } catch (e) {
    giveMsg.value = { ok: false, text: errText(e) }
  } finally {
    giving.value = false
  }
}

// grade payments whose bombs are missing: sent now, or noted as given by hand (server/api/admin/bombs.post.ts)
const owed = computed<any[]>(() => (data.value?.owedBombs ?? []).filter((o: any) => !o.pending)) // pending: on their way
const settling = ref('')
const owedMsg = ref<{ ok: boolean; text: string } | null>(null)
async function settle(o: any, how: 'send' | 'given') {
  owedMsg.value = null
  settling.value = o.sale
  try {
    await $fetch('/api/admin/bombs', { method: 'POST', body: { sale: o.sale, how } })
    const who = o.pseudo || o.payer || o.sub
    owedMsg.value = { ok: true, text: how === 'send' ? `Bombes de ${who} envoyées : en jeu d'ici 2 minutes.` : `Bombes de ${who} notées déjà données.` }
    await load(false)
  } catch (e) {
    owedMsg.value = { ok: false, text: errText(e) }
  } finally {
    settling.value = ''
  }
}

const errText = (e: any) => e?.data?.statusMessage || e?.statusMessage || e?.message || 'Erreur'

onMounted(async () => {
  try {
    const me = await $fetch<{ admin: boolean; configured: boolean; twoFactor?: boolean }>('/api/admin/me')
    if (me.admin) { twoFactor.value = me.twoFactor; return enter() }
    if (!me.configured) loginError.value = 'Mot de passe admin pas encore configuré (secret NUXT_ADMIN_PASSWORD).'
  } catch { /* site down: login form */ }
  state.value = 'login'
})

async function doLogin() {
  loginError.value = ''
  state.value = 'loading'
  try {
    const r = await $fetch<{ ok: boolean; needCode?: boolean }>('/api/admin/login', {
      method: 'POST', body: { password: password.value, code: needCode.value ? code.value : undefined },
    })
    if (r.needCode) {
      needCode.value = true
      state.value = 'login'
      nextTick(() => codeInput.value?.focus())
      return
    }
    password.value = ''
    code.value = ''
    const me = await $fetch<{ twoFactor?: boolean }>('/api/admin/me')
    twoFactor.value = me.twoFactor
    enter()
  } catch (e) {
    loginError.value = errText(e)
    code.value = ''
    state.value = 'login'
  }
}

async function startTotp() {
  totpMsg.value = null
  try { totp.value = await $fetch('/api/admin/2fa/setup', { method: 'POST' }) } catch (e) { totpMsg.value = { ok: false, text: errText(e) } }
}

async function enableTotp() {
  totpMsg.value = null
  try {
    await $fetch('/api/admin/2fa/enable', { method: 'POST', body: { code: totpCode.value } })
    twoFactor.value = true
    totp.value = null
    totpCode.value = ''
    totpMsg.value = { ok: true, text: 'Double authentification activée. La prochaine connexion demandera le code.' }
  } catch (e) {
    totpMsg.value = { ok: false, text: errText(e) }
  }
}

async function disableTotp() {
  totpMsg.value = null
  try {
    await $fetch('/api/admin/2fa/disable', { method: 'POST', body: { password: off.password, code: off.code } })
    twoFactor.value = false
    off.password = off.code = ''
    totpMsg.value = { ok: true, text: 'Double authentification désactivée.' }
  } catch (e) {
    totpMsg.value = { ok: false, text: errText(e) }
  }
}

async function doLogout() {
  await $fetch('/api/admin/logout', { method: 'POST' }).catch(() => {})
  data.value = null
  needCode.value = false
  state.value = 'login'
}

let timer: ReturnType<typeof setInterval> | undefined
function enter() {
  state.value = 'in'
  load(false)
  $fetch<any>('/api/server-status').then((r) => (players.value = r)).catch(() => {})
  clearInterval(timer)
  timer = setInterval(() => load(false), 60_000) // dashboard stays live while open
}
onBeforeUnmount(() => clearInterval(timer))

async function load(force: boolean) {
  if (force) refreshing.value = true
  try {
    data.value = await $fetch('/api/admin/dashboard', { query: force ? { refresh: '1' } : {} })
    clock.value = Date.now()
    if (!costMsg.value) { costInput.value = data.value.monthlyCost; goalInput.value = data.value.publicGoal }
    if (!promoMsg.value && data.value.promo) Object.assign(promoForm, data.value.promo)
    loadError.value = ''
  } catch (e: any) {
    if (e?.statusCode === 401 || e?.status === 401) { state.value = 'login'; return }
    loadError.value = errText(e)
  } finally {
    refreshing.value = false
  }
}

// The modpack & launcher tool (/admin/, same site) is as tall as its content: the page scrolls, never the frame.
const modpackFrame = ref<HTMLIFrameElement | null>(null)
let frameObserver: ResizeObserver | null = null
function fitFrame() {
  const f = modpackFrame.value
  const doc = f?.contentDocument
  if (!f || !doc?.body) return
  const fit = () => { f.style.height = `${Math.max(480, doc.documentElement.scrollHeight)}px` }
  frameObserver?.disconnect()
  frameObserver = new ResizeObserver(fit)
  frameObserver.observe(doc.body)
  fit()
}
onBeforeUnmount(() => frameObserver?.disconnect())

watch(tab, (t) => {
  if (t === 'modpack' && !launcher.value) $fetch('/api/admin/launcher').then((r) => (launcher.value = r)).catch((e) => (loadError.value = errText(e)))
})

async function linkSub(id: string) {
  const pseudo = (linkInput[id] || '').trim()
  linkMsg.value = null
  linking.value = id
  try {
    const r = await $fetch<any>('/api/admin/link', { method: 'POST', body: { sub: id, pseudo } })
    linkMsgSub.value = id
    linkMsg.value = { ok: true, text: `${id} lié à ${pseudo}` + (r.queued ? ` : grade envoyé pour ${r.days} jours (appliqué d'ici 90 s, ou à sa prochaine connexion).` : ' (abonnement non actif : pas de grade envoyé).') }
    await load(false)
  } catch (e) {
    linkMsgSub.value = id
    linkMsg.value = { ok: false, text: errText(e) }
  } finally {
    linking.value = ''
  }
}

async function importSubs() {
  linkMsgSub.value = ''
  linkMsg.value = null
  importing.value = true
  try {
    const r = await $fetch<{ asked: number; found: number }>('/api/admin/import', { method: 'POST', body: { text: importText.value } })
    linkMsg.value = { ok: r.found > 0, text: `${r.found} abonnement(s) sur ${r.asked} trouvé(s) chez PayPal et ajouté(s).` + (r.found < r.asked ? ' Les autres identifiants sont inconnus de PayPal (faute de frappe ?).' : '') }
    importText.value = ''
    filter.value = 'live'
    await load(false)
  } catch (e) {
    linkMsg.value = { ok: false, text: errText(e) }
  } finally {
    importing.value = false
  }
}

async function saveCost() {
  costMsg.value = null
  try {
    const r = await $fetch<{ monthlyCost: number; publicGoal: number }>('/api/admin/settings', { method: 'POST', body: { monthlyCost: costInput.value, publicGoal: goalInput.value } })
    costMsg.value = { ok: true, text: `Ligne rouge : ${eur(r.monthlyCost)} par mois · objectif public : ${eur(r.publicGoal)}.` }
    await load(false)
  } catch (e) {
    costMsg.value = { ok: false, text: errText(e) }
  }
}

async function savePromo() {
  promoMsg.value = null
  try {
    const r = await $fetch<any>('/api/admin/settings', { method: 'POST', body: { promo: { ...promoForm } } })
    Object.assign(promoForm, r.promo)
    promoMsg.value = { ok: true, text: r.promo.enabled ? `Offre active du ${date(r.promo.start)} au ${date(r.promo.end)}.` : 'Offre désactivée.' }
  } catch (e) {
    promoMsg.value = { ok: false, text: errText(e) }
  }
}

async function openMonth(m: string) {
  try {
    detail.value = await $fetch('/api/admin/month', { query: { m } })
  } catch (e) {
    loadError.value = errText(e)
  }
}
const sum = (rows: any[], k: 'gross' | 'fee') => rows.reduce((n, r) => n + (r.currency === 'EUR' ? r[k] : 0), 0).toFixed(2) + ' €'

async function changePw() {
  pwMsg.value = null
  try {
    await $fetch('/api/admin/password', { method: 'POST', body: { current: pw.current, next: pw.next } })
    pw.current = pw.next = pw.again = ''
    pwMsg.value = { ok: true, text: 'Mot de passe changé.' }
  } catch (e) {
    pwMsg.value = { ok: false, text: errText(e) }
  }
}

// ---- derived
// the site forgets the last contact when it restarts (deploy): no alarm during the first 5 minutes, Ranks polls every 90 s
const ranksDown = computed(() => data.value && (data.value.ranksLastPoll ? Date.now() - data.value.ranksLastPoll > 10 * 60_000 : Date.now() - (data.value.siteStartedAt ?? 0) > 5 * 60_000))
const goalPct = computed(() => (data.value?.monthlyCost ? Math.max(0, data.value.thisMonth.net) / data.value.monthlyCost * 100 : 0))
// ---- subscribers tab (owner 2026-12-10): views, key figures, sort, the selected subscriber's card
const subSort = ref('renew')
const selId = ref('')
const copied = ref('')
const DAY_MS = 86_400_000
const TIER_FR: Record<string, string> = { Mecene: 'Mécène', Bienfaiteur: 'Bienfaiteur', Patron: 'Patron' }
const tierLabel = (t: string) => TIER_FR[t] ?? t
const isLive = (s: any) => s.status === 'ACTIVE' && !s.upgradedTo // a replaced subscription stays ACTIVE a moment at PayPal
const sameMonth = (iso: any, ref = new Date(clock.value)) => { if (!iso) return false; const d = new Date(iso); return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth() }
// calendar days between today and iso (not 24 h slices: due at 10:00 today is "aujourd'hui" at 9:00)
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime() }
const relDays = (iso: any) => (iso ? Math.round((startOfDay(Date.parse(iso)) - startOfDay(clock.value)) / DAY_MS) : 9999)
const paidThisMonth = (s: any) => isLive(s) && sameMonth(s.lastPayment)
// a renewal still to come this month, whatever was paid earlier in the month (an upgrade difference, a late retry);
// a payment made for that date (PayPal's details not refreshed yet) closes it
const isDue = (s: any) => isLive(s) && !!s.nextBilling && sameMonth(s.nextBilling) && relDays(s.nextBilling) >= 0
  && !(s.lastPayment && Date.parse(s.lastPayment) >= Date.parse(s.nextBilling) - 12 * 3_600_000)
const needsCare = (s: any) => isLive(s) && (s.unpaid || !s.pseudo || !!s.upgradeIssue)
const monthWord = computed(() => new Date(clock.value).toLocaleDateString('fr-FR', { month: 'long' }))
function subState(s: any): { key: string; label: string } {
  if (s.upgradedTo) return { key: 'off', label: 'Remplacé' }
  if (s.status !== 'ACTIVE') return { key: 'off', label: STATUS[s.status] || s.status }
  if (s.unpaid) return { key: 'warn', label: 'Impayé' }
  return { key: 'ok', label: 'Actif' }
}
function renewLabel(s: any): string {
  if (!isLive(s)) return s.upgradedTo ? 'montée de grade' : 'dernier paiement'
  if (paidThisMonth(s) && !isDue(s)) return `payé le ${new Date(s.lastPayment).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} ✓`
  const d = relDays(s.nextBilling)
  return d === 9999 ? '' : d < 0 ? `en retard de ${-d} j` : d === 0 ? "aujourd'hui" : d === 1 ? 'demain' : `dans ${d} j`
}
const renewClass = (s: any) => (isLive(s) && !paidThisMonth(s) && relDays(s.nextBilling) < 0 ? 'late' : paidThisMonth(s) && !isDue(s) ? 'paid' : '')
const SUB_VIEWS: { id: string; label: () => string; test: (s: any) => boolean; always?: boolean }[] = [
  { id: 'live', label: () => 'En cours', test: isLive, always: true },
  { id: 'todo', label: () => 'À traiter', test: needsCare, always: true },
  { id: 'month', label: () => `À renouveler en ${monthWord.value}`, test: (s) => isDue(s) || (isLive(s) && !paidThisMonth(s) && relDays(s.nextBilling) < 0), always: true },
  { id: 'upgrades', label: () => 'Montées de grade', test: (s) => !!(s.upgradedFrom || s.upgradedTo) },
  { id: 'ended', label: () => 'Terminés', test: (s) => !isLive(s), always: true },
]
const allSubs = computed<any[]>(() => data.value?.subscribers ?? [])
const subViews = computed(() => SUB_VIEWS.map((v) => ({ id: v.id, label: v.label(), n: allSubs.value.filter(v.test).length, always: v.always }))
  .filter((v) => v.always || v.n || filter.value === v.id))
const subStats = computed(() => {
  const live = allSubs.value.filter(isLive)
  const toRenew = live.filter((s) => isDue(s) && !s.unpaid) // same list as the dashboard projection
  const paid = live.filter(paidThisMonth)
  return {
    live: live.length,
    toRenew: toRenew.length, toRenewSum: toRenew.reduce((n, s) => n + s.price, 0), soon: toRenew.filter((s) => relDays(s.nextBilling) <= 2).length,
    paid: paid.length, paidSum: allSubs.value.reduce((n, s) => n + (s.payments ?? []).filter((p: any) => !p.refund && !p.estimated && sameMonth(p.time)).reduce((m: number, p: any) => m + p.gross, 0), 0), upgrades: paid.filter((s) => s.upgradedFrom).length,
    todo: live.filter(needsCare).length, unpaid: live.filter((s) => s.unpaid).length, unlinked: live.filter((s) => !s.pseudo).length,
    issues: live.filter((s) => s.upgradeIssue).length,
  }
})
const GRADE_ORDER: Record<string, number> = { Patron: 0, Bienfaiteur: 1, Mecene: 2 }
const shownSubs = computed(() => {
  const q = search.value.trim().toLowerCase()
  const view = SUB_VIEWS.find((v) => v.id === filter.value) ?? SUB_VIEWS[0]
  // a search looks in every subscription, whatever the view
  const list = allSubs.value.filter((s: any) => (q ? [s.pseudo, s.payerName, s.payerEmail, s.id].some((x) => x && String(x).toLowerCase().includes(q)) : view.test(s)))
  const by: Record<string, (a: any, b: any) => number> = {
    renew: (a, b) => (isLive(a) ? relDays(a.nextBilling) : 1e6) - (isLive(b) ? relDays(b.nextBilling) : 1e6) || String(b.lastPayment ?? '').localeCompare(String(a.lastPayment ?? '')),
    grade: (a, b) => (GRADE_ORDER[a.tier] ?? 9) - (GRADE_ORDER[b.tier] ?? 9) || String(a.pseudo ?? '').localeCompare(String(b.pseudo ?? '')),
    since: (a, b) => String(a.since ?? '').localeCompare(String(b.since ?? '')),
    total: (a, b) => b.total - a.total,
    name: (a, b) => String(a.pseudo ?? '~').localeCompare(String(b.pseudo ?? '~'), 'fr', { sensitivity: 'base' }),
  }
  return [...list].sort(by[subSort.value] ?? by.renew)
})
const selSub = computed<any>(() => allSubs.value.find((s: any) => s.id === selId.value) ?? null)
watch(selId, () => { if (linkMsgSub.value) { linkMsg.value = null; linkMsgSub.value = '' } })
const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape' && selId.value) selId.value = '' }
onMounted(() => window.addEventListener('keydown', onEsc))
onBeforeUnmount(() => window.removeEventListener('keydown', onEsc))
async function copyId(id: string) {
  try { await navigator.clipboard.writeText(id); copied.value = id; setTimeout(() => { if (copied.value === id) copied.value = '' }, 1500) } catch { /* no clipboard */ }
}
function giveTo(pseudo: string) {
  giveForm.pseudo = pseudo
  selId.value = '' // the card (full screen on phones) does not reopen on the way back
  tab.value = 'server'
  nextTick(() => document.querySelector('.give-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

// ---- dashboard (owner 2026-12-10, approved mockup)
const hoverMonth = ref<any>(null)
const hoverDay = ref(0)
const monthsShown = ref(6)
const calDay = ref(new Date().getDate())
// (watcher below the clock values: today moves on, the selection follows when it was on today or out of the month)
const WEEKDAYS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.']
const estNet = (p: number) => p - (p * 0.029 + 0.35) // PayPal's standard French rate, for renewals not paid yet
const now0 = computed(() => new Date(clock.value))
const dayNum = computed(() => now0.value.getDate())
const daysInMonth = computed(() => new Date(now0.value.getFullYear(), now0.value.getMonth() + 1, 0).getDate())
const prevMonthWord = computed(() => new Date(now0.value.getFullYear(), now0.value.getMonth() - 1, 15).toLocaleDateString('fr-FR', { month: 'long' }))
const upFirst = (x: string) => x.replace(/^./, (c) => c.toUpperCase())
const todayLong = computed(() => upFirst(now0.value.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })))
const monthCap = computed(() => upFirst(monthWord.value))
const prevMonthCap = computed(() => upFirst(prevMonthWord.value))
const cumul = (arr: number[]) => { let n = 0; return arr.map((v) => (n += v)) }
const cumThis = computed<number[]>(() => cumul(data.value?.days?.this ?? Array(31).fill(0)))
const cumPrev = computed<number[]>(() => cumul(data.value?.days?.prev ?? Array(31).fill(0)))
const sameDayDelta = computed(() => (data.value ? data.value.thisMonth.net - (cumPrev.value[dayNum.value - 1] ?? 0) : 0))
// renewals still to come this month (live, not unpaid, not paid this month, due from today on)
const dueThisMonth = computed(() => allSubs.value.filter((s: any) => isDue(s) && !s.unpaid))
const dueByDay = computed<Record<number, number>>(() => {
  const out: Record<number, number> = {}
  for (const s of dueThisMonth.value) { const d = new Date(s.nextBilling).getDate(); out[d] = (out[d] ?? 0) + estNet(s.price) }
  return out
})
const projection = computed(() => (data.value?.thisMonth.net ?? 0) + Object.values(dueByDay.value).reduce((n, v) => n + v, 0))
const cumForecast = computed<number[]>(() => {
  const out: number[] = []
  // from today on: what was received + every renewal still due up to that day (today's included), like the projection
  let n = cumThis.value[dayNum.value - 1] ?? 0
  for (let d = 1; d <= 31; d++) {
    if (d >= dayNum.value) n += dueByDay.value[d] ?? 0
    out.push(d < dayNum.value ? cumThis.value[d - 1] : n)
  }
  return out
})
const newThisMonth = computed(() => allSubs.value.filter((s: any) => isLive(s) && sameMonth(s.since) && !s.upgradedFrom).length)
// months chart
const shownMonths = computed<any[]>(() => (data.value?.months ?? []).slice(-monthsShown.value))
const niceMax = (v: number) => { const step = v > 400 ? 100 : v > 150 ? 50 : 20; return Math.max(step, Math.ceil(v / step) * step) }
const mMax = computed(() => niceMax(Math.max(10, (data.value?.monthlyCost ?? 0) * 1.08, ...shownMonths.value.map((m) => m.net))))
const mGrid = computed(() => [0.25, 0.5, 0.75, 1].map((f) => Math.round(mMax.value * f)))
// day-by-day chart (x / y in % of the plot)
const dMax = computed(() => niceMax(Math.max(20, ...cumForecast.value.slice(0, daysInMonth.value), ...cumPrev.value.slice(0, daysInMonth.value))))
const dGrid = computed(() => [0.25, 0.5, 0.75, 1].map((f) => Math.round(dMax.value * f)))
const dX = (d: number) => ((d - 1) / Math.max(1, daysInMonth.value - 1)) * 100
const dY = (v: number) => (v / dMax.value) * 100
const dPaths = computed(() => {
  const pt = (d: number, v: number) => `${(dX(d) * 10).toFixed(1)},${(200 - dY(v) * 2).toFixed(1)}`
  const actual = Array.from({ length: dayNum.value }, (_, i) => pt(i + 1, cumThis.value[i]))
  // starts on today's received point, then follows the expected total (a step today when renewals are due today)
  const forecast = [pt(dayNum.value, cumThis.value[dayNum.value - 1])].concat(Array.from({ length: daysInMonth.value - dayNum.value + 1 }, (_, i) => pt(dayNum.value + i, cumForecast.value[dayNum.value + i - 1])))
  const prev = Array.from({ length: daysInMonth.value }, (_, i) => pt(i + 1, cumPrev.value[i]))
  return {
    actual: 'M' + actual.join(' L'),
    area: 'M' + actual.join(' L') + ` L${(dX(dayNum.value) * 10).toFixed(1)},200 L0,200 Z`,
    forecast: 'M' + forecast.join(' L'),
    prev: 'M' + prev.join(' L'),
  }
})
// who pays what
const TIER_PRICE: Record<string, number> = { Patron: 9.99, Bienfaiteur: 5.99, Mecene: 2.99 }
const tierRows = computed(() => {
  const by: Record<string, number> = data.value?.byTier ?? {}
  const rows = ['Patron', 'Bienfaiteur', 'Mecene'].map((t) => ({ tier: t, name: tierLabel(t), count: by[t] ?? 0, money: (by[t] ?? 0) * TIER_PRICE[t] }))
  const total = rows.reduce((n, r) => n + r.money, 0)
  const count = rows.reduce((n, r) => n + r.count, 0)
  const max = Math.max(0.01, ...rows.map((r) => r.money))
  return rows.map((r) => ({ ...r, pct: (r.money / max) * 100, moneyShare: total ? Math.round((r.money / total) * 100) : 0, countShare: count ? Math.round((r.count / count) * 100) : 0 }))
    .sort((a, b) => b.money - a.money)
})
const subCounts = computed(() => (data.value?.months ?? []).slice(-6).map((m: any) => ({ month: m.month, n: Math.max(0, m.payments - (m.shopPayments ?? 0)) })))
const subCountMax = computed(() => Math.max(1, ...subCounts.value.map((m: any) => m.n)))
const shopRows = computed(() => {
  const k = data.value?.shop?.kinds ?? { superkey: { units: 0, purchases: 0, net: 0 }, bomb: { units: 0, purchases: 0, net: 0 } }
  const max = Math.max(0.01, k.superkey.net, k.bomb.net)
  return [
    { name: 'Super clefs', count: `${k.superkey.units} clef(s), ${k.superkey.purchases} achat(s)`, net: k.superkey.net, pct: (k.superkey.net / max) * 100 },
    { name: 'Bombes de ressources', count: `${k.bomb.units} bombe(s), ${k.bomb.purchases} achat(s)`, net: k.bomb.net, pct: (k.bomb.net / max) * 100 },
  ]
})
const lastPurchase = computed(() => {
  const b = data.value?.shop?.purchases?.[0]
  return b ? `Dernier achat : ${b.pseudo || '?'}, ${b.label}, ${ago(Date.parse(b.time))}` : "Aucun achat d'item ce mois-ci."
})
// renewal calendar of the current month (Monday first)
watch(dayNum, (d, old) => { if (calDay.value === old || calDay.value > daysInMonth.value) calDay.value = d })
const calOffset = computed(() => (new Date(now0.value.getFullYear(), now0.value.getMonth(), 1).getDay() + 6) % 7)
const dTicks = computed(() => [1, 8, 15, 22, 29].filter((d) => d <= daysInMonth.value))
type CalEntry = { key: string; sub: string; who: string; tier: string; amount: number; state: 'ok' | 'due' | 'fail'; unpaid?: boolean }
const calEntries = computed(() => {
  const out: Record<number, CalEntry[]> = {}
  const push = (d: number, e: CalEntry) => { (out[d] ??= []).push(e) }
  for (const s of allSubs.value) {
    const who = s.pseudo || `${s.payerName || 'Pseudo à lier'} (à lier)`
    for (const p of s.payments ?? []) {
      if (p.refund || p.estimated || !sameMonth(p.time)) continue
      push(new Date(p.time).getDate(), { key: s.id + p.time, sub: s.id, who, tier: tierLabel(s.tier) + (s.upgradedFrom && sameMonth(s.since) ? ' (montée)' : ''), amount: p.gross, state: 'ok' })
    }
    if (isLive(s) && sameMonth(s.nextBilling)) {
      const d0 = relDays(s.nextBilling)
      // unpaid: a failure on its past or today's date; a later date stays expected, flagged in the label
      if (isDue(s)) push(new Date(s.nextBilling).getDate(), { key: s.id + 'n', sub: s.id, who, tier: tierLabel(s.tier) + (s.unpaid && d0 > 0 ? ' · impayé en cours' : ''), amount: s.price, state: s.unpaid && d0 <= 0 ? 'fail' : 'due', unpaid: !!s.unpaid && d0 > 0 })
      else if (d0 < 0 && s.unpaid && !paidThisMonth(s)) push(new Date(s.nextBilling).getDate(), { key: s.id + 'n', sub: s.id, who, tier: tierLabel(s.tier), amount: s.price, state: 'fail' })
    }
  }
  return out
})
const calDays = computed(() => Array.from({ length: daysInMonth.value }, (_, i) => {
  const d = i + 1
  const list = calEntries.value[d] ?? []
  const total = list.reduce((n, e) => n + (e.unpaid ? 0 : e.amount), 0) // unpaid ones: shown, not expected (same as the projection)
  const state = !list.length ? 'none' : list.some((e) => e.state === 'fail') ? 'fail' : list.some((e) => e.state === 'due') ? 'due' : 'ok'
  const bg = state === 'due' ? `rgba(212,118,78,${Math.min(0.75, 0.25 + total / 30).toFixed(2)})` : state === 'ok' ? 'rgba(143,174,139,0.3)' : ''
  return { day: d, total, state, bg, aria: `${d} : ${list.length ? list.length + ' renouvellement(s), ' + eur(total) : 'aucun renouvellement'}` }
}))
const calItems = computed(() => calEntries.value[calDay.value] ?? [])
function openSub(id: string) {
  tab.value = 'subs'
  filter.value = 'live'
  search.value = ''
  selId.value = id
}
// what to do
const failedDeliveries = computed(() => (data.value?.commands ?? []).filter((c: any) => c.doneAt && c.ok === false && sameMonth(c.doneAt)).length)
const todoTotal = computed(() => subStats.value.todo + failedDeliveries.value + owed.value.length) // same subscribers as the « À traiter » view
// recent activity: payments, upgrades, refunds, shop purchases, failed deliveries
const feed = computed(() => {
  const ev: { key: string; t: number; text: string; color: string }[] = []
  for (const s of allSubs.value) {
    const who = s.pseudo || s.payerName || s.id
    const pays = s.payments ?? []
    for (const p of pays.filter((x: any) => !x.estimated).slice(0, 2)) {
      const t = Date.parse(p.time)
      const firstOfUpgrade = s.upgradedFrom && p === pays[pays.length - 1]
      const text = p.refund ? `Remboursement : ${who}, ${eur(-p.gross)}`
        : firstOfUpgrade ? `${who} passe de ${tierLabel(s.upgradedFrom)} à ${tierLabel(s.tier)} (différence payée ${eur(p.gross)})`
          : `Paiement reçu : ${who}, ${tierLabel(s.tier)} ${eur(p.gross)}`
      ev.push({ key: s.id + p.time, t, text, color: p.refund ? '#F2A65A' : '#D4764E' })
    }
  }
  for (const b of data.value?.shop?.purchases ?? []) ev.push({ key: b.id, t: Date.parse(b.time), text: `${b.pseudo || '?'} a acheté ${b.label}${b.delivery === 'done' ? ', livré en jeu' : ''}`, color: '#9085e9' })
  for (const c of data.value?.commands ?? []) if (c.doneAt && c.ok === false) ev.push({ key: c.id, t: c.doneAt, text: `Échec de livraison en jeu : ${c.pseudo} (${c.message || c.action})`, color: '#F2A65A' })
  return ev.filter((e) => e.t).sort((a, b) => b.t - a.t).slice(0, 7).map((e) => ({
    ...e,
    when: Date.now() - e.t < 86_400_000 ? new Date(e.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : new Date(e.t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }),
  }))
})

// ---- formatting (French, Paris time)
const fmtEur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
const eur = (n: number) => fmtEur.format(n || 0)
const date = (d: any) => (d ? new Date(d).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: 'short', year: 'numeric' }) : '—')
const dateTime = (d: any) => (d ? new Date(d).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—')
const monthName = (k: string) => { const [y, m] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) }
const monthShort = (k: string) => { const [y, m] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '') }
function ago(t: number) {
  const s = Math.round((Date.now() - t) / 1000)
  if (s < 60) return `il y a ${s} s`
  if (s < 3600) return `il y a ${Math.round(s / 60)} min`
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`
  return `il y a ${Math.round(s / 86400)} j`
}
</script>

<style scoped>
.adm { color-scheme: dark; min-height: 100vh; background: var(--bg); color: var(--text-primary); font-family: 'Poppins', sans-serif; }
.muted { color: var(--text-secondary); }
.small { font-size: 0.8rem; }
.error { color: #ff8a80; font-size: 0.85rem; }
.okText { color: var(--sauge); font-size: 0.85rem; }

.card { background: var(--bg-card); border: 1px solid var(--glass-border); border-radius: 14px; padding: 1.2rem 1.4rem; margin-bottom: 1.2rem; }
.card h3 { font-size: 1rem; margin-bottom: 0.9rem; font-weight: 600; }
.btn { font: inherit; font-size: 0.9rem; border-radius: 10px; padding: 0.6rem 1.1rem; cursor: pointer; border: 1px solid transparent; text-decoration: none; display: inline-flex; align-items: center; gap: 0.4rem; }
.btn.small { font-size: 0.8rem; padding: 0.35rem 0.7rem; }
.btn.primary { background: var(--terre-cuite); color: #fff; }
.btn.primary:hover:not(:disabled) { background: var(--terre-cuite-light); }
.btn.ghost { background: transparent; color: var(--text-primary); border-color: var(--glass-border); }
.btn.ghost:hover:not(:disabled) { border-color: var(--terre-cuite); }
.btn:disabled { opacity: 0.5; cursor: default; }
input, select { font: inherit; font-size: 0.9rem; background: var(--bg-lighter); color: var(--text-primary); border: 1px solid var(--glass-border); border-radius: 10px; padding: 0.6rem 0.8rem; outline: none; }
input:focus, select:focus { border-color: var(--terre-cuite); }

/* login */
.login-wrap { min-height: 100vh; display: grid; place-items: center; padding: 16px; }
.login { width: 100%; max-width: 340px; display: flex; flex-direction: column; gap: 0.8rem; text-align: center; }
.login-logo { width: 56px; height: 56px; margin: 0 auto; }
.login h1 { font-family: 'Orbitron', sans-serif; font-size: 1.2rem; letter-spacing: 1px; }

/* frame */
.top { position: sticky; top: 0; z-index: 10; display: flex; align-items: center; gap: 1rem; padding: 0.7rem 1.4rem; background: rgba(28, 24, 22, 0.92); backdrop-filter: blur(10px); border-bottom: 1px solid var(--glass-border); flex-wrap: wrap; }
.brand { display: flex; align-items: center; gap: 0.5rem; font-family: 'Orbitron', sans-serif; font-weight: 700; }
.brand img { width: 28px; height: 28px; }
.brand small { font-family: 'Poppins', sans-serif; font-weight: 400; color: var(--text-secondary); font-size: 0.8rem; }
.tabs { display: flex; gap: 0.3rem; flex: 1; overflow-x: auto; }
.tabs button { font: inherit; font-size: 0.88rem; background: none; border: none; color: var(--text-secondary); padding: 0.5rem 0.8rem; border-radius: 8px; cursor: pointer; white-space: nowrap; display: inline-flex; gap: 0.35rem; align-items: center; }
.tabs button.on { color: var(--text-primary); background: rgba(212, 118, 78, 0.14); }
.tabs button:hover { color: var(--text-primary); }
.pill { font-size: 0.7rem; padding: 0 0.45rem; border-radius: 10px; }
.pill.warn { background: var(--mandarine); color: #1c1816; font-weight: 700; }
.body { max-width: 1200px; margin: 0 auto; padding: 1.4rem; }
.head-row { display: flex; align-items: center; gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem; }
.head-row h2 { font-size: 1.3rem; font-weight: 600; margin-right: auto; }
.banner { border-radius: 10px; padding: 0.7rem 1rem; margin-bottom: 0.8rem; font-size: 0.88rem; line-height: 1.5; }
.banner.warn { background: rgba(242, 166, 90, 0.1); border: 1px solid rgba(242, 166, 90, 0.35); }
.banner.bad { background: rgba(255, 99, 71, 0.1); border: 1px solid rgba(255, 99, 71, 0.35); }
.banner.ok { background: rgba(143, 174, 139, 0.12); border: 1px solid rgba(143, 174, 139, 0.4); }
.banner a { color: var(--mandarine-light); }

/* tiles */
.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 1rem; margin-bottom: 1.2rem; }
.tile { background: var(--bg-card); border: 1px solid var(--glass-border); border-radius: 14px; padding: 1.1rem 1.3rem; display: flex; flex-direction: column; gap: 0.35rem; }
.tile.hero { grid-column: span 2; }
.tile .label { font-size: 0.8rem; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.06em; }
.tile .value { font-family: 'Orbitron', sans-serif; font-size: 2rem; font-weight: 700; }
.tile.hero .value { font-size: 2.6rem; color: var(--terre-cuite-light); }
.tile .value small { font-size: 1rem; color: var(--text-secondary); }
.tile .value.sm { font-size: 1.1rem; font-family: 'Poppins', sans-serif; font-weight: 600; }
.tile .sub { font-size: 0.82rem; color: var(--text-secondary); display: flex; flex-wrap: wrap; gap: 0.4rem; }
.tile .sub.up { color: var(--sauge); }
.tile .sub.down { color: var(--mandarine); }
.tier-chip { font-size: 0.78rem; padding: 0.1rem 0.5rem; border-radius: 6px; border: 1px solid var(--glass-border); color: var(--text-primary); }
.tier-chip[data-tier='Patron'] { border-color: rgba(232, 160, 48, 0.6); }
.tier-chip[data-tier='Bienfaiteur'] { border-color: rgba(85, 255, 255, 0.4); }
.tier-chip[data-tier='Mecene'] { border-color: rgba(85, 255, 85, 0.4); }
.tier-chip[data-tier='superkey'] { border-color: rgba(199, 125, 255, 0.55); }
.tier-chip[data-tier='bomb'] { border-color: rgba(255, 138, 80, 0.5); }
.tile.shop .value { color: #c77dff; }

/* chart (single series: one hue, no legend; hover / focus tooltip; table view below) */
.chart { position: relative; height: 240px; margin: 0.5rem 0 2rem 2.8rem; }
.grid-line { position: absolute; left: 0; right: 0; border-top: 1px solid var(--border-light); }
.grid-line span { position: absolute; left: -2.8rem; top: -0.55rem; font-size: 0.7rem; color: var(--text-secondary); }
.bars { position: absolute; inset: 0; display: flex; align-items: flex-end; gap: 2px; border-bottom: 1px solid var(--glass-border); }
.bar-slot { position: relative; flex: 1; height: 100%; display: flex; align-items: flex-end; justify-content: center; outline: none; }
.bar { width: 62%; max-width: 44px; background: var(--terre-cuite-dark); border-radius: 4px 4px 0 0; transition: background 0.15s; display: flex; flex-direction: column; overflow: hidden; }
.bar-shop { flex: none; width: 100%; background: #9b5de5; border-bottom: 1px solid rgba(0, 0, 0, 0.35); }
.bar-slot:hover .bar-shop, .bar-slot:focus .bar-shop { background: #c77dff; }
.key { display: inline-block; width: 10px; height: 10px; border-radius: 2px; vertical-align: -1px; margin-right: 0.25rem; }
.key.grade { background: var(--terre-cuite); }
.key.shop { background: #9b5de5; }
.chart-legend { display: flex; gap: 1.2rem; flex-wrap: wrap; margin: 0 0 0.6rem; }
.bar.current { background: var(--terre-cuite); }
.bar-slot:hover .bar, .bar-slot:focus .bar { background: var(--terre-cuite-light); }
/* rebuilt months: same hue, hatched at 45° (identity never by colour alone) */
.bar.est, .swatch { background: repeating-linear-gradient(45deg, var(--terre-cuite-dark) 0 4px, rgba(176, 90, 53, 0.45) 4px 8px); }
.bar-slot:hover .bar.est { background: repeating-linear-gradient(45deg, var(--terre-cuite-light) 0 4px, rgba(232, 146, 106, 0.5) 4px 8px); }
.swatch { display: inline-block; width: 12px; height: 12px; border-radius: 3px; vertical-align: -1px; margin-right: 0.3rem; }
.est-legend { margin: -0.8rem 0 0.8rem; }
/* ligne rouge: the one red element of the page, always labelled */
.goal-line { position: absolute; left: 0; right: 0; border-top: 2px dashed #e5534b; z-index: 2; pointer-events: none; }
.goal-line span { position: absolute; right: 0; top: -1.35rem; font-size: 0.72rem; font-weight: 600; color: #ff8a80; background: var(--bg); padding: 0 0.3rem; }
.tile.goal .value { color: #ff8a80; }
.tile.goal.reached .value { color: var(--sauge); }
.meter { height: 10px; border-radius: 6px; background: rgba(255, 255, 255, 0.07); overflow: hidden; }
.meter .fill { height: 100%; border-radius: 6px; background: #e5534b; transition: width 0.4s ease; }
.tile.goal.reached .meter .fill { background: var(--sauge); }
.cost-input { width: 8rem; }

/* settings: cards on a grid, grouped */
.group-title { font-size: 0.78rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-secondary); margin: 0.4rem 0 0.7rem; }
.settings-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 1.2rem; align-items: stretch; margin-bottom: 1.6rem; }
.set-card { display: flex; flex-direction: column; gap: 0.9rem; margin-bottom: 0; }
.set-head { display: flex; align-items: center; justify-content: space-between; gap: 0.8rem; }
.set-head h3 { margin: 0; }
.set-foot { margin-top: auto; display: flex; align-items: center; justify-content: flex-end; gap: 0.8rem; flex-wrap: wrap; }
.set-foot p { margin-right: auto; }
.fields { display: grid; gap: 0.8rem; }
.fields.two { grid-template-columns: 1fr 1fr; }
.field { display: flex; flex-direction: column; gap: 0.3rem; min-width: 0; }
.field-label { font-size: 0.76rem; color: var(--text-secondary); font-weight: 500; }
.field-hint { font-size: 0.72rem; color: var(--text-secondary); opacity: 0.8; }
.field input { width: 100%; }
.suffixed { display: flex; align-items: center; border: 1px solid var(--glass-border); border-radius: 10px; background: var(--bg-lighter); overflow: hidden; }
.suffixed:focus-within { border-color: var(--terre-cuite); }
.suffixed input { border: none; background: transparent; min-width: 0; flex: 1; }
.suffixed span { padding: 0 0.7rem; font-size: 0.8rem; color: var(--text-secondary); white-space: nowrap; }
.switch { display: flex; align-items: center; gap: 0.7rem; cursor: pointer; font-size: 0.88rem; }
.switch input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.switch .knob { position: relative; width: 40px; height: 22px; flex-shrink: 0; border-radius: 12px; background: rgba(255, 255, 255, 0.12); transition: background 0.2s; }
.switch .knob::after { content: ''; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: var(--text-primary); transition: transform 0.2s; }
.switch input:checked + .knob { background: var(--sauge-dark); }
.switch input:checked + .knob::after { transform: translateX(18px); }
.switch input:focus-visible + .knob { outline: 2px solid var(--terre-cuite); outline-offset: 2px; }
.totp-setup { display: flex; gap: 1rem; align-items: flex-start; flex-wrap: wrap; }
.totp-steps { display: flex; flex-direction: column; gap: 0.5rem; flex: 1; min-width: 180px; }
.code-input { letter-spacing: 0.25em; text-align: center; max-width: 9rem; }
@media (max-width: 720px) {
  .settings-grid { grid-template-columns: 1fr; }
  .fields.two { grid-template-columns: 1fr; }
}
.est-note { color: var(--mandarine-light) !important; }
.bar-label { position: absolute; bottom: -1.4rem; font-size: 0.7rem; color: var(--text-secondary); }
.tip { position: absolute; bottom: calc(100% + 6px); left: 50%; transform: translateX(-50%); z-index: 5; background: var(--bg-lighter); border: 1px solid var(--glass-border); border-radius: 10px; padding: 0.55rem 0.75rem; display: flex; flex-direction: column; gap: 0.15rem; font-size: 0.78rem; white-space: nowrap; box-shadow: 0 6px 20px var(--shadow-md); pointer-events: none; }
.bar-slot:first-child .tip { left: 0; transform: none; }
.bar-slot:last-child .tip { left: auto; right: 0; transform: none; }
.table-view summary { cursor: pointer; font-size: 0.85rem; color: var(--text-secondary); }
.bar-slot { cursor: pointer; }
.bar-slot.picked .bar { outline: 2px solid var(--text-primary); outline-offset: 1px; }
.month-detail { margin: 0.6rem 0 1rem; padding: 1rem; border-radius: 12px; background: var(--bg-lighter); border: 1px solid var(--glass-border); }
.month-detail tr.ignored td { opacity: 0.6; }
.month-detail tfoot td { font-weight: 600; border-top: 1px solid var(--glass-border); }
.np-title { margin-top: 1rem; font-size: 0.95rem; }

/* tables */
.table-wrap { overflow-x: auto; }
/* the modpack & launcher tool (/admin/, same site), inside the "Modpack & launcher" tab */
.modpack-frame { display: block; width: 100%; height: 480px; margin-top: 0.4rem; border: 0; overflow: hidden; background: var(--bg); color-scheme: dark; }
table { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
th { text-align: left; font-weight: 500; color: var(--text-secondary); font-size: 0.76rem; text-transform: uppercase; letter-spacing: 0.05em; padding: 0.6rem; border-bottom: 1px solid var(--glass-border); white-space: nowrap; }
td { padding: 0.6rem; border-bottom: 1px solid var(--border-light); vertical-align: top; }
td.num { text-align: right; font-variant-numeric: tabular-nums; }
.id { font-size: 0.7rem; color: var(--text-secondary); font-family: monospace; }
.status { font-size: 0.76rem; padding: 0.1rem 0.5rem; border-radius: 6px; white-space: nowrap; border: 1px solid var(--glass-border); }
.status[data-status='ACTIVE'] { color: var(--sauge); border-color: rgba(143, 174, 139, 0.5); }
.status[data-status='CANCELLED'], .status[data-status='EXPIRED'] { color: #ff8a80; border-color: rgba(255, 138, 128, 0.4); }
.status[data-status='SUSPENDED'], .status[data-status='PENDING'] { color: var(--mandarine); border-color: rgba(242, 166, 90, 0.45); }
.link-form { display: flex; gap: 0.3rem; }
.up-note { color: var(--sauge); font-weight: 600; }
/* ---- dashboard ---- */
.dash-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 1rem; margin-bottom: 1rem; }
.dash-head h2 { margin: 0 0 0.2rem; }
.d-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.75rem; margin-bottom: 0.75rem; }
.d-kpi { display: flex; flex-direction: column; gap: 0.3rem; padding: 1rem 1.1rem; border-radius: 14px; background: var(--bg-card); border: 1px solid var(--glass-border); min-width: 0; }
.d-kpi.lead { background: rgba(212, 118, 78, 0.1); border-color: rgba(212, 118, 78, 0.35); }
.d-kpi .k-label { font-size: 0.76rem; color: var(--text-secondary); }
.d-kpi.lead .k-label { color: var(--terre-cuite-light); font-weight: 600; }
.d-kpi .k-value { font-family: 'Orbitron', sans-serif; font-size: 1.6rem; font-weight: 700; }
.d-kpi .k-sub { font-size: 0.76rem; color: var(--text-secondary); }
.d-kpi .meter { height: 6px; border-radius: 99px; background: rgba(255, 255, 255, 0.08); overflow: hidden; }
.d-kpi .meter .fill { height: 100%; background: var(--terre-cuite); }
/* dashboard colour words (own names: .warn is used by other parts of the panel) */
.d-up, .k-sub.d-up { color: var(--sauge); }
.d-down, .k-sub.d-down { color: #ff8a80; }
.d-warn, .k-sub.d-warn, .strong.d-warn { color: var(--mandarine); }
.d-row { display: grid; gap: 0.75rem; margin-bottom: 0.75rem; align-items: start; }
.d-row.two { grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr); }
.d-row.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.d-row.cal { grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); }
.d-card { position: relative; display: flex; flex-direction: column; gap: 0.75rem; padding: 1.1rem 1.2rem; border-radius: 14px; background: var(--bg-card); border: 1px solid var(--glass-border); min-width: 0; }
.d-card h3 { margin: 0; font-size: 0.95rem; }
.d-card-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0.5rem; }
.d-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 0.8rem; font-size: 0.74rem; color: var(--text-secondary); }
.d-legend > span { display: inline-flex; align-items: center; gap: 0.35rem; }
.sw { display: inline-block; width: 10px; height: 10px; border-radius: 3px; flex: none; margin-right: 0.3rem; vertical-align: -1px; }
.sw.dash { width: 14px; height: 0; border-radius: 0; border-top: 2px dashed #a89a90; }
.sw.line { width: 14px; height: 0; border-radius: 0; border-top: 2px solid #d4764e; }
.sw.line.dashed { border-top-style: dashed; }
.sw.line.grey { border-top: 2px dotted #8c7e74; }
.sw.ring { background: transparent; border: 2px solid var(--mandarine); box-sizing: border-box; }
.d-period { height: 28px; padding: 0 0.4rem; font-size: 0.76rem; }
/* months chart (HTML bars: text never stretches) */
.mchart, .dchart { position: relative; height: 230px; margin: 0.6rem 0 1.4rem 2.6rem; }
.m-grid { position: absolute; left: 0; right: 0; border-top: 1px solid rgba(255, 255, 255, 0.07); }
.m-grid span { position: absolute; right: calc(100% + 0.4rem); top: -0.55rem; font-size: 0.68rem; color: #8c7e74; white-space: nowrap; }
.m-red { position: absolute; left: 0; right: 0; border-top: 2px dashed #a89a90; z-index: 2; pointer-events: none; }
.m-red span { position: absolute; right: 0; bottom: 0.2rem; font-size: 0.7rem; color: #c9bdb2; }
.m-bars { position: absolute; inset: 0; display: flex; align-items: flex-end; gap: 4px; }
.m-slot { position: relative; flex: 1; height: 100%; display: flex; align-items: flex-end; justify-content: center; padding: 0; border: none; background: transparent; cursor: pointer; font: inherit; color: inherit; }
.m-slot:hover, .m-slot:focus-visible { background: rgba(255, 255, 255, 0.03); outline: none; }
.m-stack { position: relative; width: 58%; max-width: 48px; display: flex; flex-direction: column; gap: 2px; }
.m-sub { flex: 1; background: #d4764e; border-radius: 0; min-height: 2px; }
.m-shop { flex: none; background: #9085e9; border-radius: 4px 4px 0 0; }
.m-stack:not(:has(.m-shop)) .m-sub { border-radius: 4px 4px 0 0; }
.m-stack.est .m-sub { background: repeating-linear-gradient(45deg, #b05a35 0 4px, rgba(176, 90, 53, 0.45) 4px 8px); }
.m-slot.picked .m-stack { outline: 2px solid var(--text-primary); outline-offset: 2px; }
.m-val { position: absolute; bottom: calc(100% + 4px); left: 50%; transform: translateX(-50%); font-size: 0.7rem; font-weight: 600; white-space: nowrap; }
.m-label { position: absolute; bottom: -1.35rem; font-size: 0.7rem; color: var(--text-secondary); }
.tip { position: absolute; z-index: 5; bottom: 60%; left: 50%; transform: translateX(-50%); display: flex; flex-direction: column; gap: 0.25rem; padding: 0.6rem 0.75rem; border-radius: 10px; background: #2e2926; border: 1px solid rgba(212, 118, 78, 0.3); font-size: 0.74rem; white-space: nowrap; text-align: left; box-shadow: 0 8px 20px rgba(0, 0, 0, 0.35); pointer-events: none; }
.m-slot:first-child .tip { left: 0; transform: none; }
.m-slot:last-child .tip { left: auto; right: 0; transform: none; }
/* day by day chart */
.d-svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.d-today { position: absolute; width: 10px; height: 10px; margin: 0 0 -5px -5px; border-radius: 50%; background: #d4764e; box-shadow: 0 0 0 2px #262220; pointer-events: none; }
.d-hits { position: absolute; inset: 0; display: flex; }
.d-hit { flex: 1; }
.d-cross { position: absolute; top: 0; bottom: 0; width: 1px; background: #c9bdb2; pointer-events: none; }
.d-tip { top: 0.5rem; bottom: auto; }
.d-ticks span { position: absolute; bottom: -1.35rem; transform: translateX(-50%); font-size: 0.7rem; color: var(--text-secondary); }
/* horizontal bars */
.hbar { display: flex; flex-direction: column; gap: 0.35rem; }
.hbar-top { display: flex; justify-content: space-between; gap: 0.5rem; font-size: 0.84rem; }
.hbar-track { height: 10px; border-radius: 0 4px 4px 0; background: rgba(255, 255, 255, 0.06); }
.hbar-fill { height: 100%; border-radius: 0 4px 4px 0; background: #d4764e; min-width: 2px; }
.hbar-fill.shop { background: #9085e9; }
.d-sep { border-top: 1px solid rgba(212, 118, 78, 0.12); padding-top: 0.6rem; margin: 0; }
.d-more summary { cursor: pointer; font-size: 0.8rem; color: var(--terre-cuite-light); }
/* subscription payments per month */
.cchart { display: flex; align-items: flex-end; gap: 6px; height: 150px; margin-bottom: 1.3rem; border-bottom: 1px solid rgba(255, 255, 255, 0.1); }
.c-slot { position: relative; flex: 1; height: 100%; display: flex; align-items: flex-end; justify-content: center; }
.c-bar { position: relative; width: 60%; max-width: 36px; background: #d4764e; border-radius: 4px 4px 0 0; min-height: 2px; }
.c-val { position: absolute; bottom: calc(100% + 4px); left: 50%; transform: translateX(-50%); font-size: 0.72rem; font-weight: 600; }
.c-label { position: absolute; bottom: -1.3rem; font-size: 0.7rem; color: var(--text-secondary); }
/* renewal calendar */
.cal-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.cal-wd { font-size: 0.68rem; color: #8c7e74; text-align: center; }
.cal-day { height: 54px; display: flex; flex-direction: column; align-items: flex-start; justify-content: space-between; padding: 0.35rem 0.45rem; border-radius: 8px; border: 1px solid rgba(212, 118, 78, 0.1); background: rgba(255, 255, 255, 0.03); color: var(--text-primary); font: inherit; cursor: pointer; text-align: left; }
.cal-day.none { color: #8c7e74; }
.cal-day.fail { border: 2px solid var(--mandarine); background: rgba(242, 166, 90, 0.06); }
.cal-day.today { box-shadow: inset 0 0 0 2px var(--text-primary); }
.cal-day.sel { outline: 2px solid var(--terre-cuite-light); outline-offset: 1px; }
.cd-n { font-size: 0.76rem; font-weight: 600; }
.cd-a { font-size: 0.7rem; }
.cal-detail { display: flex; flex-direction: column; gap: 0.3rem; padding: 0.75rem 0.85rem; border-radius: 10px; background: var(--bg-lighter); font-size: 0.84rem; }
.pay-line.link { width: 100%; border: none; border-bottom: 1px solid rgba(212, 118, 78, 0.1); background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.pay-line.link:hover { color: var(--terre-cuite-light); }
.d-side { display: flex; flex-direction: column; gap: 0.75rem; min-width: 0; }
.d-card.todo { background: rgba(242, 166, 90, 0.08); border-color: rgba(242, 166, 90, 0.35); }
.d-card.todo h3 { color: var(--mandarine); }
.d-card.todo.calm { background: var(--bg-card); border-color: var(--glass-border); }
.d-card.todo.calm h3 { color: inherit; }
.todo-line { display: flex; justify-content: space-between; gap: 0.5rem; font-size: 0.84rem; }
.todo-line.off { color: var(--text-secondary); }
.owed { display: flex; flex-direction: column; gap: 0.3rem; padding-bottom: 0.7rem; border-bottom: 1px solid rgba(242, 166, 90, 0.25); }
.owed-who { padding: 0; border: none; background: none; color: inherit; font: inherit; font-size: 0.86rem; text-align: left; cursor: pointer; }
.owed-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.owed-text { margin: 0; }
.srv { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem; font-size: 0.74rem; color: var(--text-secondary); }
.srv > span { display: flex; flex-direction: column; gap: 0.15rem; }
.srv-v { display: flex; align-items: center; gap: 0.35rem; font-size: 0.92rem; font-weight: 600; color: var(--text-primary); }
.feed-line { display: flex; align-items: flex-start; gap: 0.6rem; padding: 0.4rem 0; border-top: 1px solid rgba(212, 118, 78, 0.08); font-size: 0.82rem; }
.fdot { width: 8px; height: 8px; border-radius: 50%; flex: none; margin-top: 0.35rem; }
.feed-text { flex: 1; min-width: 0; }
.feed-when { font-size: 0.74rem; color: #8c7e74; white-space: nowrap; }
@media (max-width: 1100px) {
  .d-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .d-row.two, .d-row.cal { grid-template-columns: minmax(0, 1fr); }
  .d-row.three { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 640px) {
  .d-kpis, .d-row.three { grid-template-columns: minmax(0, 1fr); }
  .cal-day { height: 44px; }
  .cd-a { display: none; }
}
/* ---- subscribers tab ---- */
.subs-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 1rem; margin-bottom: 1.1rem; }
.subs-head h2 { margin: 0 0 0.2rem; }
.subs-search { display: flex; align-items: center; gap: 0.6rem; width: 360px; max-width: 100%; height: 40px; padding: 0 0.75rem; border-radius: 10px; background: var(--bg-lighter); border: 1px solid rgba(212, 118, 78, 0.22); color: var(--text-secondary); }
.subs-search input { flex: 1; min-width: 0; border: none; outline: none; background: transparent; color: var(--text-primary); font: inherit; font-size: 0.85rem; padding: 0; }
.subs-search:focus-within { border-color: var(--terre-cuite); }
.subs-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.75rem; margin-bottom: 1.1rem; }
.kpi { display: flex; flex-direction: column; gap: 0.2rem; padding: 0.85rem 1rem; border-radius: 12px; background: var(--bg-card); border: 1px solid var(--glass-border); text-align: left; font: inherit; color: inherit; }
.kpi .k-label { font-size: 0.75rem; color: var(--text-secondary); }
.kpi .k-value { font-size: 1.35rem; font-weight: 700; }
.kpi .k-sub { font-size: 0.75rem; color: var(--text-secondary); }
.kpi.warn { cursor: pointer; background: rgba(242, 166, 90, 0.08); border-color: rgba(242, 166, 90, 0.35); }
.kpi.warn .k-label, .kpi.warn .k-value { color: var(--mandarine); }
.kpi.warn.zero { background: var(--bg-card); border-color: var(--glass-border); }
.kpi.warn.zero .k-label, .kpi.warn.zero .k-value { color: inherit; }
.subs-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem; border-bottom: 1px solid rgba(212, 118, 78, 0.14); margin-bottom: 0.4rem; }
.subs-views { display: flex; flex-wrap: wrap; gap: 0.2rem; }
.subs-views button { padding: 0.6rem 0.85rem; margin-bottom: -1px; border: none; border-bottom: 2px solid transparent; background: transparent; cursor: pointer; font: inherit; font-size: 0.84rem; font-weight: 500; color: var(--text-secondary); }
.subs-views button:hover { color: var(--text-primary); }
.subs-views button.on { color: var(--text-primary); font-weight: 600; border-bottom-color: var(--terre-cuite); }
.subs-views .count { margin-left: 0.35rem; padding: 0.05rem 0.45rem; border-radius: 999px; font-size: 0.7rem; background: rgba(255, 255, 255, 0.07); }
.subs-views button.warn .count { background: rgba(242, 166, 90, 0.18); color: var(--mandarine); }
.subs-sort { display: flex; align-items: center; gap: 0.5rem; padding-bottom: 0.45rem; font-size: 0.82rem; color: var(--text-secondary); }
.subs-sort select { height: 32px; padding: 0 0.5rem; font-size: 0.82rem; }
.subs-layout { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; align-items: start; margin-bottom: 1.6rem; }
.subs-layout.open { grid-template-columns: minmax(0, 1fr) 380px; }
.subs-table { display: flex; flex-direction: column; min-width: 0; }
.srow {
  display: grid; grid-template-columns: minmax(0, 2.2fr) minmax(0, 1.1fr) minmax(0, 1.3fr) minmax(0, 1.3fr) minmax(0, 0.9fr) 18px;
  gap: 1rem; align-items: center; width: 100%; padding: 0.7rem 0.85rem; text-align: left; font: inherit; font-size: 0.86rem; color: inherit;
  background: transparent; border: none; border-top: 1px solid rgba(212, 118, 78, 0.1); border-radius: 8px; cursor: pointer;
}
.srow:hover { background: rgba(255, 255, 255, 0.045); }
.srow.sel { background: rgba(212, 118, 78, 0.12); box-shadow: inset 3px 0 0 var(--terre-cuite); }
.srow.ended { opacity: 0.6; }
.srow.shead { cursor: default; border-top: none; padding-block: 0.4rem 0.55rem; font-size: 0.68rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-secondary); }
.srow.shead:hover { background: transparent; }
.srow .who { display: flex; align-items: center; gap: 0.7rem; min-width: 0; }
.who-text, .srow .cell { display: flex; flex-direction: column; min-width: 0; }
.srow .name, .sc-title .name { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.name.missing { color: var(--mandarine); font-style: italic; }
.srow .sub, .sc-title .sub { font-size: 0.76rem; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.srow .line { display: flex; align-items: center; gap: 0.45rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.strong { font-weight: 600; }
.sub.late { color: #ff8a80; }
.sub.paid { color: var(--sauge); }
.chev { color: var(--text-secondary); }
.head { width: 32px; height: 32px; flex: none; border-radius: 5px; image-rendering: pixelated; background: var(--bg-lighter); }
.head.big { width: 52px; height: 52px; border-radius: 8px; }
.head.none { display: grid; place-items: center; color: var(--mandarine); font-weight: 700; border: 1px dashed rgba(242, 166, 90, 0.5); }
.tdot, .sdot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; flex: none; margin-right: 0.1rem; }
.tdot[data-tier='Patron'] { background: #e8a030; }
.tdot[data-tier='Bienfaiteur'] { background: #55c8d8; }
.tdot[data-tier='Mecene'] { background: var(--sauge); }
.sdot[data-s='ok'] { background: var(--sauge); }
.sdot[data-s='warn'] { background: var(--mandarine); }
.sdot[data-s='off'] { background: #8c7e74; }
.st-warn { color: var(--mandarine); }
.st-off { color: var(--text-secondary); }
.empty { padding: 1.2rem 0.85rem; }
.sub-card {
  position: sticky; top: 76px; display: flex; flex-direction: column; gap: 1.1rem; padding: 1.2rem;
  border-radius: 14px; background: var(--bg-lighter); border: 1px solid rgba(212, 118, 78, 0.18); max-height: calc(100vh - 96px); overflow: auto;
}
.sc-head { display: flex; align-items: flex-start; gap: 0.8rem; }
.sc-title { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 0.2rem; }
.sc-title .name { font-size: 1.1rem; }
.sc-title .sub { display: flex; align-items: center; gap: 0.4rem; }
.icon-btn { width: 32px; height: 32px; flex: none; display: grid; place-items: center; border-radius: 8px; border: 1px solid rgba(212, 118, 78, 0.22); background: transparent; color: var(--text-secondary); cursor: pointer; }
.icon-btn:hover { color: var(--text-primary); border-color: var(--terre-cuite); }
.icon-btn.sm { width: 26px; height: 26px; border-radius: 6px; }
.sc-alert { display: flex; flex-direction: column; gap: 0.55rem; margin: 0; padding: 0.75rem 0.85rem; border-radius: 10px; font-size: 0.82rem; color: var(--mandarine); background: rgba(242, 166, 90, 0.08); border: 1px solid rgba(242, 166, 90, 0.35); }
.sc-link { display: flex; gap: 0.5rem; }
.sc-link input { flex: 1; min-width: 0; }
.sub-card h3 { margin: 0 0 0.55rem; font-size: 0.7rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-secondary); }
.sub-card dl { margin: 0; display: grid; grid-template-columns: 130px minmax(0, 1fr); row-gap: 0.45rem; font-size: 0.84rem; }
.sub-card dt { color: var(--text-secondary); }
.sub-card dd { margin: 0; display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; min-width: 0; }
.sub-card dd.wrap { overflow-wrap: anywhere; }
.sub-card .idline code { font-size: 0.76rem; }
.pay-line { display: flex; justify-content: space-between; gap: 0.75rem; padding: 0.45rem 0; border-bottom: 1px solid rgba(212, 118, 78, 0.1); font-size: 0.84rem; }
.sc-actions { display: flex; flex-direction: column; gap: 0.5rem; }
.sc-actions .btn { justify-content: center; }
@media (max-width: 1180px) {
  .subs-layout.open { grid-template-columns: minmax(0, 1fr) 340px; }
  .srow { grid-template-columns: minmax(0, 2fr) minmax(0, 1.1fr) minmax(0, 1.3fr) minmax(0, 1.2fr) 18px; }
  .srow > :nth-child(5) { display: none; }
}
@media (max-width: 900px) {
  .subs-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  /* the card covers the screen; the list stays underneath */
  .subs-layout.open { grid-template-columns: minmax(0, 1fr); }
  .sub-card { position: fixed; inset: 0; z-index: 50; top: 0; max-height: none; border-radius: 0; }
}
@media (max-width: 640px) {
  .srow { grid-template-columns: minmax(0, 1fr) auto; }
  .srow.shead { display: none; }
  .srow > :nth-child(2), .srow > :nth-child(3), .srow > :nth-child(5), .srow .chev { display: none; }
  .srow > :nth-child(4) { text-align: right; }
}
.give-form { display: flex; flex-direction: column; gap: 0.6rem; margin-bottom: 1.2rem; }
.give-form h3 { margin: 0; }
.give-row { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.give-row input, .give-row select { padding: 0.45rem 0.6rem; font-size: 0.88rem; }
.give-row .give-count { width: 5rem; }
.link-form input { width: 9rem; padding: 0.35rem 0.5rem; font-size: 0.82rem; }
.search { min-width: 220px; }
.import { margin-top: 1.2rem; display: flex; flex-direction: column; gap: 0.6rem; max-width: 640px; }
.import textarea { font: inherit; font-size: 0.85rem; font-family: monospace; background: var(--bg-lighter); color: var(--text-primary); border: 1px solid var(--glass-border); border-radius: 10px; padding: 0.6rem 0.8rem; resize: vertical; }
.import button { align-self: flex-start; }
.plain { list-style: none; display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.9rem; }
.actions { display: flex; flex-wrap: wrap; gap: 0.7rem; align-items: center; }
.actions p { flex-basis: 100%; }
.narrow { max-width: 440px; display: flex; flex-direction: column; gap: 0.7rem; }
.narrow h3 { display: flex; align-items: center; gap: 0.6rem; }
.qr { width: 240px; height: 240px; border-radius: 10px; background: #fff; padding: 6px; image-rendering: pixelated; }
.key { font-family: monospace; font-size: 0.85rem; background: var(--bg-lighter); padding: 0.15rem 0.4rem; border-radius: 6px; word-break: break-all; }
.steps { padding-left: 1.2rem; font-size: 0.88rem; }
.row { display: flex; gap: 0.5rem; }
.row input { width: 8rem; letter-spacing: 0.2em; text-align: center; }
.col { display: flex; flex-direction: column; gap: 0.6rem; }
.code { letter-spacing: 0.25em; text-align: center; }
.small-tiles .tile { min-height: 0; }

@media (max-width: 720px) {
  .tile.hero { grid-column: auto; }
  .top { padding: 0.6rem 16px; }
  .body { padding: 1rem 16px; }
  .chart { margin-left: 2.4rem; }
}
</style>
