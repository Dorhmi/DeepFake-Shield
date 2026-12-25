# DeepFake Shield — Spécification de sécurité Firestore

## Invariants de données

1. Chaque document `candidates/{candidateId}` appartient strictement à un unique recruteur (`ownerId == request.auth.uid`). Aucun autre utilisateur authentifié ou anonyme ne peut le lire, le lister, le modifier ou le supprimer.
2. Chaque document `reports/{reportId}` appartient strictement au recruteur (`ownerId == request.auth.uid`) et doit référencer un `candidateId` existant appartenant à ce même recruteur lors de la création.
3. Les champs système (`ownerId`, `createdAt`, `candidateId`, `sha256`, `verdict`, `confidenceScore`, `signals`, `technicalChecks`, `executiveSummary`, `limitations`) sont immuables après la création d'un rapport : le recruteur ne peut mettre à jour que `decision`, `privateNotes` et `updatedAt`.
4. Tous les horodatages `createdAt` (création) et `updatedAt` (création/modification) doivent correspondre exactement à `request.time`.
5. Les identifiants de documents (`candidateId`, `reportId`) respectent `^[a-zA-Z0-9_\-]+$` et une longueur maximale de 128 caractères.
6. L'écriture exige `request.auth != null && request.auth.token.email_verified == true`.
7. Toutes les listes (`signals`, `technicalChecks`, `interviewQuestions`) et chaînes de caractères disposent de limites de taille strictes pour éviter les abus de stockage.

## Cas de test bloqués (Dirty Dozen)

1. Lecture de `/candidates` sans authentification -> `PERMISSION_DENIED`.
2. Lecture de `/candidates/{id}` appartenant à un autre recruteur -> `PERMISSION_DENIED`.
3. Création d'un candidat avec `ownerId` usurpé -> `PERMISSION_DENIED`.
4. Création d'un candidat avec un champ fantôme (`isAdmin: true`) -> `PERMISSION_DENIED`.
5. Création d'un candidat avec `fullName` dépassant 120 caractères -> `PERMISSION_DENIED`.
6. Création d'un candidat avec `createdAt` falsifié (différent de `request.time`) -> `PERMISSION_DENIED`.
7. Création d'un candidat avec un `status` hors énumération -> `PERMISSION_DENIED`.
8. Création d'un rapport avec un `candidateId` inexistant ou appartenant à un autre recruteur -> `PERMISSION_DENIED`.
9. Modification d'un rapport tentant de changer `verdict` ou `confidenceScore` -> `PERMISSION_DENIED`.
10. Modification d'un rapport tentant de réaffecter `ownerId` ou `candidateId` -> `PERMISSION_DENIED`.
11. Liste `/reports` sans filtre `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`.
12. Création d'un candidat ou rapport par un compte avec `email_verified == false` -> `PERMISSION_DENIED`.
