import { View } from '../framework/View.js';
import { esc } from '../../shared/dom.js';
import { BREAK_ACTIVITIES } from '../../shared/aiPrompts.js';
import { norm } from '../../shared/text.js';
import { icon } from '../framework/icons.js';
import { statusTag } from '../components/parts.js';

/** Flashcards and quizzes. All rules live in StudySession; this class only draws it and forwards taps. */
export class StudyView extends View {
  get title() { return 'Study – Quizmo'; }

  get session() { return this.ctx.study.session; }

  onMount() {
    const { ctx } = this;
    if (!this.session) { ctx.router.go('/', { replace: true }); return; }
    const fx = ctx.fx;
    const celebrate = (o, up) => { fx.sound.play(up ? 'master' : 'ok'); fx.particles.burst(o.x, o.y, up ? 56 : 26); };
    const feel = (res) => { if (res.ok) celebrate(fx.particles.originOf('.opt.ok,.res.ok'), res.up); else fx.sound.play('no'); };

    this.actions = {
      exit: () => this.#exit(),
      sound: () => { ctx.prefs.sound = !ctx.prefs.sound; if (ctx.prefs.sound) fx.sound.play('ok'); this.render(); },
      flip: () => { this.session.flip(); this.render(); },
      know: (el) => {
        const origin = fx.particles.originOf('.fc');
        const res = this.session.know(el.dataset.ok === '1');
        this.render();
        if (res.ok) celebrate(origin, res.up);
      },
      pick: (el) => { const res = this.session.pick(+el.dataset.i); if (!res) return; this.render(); feel(res); },
      check: () => {
        const res = this.session.check(this.root.querySelector('#ans')?.value ?? '');
        if (!res) return;
        this.render();
        feel(res);
      },
      next: () => { if (this.session.advance() === 'out-of-hearts') this.#breakTime(); else this.render(); },
      nextRound: () => { if (this.session.nextRound()) this.render(); else this.#exit(); },
    };
    this.onKey = (e) => {
      const s = this.session;
      if (!s || ctx.ui.modal.isOpen) return;
      const active = document.activeElement;
      if (e.key === 'Enter') {
        if (active?.tagName === 'BUTTON') return;
        if (s.result) this.actions.next(); else if (active?.id === 'ans') this.actions.check();
      } else if (e.key === ' ' && s.mode === 'flash' && s.queue.length && active === document.body) {
        e.preventDefault();
        this.actions.flip();
      }
    };
    document.addEventListener('keydown', this.onKey);
  }

  onDestroy() { document.removeEventListener('keydown', this.onKey); }

  #exit() {
    const back = this.ctx.study.returnTo || '/';
    this.ctx.study.end();
    this.ctx.router.go(back);
  }

  #breakTime() {
    const { modal } = this.ctx.ui;
    const task = BREAK_ACTIVITIES[Math.floor(Math.random() * BREAK_ACTIVITIES.length)];
    modal.open({
      lock: true,
      html: `<h2>Out of hearts</h2><p>Do this, then you get all your hearts back right away:</p><div class="pun">${esc(task)}</div><div class="row"><button class="btn p" data-action="done">I did it, refill hearts</button><button class="btn" data-action="other">Different one</button></div>`,
      handlers: {
        done: () => { modal.close(); this.session.refillHearts(); this.render(); },
        other: () => this.#breakTime(),
      },
    });
  }

