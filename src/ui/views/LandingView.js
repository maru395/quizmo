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
      <section class="landing-features" aria-label="How Quizmo helps you study"><article class="reveal"><span class="feature-icon fi-card">${icon('card', 27)}</span><div class="feature-title"><h2>Start with what you have</h2><small>Build your set</small></div><p>Write a card by hand, import JSON, or turn your documents and public videos into a study set.</p></article><article class="reveal"><span class="feature-icon fi-practice">${icon('sprout', 27)}</span><div class="feature-title"><h2>Practice at your pace</h2><small>Find your rhythm</small></div><p>Cards that need work come back sooner. Mastered cards get a little room to breathe.</p></article><article class="reveal"><span class="feature-icon fi-progress">${icon('trophy', 27)}</span><div class="feature-title"><h2>See your progress grow</h2><small>One card at a time</small></div><p>Watch the mastered share of your deck grow with every focused session.</p></article></section>
      <section class="landing-bottom reveal"><div><span class="landing-kicker">Your reviewer can become your study set</span><h2>Ready when you are.</h2></div><button class="btn p" data-action="create">Get started ${icon('right', 18)}</button></section>
      <footer class="landing-footer">${logo()}<span>Made for curious minds.</span></footer></div>`;
  }
}
