/**
 * Composition root: the only file that knows which concrete classes exist.
 * It picks Supabase or local storage, builds each service with its dependencies, and starts the app.
 */
import { AppConfig } from './config/AppConfig.js';
import { EventBus } from './core/EventBus.js';
import { Router } from './app/Router.js';
import { App } from './app/App.js';

import { MemoryPolicy } from './domain/MemoryPolicy.js';
import { AnswerMatcher } from './domain/AnswerMatcher.js';

import { createSupabaseClient } from './data/supabase/SupabaseClientFactory.js';
import { SupabaseRpc } from './data/supabase/SupabaseRpc.js';
import { SupabaseLibraryRepository } from './data/supabase/SupabaseLibraryRepository.js';
import { SupabaseAuthGateway } from './data/supabase/SupabaseAuthGateway.js';
import { SupabaseProfileRepository } from './data/supabase/SupabaseProfileRepository.js';
import { SupabaseShareRepository } from './data/supabase/SupabaseShareRepository.js';
import { SupabaseAuditRepository } from './data/supabase/SupabaseAuditRepository.js';
import { LocalLibraryRepository } from './data/local/LocalLibraryRepository.js';
import { LocalAuthGateway } from './data/local/LocalAuthGateway.js';
import { LocalProfileRepository } from './data/local/LocalProfileRepository.js';
import { DisabledShareRepository } from './data/local/DisabledShareRepository.js';
import { NullAuditRepository } from './data/local/NullAuditRepository.js';

import { PreferencesService } from './services/PreferencesService.js';
import { AuthService } from './services/AuthService.js';
import { LibraryStore } from './services/LibraryStore.js';
import { DeckService } from './services/DeckService.js';
import { CardService } from './services/CardService.js';
import { ImportService } from './services/ImportService.js';
import { MagicImportService } from './services/MagicImportService.js';
import { StudyService } from './services/StudyService.js';
import { ShareService } from './services/ShareService.js';
import { ProfileService } from './services/ProfileService.js';

import { Modal } from './ui/framework/Modal.js';
import { Toast } from './ui/framework/Toast.js';
import { installGlobalBehaviors } from './ui/framework/behaviors.js';
import { SoundService } from './ui/effects/SoundService.js';
import { ParticleService } from './ui/effects/ParticleService.js';
import { Dialogs } from './ui/dialogs/Dialogs.js';

function buildBackends(config) {
  if (!config.accountsEnabled) {
    return {
      library: new LocalLibraryRepository(), gateway: new LocalAuthGateway(), profile: new LocalProfileRepository(), functions: null,
      share: new DisabledShareRepository(), audit: new NullAuditRepository(),
    };
  }
  const client = createSupabaseClient(config);
  const rpc = new SupabaseRpc(client);
  return {
    library: new SupabaseLibraryRepository(rpc), gateway: new SupabaseAuthGateway(rpc.client),
    profile: new SupabaseProfileRepository(rpc), share: new SupabaseShareRepository(rpc), audit: new SupabaseAuditRepository(rpc), functions: client,
  };
}

function compose() {
  const config = new AppConfig();
  const bus = new EventBus();
  const router = new Router();
  const be = buildBackends(config);

  const policy = new MemoryPolicy();
  const matcher = new AnswerMatcher();
  const prefs = new PreferencesService(bus);
  const auth = new AuthService({ gateway: be.gateway, audit: be.audit, bus, siteUrl: config.siteUrl });
  const store = new LibraryStore({ repo: be.library, bus });

  const ctx = {
    config, bus, router, policy, matcher, prefs, auth, store,
    features: { accounts: config.accountsEnabled, sharing: config.accountsEnabled },
    decks: new DeckService({ store, repo: be.library }),
    cards: new CardService({ store, repo: be.library }),
    importer: new ImportService(),
    magicImporter: new MagicImportService(be.functions),
    study: new StudyService({ repo: be.library, policy, matcher, bus }),
    share: new ShareService({ repo: be.share, config }),
    profile: new ProfileService({ repo: be.profile, audit: be.audit, bus }),
    ui: { modal: new Modal(document.getElementById('modal')), toast: new Toast(document.getElementById('toasts')) },
    fx: { sound: new SoundService(prefs), particles: new ParticleService() },
    uid: () => auth.user?.id ?? 'local',
  };
  ctx.dialogs = new Dialogs(ctx);
  return ctx;
}

try {
  const ctx = compose();
  installGlobalBehaviors({ router: ctx.router, bus: ctx.bus, toast: ctx.ui.toast });
  new App(ctx).start();
} catch (err) {
  console.error(err);
  const boot = document.getElementById('boot');
  boot?.classList.add('failed');
  const msg = boot?.querySelector('.boot-msg');
  if (msg) { msg.innerHTML = '<b>Quizmo could not start</b><span></span><button class="btn p" onclick="location.reload()">Reload</button>'; msg.querySelector('span').textContent = err.message; }
}

// Let 404.html (which can sit at any URL depth) find its way back to the app.
try { localStorage.setItem('quizmo.base', location.pathname.replace(/[^/]*$/, '')); } catch { /* storage blocked */ }
