import { HomeView } from '../ui/views/HomeView.js';
import { DecksView } from '../ui/views/DecksView.js';
import { DeckView } from '../ui/views/DeckView.js';
import { ComposerView } from '../ui/views/ComposerView.js';
import { StudyView } from '../ui/views/StudyView.js';
import { ProfileView } from '../ui/views/ProfileView.js';
import { AuthView } from '../ui/views/AuthView.js';
import { ResetPasswordView } from '../ui/views/ResetPasswordView.js';
import { SharedView } from '../ui/views/SharedView.js';
import { LandingView } from '../ui/views/LandingView.js';
import { MagicImportView } from '../ui/views/MagicImportView.js';

/**
 * The route table. Adding a screen means adding a row here and a View class: nothing else changes.
 *   access: 'auth' needs sign-in, 'guest' only when signed out, 'recovery' only from a reset link, 'public' anyone
 *   layout: 'app' shows the sidebar, 'solo' is full width
 */
export const ROUTES = [
  { path: '/', access: 'public', layout: 'solo', view: LandingView },
  { path: '/home', access: 'auth', layout: 'app', view: HomeView },
  { path: '/decks', access: 'auth', layout: 'app', view: DecksView },
  { path: '/deck/:id', access: 'auth', layout: 'app', view: DeckView },
  { path: '/deck/:id/add', access: 'auth', layout: 'app', view: ComposerView },
  { path: '/deck/:id/magic', access: 'auth', layout: 'app', view: MagicImportView },
  { path: '/deck/:id/edit/:cardId', access: 'auth', layout: 'app', view: ComposerView },
  { path: '/study', access: 'auth', layout: 'solo', view: StudyView },
  { path: '/profile', access: 'auth', layout: 'app', view: ProfileView },
  { path: '/auth', access: 'guest', layout: 'solo', view: AuthView },
  { path: '/reset', access: 'recovery', layout: 'solo', view: ResetPasswordView },
  { path: '/s/:token', access: 'public', layout: 'solo', view: SharedView },
];
