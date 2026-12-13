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
    const year = new Date().getFullYear();
    return `<div class="landing"><nav class="landing-nav">${logo()}<button class="btn" data-action="start">Log in</button></nav>
      <section class="landing-hero"><div class="landing-copy"><h1>Study what matters.<br><em>Keep what sticks.</em></h1><p>Turn your notes into flashcards, practice with typed answers or multiple choice, and spend more time on the cards you’re still learning.</p><div class="row"><button class="btn p" data-action="create">Start studying ${icon('right', 18)}</button><button class="btn" data-action="start">I have an account</button></div></div><div class="hero-illustration" aria-hidden="true"><div class="hero-shape shape-a"></div><div class="hero-shape shape-b"></div><div class="hero-flashcard"><small>QUESTION</small><b>What do you<br>want to learn?</b><i></i><div class="hero-card-footer"><span></span><span></span><span></span></div></div><div class="hero-flashcard hero-flashcard-back"></div></div></section>
      <section class="how-intro"><h2>Your notes can go a long way.</h2><p>Build a deck your way. Quizmo helps turn it into steady, focused practice.</p></section>
      <section class="feature-story" aria-label="Quizmo features">
        <article class="feature-row"><div class="feature-art art-create" aria-hidden="true"><div class="create-card card-back"></div><div class="create-card card-front"><small>QUESTION</small><b>What should I remember?</b><i></i><small>ANSWER</small><span>Make it your own.</span></div><span class="create-check">${icon('check', 18)}</span></div><div class="feature-copy"><h2>Bring your material</h2><p>Write cards by hand, import JSON, or use Magic Import with reviewer files and public videos.</p></div></article>
        <article class="feature-row reverse"><div class="feature-copy"><h2>Practice for real recall</h2><p>Type an answer or choose one. Cards that need work come back sooner.</p></div><div class="feature-art art-practice" aria-hidden="true"><div class="practice-question">Which skill helps you stay afloat?</div><div class="practice-answer answer-one">Breathing</div><div class="practice-answer answer-two">Diving</div><div class="practice-answer answer-correct">${icon('check', 17)} Floating</div><div class="practice-answer answer-four">Kicking</div></div></article>
        <article class="feature-row"><div class="feature-art art-progress" aria-hidden="true"><div class="progress-paper"><small>DECK PROGRESS</small><b>7 of 10 mastered</b><div class="progress-track"><i></i></div><div class="progress-cards"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div></div><div class="progress-spark">${icon('trophy', 22)}</div></div><div class="feature-copy"><h2>See your progress grow</h2><p>Track mastery across the whole deck and pick up on another device when signed in.</p></div></article>
      </section>
      <section class="landing-bottom"><div class="ready-copy"><h2>Ready when you are.</h2><p>Start with a deck, then take it one card at a time.</p></div><div class="ready-action"><div class="ready-art" aria-hidden="true"><i></i><i></i><i></i></div><button class="btn p ready-button" data-action="create">Get started ${icon('right', 18)}</button></div></section>
      <footer class="landing-footer"><div class="landing-footer-brand">${logo()}<span>Make every study session count.</span></div><div class="landing-footer-actions"><button class="btn" data-action="start">Log in</button><button class="btn p" data-action="create">Get started ${icon('right', 16)}</button></div><div class="landing-footer-legal"><span>© ${year} Quizmo. All rights reserved.</span><span class="landing-credit">Inspired by <a href="https://gizmo.ai/" target="_blank" rel="noopener noreferrer">Gizmo</a>. Credit to Gizmo for the inspiration. Quizmo is an independent project and is not affiliated with or endorsed by Gizmo.</span></div></footer></div>`;
  }
}
