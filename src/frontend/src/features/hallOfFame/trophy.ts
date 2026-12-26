/** The MVP trophy, one character per pixel. "." is see-through. */
export const TROPHY_PIXELS = [
  '...ooooooooooooooo...',
  '.oogggggggggggggggoo.',
  'ogggllggggggggggsgggo',
  'ogogllggggggggggsgogo',
  'ogogllggggngggggsgogo',
  'ogogllggnnnnngggsgogo',
  'ogggllgggnnnggggsgggo',
  '.oggglgggngngggssggo.',
  '..ooglgggggggggssoo..',
  '....oglgggggggsso....',
  '.....ogggggggsso.....',
  '......oogggssoo......',
  '........oggso........',
  '........oggso........',
  '.....ooogggssooo.....',
  '....oppppppppppqo....',
  '....oppppppppppqo....',
  '...opppppppppppqqo...',
  '....ooooooooooooo....',
];

export const TROPHY_COLORS: Record<string, string> = {
  o: '#3B2506',
  g: '#FFD700',
  l: '#FFF6B0',
  s: '#D99A00',
  n: '#9A6200',
  p: '#9333EA',
  q: '#6B21A8',
};

export const TROPHY_WIDTH = TROPHY_PIXELS[0].length;
export const TROPHY_HEIGHT = TROPHY_PIXELS.length;
