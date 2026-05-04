# Services Exterieurs

Site de reservation pour des prestations exterieures : tonte, rotofil, nettoyage Karcher et autres services configurables.

## Fonctionnalites

- Comptes clients avec connexion et option pour rester connecte.
- Planning semaine complet, selection de creneaux consecutifs et blocage automatique autour des reservations.
- Espace admin avec services, planning, absences, annonces, comptes, messages, avis et mot de passe.
- Notifications client pour les annonces et messages importants.
- Aide integree et formulaire de message vers l'admin, reserve aux comptes connectes.
- Donnees partagees via une API Supabase Edge Function.

## Lancer en local

```bash
npm start
```

Le site local utilise `server.js`. La version publiee utilise `config.js` pour appeler Supabase.
