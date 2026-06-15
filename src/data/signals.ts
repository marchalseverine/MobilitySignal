export type SignalClassification = 'OPPORTUNITY' | 'THREAT' | 'WATCH'

export type SignalImpact = 'HIGH' | 'MEDIUM' | 'LOW'

/** API that provided this signal when from live APIs */
export type SignalProvider = 'newsdata' | 'gnews' | 'newsapi'

export interface Signal {
  id: number
  title: string
  source: string
  time: string
  classification: SignalClassification
  tags: string[]
  summary: string
  impact: SignalImpact
  /** Optional source URL when coming from live APIs */
  url?: string | null
  /** Which API provided this article (absent for static fallback) */
  provider?: SignalProvider | null
}

export const signals: Signal[] = [
  {
    id: 1,
    title: 'Apple to embed multiple GenAI assistants directly into CarPlay',
    source: 'TechCrunch',
    time: '2h ago',
    classification: 'THREAT',
    tags: ['OEM', 'GenAI', 'CarPlay'],
    summary:
      'Upcoming CarPlay update will integrate several GenAI assistants natively, directly threatening OEM native infotainment strategies and their AI partnerships.',
    impact: 'HIGH',
  },
  {
    id: 2,
    title: 'GM drops CarPlay support on 2026 Blazer EV lineup',
    source: 'The Verge',
    time: '6h ago',
    classification: 'OPPORTUNITY',
    tags: ['OEM', 'GenAI', 'EV'],
    summary:
      'General Motors confirms its shift to a proprietary infotainment OS, forcing users into its native ecosystem — a bold bet on owned UX.',
    impact: 'HIGH',
  },
  {
    id: 3,
    title: 'Volkswagen expands ChatGPT integration to 50M vehicles',
    source: 'Reuters',
    time: '1d ago',
    classification: 'WATCH',
    tags: ['OEM', 'GenAI', 'Voice'],
    summary:
      'VW confirms full rollout of the IDA assistant powered by ChatGPT across the entire MEB platform, covering Golf, ID.4 and Tiguan models.',
    impact: 'HIGH',
  },
  {
    id: 4,
    title: 'J.D. Power: 83% of drivers prefer smartphone mirroring over native systems',
    source: 'J.D. Power Report',
    time: '3d ago',
    classification: 'THREAT',
    tags: ['OEM', 'UX', 'CarPlay'],
    summary:
      'Annual report confirms native infotainment consistently scores below mirroring platforms (805 vs 832/1000), putting OEM UX strategies under pressure.',
    impact: 'HIGH',
  },
  {
    id: 5,
    title: 'SoundHound × Stellantis: Q1 2026 revenue up 34% YoY',
    source: 'SoundHound IR',
    time: '4d ago',
    classification: 'WATCH',
    tags: ['OEM', 'GenAI', 'Voice'],
    summary:
      "The Stellantis partnership now accounts for 28% of SoundHound's total revenue, with expansion planned across 6 additional brands by end of year.",
    impact: 'MEDIUM',
  },
  {
    id: 6,
    title: 'Hyundai × AWS launch predictive maintenance AI platform',
    source: 'AWS Blog',
    time: '5d ago',
    classification: 'OPPORTUNITY',
    tags: ['OEM', 'AI Platform', 'Data'],
    summary:
      'New cloud platform integrates real-time vehicle data and ML models to predict failures before they occur — a new benchmark for fleet intelligence.',
    impact: 'MEDIUM',
  },
  {
    id: 7,
    title: 'Dealership AI agents drive +47% conversion rate increase',
    source: 'McKinsey Automotive',
    time: '6d ago',
    classification: 'OPPORTUNITY',
    tags: ['Dealership', 'GenAI', 'Sales'],
    summary:
      'Study across 240 European dealerships: 24/7 AI agents significantly improve lead qualification and reduce cost-per-sale across all segments.',
    impact: 'HIGH',
  },
  {
    id: 8,
    title: 'NVIDIA DRIVE Thor adopted by 4 new OEMs in Q1 2026',
    source: 'NVIDIA Newsroom',
    time: '1w ago',
    classification: 'WATCH',
    tags: ['OEM', 'AI Chip', 'ADAS'],
    summary:
      'DRIVE Thor centralizes compute for autonomous driving and in-vehicle AI, gaining ground on Qualcomm Snapdragon as the embedded AI standard.',
    impact: 'MEDIUM',
  },
  {
    id: 9,
    title: "Toyota launches 'Yui' GenAI assistant on US market",
    source: 'Automotive News',
    time: '1w ago',
    classification: 'WATCH',
    tags: ['OEM', 'GenAI', 'Voice'],
    summary:
      'Toyota deploys its GPT-4o powered native assistant targeting a vehicle-data-aware experience that smartphone mirroring cannot replicate.',
    impact: 'MEDIUM',
  },
  {
    id: 10,
    title: 'Amazon Alexa Auto surpasses 80M connected vehicles',
    source: 'Amazon Press',
    time: '1w ago',
    classification: 'THREAT',
    tags: ['OEM', 'Voice', 'Ecosystem'],
    summary:
      'Alexa Auto expansion accelerates with 8 new OEM partners announced for 2026, strengthening Amazon\'s position in the in-car ecosystem.',
    impact: 'MEDIUM',
  },
  {
    id: 11,
    title: 'Qualcomm Snapdragon: 25 new OEM deals announced',
    source: 'Qualcomm IR',
    time: '10d ago',
    classification: 'WATCH',
    tags: ['OEM', 'AI Chip', 'GenAI'],
    summary:
      'Qualcomm accelerates its automotive push, with the Snapdragon Digital Chassis targeting the role of default embedded AI standard across segments.',
    impact: 'HIGH',
  },
  {
    id: 12,
    title: 'BYD deploys advanced AI platform across full 2026 lineup',
    source: 'Bloomberg',
    time: '10d ago',
    classification: 'THREAT',
    tags: ['OEM', 'GenAI', 'EV'],
    summary:
      'BYD integrates conversational AI on all 2026 models, combining driving data and an intelligent assistant — raising the bar on EV software experience.',
    impact: 'HIGH',
  },
  {
    id: 13,
    title: 'EV demand forecasting: ML outperforms traditional methods by 34%',
    source: 'Gartner Mobility',
    time: '2w ago',
    classification: 'OPPORTUNITY',
    tags: ['EV', 'Data', 'AI Platform'],
    summary:
      'Predictive AI models outperform classical approaches on regional EV demand forecasting, opening new opportunities for data-driven market intelligence.',
    impact: 'HIGH',
  },
  {
    id: 14,
    title: 'EU Digital Vehicle Data Regulation: 2027 framework confirmed',
    source: 'EUR-Lex',
    time: '2w ago',
    classification: 'WATCH',
    tags: ['EV', 'Regulation', 'Data'],
    summary:
      'European regulation on connected vehicle data sets new standards for access and portability — reshaping how automotive data can be monetized.',
    impact: 'HIGH',
  },
  {
    id: 15,
    title: 'Ford × IBM Watson: predictive analytics expansion',
    source: 'Ford Media',
    time: '2w ago',
    classification: 'WATCH',
    tags: ['OEM', 'AI Platform', 'Data'],
    summary:
      'Ford deploys Watson across its global supply chain for stock forecasting and quality anomaly detection, reducing operational blind spots.',
    impact: 'MEDIUM',
  },
  {
    id: 16,
    title: 'Android Automotive OS reaches 18M active vehicles',
    source: 'Google I/O',
    time: '2w ago',
    classification: 'THREAT',
    tags: ['OEM', 'GenAI', 'Ecosystem'],
    summary:
      "Google's vehicle OS adoption accelerates, threatening the software sovereignty of OEMs not yet in the Android Automotive ecosystem.",
    impact: 'HIGH',
  },
  {
    id: 17,
    title: 'Mobility Signal Intelligence featured in Mobility News Podcast',
    source: 'Mobility News',
    time: '3w ago',
    classification: 'OPPORTUNITY',
    tags: ['Mobility Signal Intelligence', 'Brand', 'Intelligence', 'OEM'],
    summary:
      "Mobility Signal Intelligence cited as a sector reference for automotive market analytics in a widely distributed episode — strong brand signal.",
    impact: 'LOW',
  },
  {
    id: 18,
    title: 'BMW iDrive 9 AI scores highest satisfaction in luxury segment',
    source: 'Consumer Reports',
    time: '3w ago',
    classification: 'WATCH',
    tags: ['OEM', 'UX', 'GenAI'],
    summary:
      'BMW wins top infotainment experience score in the premium segment, powered by context-aware AI integration across its lineup.',
    impact: 'MEDIUM',
  },
  {
    id: 19,
    title: 'Waymo OEM licensing model gains traction in Europe',
    source: 'FT Automotive',
    time: '3w ago',
    classification: 'WATCH',
    tags: ['OEM', 'ADAS', 'Autonomous'],
    summary:
      "Waymo is exploring licensing agreements with 3 European OEMs, shifting its distribution model and changing the autonomous stack landscape.",
    impact: 'MEDIUM',
  },
  {
    id: 20,
    title: 'AI dealer agents: 60% of EU dealerships piloting by end of 2026',
    source: 'Capgemini Invent',
    time: '4w ago',
    classification: 'OPPORTUNITY',
    tags: ['Dealership', 'GenAI', 'Sales'],
    summary:
      'Capgemini projects majority adoption of AI agents in European dealerships within 12 months — the digital-to-physical transition is accelerating.',
    impact: 'HIGH',
  },
]

