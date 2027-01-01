import { usePageMeta } from '../hooks/usePageMeta';
import { PublicNav } from '../components/PublicNav';
import { FaqAccordion } from '../components/FaqAccordion';
import { DiscordCard } from '../components/DiscordCard';
import { CtaButton } from '../components/CtaButton';
import { APP_VERSION } from '../data/changelog';

// Nuzlify is a PWA, not a store app, so "installing" is the browser's
// add-to-home-screen flow. The two platforms word it differently and iOS is
// Safari-only, so the steps are split rather than generalised.
const stepListStyle = {
  margin: '8px 0 0',
  paddingLeft: '20px',
  display: 'flex',
  flexDirection: 'column' as const,
  gap: '4px',
};

const platformHeadingStyle = {
  fontFamily: 'var(--font-pokemon)',
  fontSize: '0.7rem',
  color: 'var(--color-text-primary)',
};

const MobileInstallSteps = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
    <p style={{ margin: 0 }}>
      Nuzlify installs straight from your browser, so there is nothing to download from the App
      Store or Play Store. Once installed it gets its own icon and opens full screen, with no
      address bar.
    </p>

    <div>
      <div style={platformHeadingStyle}>Android (Chrome)</div>
      <ol style={stepListStyle}>
        <li>
          Open <strong>nuzlify.com</strong> in Chrome.
        </li>
        <li>
          Tap the <strong>three-dot menu</strong> in the top-right corner.
        </li>
        <li>
          Tap <strong>Add to Home screen</strong> (newer Chrome versions say{' '}
          <strong>Install app</strong>).
        </li>
        <li>
          Confirm with <strong>Install</strong>. The icon lands on your home screen and in the app
          drawer.
        </li>
      </ol>
      <p style={{ margin: '8px 0 0', fontSize: '0.9rem' }}>
        On Samsung Internet, use the menu, then <strong>Add page to</strong> &rarr;{' '}
        <strong>Home screen</strong>.
      </p>
    </div>

    <div>
      <div style={platformHeadingStyle}>iPhone / iPad (Safari)</div>
      <ol style={stepListStyle}>
        <li>
          Open <strong>nuzlify.com</strong> in <strong>Safari</strong>. This flow only exists in
          Safari on older iOS versions, so use Safari rather than Chrome.
        </li>
        <li>
          Tap the <strong>Share</strong> button, the square with the arrow pointing up, in the
          bottom toolbar.
        </li>
        <li>
          Scroll down the share sheet and tap <strong>Add to Home Screen</strong>.
        </li>
        <li>
          Rename it if you like, then tap <strong>Add</strong>.
        </li>
      </ol>
    </div>

    <p style={{ margin: 0, fontSize: '0.9rem' }}>
      Sign in once inside the installed app so your runs sync across devices. Offline mode also
      works there, as long as each game file has been opened online at least once.
    </p>
  </div>
);

const FAQ_ITEMS = [
  {
    question: 'What is a Nuzlocke?',
    answer:
      'A Nuzlocke is a self-imposed challenge run for Pokemon games. The core rules are simple: any Pokemon that faints is considered dead and must be released or boxed, and you can only catch the first Pokemon you encounter on each route. Nuzlify helps you track both of those rules, and everything else about your run, in one place.',
  },
  {
    question: 'What is the dupes clause?',
    answer:
      'The dupes clause is an optional rule: if the first Pokemon you meet on a route belongs to an evolution line you already caught, it doesn’t count, and you keep looking until you meet something new.',
  },
  {
    question: 'What is a guaranteed encounter in a Nuzlocke?',
    answer:
      'A guaranteed encounter is a Pokemon you are certain to get on a route. Either it is the only Pokemon your method can find there, or the dupes clause rules out everything else because you already own it. For example, if a place only has Magikarp and Dratini and you own Magikarp, your encounter there has to be Dratini. Every Nuzlify guide lists the guaranteed encounters for its game and what to catch first.',
  },
  {
    question: 'How do I import my save file?',
    answer:
      'Once you’re signed in, head to your dashboard and drop in your save file (.sav, .dsv, .srm, .sa1 and other emulator saves). Nuzlify reads your team, badges, and progress automatically so you don’t have to enter anything by hand. Reads up to Gen 6 games.',
  },
  {
    question: 'Which games are supported?',
    answer:
      'Nuzlify supports Pokemon Red, Blue, Yellow, Gold, Silver, Crystal, Ruby, Sapphire, Emerald, FireRed, LeafGreen, Diamond, Pearl, Platinum, HeartGold, SoulSilver, Black, White, Black 2, White 2, X, Y, Omega Ruby, Alpha Sapphire, Sun, Moon, Ultra Sun, Ultra Moon, Brilliant Diamond, Shining Pearl, Pokemon Unbound, Pokemon Heart & Soul, Pokemon Emerald Kaizo, Pokemon Run & Bun, Pokemon Renegade Platinum, Pokemon Blaze Black 2 Redux, Pokemon Volt White 2 Redux, Pokemon Odyssey, Pokemon Radical Red, Pokemon Sacred Gold, and Pokemon Storm Silver.',
  },
  {
    question: 'Do I need to create an account?',
    answer:
      'You do not! However, if you want to save your progress outside of local cache, and access your runs from multiple devices, you will need to create an account.'
  },
  {
    question: 'How do I install Nuzlify on my phone?',
    answer:
      'Nuzlify installs straight from your browser as an app, so there is nothing to download from the App Store or Play Store. On Android in Chrome: open nuzlify.com, tap the three-dot menu in the top-right corner, tap ‘Add to Home screen’ (newer Chrome versions say ‘Install app’), then confirm with ‘Install’. On Samsung Internet, use the menu, then ‘Add page to’ and ‘Home screen’. On iPhone or iPad: open nuzlify.com in Safari, tap the Share button in the bottom toolbar, scroll down and tap ‘Add to Home Screen’, then tap ‘Add’. Once installed, Nuzlify gets its own icon and opens full screen with no address bar. Sign in inside the installed app so your runs sync across devices.',
    answerNode: <MobileInstallSteps />,
  },
  {
    question: 'How does offline storage work?',
    answer:
      'It\'s stored in your browsers local app data. If you clear your cache or use a different browser, your progress will be lost. Additionally, you must load the game file online at some point to cache the data. The mode is in beta and may contain unexpected bugs.'
  },
  {
    question: 'How do I report a bug or request a feature?',
    answer:
      'Join the Discord community below and post in the appropriate channel. It’s the fastest way to reach us, and you can also see what other nuzlockers are running into.',
  },
];

