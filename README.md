# Medi-Care — Gestion de cabinet médical

Application web de démonstration pour la gestion d'un cabinet médical : patients, rendez-vous, dossiers médicaux et facturation, avec trois rôles (médecin, secrétaire, patient).

**Démo en ligne :** https://benalayarania.github.io/Medi-care/

> ⚠️ **Démo front-end uniquement.** Il n'y a ni serveur, ni base de données, ni authentification réelle. Les rôles se changent avec un sélecteur et les données (fictives) sont stockées dans le `localStorage` du navigateur. N'y saisissez pas de vraies données de santé.

## Fonctionnalités

- **Tableau de bord** : rendez-vous du jour, à venir, montant impayé
- **Patients** : ajout avec validation, suppression (en cascade : rendez-vous, dossiers, factures)
- **Rendez-vous** : planification avec détection des créneaux déjà pris, statuts prévu / terminé / annulé
- **Dossiers médicaux** : diagnostic et prescription par consultation
- **Facturation** : factures, statut payée/impayée, totaux
- **Rôles et permissions** (appliqués aussi au moment de l'action, pas seulement dans l'interface) :

| Rôle | Patients | Rendez-vous | Dossiers | Facturation |
|---|---|---|---|---|
| Médecin | lecture/écriture | lecture/écriture | lecture/écriture | lecture/écriture |
| Secrétaire | lecture/écriture | lecture/écriture | **aucun accès** | lecture/écriture |
| Patient | — | lecture (ses données) | lecture (ses données) | lecture (ses données) |

- Accessibilité : lien d'évitement, libellés de formulaires, messages d'erreur associés aux champs, focus visible, `prefers-reduced-motion`
- Les valeurs saisies sont échappées avant affichage (protection contre l'injection HTML)

## Technologies

HTML5, CSS3, JavaScript (vanilla, sans dépendance ni build). Tests avec le lanceur intégré de Node.js (`node:test`).

## Structure

```
.
├── index.html
├── css/style.css
├── js/
│   ├── logic.js     # Logique pure : validation, conflits de créneaux, totaux, permissions
│   └── app.js       # Interface et gestion du stockage local
├── tests/logic.test.js
└── package.json
```

## Lancer en local

```bash
git clone https://github.com/benalayarania/Medi-care.git
cd Medi-care
python -m http.server 8080
```

Puis ouvrir http://localhost:8080.

## Tests

Node.js 18+ requis, aucune installation de dépendances.

```bash
npm test
```

Les 11 tests couvrent la logique métier (`js/logic.js`) : validation des dates/heures, conflits de rendez-vous, totaux de facturation, suppression en cascade, permissions par rôle et échappement HTML. **L'interface (`js/app.js`) n'a pas de tests automatisés.**

## Limites et pistes d'amélioration

- Pas de backend : ajouter une API (Node/Express ou Laravel) et une base MySQL, avec une vraie authentification
- Pas de modification des enregistrements existants (ajout/suppression seulement)
- Le rôle « Patient » voit les données d'un patient fictif fixe
- Tests d'interface (navigateur) à ajouter

## Auteur

Rania Ben Alaya — [@benalayarania](https://github.com/benalayarania)
## License

Released under the [MIT License](LICENSE).

