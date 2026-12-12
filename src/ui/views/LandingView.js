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
  }

  template() {
    return `<div class="landing"><nav class="landing-nav">${logo()}<button class="btn" data-action="start">Sign in</button></nav>
      <section class="landing-hero"><div class="landing-copy"><span class="landing-kicker">A calmer way to study</span><h1>Learn it today.<br><span>Remember it tomorrow.</span></h1><p>Build your own flashcards, study in focused rounds, and watch every card move from new to mastered.</p><div class="row"><button class="btn p" data-action="create">Get started ${icon('right', 18)}</button><button class="btn" data-action="start">I already have an account</button></div><small>Free to start · Your decks stay yours</small></div><div class="landing-stack" aria-hidden="true"><div class="landing-card lc-back"><i>01</i><span>New ideas</span></div><div class="landing-card lc-mid"><i>02</i><span>Steady practice</span></div><div class="landing-card lc-front"><span class="landing-dot">✦</span><small>YOUR NEXT WIN</small><b>One card<br>at a time.</b><span class="landing-progress"><i></i></span><small>Little by little, it sticks.</small></div></div></section>
      <section class="landing-features"><article><b>01</b><h2>Your decks, your way</h2><p>Organize subjects into decks and subdecks, then add cards by hand or from JSON.</p></article><article><b>02</b><h2>Practice that adapts</h2><p>Cards you forget come back sooner. Mastered cards step aside while you work.</p></article><article><b>03</b><h2>Progress you can see</h2><p>Track how many cards you’ve mastered, one focused round at a time.</p></article></section>
      <footer class="landing-footer">${logo()}<span>Made for curious minds.</span></footer></div>`;
  }
}
