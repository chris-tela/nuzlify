// Build-time renderer for the guide pages. Built with `vite build --ssr` into
// dist-ssr/guides.js and called from scripts/prerender.mjs, which puts the HTML
// into the page's static fallback so crawlers and the Markdown copy get the
// whole guide. The trainers come from guide-data/ snapshots (snapshotFile,
// written by scripts/export-guide-trainers.mjs), pre-loaded so nothing calls the API.
import type { ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '../contexts/ThemeContext';
import { queryKeys } from '../hooks/queryKeys';
import type { Trainer } from '../types/trainer';
import type { GuaranteedEncounterData } from '../pages/guides/guaranteedData';
import { guaranteedFacts } from '../pages/guides/guaranteedSeo';
import { B2W2GuidePage } from '../pages/guides/B2W2GuidePage';
import { SGSSGuidePage } from '../pages/guides/SGSSGuidePage';
import { BB2VW2ReduxGuidePage } from '../pages/guides/BB2VW2ReduxGuidePage';
import { BDSPGuidePage } from '../pages/guides/BDSPGuidePage';
import { BWGuidePage } from '../pages/guides/BWGuidePage';
import { CrystalGuidePage } from '../pages/guides/CrystalGuidePage';
import { DPGuidePage } from '../pages/guides/DPGuidePage';
import { EmeraldGuidePage } from '../pages/guides/EmeraldGuidePage';
import { EmeraldKaizoGuidePage } from '../pages/guides/EmeraldKaizoGuidePage';
import { RunAndBunGuidePage } from '../pages/guides/RunAndBunGuidePage';
import { FRLGGuidePage } from '../pages/guides/FRLGGuidePage';
import { GSGuidePage } from '../pages/guides/GSGuidePage';
import { HGSSGuidePage } from '../pages/guides/HGSSGuidePage';
import { HeartAndSoulGuidePage } from '../pages/guides/HeartAndSoulGuidePage';
import { ORASGuidePage } from '../pages/guides/ORASGuidePage';
import { PlatinumGuidePage } from '../pages/guides/PlatinumGuidePage';
import { RadicalRedGuidePage } from '../pages/guides/RadicalRedGuidePage';
import { RBGuidePage } from '../pages/guides/RBGuidePage';
import { RSGuidePage } from '../pages/guides/RSGuidePage';
import { RenegadePlatinumGuidePage } from '../pages/guides/RenegadePlatinumGuidePage';
import { SMGuidePage } from '../pages/guides/SMGuidePage';
import { USUMGuidePage } from '../pages/guides/USUMGuidePage';
import { UnboundGuidePage } from '../pages/guides/UnboundGuidePage';
import { XYGuidePage } from '../pages/guides/XYGuidePage';
import { YellowGuidePage } from '../pages/guides/YellowGuidePage';

interface GuideEntry {
  /** Game slug for the trainers API. */
  game: string;
  /**
   * The difficulty the page shows first, exactly as the page passes it to
   * useImportantTrainers (it is part of the query key). Only that difficulty
   * is in the static HTML.
   */
  difficulty?: string;
  Page: ComponentType;
}

/** guide-data/ file holding a guide's trainers: <game>.json or <game>.<difficulty>.json. */
export function snapshotFile(entry: Pick<GuideEntry, 'game' | 'difficulty'>): string {
  return entry.difficulty ? `${entry.game}.${entry.difficulty.toLowerCase()}.json` : `${entry.game}.json`;
}

export const GUIDES: Record<string, GuideEntry> = {
  '/guides/black-2-white-2': { game: 'black-2', Page: B2W2GuidePage },
  '/guides/red-blue': { game: 'red', Page: RBGuidePage },
  '/guides/yellow': { game: 'yellow', Page: YellowGuidePage },
  '/guides/gold-silver': { game: 'gold', Page: GSGuidePage },
  '/guides/crystal': { game: 'crystal', Page: CrystalGuidePage },
  '/guides/ruby-sapphire': { game: 'ruby', Page: RSGuidePage },
  '/guides/emerald': { game: 'emerald', Page: EmeraldGuidePage },
  '/guides/firered-leafgreen': { game: 'firered', Page: FRLGGuidePage },
  '/guides/diamond-pearl': { game: 'diamond', Page: DPGuidePage },
  '/guides/platinum': { game: 'platinum', Page: PlatinumGuidePage },
  '/guides/heartgold-soulsilver': { game: 'heartgold', Page: HGSSGuidePage },
  '/guides/black-white': { game: 'black', Page: BWGuidePage },
  '/guides/x-y': { game: 'x', Page: XYGuidePage },
  '/guides/omega-ruby-alpha-sapphire': { game: 'omega-ruby', Page: ORASGuidePage },
  '/guides/sun-moon': { game: 'sun', Page: SMGuidePage },
  '/guides/ultra-sun-ultra-moon': { game: 'ultra-sun', Page: USUMGuidePage },
  '/guides/brilliant-diamond-shining-pearl': { game: 'brilliant-diamond', Page: BDSPGuidePage },
  '/guides/unbound': { game: 'unbound', difficulty: 'Difficult', Page: UnboundGuidePage },
  '/guides/heart-and-soul': { game: 'heart-and-soul', Page: HeartAndSoulGuidePage },
  '/guides/renegade-platinum': { game: 'renegade-platinum', Page: RenegadePlatinumGuidePage },
  '/guides/emerald-kaizo': { game: 'emerald-kaizo', Page: EmeraldKaizoGuidePage },
  '/guides/run-and-bun': { game: 'run-and-bun', Page: RunAndBunGuidePage },
  '/guides/radical-red': { game: 'radical-red', difficulty: 'Normal', Page: RadicalRedGuidePage },
  '/guides/blaze-black-2-volt-white-2-redux': { game: 'blaze-black-2-redux', difficulty: 'challenge', Page: BB2VW2ReduxGuidePage },
  '/guides/sacred-gold-storm-silver': { game: 'sacred-gold', Page: SGSSGuidePage },
};

const guaranteedFiles = import.meta.glob<{ guaranteed: GuaranteedEncounterData }>(
  '../pages/guides/guaranteed/*.ts',
  { eager: true },
);

/** The guide's guaranteed encounters as text, for its structured data, the search index and llms.txt. */
export function guideFacts(path: string) {
  const slug = path.replace('/guides/', '');
  const file = guaranteedFiles[`../pages/guides/guaranteed/${slug}.ts`];
  return file ? guaranteedFacts(slug, file.guaranteed) : null;
}

/** The guide at `path` rendered to HTML, with `trainers` standing in for the API. */
export function renderGuide(path: string, trainers: Trainer[]): string | null {
  const guide = GUIDES[path];
  if (!guide) return null;
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  queryClient.setQueryData([...queryKeys.importantTrainers(guide.game), guide.difficulty ?? 'all'], trainers);
  const { Page } = guide;
  return renderToString(
    <ThemeProvider>
      <StaticRouter location={path}>
        <QueryClientProvider client={queryClient}>
          <Page />
        </QueryClientProvider>
      </StaticRouter>
    </ThemeProvider>,
  );
}
