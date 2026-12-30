# FIRMA

Minimalistische deutsche Landingpage für **Freundschaft Inkonsequenter Rebellen Mit Anspruch**, mit gemeinsam gespeicherter Abstimmung über Supabase.

## Abstimmung einrichten

1. Erstelle ein Projekt unter [supabase.com](https://supabase.com/).
2. Öffne im Supabase-Projekt **SQL Editor**, kopiere `supabase-setup.sql` hinein und führe es aus.
3. Passe im auskommentierten Beispiel am Ende der SQL-Datei die Frage und Antwortmöglichkeiten an, entferne für diesen Beispielblock die Kommentarzeichen (`--`) und führe ihn aus. Du kannst später weitere Abstimmungen mit demselben Muster anlegen. Die Seite zeigt jeweils die neueste offene Abstimmung.
4. Öffne **Project Settings → API** in Supabase. Trage Projekt-URL und den öffentlichen `anon`-Key in `supabase-config.js` ein:

   ```js
   window.FIRMA_SUPABASE_URL = "https://DEIN-PROJEKT.supabase.co";
   window.FIRMA_SUPABASE_ANON_KEY = "DEIN-PUBLIC-KEY";
   ```

5. Committe und pushe die Änderungen nach `main`. GitHub Pages veröffentlicht sie automatisch.

Zum Schließen einer Abstimmung setze `is_open` des betreffenden Eintrags in `polls` auf `false`. Eine neue offene Abstimmung wird dann angezeigt.

**Wichtige Einschränkung:** Die Seite blockiert eine zweite Stimme pro Abstimmung anhand einer Geräte-ID im Browser. Das ist keine verifizierte Identität und lässt sich durch Löschen oder Wechseln des Browsers umgehen. Für eine verbindliche oder fälschungssichere Wahl ist zusätzlich eine Anmeldung oder ein anderes geprüftes Identitätsverfahren erforderlich.

## Lokal ansehen

`index.html` direkt öffnen oder den Ordner mit `python3 -m http.server 4000` bereitstellen.
