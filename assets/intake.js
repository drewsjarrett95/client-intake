// Shared behavior for every intake form in this repo.
// - Saves a draft in the visitor's browser as they type (nothing leaves the device until they send).
// - Shows how many questions are answered.
// - Sends the answers to your inbox through Web3Forms as ONE email per submission.
// - Falls back to "Copy my answers" if the form isn't connected or sending fails.
//
// A form page needs: <form id="intake" data-form-id="..." data-subject="..." data-from="...">,
// questions as <div class="q"><label for="ID">Question</label><textarea id="ID"></textarea></div>
// inside <section> elements that each have an <h2>, and optional checklists as
// <fieldset class="send"><legend>Things to send</legend><label><input type="checkbox" id="..."> Item</label></fieldset>.
{
  const form = document.getElementById('intake');
  if (form) {
    const cfg = window.INTAKE_CONFIG || {};
    const owner = cfg.ownerName || 'me';
    const formId = form.dataset.formId || 'intake';
    const KEY = 'intake:' + formId;
    const fields = [...form.querySelectorAll('.q textarea, .q input[type=text]')];
    const questions = fields.filter(el => el.tagName === 'TEXTAREA');
    const checks = [...form.querySelectorAll('fieldset.send input[type=checkbox]')];
    const honeypot = form.querySelector('.hp');
    const fill = document.getElementById('fill');
    const count = document.getElementById('count');
    const status = document.getElementById('status');
    const manual = document.getElementById('manual');
    const sendButtons = [...document.querySelectorAll('[data-action=send]')];
    const copyBtn = document.getElementById('copy');
    const clearBtn = document.getElementById('clear');
    const nameEl = document.getElementById('who-name');

    const store = {
      load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } },
      save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} },
      clear() { try { localStorage.removeItem(KEY); } catch (e) {} }
    };
    let saved = store.load();

    const say = (msg, kind, show) => {
      status.textContent = msg;
      status.className = 'status' + (kind ? ' ' + kind : '');
      if (show) status.scrollIntoView({ block: 'center' });
    };
    const labelText = el => {
      const l = form.querySelector('label[for="' + el.id + '"]');
      if (!l) return el.id;
      const c = l.cloneNode(true);
      c.querySelectorAll('.req').forEach(r => r.remove());
      return c.textContent.replace(/\s+/g, ' ').trim();
    };
    const grow = el => {
      if (el.tagName !== 'TEXTAREA') return;
      el.style.height = 'auto';
      el.style.height = Math.max(52, el.scrollHeight + 2) + 'px';
    };
    const update = () => {
      const done = questions.filter(q => q.value.trim()).length;
      fields.forEach(f => f.classList.toggle('done', !!f.value.trim()));
      count.textContent = done + ' of ' + questions.length + ' answered';
      fill.style.width = (questions.length ? 100 * done / questions.length : 0) + '%';
    };
    const snapshot = () => {
      const d = {};
      fields.forEach(f => { if (f.value.trim()) d[f.id] = f.value; });
      checks.forEach(c => { if (c.checked) d[c.id] = true; });
      if (saved._sentAt) d._sentAt = saved._sentAt;
      return d;
    };
    let saveTimer = 0;
    const saveSoon = () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => { saved = snapshot(); store.save(saved); }, 400);
    };

    // Restore the draft.
    fields.forEach(f => { if (typeof saved[f.id] === 'string') f.value = saved[f.id]; grow(f); });
    checks.forEach(c => { c.checked = saved[c.id] === true; });
    update();
    if (saved._sentAt) {
      const when = new Date(saved._sentAt);
      say('You sent your answers on ' + when.toLocaleDateString() + '. Anything you change now is only sent if you tap Send my answers again.', 'ok');
    }

    fields.forEach(f => f.addEventListener('input', () => { grow(f); f.classList.remove('invalid'); update(); saveSoon(); }));
    checks.forEach(c => c.addEventListener('change', saveSoon));

    // The answers, in page order, as [label, value] pairs. Unanswered questions are left out.
    const answers = () => {
      const out = [];
      let n = 0;
      form.querySelectorAll('section').forEach(sec => {
        const title = (sec.querySelector('h2') || {}).textContent || '';
        sec.querySelectorAll('.q').forEach(q => {
          const f = q.querySelector('textarea, input[type=text]');
          if (!f) return;
          const isQuestion = f.tagName === 'TEXTAREA';
          if (isQuestion) n++;
          const v = f.value.trim();
          if (!v) return;
          const tag = isQuestion ? 'Q' + String(n).padStart(2, '0') + ' ' : '';
          out.push([tag + '[' + title.trim() + '] ' + labelText(f), v]);
        });
        sec.querySelectorAll('fieldset.send').forEach(fs => {
          const legend = ((fs.querySelector('legend') || {}).textContent || 'Checklist').trim();
          const items = [...fs.querySelectorAll('label')].map(l => {
            const c = l.querySelector('input');
            return (c && c.checked ? 'Done: ' : 'Not yet: ') + l.textContent.replace(/\s+/g, ' ').trim();
          });
          out.push(['[' + title.trim() + '] ' + legend, items.join('\n')]);
        });
      });
      return out;
    };
    const asText = () => {
      const lines = [(form.dataset.subject || 'Intake form') + ': answers', ''];
      answers().forEach(([k, v]) => lines.push(k, v, ''));
      return lines.join('\n').trim();
    };
    const showManual = () => {
      manual.value = asText();
      manual.style.display = 'block';
    };
    const setBusy = busy => sendButtons.forEach(b => { b.disabled = busy; b.textContent = busy ? 'Sending…' : 'Send my answers'; });

    const send = async () => {
      if (nameEl && !nameEl.value.trim()) {
        nameEl.classList.add('invalid');
        nameEl.scrollIntoView({ block: 'center' });
        nameEl.focus();
        say('Please add your name at the top so ' + owner + ' knows who sent this.', 'err');
        return;
      }
      if (honeypot && honeypot.checked) { say('Sent. Thank you!', 'ok'); return; }
      const answered = questions.filter(q => q.value.trim()).length;
      if (!cfg.web3formsKey) {
        showManual();
        say("This form isn't connected to email yet. Tap Copy my answers, then text or email them to " + owner + '.', 'err', true);
        return;
      }
      const who = nameEl ? nameEl.value.trim() : '';
      const payload = {
        access_key: cfg.web3formsKey,
        subject: (form.dataset.subject || 'Intake form') + (who ? ' from ' + who : ''),
        from_name: form.dataset.from || 'Client intake form'
      };
      answers().forEach(([k, v]) => { payload[k] = v; });
      payload['Answered'] = answered + ' of ' + questions.length + ' questions';
      payload['Form link'] = location.href.split('#')[0];
      setBusy(true);
      say('Sending your answers…', '', true);
      try {
        const res = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload)
        });
        let data = {};
        try { data = await res.json(); } catch (e) {}
        if (!res.ok || !data.success) throw new Error(data.message || 'the server answered ' + res.status);
        manual.style.display = 'none';
        saved = snapshot();
        saved._sentAt = new Date().toISOString();
        store.save(saved);
        say('Sent. Thank you! ' + owner + ' has your answers (' + answered + ' of ' + questions.length + '). If anything changes, edit it here and send again.', 'ok', true);
      } catch (e) {
        showManual();
        say("Your answers didn't send (" + (e && e.message ? e.message : 'no connection') + "). They're still saved on this device. Try again, or copy the text below and send it to " + owner + '.', 'err', true);
      } finally {
        setBusy(false);
      }
    };

    form.addEventListener('submit', e => { e.preventDefault(); send(); });
    // Enter in a one-line box shouldn't send the whole form.
    form.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target.matches('input[type=text]')) e.preventDefault();
    });
    sendButtons.forEach(b => { if (b.type !== 'submit') b.addEventListener('click', send); });

    if (copyBtn) copyBtn.addEventListener('click', async () => {
      const text = asText();
      try {
        await navigator.clipboard.writeText(text);
        say('Copied. Paste it into a text or email to ' + owner + '.', 'ok');
      } catch (e) {
        showManual();
        manual.focus();
        manual.select();
        say('Your browser blocked copying. Select all the text below, copy it, and send it to ' + owner + '.', 'err');
      }
    });

    let clearArmed = false;
    if (clearBtn) clearBtn.addEventListener('click', () => {
      if (!clearArmed) {
        clearArmed = true;
        clearBtn.textContent = 'Tap again to erase';
        say('This erases every answer on this device.', 'err');
        setTimeout(() => { clearArmed = false; clearBtn.textContent = 'Clear answers'; }, 4000);
        return;
      }
      clearArmed = false;
      clearBtn.textContent = 'Clear answers';
      fields.forEach(f => { f.value = ''; grow(f); });
      checks.forEach(c => { c.checked = false; });
      saved = {};
      store.clear();
      manual.style.display = 'none';
      update();
      say('All answers cleared.');
    });
  }
}
