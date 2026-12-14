# PROTOTYPE: Which visual direction does the app take? (#77)

Throwaway. Three visual directions for the Game Night Companion, each on the same three screens (Library, Root's page, a Chat), in light and dark, at phone and laptop widths.

```sh
npm install
npm run dev -- -H 0.0.0.0 -p 3077
```

Open http://localhost:3077 (or http://<laptop-ip>:3077 from a phone on the same Wi-Fi) and switch with the floating bar or `?variant=A|B|C&screen=library|game|chat&theme=dark|light`. Arrow keys cycle the direction.

- **A · Candlelit Tome**: D&D, Slay the Spire, Blood Rage, Talisman.
- **B · Field Guide**: Root, Wingspan, Twisted Cryptids.
- **C · Player Board**: Codenames, Here to Slay.

Chat answers are paraphrased from the Host-verified Question test set (rows R02, R03, R01); the Rulebooks are not quoted.
