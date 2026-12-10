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
          <div class="head-row">
            <h2>Tableau de bord</h2>
            <span class="muted small">{{ data ? 'Mis à jour ' + ago(data.generatedAt) : 'Chargement…' }}</span>
            <button class="btn ghost small" :disabled="refreshing" @click="load(true)">{{ refreshing ? 'Actualisation…' : 'Actualiser depuis PayPal' }}</button>
          </div>

          <div v-if="data" class="alerts">
            <p v-if="twoFactor === false" class="banner warn">
              La double authentification n'est pas activée : avec le seul mot de passe, quelqu'un qui le devine voit tous les abonnés et leurs e-mails.
              <a href="#" @click.prevent="tab = 'settings'">L'activer (QR code)</a>
            </p>
            <p v-if="data.paypal.historyOk" class="banner ok">
              Historique PayPal réel chargé (depuis {{ monthName(data.paypal.historyFrom) }}) : les montants sont ceux encaissés, plus aucune estimation.
              <template v-if="data.paypal.unmatched"> {{ data.paypal.unmatched }} paiement(s) d'abonnement sans identifiant d'abonnement : comptés dans les mois, pas dans les totaux par abonné.</template>
            </p>
            <p v-if="data.paypal.error" class="banner warn">
              Historique PayPal indisponible ({{ data.paypal.error.message }}).
              <template v-if="data.paypal.error.status === 403">
                Activez <strong>Transaction search</strong> dans developer.paypal.com → Live → Default App → Features, puis attendez quelques heures.
                En attendant, seuls les paiements reçus depuis la mise en place du webhook sont comptés.
              </template>
            </p>
            <p v-if="data.unlinked" class="banner warn">
              {{ data.unlinked }} abonné(s) actif(s) sans pseudo : leur grade n'est pas renouvelé automatiquement.
              <a href="#" @click.prevent="tab = 'subs'; filter = 'todo'">Les lier</a>
            </p>
            <p v-if="ranksDown" class="banner warn">
              Le serveur Minecraft n'a pas contacté le site depuis {{ data.ranksLastPoll ? ago(data.ranksLastPoll) : 'le dernier redémarrage du site' }}
              (config/ranks-boutique-web.json ou serveur éteint).
            </p>
          </div>

          <div v-if="data" class="tiles">
            <div class="tile hero">
              <span class="label">Perçu ce mois-ci</span>
              <span class="value">{{ eur(data.thisMonth.net) }}</span>
              <span class="sub">{{ eur(data.thisMonth.gross) }} brut − {{ eur(data.thisMonth.fee) }} de frais PayPal · {{ data.thisMonth.payments }} paiement(s)</span>
              <span class="sub">dont {{ eur(data.thisMonth.net - data.thisMonth.shopNet) }} de grades · {{ eur(data.thisMonth.shopNet) }} de boutique (items)</span>
              <span v-if="data.thisMonth.estimated" class="sub est-note">dont {{ data.thisMonth.estimated }} reconstitué(s) d'après les abonnements (frais estimés)</span>
              <span class="sub" :class="delta >= 0 ? 'up' : 'down'">
                {{ delta >= 0 ? '▲' : '▼' }} {{ eur(Math.abs(delta)) }} par rapport à {{ monthName(data.prevMonth.month) }} ({{ eur(data.prevMonth.net) }})
              </span>
            </div>
            <div class="tile goal" :class="{ reached: goalPct >= 100 }">
              <span class="label">Ligne rouge : frais du serveur</span>
              <span class="value">{{ Math.floor(goalPct) }} %</span>
              <div class="meter" role="meter" :aria-valuenow="Math.round(goalPct)" aria-valuemin="0" aria-valuemax="100" aria-label="Frais du serveur couverts ce mois-ci">
                <div class="fill" :style="{ width: Math.min(100, goalPct) + '%' }" />
              </div>
              <span class="sub">{{ eur(data.thisMonth.net) }} perçus sur {{ eur(data.monthlyCost) }} ce mois-ci
                {{ goalPct >= 100 ? '· couverts ✓' : '· il manque ' + eur(data.monthlyCost - data.thisMonth.net) }}</span>
              <span class="sub" :class="data.mrrNet >= data.monthlyCost ? 'up' : 'down'">
                Si tous les abonnés actifs renouvellent : {{ eur(data.mrrNet) }} net
                ({{ data.mrrNet >= data.monthlyCost ? 'ligne rouge dépassée de ' + eur(data.mrrNet - data.monthlyCost) : 'il manquerait ' + eur(data.monthlyCost - data.mrrNet) }})
              </span>
            </div>
            <div class="tile">
              <span class="label">Objectif public du site</span>
              <span class="value">{{ data.publicGoal ? Math.min(100, Math.floor(Math.max(0, data.thisMonth.net) / data.publicGoal * 100)) : 0 }} %</span>
              <span class="sub">de {{ eur(data.publicGoal) }} (jauge affichée aux joueurs, en pourcentage seulement ; mise à jour toutes les 10 min)</span>
            </div>
            <div class="tile shop">
              <span class="label">Boutique ce mois-ci <span class="muted">(items, hors grades)</span></span>
              <span class="value">{{ eur(data.thisMonth.shopNet) }}</span>
              <span class="sub">{{ data.thisMonth.shopPayments }} achat(s) · {{ eur(data.thisMonth.shopGross) }} brut − {{ eur(data.thisMonth.shopFee) }} de frais</span>
              <span class="sub">
                <span class="tier-chip" data-tier="superkey">♦ Super clefs : {{ data.shop.kinds.superkey.units }} ({{ data.shop.kinds.superkey.purchases }} achat(s), {{ eur(data.shop.kinds.superkey.net) }})</span>
                <span class="tier-chip" data-tier="bomb">💣 Bombes : {{ data.shop.kinds.bomb.units }} ({{ data.shop.kinds.bomb.purchases }} achat(s), {{ eur(data.shop.kinds.bomb.net) }})</span>
              </span>
              <span class="sub">{{ monthName(data.prevMonth.month) }} : {{ eur(data.prevMonth.shopNet) }} ({{ data.prevMonth.shopPayments }} achat(s))</span>
            </div>
            <div class="tile">
              <span class="label">Abonnés actifs</span>
              <span class="value">{{ data.activeCount }}</span>
              <span class="sub">
                <span v-for="(n, tier) in data.byTier" :key="tier" class="tier-chip" :data-tier="tier">{{ tier }} {{ n }}</span>
              </span>
              <span v-if="data.unpaidCount" class="sub down">
                dont {{ data.unpaidCount }} en impayé (paiement échoué, PayPal réessaie) · <a href="#" @click.prevent="tab = 'subs'; filter = 'todo'">voir</a>
              </span>
            </div>
            <div class="tile">
              <span class="label">Revenu mensuel attendu</span>
              <span class="value">{{ eur(data.mrr) }}</span>
              <span class="sub">si tous les abonnés à jour renouvellent (brut, impayés exclus)</span>
            </div>
            <div class="tile">
              <span class="label">Joueurs en ligne</span>
              <span class="value">{{ players ? players.players : '—' }}<small v-if="players">/{{ players.max }}</small></span>
              <span class="sub">Serveur : {{ data.ranksLastPoll ? 'liaison boutique ' + ago(data.ranksLastPoll) : 'liaison boutique inconnue' }}</span>
            </div>
          </div>

          <div v-if="data" class="card chart-card">
            <h3>Argent perçu par mois <span class="muted small">(net, après frais PayPal)</span></h3>
            <div class="chart" role="img" :aria-label="'Argent perçu net sur 12 mois, maximum ' + eur(chartMax)">
              <div class="grid-line" v-for="g in gridLines" :key="g" :style="{ bottom: (g / chartMax) * 100 + '%' }"><span>{{ eurShort(g) }}</span></div>
              <div v-if="data.monthlyCost" class="goal-line" :style="{ bottom: (data.monthlyCost / chartMax) * 100 + '%' }">
                <span>Ligne rouge {{ eur(data.monthlyCost) }}</span>
              </div>
              <div class="bars">
                <div v-for="m in data.months" :key="m.month" class="bar-slot" tabindex="0" role="button" :class="{ picked: detail?.month === m.month }"
                     @mouseenter="hover = m" @mouseleave="hover = null" @focus="hover = m" @blur="hover = null"
                     @click="openMonth(m.month)" @keydown.enter="openMonth(m.month)">
                  <div class="bar" :class="{ current: m.month === data.thisMonth.month, est: m.estimated && m.estimated === m.payments }" :style="{ height: Math.max(0, m.net) / chartMax * 100 + '%' }">
                    <div v-if="m.shopNet > 0 && m.net > 0" class="bar-shop" :style="{ height: Math.min(100, m.shopNet / m.net * 100) + '%' }" />
                  </div>
                  <span class="bar-label">{{ monthShort(m.month) }}</span>
                  <div v-if="hover === m" class="tip">
                    <strong>{{ monthName(m.month) }}</strong>
                    <span>Net {{ eur(m.net) }}</span>
                    <span class="muted">Brut {{ eur(m.gross) }} · frais {{ eur(m.fee) }}</span>
                    <span class="muted">{{ m.payments }} paiement(s){{ m.refunds ? ' · ' + m.refunds + ' remboursement(s)' : '' }}</span>
                    <span><i class="key grade" /> Abonnements {{ eur(m.net - m.shopNet) }}</span>
                    <span><i class="key shop" /> Boutique {{ eur(m.shopNet) }}{{ m.shopPayments ? ' (' + m.shopPayments + ' achat(s))' : '' }}</span>
                    <span v-if="m.estimated" class="muted">dont {{ m.estimated }} reconstitué(s), frais estimés</span>
                    <span :class="m.net >= data.monthlyCost ? 'okText' : 'error'">{{ m.net >= data.monthlyCost ? 'Frais du serveur couverts' : 'Il manquait ' + eur(data.monthlyCost - m.net) }}</span>
                  </div>
                </div>
              </div>
            </div>
            <p class="muted small chart-legend"><span><i class="key grade" /> Abonnements (grades)</span> <span><i class="key shop" /> Boutique (Super clefs, bombes)</span></p>
            <p v-if="data.months.some((m: any) => m.estimated)" class="muted small est-legend">
              <span class="swatch" /> Barres hachurées : mois reconstitués d'après les abonnements (prix du grade × mois payés comptés par PayPal ;
              frais PayPal estimés à 2,9 % + 0,35 €). Les vrais montants les remplacent dès que l'historique PayPal est accessible.
            </p>
            <p class="muted small">Cliquez sur un mois pour voir chaque transaction PayPal, comptée ou non, et pourquoi.</p>
            <div v-if="detail" class="month-detail">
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
                  <li v-for="n in detail.notPaid" :key="n.sub">
                    <strong>{{ n.pseudo || n.payer || n.sub }}</strong> — {{ n.tier }} · abonné depuis {{ date(n.since) }} · dernier paiement {{ date(n.lastPayment) }}
                  </li>
                </ul>
              </template>
            </div>
            <details class="table-view">
              <summary>Voir le tableau</summary>
              <table>
                <thead><tr><th>Mois</th><th>Paiements</th><th>dont estimés</th><th>Brut</th><th>Frais</th><th>Net</th><th>dont boutique (net)</th></tr></thead>
                <tbody>
                  <tr v-for="m in [...data.months].reverse()" :key="m.month">
                    <td>{{ monthName(m.month) }}</td><td>{{ m.payments }}</td><td>{{ m.estimated || '' }}</td><td>{{ eur(m.gross) }}</td><td>{{ eur(m.fee) }}</td><td>{{ eur(m.net) }}</td><td>{{ m.shopPayments ? eur(m.shopNet) + ' (' + m.shopPayments + ')' : '' }}</td>
                  </tr>
                </tbody>
              </table>
            </details>
          </div>

          <div v-if="data" class="card">
            <h3>Achats boutique de {{ monthName(data.thisMonth.month) }} <span class="muted small">(Super clefs et bombes)</span></h3>
            <p v-if="!data.shop.purchases.length" class="muted">Aucun achat d'item ce mois-ci.</p>
            <div v-else class="table-wrap">
              <table>
                <thead><tr><th>Date</th><th>Joueur</th><th>Achat</th><th>Prix</th><th>Livraison en jeu</th></tr></thead>
                <tbody>
                  <tr v-for="b in data.shop.purchases" :key="b.id">
                    <td>{{ dateTime(b.time) }}</td>
                    <td><strong>{{ b.pseudo || '—' }}</strong><div class="id">{{ b.id }}</div></td>
                    <td>{{ b.kind === 'superkey' ? '♦' : '💣' }} {{ b.label }}</td>
                    <td class="num">{{ eur(b.gross) }}</td>
                    <td>
                      <span v-if="b.delivery === 'done'" class="status" data-status="ACTIVE">Livré</span>
                      <span v-else-if="b.delivery === 'failed'" class="status" data-status="CANCELLED">Échec</span>
                      <span v-else-if="b.delivery === 'pending'" class="status" data-status="PENDING">En attente</span>
                      <span v-else class="muted small">—</span>
                      <div v-if="b.message" class="small muted">{{ b.message }}</div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div v-if="data" class="card">
            <h3>Prochains renouvellements <span class="muted small">(7 jours)</span></h3>
            <p v-if="!upcoming.length" class="muted">Aucun dans les 7 prochains jours.</p>
            <ul v-else class="plain">
              <li v-for="s in upcoming" :key="s.id">
                <strong>{{ s.pseudo || s.payerName || s.id }}</strong> — {{ s.tier }} {{ eur(s.price) }} le {{ date(s.nextBilling) }}
              </li>
            </ul>
          </div>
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
                    <button class="btn small primary" :disabled="linking === selSub.id">Lier</button>
                  </span>
                </form>
                <p v-if="selSub.unpaid && isLive(selSub)" class="sc-alert">Paiement en échec : PayPal réessaie, le grade reste en jeu quelques jours.</p>
                <p v-if="selSub.upgradeIssue" class="sc-alert">Montée de grade à vérifier : {{ selSub.upgradeIssue === 'payer' ? 'payée par un autre compte PayPal' : selSub.upgradeIssue === 'cancel' ? "l'ancien abonnement n'a pas pu être résilié" : selSub.upgradeIssue }}.</p>
                <p v-if="linkMsg" class="banner" :class="linkMsg.ok ? 'ok' : 'bad'">{{ linkMsg.text }}</p>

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
const hover = ref<any>(null)
const search = ref('')
const filter = ref('live')
const linkInput = reactive<Record<string, string>>({})
const linking = ref('')
const detail = ref<any>(null)
const linkMsg = ref<{ ok: boolean; text: string } | null>(null)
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
    linkMsg.value = { ok: true, text: `${id} lié à ${pseudo}` + (r.queued ? ` : grade envoyé pour ${r.days} jours (appliqué d'ici 90 s, ou à sa prochaine connexion).` : ' (abonnement non actif : pas de grade envoyé).') }
    await load(false)
  } catch (e) {
    linkMsg.value = { ok: false, text: errText(e) }
  } finally {
    linking.value = ''
  }
}

