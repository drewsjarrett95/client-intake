# Client intake forms

Questionnaires for new website clients, hosted on GitHub Pages. The client fills one in on any device and taps **Send my answers**. The answers arrive as **one email per submission** through [Web3Forms](https://web3forms.com), so the client doesn't need an account and doesn't copy or paste anything.

Live forms:

| Client | Link |
| --- | --- |
| Mile High Firewood + Blue Oso Tree Service | `https://drewsjarrett95.github.io/client-intake/mile-high-blue-oso/` |

## One-time setup

1. **Get a Web3Forms access key.** Go to web3forms.com, enter the email address where answers should arrive, and copy the key it emails you.
2. **Paste the key into `assets/config.js`** as `web3formsKey`. The key is meant to sit in public page code: it only lets someone send email *to you*, never read anything. Until the key is set, the Send button tells the client the form isn't connected and offers Copy my answers instead.
3. **Turn on GitHub Pages.** In the repo, go to Settings → Pages → Build and deployment, choose "Deploy from a branch", pick `main` and `/ (root)`, and save. The site appears at `https://drewsjarrett95.github.io/client-intake/` within a minute or two.

## Adding a form for a new client

1. Copy a client folder, e.g. `cp -r mile-high-blue-oso new-client-name`.
2. In `new-client-name/index.html`:
   - set `data-form-id` on `<form id="intake">` to a new, unique value (this keeps each client's saved draft separate),
   - change `data-subject` (the email subject line),
   - edit the header, the section links and the questions.
3. Add the new link to the table above, then commit and push.

The HTML each question needs:

```html
<div class="q"><label for="x1">Question text</label><textarea id="x1"></textarea></div>
```

- Questions go inside `<section id="..."><h2>Section title</h2> ... </section>` blocks; the email labels each answer with its number and section, like `Q07 [About your businesses] How long has...`.
- Every `id` must be unique on the page.
- One-line fields use `<input type="text">` inside a `.q` and aren't counted as questions. A field with `id="who-name"` is required before sending.
- Checklists use `<fieldset class="send"><legend>Things to send</legend><label><input type="checkbox" id="x9"> Item</label></fieldset>` and arrive as one "Done / Not yet" list.
- To recolor the header for a client, set `--brand` in a `<style>` block on that page.

## What to know

- **Limits (free Web3Forms plan):** 250 submissions a month and 30 days of history in the Web3Forms dashboard; file uploads need a paid plan, so ask for photos by text or a shared folder. Keep each form under about 90 questions so a submission stays within Web3Forms' field limit.
- **Only answered questions are sent**, plus the client's name, contact, an "Answered: X of Y" count and the form link.
- **Drafts stay on the client's device** (browser storage) until they tap Send. They can edit and send again; each send is a new, complete email.
- **Never commit client answers to this repo.** It's public; answers belong in your inbox. Pages are marked `noindex` and `robots.txt` asks search engines to stay away, but anyone with a link can open a form.
- Spam protection: a hidden honeypot box, plus Web3Forms' own filtering.