export const FaqPage = () => {
  usePageMeta({
    title: 'Nuzlocke FAQ - Common Questions About Nuzlocke Runs | Nuzlify',
    description:
      'Answers to common Nuzlocke questions. Learn what a Nuzlocke challenge is, how the dupes clause and guaranteed encounters work, which Pokemon games are supported, and how to import save files.',
    canonical: 'https://nuzlify.com/faq',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ_ITEMS.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
      })),
    },
  });

  return (
    <div style={{ backgroundColor: 'var(--color-bg-light)', minHeight: '100vh' }}>
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      <PublicNav />

      <section
        style={{
          textAlign: 'center',
          padding: '80px 24px 48px',
          maxWidth: '900px',
          margin: '0 auto',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: '40%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: '500px',
            height: '300px',
            background:
              'radial-gradient(ellipse at center, rgba(147, 51, 234, 0.15) 0%, transparent 70%)',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />
        <h1
          style={{
            fontFamily: 'var(--font-pokemon)',
            fontSize: '2rem',
            color: 'var(--color-text-primary)',
            marginBottom: '24px',
            position: 'relative',
            zIndex: 1,
            animation: 'fadeIn 600ms ease-out 0ms both',
            lineHeight: 1.6,
          }}
        >
          Frequently Asked Questions
        </h1>
      </section>

      <section
        style={{
          maxWidth: '800px',
          margin: '0 auto',
          padding: '0 24px 48px',
        }}
      >
        <FaqAccordion items={FAQ_ITEMS} />
      </section>

      <section
        style={{
          maxWidth: '640px',
          margin: '0 auto',
          padding: '0 24px 16px',
          textAlign: 'center',
        }}
      >
        <h2
          style={{
            fontFamily: 'var(--font-pokemon)',
            fontSize: '0.95rem',
            color: 'var(--color-text-primary)',
            marginBottom: '8px',
            lineHeight: 1.6,
          }}
        >
          Still have questions?
        </h2>
        <p
          style={{
            color: 'var(--color-text-secondary)',
            fontSize: '0.95rem',
            marginBottom: '0',
            lineHeight: 1.6,
          }}
        >
          Ask in the Discord community
        </p>
      </section>

      <DiscordCard variant="hero" />

      <section
        style={{
          textAlign: 'center',
          padding: '80px 24px',
          background:
            'linear-gradient(180deg, rgba(147, 51, 234, 0.1) 0%, rgba(126, 34, 206, 0.05) 100%)',
        }}
      >
        <h2
          style={{
            fontFamily: 'var(--font-pokemon)',
            fontSize: '1.15rem',
            color: 'var(--color-text-primary)',
            marginBottom: '32px',
            lineHeight: 1.6,
          }}
        >
          Ready to start your Nuzlocke?
        </h2>
        <CtaButton />
      </section>

      <footer
        style={{
          textAlign: 'center',
          padding: '32px 24px',
          color: 'var(--color-text-secondary)',
          fontSize: '0.85rem',
        }}
      >
        Nuzlify v{APP_VERSION}
      </footer>
    </div>
  );
};
