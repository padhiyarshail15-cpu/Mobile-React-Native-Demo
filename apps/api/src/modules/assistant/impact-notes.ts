// Short, sourced explanations of what warming means for people. The assistant cites them by ID.
//
// Rule: every figure here is copied from the listed source. Do not add one from memory.
// Checked on 2026-12-21:
// - WHO and IEA pages were read directly.
// - IPCC wording was checked against a republished copy of the AR6 headline statements
//   (twn.my), because ipcc.ch refuses automated fetches.
// - The India monsoon figures were checked only through search summaries of the MoES report,
//   which also refused automated fetches. Read the chapter before a public release.
// - The sleep study was checked against its arXiv preprint.

export const IMPACT_TOPICS = [
  'heat_health',
  'sleep',
  'outdoor_work',
  'water',
  'food',
  'rain_extremes',
  'energy_cooling',
  'vulnerable_people',
  'human_survival',
  'actions',
] as const;

export type ImpactTopic = (typeof IMPACT_TOPICS)[number];

interface NoteSource {
  name: string;
  url: string;
}

export interface ImpactNote {
  id: string;
  topic: ImpactTopic;
  title: string;
  summary: string;
  sources: [NoteSource, ...NoteSource[]];
}

const WHO_HEAT: NoteSource = {
  name: 'WHO fact sheet: Heat and health',
  url: 'https://www.who.int/news-room/fact-sheets/detail/climate-change-heat-and-health',
};
const WHO_CLIMATE: NoteSource = {
  name: 'WHO fact sheet: Climate change',
  url: 'https://www.who.int/news-room/fact-sheets/detail/climate-change-and-health',
};
const IPCC: NoteSource = {
  name: 'IPCC AR6, headline statements',
  url: 'https://www.ipcc.ch/report/ar6/wg2/resources/spm-headline-statements/',
};
const INDIA_REPORT: NoteSource = {
  name: 'MoES: Assessment of Climate Change over the Indian Region',
  url: 'https://link.springer.com/chapter/10.1007/978-981-15-4327-2_3',
};
const IEA_COOLING: NoteSource = {
  name: 'IEA: Cooling a hotter world (2026)',
  url: 'https://www.iea.org/commentaries/cooling-a-hotter-world-el-nino-meets-strong-growth-in-global-electricity-demand',
};
const SLEEP_STUDY: NoteSource = {
  name: 'Minor et al., Ambient heat and human sleep',
  url: 'https://arxiv.org/abs/2011.07161',
};

export const IMPACT_NOTES: ImpactNote[] = [
  {
    id: 'I1',
    topic: 'heat_health',
    title: 'Heat and health',
    summary:
      'Heat stress is a leading cause of weather-related deaths. Studies show about 489 000 heat-related deaths each year between 2000 and 2019. Heat-related deaths of people over 65 rose by about 85% between 2000–2004 and 2017–2021.',
    sources: [WHO_HEAT],
  },
  {
    id: 'I2',
    topic: 'sleep',
    title: 'Hot nights and sleep',
    summary:
      'Night temperatures are rising. A study of wearable-device sleep records from 68 countries found that hotter nights shorten sleep, mainly by delaying when people fall asleep. The effect is larger for older adults, women and people in lower-income countries, with no sign of people quickly getting used to it.',
    sources: [SLEEP_STUDY],
  },
  {
    id: 'I3',
    topic: 'outdoor_work',
    title: 'Outdoor work and exercise',
    summary:
      'Outdoor and manual workers and athletes are exposed to excess heat and can suffer exertional heat stress. It helps to avoid strenuous activity in the hottest part of the day, stay in the shade and drink water regularly.',
    sources: [WHO_HEAT],
  },
  {
    id: 'I4',
    topic: 'water',
    title: 'Water',
    summary:
      'Climate change adds stress through changing temperature and rainfall patterns, drought and floods. It has reduced water security for millions of people.',
    sources: [WHO_CLIMATE, IPCC],
  },
  {
    id: 'I5',
    topic: 'food',
    title: 'Food',
    summary:
      'Climate change affects the availability, quality and variety of food, and has exposed millions of people to acute food insecurity.',
    sources: [WHO_CLIMATE, IPCC],
  },
  {
    id: 'I6',
    topic: 'rain_extremes',
    title: 'Monsoon and heavy rain in India',
    summary:
      'This applies to India only. Summer monsoon rainfall over India declined by around 6% from 1951 to 2015, while localized heavy rain became more frequent over the same years.',
    sources: [INDIA_REPORT],
  },
  {
    id: 'I7',
    topic: 'energy_cooling',
    title: 'Cooling and electricity',
    summary:
      'Cooling is about 10% of yearly electricity use worldwide but 30% of peak demand. The most efficient air conditioners can be up to four times as efficient as the least efficient ones.',
    sources: [IEA_COOLING],
  },
  {
    id: 'I8',
    topic: 'vulnerable_people',
    title: 'Who is most at risk',
    summary:
      'About 3.3 to 3.6 billion people live in contexts highly vulnerable to climate change. Heat risk depends on age and health, and poor households are often more exposed because of low quality housing.',
    sources: [IPCC, WHO_HEAT],
  },
  {
    id: 'I9',
    topic: 'human_survival',
    title: 'Is human survival at risk?',
    summary:
      'The IPCC calls climate change a threat to human well-being and planetary health, with a rapidly closing window to secure a liveable and sustainable future for all. Some changes are unavoidable or irreversible, and every increment of warming intensifies multiple hazards. These headline findings describe serious and growing harm, hitting the most exposed people first. They do not say that humanity will die out, and they do not say the danger is small. Acting now limits the harm.',
    sources: [IPCC],
  },
  {
    id: 'I10',
    topic: 'actions',
    title: 'What people can do',
    summary:
      'In heat: stay in the shade, avoid strenuous activity at the hottest time, drink water regularly, check on vulnerable people, and cool the home with night air. When buying an air conditioner, choose an efficient one. Cities can use heat action plans and early warnings.',
    sources: [WHO_HEAT, IEA_COOLING],
  },
];