async function importSubs() {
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
const delta = computed(() => (data.value ? data.value.thisMonth.net - data.value.prevMonth.net : 0))
const ranksDown = computed(() => data.value && (!data.value.ranksLastPoll || Date.now() - data.value.ranksLastPoll > 10 * 60_000))
const goalPct = computed(() => (data.value?.monthlyCost ? Math.max(0, data.value.thisMonth.net) / data.value.monthlyCost * 100 : 0))
const chartMax = computed(() => {
  const m = Math.max(10, (data.value?.monthlyCost ?? 0) * 1.1, ...(data.value?.months ?? []).map((x: any) => x.net))
  const step = m > 200 ? 50 : m > 80 ? 20 : 10
  return Math.ceil(m / step) * step
})
const gridLines = computed(() => [0.25, 0.5, 0.75, 1].map((f) => Math.round(chartMax.value * f)))
const upcoming = computed(() => (data.value?.subscribers ?? [])
  .filter((s: any) => s.nextBilling && new Date(s.nextBilling).getTime() - Date.now() < 7 * 86_400_000)
  .sort((a: any, b: any) => a.nextBilling.localeCompare(b.nextBilling)))
// ---- subscribers tab (owner 2026-12-10): views, key figures, sort, the selected subscriber's card
const subSort = ref('renew')
const selId = ref('')
const copied = ref('')
const DAY_MS = 86_400_000
const TIER_FR: Record<string, string> = { Mecene: 'Mécène', Bienfaiteur: 'Bienfaiteur', Patron: 'Patron' }
const tierLabel = (t: string) => TIER_FR[t] ?? t
const isLive = (s: any) => s.status === 'ACTIVE' && !s.upgradedTo // a replaced subscription stays ACTIVE a moment at PayPal
const sameMonth = (iso: any, ref = new Date()) => { if (!iso) return false; const d = new Date(iso); return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth() }
const relDays = (iso: any) => (iso ? Math.ceil((Date.parse(iso) - Date.now()) / DAY_MS) : 9999)
const paidThisMonth = (s: any) => isLive(s) && sameMonth(s.lastPayment)
const needsCare = (s: any) => isLive(s) && (s.unpaid || !s.pseudo || !!s.upgradeIssue)
const monthWord = computed(() => new Date().toLocaleDateString('fr-FR', { month: 'long' }))
function subState(s: any): { key: string; label: string } {
  if (s.upgradedTo) return { key: 'off', label: 'Remplacé' }
  if (s.status !== 'ACTIVE') return { key: 'off', label: STATUS[s.status] || s.status }
  if (s.unpaid) return { key: 'warn', label: 'Impayé' }
  if (!s.pseudo) return { key: 'warn', label: 'Actif · pseudo à lier' }
  return { key: 'ok', label: 'Actif' }
}
function renewLabel(s: any): string {
  if (!isLive(s)) return s.upgradedTo ? 'montée de grade' : 'dernier paiement'
  if (paidThisMonth(s)) return `payé le ${new Date(s.lastPayment).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} ✓`
  const d = relDays(s.nextBilling)
  return d === 9999 ? '' : d < 0 ? `en retard de ${-d} j` : d === 0 ? "aujourd'hui" : d === 1 ? 'demain' : `dans ${d} j`
}
const renewClass = (s: any) => (isLive(s) && !paidThisMonth(s) && relDays(s.nextBilling) < 0 ? 'late' : paidThisMonth(s) ? 'paid' : '')
const SUB_VIEWS: { id: string; label: () => string; test: (s: any) => boolean; always?: boolean }[] = [
  { id: 'live', label: () => 'En cours', test: isLive, always: true },
  { id: 'todo', label: () => 'À traiter', test: needsCare, always: true },
  { id: 'month', label: () => `À renouveler en ${monthWord.value}`, test: (s) => isLive(s) && !paidThisMonth(s) && (sameMonth(s.nextBilling) || relDays(s.nextBilling) < 0), always: true },
  { id: 'upgrades', label: () => 'Montées de grade', test: (s) => !!(s.upgradedFrom || s.upgradedTo) },
  { id: 'ended', label: () => 'Terminés', test: (s) => !isLive(s), always: true },
]
const allSubs = computed<any[]>(() => data.value?.subscribers ?? [])
const subViews = computed(() => SUB_VIEWS.map((v) => ({ id: v.id, label: v.label(), n: allSubs.value.filter(v.test).length, always: v.always }))
  .filter((v) => v.always || v.n || filter.value === v.id))
const subStats = computed(() => {
  const live = allSubs.value.filter(isLive)
  const toRenew = live.filter((s) => !paidThisMonth(s) && sameMonth(s.nextBilling) && relDays(s.nextBilling) >= 0)
  const paid = live.filter(paidThisMonth)
  return {
    live: live.length,
    toRenew: toRenew.length, toRenewSum: toRenew.reduce((n, s) => n + s.price, 0), soon: toRenew.filter((s) => relDays(s.nextBilling) <= 2).length,
    paid: paid.length, paidSum: paid.reduce((n, s) => n + (s.payments?.[0]?.gross ?? s.price), 0), upgrades: paid.filter((s) => s.upgradedFrom).length,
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
async function copyId(id: string) {
  try { await navigator.clipboard.writeText(id); copied.value = id; setTimeout(() => { if (copied.value === id) copied.value = '' }, 1500) } catch { /* no clipboard */ }
}
function giveTo(pseudo: string) {
  giveForm.pseudo = pseudo
  tab.value = 'server'
  nextTick(() => document.querySelector('.give-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

// ---- formatting (French, Paris time)
const fmtEur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })
const eur = (n: number) => fmtEur.format(n || 0)
const eurShort = (n: number) => `${n} €`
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
