# Medi-Care

Application web de démonstration pour gérer un petit cabinet médical : patients, agenda, dossiers médicaux et facturation, avec trois rôles.

**Démo en ligne : https://benalayarania.github.io/Medi-care/**

![Tableau de bord](docs/dashboard.png)

> **Projet de démonstration, entièrement dans le navigateur.** Pas de serveur, pas de vraie authentification, aucun lien avec un établissement de santé. Tous les patients sont fictifs. Les rôles montrent le comportement de l'interface, ils ne protègent pas les données. N'y saisissez pas de vraies données de santé.

*English: a clinic management demo (patients, calendar, medical records, invoices, three roles). Front-end only, fictitious data, interface in French.*

## Fonctionnalités

- **Tableau de bord** : journée en cours, encaissements sur six mois, prochains rendez-vous, factures en retard
- **Patients** : fiches complètes, allergies mises en évidence, historique par patient
- **Agenda** : vue semaine et vue liste ; un clic sur un créneau vide planifie à cette heure
- **Contrôle des créneaux** : chevauchements selon la durée, horaires d'ouverture, dimanche fermé, premier créneau libre proposé
- **Dossiers médicaux** : diagnostic, prescription, observations, rappel des allergies pendant la saisie
- **Facturation** : plusieurs prestations par facture, numérotation automatique, retards, impression
- **Listes** : recherche sans accents, tri, filtres et pagination
- **Annulation** possible après chaque modification ou suppression
- **Accessible** au clavier et au lecteur d'écran, **adaptée** au téléphone, à la tablette et à l'ordinateur

| Rôle | Patients | Rendez-vous | Dossiers | Facturation |
|---|---|---|---|---|
| Médecin | modifier | modifier | modifier | modifier |
| Secrétaire | modifier | modifier | aucun accès | modifier |
| Patient | – | consulter les siens | consulter les siens | consulter les siennes |

Les permissions sont vérifiées à l'enregistrement, pas seulement à l'affichage.

| Agenda | Facturation | Téléphone |
|---|---|---|
| ![Agenda de la semaine](docs/agenda.png) | ![Facturation](docs/facturation.png) | ![Version téléphone](docs/telephone.png) |

## Technologies

React 19, TypeScript, Vite, CSS sans framework, Vitest et Testing Library. Le graphique et l'agenda sont écrits sans bibliothèque externe.

## Installation

Node.js 20.19 ou plus récent.

```bash
git clone https://github.com/benalayarania/Medi-care.git
cd Medi-care
npm install
npm run dev      # développement
npm test         # tests
npm run build    # version finale, dans dist/
```

## Structure

```
src/
├── domain/      règles métier sans interface : permissions, validation, créneaux, factures, dates
├── store/       état de l'application, annulation, stockage local
├── pages/       écrans et formulaires
├── ui/kit.tsx   composants communs : tableau, fenêtre, champ, messages, graphique
└── lib/         navigation et formulaires
tests/
├── domain.test.ts   règles métier, données de démonstration, stockage
└── app.test.tsx     parcours dans l'interface
```

Les données sont dans le `localStorage` du navigateur. Celles de la version 1 sont reprises automatiquement, et des données abîmées n'empêchent pas l'application de démarrer.

## Tests

`npm test` lance 40 tests : permissions, chevauchements, validation, calculs, reprise des anciennes données, et parcours complets (ajout, annulation, rôles, factures). Ils sont aussi lancés par GitHub à chaque envoi.

## Limites

- Les données restent sur un seul navigateur, sans synchronisation ni sauvegarde.
- Un seul agenda : pas de gestion de plusieurs médecins.
- Les factures n'ont pas de valeur comptable.

## Améliorations possibles

- Serveur avec vraie authentification et base de données
- Agenda par médecin, rappels par SMS ou e-mail
- Export des données

La version d'origine est conservée dans la branche [`original-version`](https://github.com/benalayarania/Medi-care/tree/original-version).

## Licence et autrice

[Licence MIT](LICENSE). Rania Ben Alaya, [@benalayarania](https://github.com/benalayarania)
