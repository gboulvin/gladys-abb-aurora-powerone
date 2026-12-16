# ABB Aurora PowerOne

Liest ABB Aurora / Power-One Solarwechselrichter per RS485: Leistung, Energie, Temperatur.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **ABB Aurora PowerOne** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Voraussetzungen

Die Integration spricht den Wechselrichter über einen **RS485-Ethernet-Adapter** (TCP-Servermodus) an, der am RS485-Anschluss des Wechselrichters hängt und mit Ihrem Netzwerk verbunden ist. Der Container hat keinen seriellen Port, ein USB-RS485-Stick wird daher nicht unterstützt. Stellen Sie den Adapter auf 19200 Baud, 8 Datenbits, keine Parität, 1 Stoppbit (Aurora-Standard).

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** und tragen Sie ein:

- **Adresse** und **Port** des Gateways (oft 8899 oder 23);
- **RS485-Adresse des Wechselrichters**, am Display angezeigt (standardmäßig 2);
- **Aktualisierungsintervall** in Sekunden (mindestens 60).

Mit der Schaltfläche **Verbindung zum Wechselrichter testen** prüfen Sie die Verbindung.

## Verwendung

Fügen Sie das Gerät **ABB Aurora inverter** im Reiter Erkennung hinzu. Es liefert Ausgangsleistung (W), Netzspannung (V), Netzstrom (A), Tagesenergie und Gesamtenergie (kWh) sowie die Temperatur des Wechselrichters (°C). Pro Integration wird ein Wechselrichter unterstützt.

Nachts schläft der Wechselrichter und antwortet nicht mehr: Das ist normal. Nach zwei fehlgeschlagenen Lesungen gilt er als offline und wird bei Sonnenaufgang wieder gelesen.

## Szenen und Dashboards

- Auslöser: **Wechselrichter offline** (liefert die Tagesenergie) und **Wechselrichter wieder online** (liefert die Leistung).
- Szenenaktion: **Wechselrichter jetzt lesen** (Ausgaben: geantwortet, Leistung, Tagesenergie).
- Widget **Solarwechselrichter**: aktuelle Leistung, Tagesenergie, Temperatur, Status und Aktualisieren-Schaltfläche.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-abb-aurora-powerone/issues).
