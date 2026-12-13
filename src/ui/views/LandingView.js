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
    const year = new Date().getFullYear();
    return `<div class="landing"><nav class="landing-nav">${logo()}<button class="btn" data-action="start">Log in</button></nav>
      <section class="landing-hero"><div class="landing-copy"><span class="landing-kicker">A calmer way to get study-ready</span><h1>Study what matters.<br><span>Keep what sticks.</span></h1><p>Build flashcards by hand, paste in a JSON set, or use Magic Import to turn a reviewer into cards. Practice with typed answers or multiple choice, then spend more time on the cards you’re still learning.</p><div class="row"><button class="btn p" data-action="create">Start studying ${icon('right', 18)}</button><button class="btn" data-action="start">I have an account</button></div><small>Make a deck in minutes. Your progress follows every study round.</small><div class="landing-tags"><span>Manual cards</span><span>JSON import</span><span>Magic Import</span></div></div><div class="landing-stack" aria-label="Study card illustration with colorful abstract shapes"><span class="landing-orbit orbit-one"></span><span class="landing-orbit orbit-two"></span><div class="landing-card lc-back"><i>03 · REVIEW</i><span>A little more confident</span></div><div class="landing-card lc-mid"><i>02 · PRACTICE</i><span>Try the tricky ones again</span></div><div class="landing-card lc-front"><span class="landing-dot">✦</span><small>YOUR NEXT CARD</small><b>What do you<br>want to learn?</b><span class="landing-progress"><i></i></span><small>One card at a time.</small></div><span class="landing-float lf-one">✓ Learned</span><span class="landing-float lf-two">↻ Keep practicing</span></div></section>
      <section class="landing-prompt reveal"><span class="landing-kicker">Make a set. Make it stick.</span><h2>Your notes can go a long way.</h2><p>Quizmo turns study material into flashcards, gives you focused practice, and shows how much of each deck you’ve mastered.</p><button class="btn p" data-action="create">Build your first deck ${icon('right', 18)}</button></section>
      <section class="landing-features" id="features" aria-label="Quizmo features"><article class="reveal"><span class="feature-icon fi-card">${icon('card', 27)}</span><div class="feature-title"><h2>Bring your material</h2><small>Three ways to make a deck</small></div><p>Add cards yourself, import a JSON set, or use Magic Import with a reviewer or public YouTube link.</p></article><article class="reveal"><span class="feature-icon fi-practice">${icon('sprout', 27)}</span><div class="feature-title"><h2>Practice for real recall</h2><small>Typed answers or multiple choice</small></div><p>Review rounds bring back cards that need work sooner and let mastered cards rest.</p></article><article class="reveal"><span class="feature-icon fi-progress">${icon('trophy', 27)}</span><div class="feature-title"><h2>Know where you stand</h2><small>Progress across your whole deck</small></div><p>Track the share of your cards mastered, see what needs review, and pick up on another device when signed in.</p></article></section>
      <section class="landing-bottom reveal"><div><span class="landing-kicker">Your reviewer can become your study set</span><h2>Ready when you are.</h2></div><button class="btn p" data-action="create">Get started ${icon('right', 18)}</button></section>
      <footer class="landing-footer"><div class="landing-footer-brand">${logo()}<span>Make every study session count.</span></div><div class="landing-footer-actions"><button class="btn" data-action="start">Log in</button><button class="btn p" data-action="create">Get started ${icon('right', 16)}</button></div><div class="landing-footer-legal"><span>© ${year} Quizmo. All rights reserved.</span><span class="landing-credit">Inspired by <a href="https://gizmo.ai/" target="_blank" rel="noopener noreferrer">Gizmo</a>. Credit to Gizmo for the inspiration. Quizmo is an independent project and is not affiliated with or endorsed by Gizmo.</span></div></footer></div>`;
  }
}