  #summary(s, head) {
    const N = s.pool.length;
    const sum = (acc, up, missed) => `<div class="sum"><div><b>${acc}%</b><span>correct</span></div><div><b>${up}</b><span>newly mastered</span></div><div><b>${missed}</b><span>missed</span></div></div>`;
    const ring = (p) => {
      const C = 2 * Math.PI * 52;
      return `<div class="big" role="img" aria-label="${p}% of the deck mastered"><svg viewBox="0 0 120 120" width="136" height="136" aria-hidden="true"><circle cx="60" cy="60" r="52" fill="none" stroke="var(--raise)" stroke-width="12"/>${p ? `<circle cx="60" cy="60" r="52" fill="none" stroke="var(--st-m)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${((C * p) / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 60 60)"/>` : ''}</svg><b>${p}%</b></div>`;
    };
    const total = s.sr + s.sw;
    if (s.allMastered) {
      const lt = s.lifetime;
      const n = lt.right + lt.wrong;
      return `${head}<div class="stage"><div class="rtitle"><span class="gold">${icon('trophy', 40)}</span>Every card mastered</div><div class="rcard">${ring(100)}<p class="mut">${N} ${N === 1 ? 'card' : 'cards'} mastered in ${s.round} ${s.round === 1 ? 'round' : 'rounds'}</p></div>${sum(n ? Math.round((lt.right / n) * 100) : 100, lt.up, lt.wrong)}</div><div class="dock"><button class="btn p" data-action="exit">Done</button></div></div>`;
    }
    const acc = total ? Math.round((s.sr / total) * 100) : 100;
    return `${head}<div class="stage"><div class="rtitle">${icon('check', 32)}${s.review ? 'Review' : `Round ${s.round}`} complete</div><div class="rcard">${ring(Math.round((s.masteredCount / N) * 100))}<p class="mut">${s.masteredCount} of ${N} cards mastered${s.up ? `, ${s.up} new this round` : ''}</p></div>${sum(acc, s.up, s.sw)}<div class="again"><h3>Cards this round</h3><ul>${s.roundCards.map((x) => `<li${s.missed.includes(x) ? ' class="miss"' : ''}><span>${esc(x.question)}</span>${statusTag(this.ctx.policy.statusOf(x))}</li>`).join('')}</ul></div></div><div class="dock"><button class="btn" data-action="exit">Finish</button><button class="btn p" data-action="nextRound">Next round</button></div></div>`;
  }

  template() {
    const s = this.session;
    if (!s) return '';
    const { prefs, policy } = this.ctx;
    const quiz = s.isQuiz;
    const c = s.current;
    const r = s.result;
    const hearts = quiz ? Array.from({ length: s.maxHearts }, (_, i) => icon('heart', 18, i < s.heartsLeft ? 'on' : 'off')).join('') : '';
    const head = `<div class="wrap study"><div class="top"><button class="ib" data-action="exit" aria-label="Exit study">${icon('close')}</button><div class="bar" role="progressbar" aria-label="Round progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${s.percentDone}"><i style="width:${s.percentDone}%"></i></div><span class="cnt">${s.done} / ${s.total}</span>${quiz ? `<span class="hearts" role="img" aria-label="${s.heartsLeft} of ${s.maxHearts} hearts left">${hearts}</span>` : ''}<button class="ib sm" data-action="sound" aria-label="${prefs.sound ? 'Turn sound off' : 'Turn sound on'}" aria-pressed="${prefs.sound}">${icon(prefs.sound ? 'vol' : 'mute')}</button></div><div class="rnd">${s.review ? 'Review round' : 'Round'} ${s.round}, ${s.masteredCount} of ${s.pool.length} mastered</div>`;

    if (!c) {
      const html = this.#summary(s, head);
      if (!s.celebrated && s.sr + s.sw > 0) {
        s.celebrated = true;
        const fin = s.allMastered;
        setTimeout(() => { this.ctx.fx.sound.play(fin ? 'master' : 'win'); const o = this.ctx.fx.particles.originOf('.rcard'); this.ctx.fx.particles.burst(o.x, o.y, fin ? 90 : 44); }, 90);
      }
      return html;
    }

    const k = s.startStatus ?? policy.statusOf(c);
    let body = '<div class="stage">';
    let dock = '';
    if (!quiz) {
      body += `<div class="fc flip${s.flipped ? ' back' : ''}${s.animateFlip ? ' pop' : ''}" data-action="flip" role="button" tabindex="0" aria-label="${s.flipped ? 'Answer. Press to see the question' : 'Question. Press to reveal the answer'}"><span class="tag">${s.flipped ? 'Answer' : 'Question'}</span>${statusTag(k, 'r')}${esc(s.flipped ? c.answer : c.question)}</div>`;
      dock = s.flipped ? '<button class="btn" data-action="know" data-ok="0">Still learning</button><button class="btn p" data-action="know" data-ok="1">Got it</button>' : '<button class="btn p" data-action="flip">Show answer</button>';
    } else {
      body += `<div class="fc q">${statusTag(k, 'l')}${esc(c.question)}</div>`;
      if (s.choices) {
        body += `<div class="opts">${s.choices.map((o, i) => {
          const cls = r ? (o === c.answer ? ' ok' : r.pick === i ? ' no' : '') : '';
          return `<button class="btn opt${cls}"${r ? ' disabled' : ''} data-action="pick" data-i="${i}"><span>${esc(o)}</span>${cls === ' ok' ? icon('check', 20) : cls === ' no' ? icon('close', 20) : ''}</button>`;
        }).join('')}</div>`;
      } else if (!r) {
        body += '<input id="ans" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Your answer" placeholder="Type your answer">';
        dock = '<button class="btn p" data-action="check">Check</button>';
      }
      if (r) {
        const full = !s.choices && norm(r.typed) !== norm(c.answer) ? `. Full answer: ${esc(c.answer)}` : '';
        body += `<div class="res ${r.ok ? 'ok' : 'no'}" role="status">${r.ok ? `Correct${full}${r.up ? '. You mastered this card.' : ''}` : `Not quite. Answer: ${esc(c.answer)}`}</div>`;
        dock = `<button class="btn p" data-action="next">${!r.ok && s.heartsLeft <= 0 ? 'Out of hearts' : 'Next'}</button>`;
      }
    }
    s.animateFlip = false;
    return `${head}${body}</div>${dock ? `<div class="dock">${dock}</div>` : ''}</div>`;
  }

  afterRender() {
    const input = this.root.querySelector('#ans');
    if (input) setTimeout(() => input.focus({ preventScroll: true }), 0);
  }
}
