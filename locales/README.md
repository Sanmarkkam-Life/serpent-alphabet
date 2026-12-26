# One file per language

Every text of the app's screens is here. `en.json` is the present edition and the fallback; its lesson texts stay in `content/`, where the author tools edit them.

**To add a language:** copy `it.json`, name the copy with the language code (`es.json`, `de.json`…), write the values. Nothing else: the app finds the file by itself and shows it in the choice of language (home page, at the bottom, and About).

- `_name`: the language's name in that language, for the switch. `_locale`: for numbers (`es-ES`).
- Keep what stands in `{curly brackets}` and the marks `<a>`, `<b>`, `<ta>`, `<s>`… `<term>` holds three parts: the Tamil word, its reading, its meaning (`<term>உயிர்|uyir|the soul</term>`).
- `.one` and `.other` are singular and plural. A language with more forms adds `.few`, `.many`…
- A missing key shows the text of `en.json` or of `content/`. So a file may start small.
- An empty text ("") in `en.json` means: not shown there; another language may need it.
- `url.*`: the website's pages in that language, and the names of the Donorbox forms.
- Never name the language of our own texts ("in translation", not "in Italian").

## The lessons

| Key | What |
|---|---|
| `lesson.<id>.phonetic` | the label of the sound. Shown under the picture too, because the sound painted in the pictures is for readers of the present edition only |
| `lesson.<id>.text` | first paragraph: the sound hint, **written new**, never translated; the rest: the shape, translated |
| `lesson.<id>.snake`, `.meaning` | the snake's name, if it is spelled differently, and what it means |
| `lesson.<id>.note`, `.source` | Vallalar's words and where they stand |
| `sign.<id>.name`, `.costume`, `.word1`, `.word1.meaning`… | the compound letters and the words to read |
| `root.<consonant>`, `sound.<vowel>`, `letter.<id>_<sign>` | how this language spells the letters (`root.cha` = "č", `sound.aa` = "ā") |

How to make the hints: "00 TamiLearn sound hints for every language" in the Scaling Kit. Long vowels are always ā ī ū ē ō.

`node scripts/check-locales.mjs` finds missing and unknown keys and lost marks.
