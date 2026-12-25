# Translations

Each file in this folder has all the text of the app in one language. You do not need to know how to program to change it.

| File | Language |
| --- | --- |
| `en.json` | English. This is the default language and the source for the other files. |
| `id.json` | Indonesian |
| `ms.json` | Malay |
| `ar.json` | Arabic |
| `fa.json` | Persian |
| `tr.json` | Turkish |

## Change a text

1. Open the file of the language.
2. Find the text. The same text has the same name in all the files, for example `"settings"` and then `"theme"`.
3. Change only the text to the right of the colon, between the quotation marks.
4. Save the file.
5. Run `bun test`. The tests find missing texts and incorrect names in braces.

Obey these rules:

- Do not change the names to the left of the colon.
- Keep the names in braces, such as `{city}` or `{time}`. The app puts a value there. You can move them to a different
  position in the sentence.
- Do not put a quotation mark `"` in a text. Use `“ ”`, `« »` or `’`.
- Keep the number and the sequence of the items in a list. The first day in `weekdays` is Sunday. The first month is the
  first month of that calendar.
- Keep the texts in `pages`, `prayers` and `weekdaysShort` short. They must fit on a small telephone.
- Use simple words. Do not use the em dash, marketing words or emoji.

The app writes the numbers itself. It uses the digits and the decimal sign that are usual for the language.

## Add a language

1. Copy `en.json`. Give the copy the code of the language, for example `ur.json` for Urdu.
2. Translate all the texts. In `language`, write the name of the language in that language. Write `rtl` for `direction` if
   you read the language from right to left. If not, write `ltr`.
3. In `src/text.tsx`, import the file and add it to `MESSAGES`.
4. Run `bun run check`.

## Sources

The names of the days and the Gregorian months are from [Unicode CLDR](https://cldr.unicode.org/). A test compares them.
The English name for Friday is an exception: the app uses Jummah. CLDR is also the source of most Hijri and Persian month
names. The browser contains the names of the countries.
