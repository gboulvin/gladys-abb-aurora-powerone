# ABB Aurora PowerOne

Lit les onduleurs solaires ABB Aurora / Power-One en RS485 : puissance, énergie, température.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **ABB Aurora PowerOne** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Prérequis

L'intégration dialogue avec l'onduleur via un **adaptateur RS485-Ethernet** (mode serveur TCP) branché sur le port RS485 de l'onduleur et relié à votre réseau. Le conteneur n'a pas de port série : une clé USB RS485 n'est pas prise en charge. Réglez l'adaptateur en 19200 bauds, 8 bits, sans parité, 1 bit d'arrêt (valeurs par défaut d'Aurora).

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- l'**adresse** et le **port** de la passerelle (souvent 8899 ou 23) ;
- l'**adresse RS485 de l'onduleur**, visible sur son écran (2 par défaut) ;
- l'**intervalle de rafraîchissement**, en secondes (60 minimum).

Le bouton **Tester la connexion à l'onduleur** vérifie la liaison.

## Utilisation

Ajoutez l'appareil **ABB Aurora inverter** depuis l'onglet Découverte. Il publie la puissance de sortie (W), la tension (V) et le courant (A) du réseau, l'énergie du jour et l'énergie totale (kWh) et la température de l'onduleur (°C). Un onduleur est pris en charge par intégration.

La nuit, l'onduleur est en veille et ne répond plus : c'est normal. Après deux lectures en échec, l'intégration le déclare hors ligne, puis le relit au lever du soleil.

## Scènes et tableaux de bord

- Déclencheurs : **Onduleur hors ligne** (fournit l'énergie produite dans la journée) et **Onduleur de nouveau en ligne** (fournit la puissance).
- Action de scène : **Lire l'onduleur maintenant** (sorties : a répondu, puissance, énergie du jour).
- Widget **Onduleur solaire** : puissance en direct, énergie du jour, température, état et bouton d'actualisation.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-abb-aurora-powerone/issues).
