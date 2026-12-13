import { View } from '../framework/View.js';
import { logo } from '../components/parts.js';
import { icon } from '../framework/icons.js';

/** Public introduction screen for signed-out visitors. */
export class LandingView extends View {
  get title() { return 'Quizmo – remember what matters'; }

  onMount() {
    if (this.ctx.auth.status === 'signedIn') { this.ctx.router.go('/home', { replace: true }); return; }
    this.actions = {
      start: () => this.ctx.router.go(this.ctx.auth.status === 'signedIn' ? '/home' : '/auth'),
      create: () => this.ctx.router.go('/auth?mode=up'),
    };
    this._revealObserver = null;
  }

  afterRender() {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this._revealObserver?.disconnect();
    this._revealObserver = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('seen'); this._revealObserver.unobserve(entry.target); }
    }), { threshold: .12 });
    this.root.querySelectorAll('.reveal').forEach((el) => this._revealObserver.observe(el));
  }

  onDestroy() { this._revealObserver?.disconnect(); }

  template() {
    return `<div class="landing"><nav class="landing-nav">${logo()}<button class="btn" data-action="start">Log in</button></nav>
      <section class="landing-hero"><div class="landing-copy"><span class="landing-kicker">A little practice goes a long way</span><h1>Study smarter.<br><span>Feel ready.</span></h1><p>Turn the things you need to learn into a study routine that feels clear, focused, and yours.</p><div class="row"><button class="btn p" data-action="create">Start studying ${icon('right', 18)}</button><button class="btn" data-action="start">I have an account</button></div><small>Make a deck in minutes. Keep your progress as you go.</small></div><div class="landing-stack" aria-label="A preview flashcard with a study progress illustration"><div class="landing-card lc-back"><i>03</i><span>More confident</span></div><div class="landing-card lc-mid"><i>02</i><span>Practice again</span></div><div class="landing-card lc-front"><span class="landing-dot">✦</span><small>QUICK REVIEW</small><b>What do you<br>want to learn?</b><span class="landing-progress"><i></i></span><small>A few cards at a time.</small></div><span class="landing-float lf-one">✓ Learned</span><span class="landing-float lf-two">↻ Keep practicing</span></div></section>
      <section class="landing-prompt reveal"><span class="landing-kicker">Your next study session starts here</span><h2>Make a set. Make it stick.</h2><p>Create a deck and add cards yourself, import your JSON, or let Magic Import turn a reviewer into cards.</p><button class="btn p" data-action="create">Build your first deck ${icon('right', 18)}</button></section>
      <section class="landing-features"><article class="reveal"><b>01</b><h2>Start with what you have</h2><p>Write a card by hand, bring in a JSON set, or use Magic Import with your documents and public videos.</p><span class="feature-mark">✳</span></article><article class="reveal"><b>02</b><h2>Practice at your pace</h2><p>Focused rounds bring back cards that need work and let mastered cards rest.</p><span class="feature-mark">↻</span></article><article class="reveal"><b>03</b><h2>See your progress grow</h2><p>Track the share of your deck you have mastered, not just a score from today.</p><span class="feature-mark">↗</span></article></section>
      <section class="landing-bottom reveal"><div><span class="landing-kicker">Your reviewer can become your study set</span><h2>Ready when you are.</h2></div><button class="btn p" data-action="create">Get started ${icon('right', 18)}</button></section>
      <footer class="landing-footer">${logo()}<span>Made for curious minds.</span></footer></div>`;
  }
}
