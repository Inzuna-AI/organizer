# Anleitung: Handy einrichten, Token und Hilfe

Die App läuft unter **https://inzuna-ai.github.io/organizer/**. Auf GitHub gehören zwei Repositories („Repos“) dazu:
- `organizer` (**öffentlich**): der Code der App
- `organizer-data` (**privat**): eure Daten. Nur ihr habt Zugriff.

Ein **Token** ist eine Art Passwort nur für die App. Er erlaubt ihr, das Daten-Repo zu lesen und zu schreiben, sonst nichts.

---

## Neues Handy oder neuen Browser einrichten

Du brauchst den Token aus deinem Passwort-Manager. Ist er nicht mehr da, erzeuge einen neuen (siehe unten).

### 1. App installieren

**iPhone (Safari):**
1. Die Adresse oben in **Safari** öffnen.
2. Auf **Teilen** (Quadrat mit Pfeil nach oben) tippen → **Zum Home-Bildschirm** → **Hinzufügen**.
3. Die App ab jetzt immer über das neue Symbol öffnen. Sie hat dort einen eigenen Speicher, also auch dort einrichten.

**Samsung / Android (Chrome):** Menü **⋮** oben rechts → **App installieren** oder **Zum Startbildschirm hinzufügen**.

**Samsung Internet:** Menü **≡** unten rechts → **Seite hinzufügen zu** → **Startbildschirm**.

### 2. Verbinden

1. **GitHub-Benutzername:** `Inzuna-AI`
2. **Name des Daten-Repos:** `organizer-data` (steht schon drin)
3. **Token** einfügen → **Verbindung testen**
4. **Das bin ich** wählen, Gerätenamen prüfen → **Fertig**

Oben in der App steht danach „Synchronisiert“.

### 3. Benachrichtigungen (optional)

**Einstellungen → Benachrichtigungen → Benachrichtigungen aktivieren**, dann „Testbenachrichtigung senden“. Auf dem iPhone geht das nur in der App vom Home-Bildschirm (ab iOS 16.4).

---

## Token erneuern

Nötig, wenn der Token abläuft (GitHub schickt vorher eine E-Mail), verloren geht oder in falsche Hände geraten sein könnte.

1. Auf GitHub https://github.com/settings/personal-access-tokens/new öffnen und ausfüllen:
   | Feld | Eintrag |
   |---|---|
   | **Token name** | `Organizer` |
   | **Expiration** | **Custom** → ein Datum in einem Jahr |
   | **Repository access** | **Only select repositories** → das Daten-Repo auswählen |
   | **Permissions** | **Contents** → **Read and write**, sonst nichts („Metadata: Read-only“ kommt automatisch dazu) |
2. **Generate token** klicken und den Token sofort kopieren. Er wird nur einmal angezeigt.
3. In der App auf **jedem Gerät**: **Einstellungen → Verbindung ändern** → neuen Token einfügen.
4. Den alten Token auf GitHub löschen.

> 🔒 Den Token nicht in Chats oder Notizen kopieren, auch nicht in den Chat mit Claude. Am besten liegt er im Passwort-Manager.

Das ist nicht der Zugang, mit dem der Mac Code hochlädt. Der läuft über die GitHub CLI und liegt im Schlüsselbund des Macs.

---

## Alte Version zurückholen

Repo `organizer` → **Actions** → **Rollback** → **Run workflow** → Version eingeben, z. B. `v1.17.0`. Das geht auch vom Handy. Alle Versionen stehen im Repo unter **Releases**. Die nächste Veröffentlichung stellt wieder die aktuelle Version online.

## Wenn etwas nicht klappt

| Meldung in der App | Lösung |
|---|---|
| „Der Token ist ungültig oder abgelaufen.“ | Token neu kopieren (ohne Leerzeichen) oder erneuern. |
| „Repository nicht gefunden …“ | Benutzername und Name des Daten-Repos prüfen. Ist beim Token unter „Repository access“ das Daten-Repo ausgewählt? |
| „Zugriff verweigert …“ | Beim Token fehlt „Contents: Read and write“. |
| „Offline“ | Keine Internetverbindung. Änderungen gehen nicht verloren und werden später gespeichert. |
| Neue Funktionen fehlen | App schließen und noch einmal öffnen. Die Version steht unter **Einstellungen**. |
| App-Adresse zeigt „404“ | Im Repo `organizer` unter **Actions** nachsehen, ob „Deploy“ grün ist. |

**Verbrauch im Blick:** GitHub → Settings → **Billing**. Für euch reicht das kostenlose Kontingent.
