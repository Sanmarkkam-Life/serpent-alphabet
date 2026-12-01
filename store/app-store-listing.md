# TamiLearn: App Store listing (draft, 1 Dec 2026)

Draft for human review. Paste into App Store Connect → TamiLearn → App Information / version page.

## Basics
- **App name** (30 max): TamiLearn
- **Subtitle** (30 max): Learn the Tamil alphabet (26)
- **Bundle ID:** org.sanmarkkamlife.tamilearn
- **SKU:** tamilearn-ios
- **Primary category:** Education. **Secondary:** Reference.
- **Price:** Free. No in-app purchases.
- **Copyright:** © 2026 Sanmarkkam Life
- **Support URL:** https://sanmarkkamlife.org/tamilearn/
- **Marketing URL:** https://sanmarkkamlife.org/tamilearn/
- **Privacy policy URL:** required. Check that sanmarkkamlife.org has a privacy page that covers the app (one line is enough: "The TamiLearn app collects no personal data; progress stays on your device"). ⚠ Not checked yet.
- **Devices:** iPhone only (iPads run the iPhone version). This means only iPhone screenshots are needed.

## Promotional text (170 max)
Meet the Serpent Alphabet: a friendly golden snake for every Tamil letter. Hear it, say it, trace it, remember it. Free, with no ads and no account.

## Description
TamiLearn teaches you to read and write the Tamil alphabet, one friendly letter at a time.

Every letter is a golden snake, curled into the shape of that letter. You meet the snake, hear the letter spoken by a real human voice, say it yourself, and trace its shape with your finger. Then you draw it from memory, and the snake becomes yours.

WHAT YOU LEARN
• All 12 vowels, ஃ and the 18 consonants
• The pulli and all 216 compound letters (உயிர்மெய்), sign by sign
• The Grantha letters and the Tamil numbers
• Short words you can already read with the letters you know

HOW IT WORKS
• Hear each letter in a human voice
• Record yourself and hear how you sound
• Trace each letter stroke by stroke, then draw it from memory
• Short reviews come back after 1 day, 3 days, 1 week and 2 weeks, so the letters stay with you

GENTLE BY DESIGN
• No ads, no account, no tracking
• Your progress stays on your phone
• Works offline, so you can learn anywhere

OFFERED FREELY
TamiLearn is offered freely by Sanmarkkam Life, a nonprofit that shares the teachings of Vallalar (Ramalinga Adigal) on compassion for every living being. A few letters carry a short note from his published writings, with the source.

Vallalar wrote that, said the way he said it, even small children will understand. We have tried to teach Tamil the same way.

## Keywords (100 max, comma-separated, no spaces)
tamil,alphabet,letters,learn tamil,script,writing,tracing,kids,language,india,sri lanka,vowels,read

(99 characters. The app name and subtitle are already searched, so they are not repeated.)

## What's New (version 1.0)
The first version of TamiLearn on the App Store.

## Age rating
Answer **None** to every content question. **Unrestricted web access: No** (the app has a few fixed links, not a browser). Result: **4+**.
- Do **not** choose the Kids category: it forbids links out of the app, and TamiLearn has Donate, Share an idea and KarunAI links.

## App Privacy ("nutrition label")
- **Data collection:** "No, we do not collect data from this app."
- Why this is true:
  - Progress is kept only on the phone (browser storage inside the app).
  - The microphone is used only when the learner taps Record. The sound is played back on the phone and never sent anywhere.
  - There are no analytics, ads or accounts.
  - Donorbox (donations), the Google Form ("Share an idea") and the KarunAI page open in Safari. They are websites, not part of the app, so they are not declared here.
- **Microphone permission text** (shown by iPhone the first time): "TamiLearn uses the microphone only when you tap Record, so you can hear yourself say each letter. Your voice stays on your phone."

## Review notes for Apple (App Review Information → Notes)
TamiLearn is a free Tamil alphabet course from Sanmarkkam Life, a nonprofit. No login is needed.
The microphone is used in the "Say it" step of each lesson to let learners hear their own pronunciation; recordings stay on the device.
Donations are not collected in the app: the Donate button opens our Donorbox page in Safari.
All lessons, pictures and sounds are inside the app and work offline.

Contact: give the name, phone and email of the person Apple may call (the user fills this in; not stored in this public repo).

## Donations and Apple's rules
Apple lets only approved nonprofits take donations inside an app (guideline 3.2.1 vi). Others must send people to a website in Safari (3.2.2 iv). So in the iPhone app, "Donate" opens Donorbox in Safari, and the in-app Donorbox form is used only on the web. If Sanmarkkam Life is later approved by Apple as a nonprofit, this can change.

## Screenshot plan
Apple needs at least 3 (up to 10) screenshots for the **6.9-inch iPhone** (1320 × 2868 portrait). Smaller iPhones reuse them.
Make them from the web app in a browser sized 440 × 956 at 3× zoom (same pixels as the app), with real progress on a test device:
1. **Home path:** the winding snake path with a few letters done. Caption: "A friendly snake for every Tamil letter"
2. **Meet a letter:** the அ snake picture and letter. Caption: "Meet each letter as a golden snake"
3. **Trace:** a letter half traced, with the next stroke shown. Caption: "Trace it stroke by stroke"
4. **Say it:** the record-and-listen step. Caption: "Hear it, say it, hear yourself"
5. **Compound letters:** a sign lesson (for example கா). Caption: "All 216 compound letters, sign by sign"
6. **You mastered it!** screen. Caption: "Short reviews keep every letter with you"
7. *(optional)* Vallalar's light card on அ. Caption: "Offered freely by Sanmarkkam Life"

Captions: Nunito, forest green on cream, as in the app. Claude can produce the raw screenshots in its browser; the user picks the final set.

## Before submitting for review (checklist)
- [ ] A proper 1024 × 1024 app icon. The current one is the 512 px icon enlarged (`assets/icon-only.png`); it looks soft. Re-export the golden snake icon at 1024 px and run `npx @capacitor/assets generate --ios`.
- [ ] Privacy policy page live and linked.
- [ ] Test the TestFlight build on an iPhone: a full lesson, the microphone step, a sign lesson, Donate opening Safari, airplane mode.
- [ ] Screenshots uploaded.
- [ ] The user says "submit for review".
