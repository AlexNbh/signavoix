import { ls } from './store.js';
// Contribuer à la recherche : envoyer ses signes (POINTS seulement, jamais d'image) pour entraîner
// une vraie reconnaissance de la LSF française, avec l'accord explicite de la personne.
//
// Ce qui part : pour chaque exemple choisi, le mot, les points des mains, du buste et 12 repères du visage
// (+ expressions), image par image (format raw.js), main dominante, version de l'app, jour d'envoi.
// Ce qui ne part pas : vidéo, photo, nom, adresse, téléphone, lieu. Un identifiant au hasard relie les
// envois d'une même personne (pour que l'entraînement teste sur des personnes jamais vues) et permet,
// avec un secret gardé sur le téléphone, de tout retirer plus tard.
//
// Serveur : voir COLLECTE.md (Supabase : une table en écriture seule + une fonction de retrait).
const LOCAL = 'sv_collect', CONSENT_VERSION = 1, APP = 'signavoix-2026-12';

const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
async function sha256(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join(''); }
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

export async function loadCollect(url = 'collecte.json') {
  let cfg = {}; try { const r = await fetch(url, { cache: 'no-store' }); if (r.ok) cfg = await r.json(); } catch {}
  let st = {}; try { st = JSON.parse(ls.getItem(LOCAL) || '{}'); } catch {}
  const save = () => ls.setItem(LOCAL, JSON.stringify(st));
  const open = !!(cfg.ouvert && cfg.endpoint && cfg.cle && cfg.responsable && cfg.contact);

  // les exemples disponibles (avec points bruts), par mot ; n = combien n'ont pas encore été envoyés
  function inventory(vocab) {
    const sent = new Set(st.sent || []);
    return vocab.map(v => {
      const items = (v.raw || []).map((r, i) => r && { r, auto: !!v.auto?.[i], h: hash(r) }).filter(Boolean);
      return { id: v.id, text: v.text, items, n: items.filter(x => !sent.has(x.h)).length };
    }).filter(w => w.items.length);
  }
  function rows(vocab, ids, { leftHanded = false, onlyNew = true } = {}) {
    const sent = new Set(st.sent || []), day = new Date().toISOString().slice(0, 10);
    return inventory(vocab).filter(w => ids.includes(w.id)).flatMap(w => w.items.filter(x => !onlyNew || !sent.has(x.h))
      .map(x => ({ mot: w.text.slice(0, 80), raw: x.r, auto: x.auto, gaucher: !!leftHanded, app: APP, jour: day, _h: x.h })));
  }

  return {
    open, cfg, consentVersion: CONSENT_VERSION,
    consented: () => st.consent?.version === CONSENT_VERSION,
    hasSent: () => !!(st.sent && st.sent.length),
    inventory,
    giveConsent() { st.consent = { version: CONSENT_VERSION, date: new Date().toISOString() }; st.id ||= rand(16); st.secret ||= rand(24); save(); },
    withdrawConsent() { delete st.consent; save(); },
    // fichier de contribution (sans serveur) : la personne le garde ou l'envoie elle-même
    async file(vocab, ids, opts) {
      if (!st.id) { st.id = rand(16); st.secret = rand(24); save(); }
      const R = rows(vocab, ids, { ...opts, onlyNew: false }).map(({ _h, ...r }) => ({ ...r, contrib: st.id }));
      return new File([JSON.stringify({ format: 'signavoix-contribution', version: 1, consentement: st.consent || null, licence: cfg.licence || null, signes: R })],
        `signavoix-contribution-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
    },
    // envoi au serveur, par petits paquets ; renvoie le nombre d'exemples envoyés
    async send(vocab, ids, opts, onProgress) {
      if (!open) throw new Error('collecte fermée');
      if (!this.consented()) throw new Error('accord manquant');
      const R = rows(vocab, ids, opts), sh = await sha256(st.secret);
      let done = 0;
      for (let i = 0; i < R.length; i += 10) {
        const part = R.slice(i, i + 10);
        const body = part.map(({ _h, ...r }) => ({ ...r, contrib: st.id, secret_hash: sh, consentement: CONSENT_VERSION }));
        const res = await fetch(cfg.endpoint.replace(/\/$/, '') + '/rest/v1/signes', {
          method: 'POST', headers: { apikey: cfg.cle, Authorization: 'Bearer ' + cfg.cle, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(body)
        });
        if (!res.ok) throw new Error('serveur ' + res.status);
        (st.sent ||= []).push(...part.map(x => x._h)); save(); done += part.length; onProgress?.(done, R.length);
      }
      return done;
    },
    // retrait : tout ce qui a été envoyé depuis ce téléphone est effacé du serveur
    async removeAll() {
      if (!st.id || !st.secret) return 0;
      const res = await fetch(cfg.endpoint.replace(/\/$/, '') + '/rest/v1/rpc/retirer_mes_signes', {
        method: 'POST', headers: { apikey: cfg.cle, Authorization: 'Bearer ' + cfg.cle, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_contrib: st.id, p_secret: st.secret })
      });
      if (!res.ok) throw new Error('serveur ' + res.status);
      const n = await res.json().catch(() => 0);
      st.sent = []; delete st.consent; save(); return n;
    }
  };
}
