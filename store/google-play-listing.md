# TamiLearn: Google Play listing (draft, 1 Dec 2026)

Draft for human review. Paste into Play Console → TamiLearn → Grow → Store presence → Main store listing.
The description, promotional text and screenshot plan are shared with `app-store-listing.md`.

## Basics
- **App name** (30 max): TamiLearn
- **Package name:** org.sanmarkkamlife.tamilearn (can never change after the first upload)
- **App or game:** App. **Free.** No ads, no in-app purchases.
- **Category:** Education. **Tags:** Language learning, Education.
- **Contact email:** the organisation's public address (the user fills it in).
- **Website:** https://sanmarkkamlife.org/tamilearn/
- **Privacy policy URL:** https://sanmarkkamlife.org/tamilearn-privacy/ (text in `store/privacy-policy.md`; page not published yet).

## Short description (80 max)
Learn the Tamil alphabet: a friendly golden snake for every letter. Free, no ads. (79)

## Full description (4000 max)
Use the App Store description from `app-store-listing.md` unchanged. It has no Apple-specific words.

## Graphics
- **App icon:** 512 × 512 PNG: `public/icons/icon-512.png`.
- **Feature graphic:** 1024 × 500, needed. Suggestion: the golden அ snake on cream, with "TamiLearn · Learn the Tamil alphabet". Not made yet.
- **Phone screenshots:** 2–8, 9:16 or 16:9, at least 1080 px on the short side. Use the same set as the App Store (1320 × 2868 works as is).

## App content (Policy → App content)
- **Ads:** No ads.
- **Target audience:** 13 and over, plus all ages if wanted. Choosing ages under 13 puts the app under the Families policy: links out (Donate, Share an idea, KarunAI) and the donation ask then need extra care. Recommended: **13–15, 16–17, 18+**. Children can still use it with a parent.
- **Content rating (IARC questionnaire):** category "Reference, News, or Educational". No violence, no sexual content, no bad language, no drugs, no gambling. Users don't talk to each other, share location or buy digital goods. Expected result: **Everyone / PEGI 3**.
- **News app:** No. **Government app:** No. **Financial features:** None. **Health:** None.
- **Data safety:** see below.

## Data safety answers
- **Does your app collect or share any of the required user data types?** **No.**
- Why this is true:
  - **Microphone:** used only when the learner taps Record. The sound is played back on the phone and never leaves it. Google counts data as "collected" only when it is sent off the device, so audio used only on the device is not declared.
  - **Progress:** stored only on the phone.
  - No analytics, ads, crash reporting or accounts.
  - Donorbox, the Google Form and the KarunAI page open in the browser. They are websites, not part of the app.
- **Is all user data encrypted in transit?** Nothing is sent. If the form insists on an answer, "Yes" (all links are HTTPS).
- **Can users request deletion?** Not applicable (nothing is collected). Uninstalling the app removes all progress.
- **Microphone permission** (`RECORD_AUDIO`): Android asks the first time the learner taps Record.

## Donations and Google's rules
Google allows donations to registered charities through a link that opens in the browser, without Google Play billing. In the app, Donate opens Donorbox in the browser (the same code path as on iPhone).

## Testing and release
1. **First upload by hand.** Google does not let any tool upload the very first build. Download the first `.aab` from Codemagic, then in Play Console → Testing → Internal testing → Create release → upload it. After that, Codemagic uploads every new build to internal testing.
2. **Play App Signing:** accept it at the first upload. Codemagic signs with the **upload key** (`tamilearn_upload`); Google keeps the app signing key.
3. **Testers:** add an email list under Internal testing (up to 100 people), then share the opt-in link.
4. **Production:** only after the user says so. An organisation developer account does not need the 12-tester, 14-day closed test that personal accounts need.

## Before going to production (checklist)
- [ ] Privacy policy page live and linked.
- [ ] Feature graphic made.
- [ ] Screenshots uploaded.
- [ ] Internal test on an Android phone: a full lesson, the microphone step, a sign lesson, Donate opening the browser, airplane mode.
- [ ] The user says "send to production".
