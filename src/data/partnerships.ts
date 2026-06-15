export type PartnershipType =
  | 'Voice AI'
  | 'AI Platform'
  | 'ADAS'
  | 'AI Chip'
  | 'GenAI'
  | 'Autonomous'
  | 'AI Manufacturing'

export type PartnershipRegion =
  | 'Europe'
  | 'North America'
  | 'Asia'
  | 'Global'
  | 'China'
  | 'China / Europe'
  | 'China / Global'

export type PartnershipStatus = 'Active' | 'Pilot' | 'Watch' | 'Announced' | 'Expanded'

export interface Partnership {
  id?: string
  oem: string
  /** Legacy: use techPartner in v2 */
  tech?: string
  /** v2: tech partner name */
  techPartner?: string
  type: PartnershipType
  region: PartnershipRegion | string
  year: number
  status: PartnershipStatus
  /** Legacy: use description in v2 */
  desc?: string
  /** v2: partnership description */
  description?: string
  /** v2: Mobility Signal Intelligence assessment */
  signal?: string
  /** v2: source reference */
  source?: string
}

/** Normalized tech partner label (supports v1 `tech` and v2 `techPartner`). */
export function getPartnershipTech(p: Partnership): string {
  return p.tech ?? p.techPartner ?? ''
}

/** Normalized description (supports v1 `desc` and v2 `description`). */
export function getPartnershipDesc(p: Partnership): string {
  return p.desc ?? p.description ?? ''
}

export const ASSESSMENT_BY_TYPE: Record<string, string> = {
  'Voice AI':
    'Direct impact on in-car infotainment and driver assistance experiences. Signals strategic focus on conversational interfaces and branded voice assistants.',
  'AI Platform':
    'Key signal for data intelligence and analytics. Indicates the OEM is building a long-term foundation for AI-powered decision support across its value chain.',
  ADAS:
    'Autonomous maturity indicator. Relevant for active safety, highway automation, and competitive positioning in assisted driving.',
  'AI Chip':
    'Strategic control over embedded compute capacity and on-device intelligence. Important for long-term differentiation and software-defined vehicle roadmaps.',
  GenAI:
    'Generative AI applied across engineering, operations, or in-cabin experiences. Signals acceleration of AI adoption beyond single use cases.',
  Autonomous:
    'Autonomous driving and robotaxi / L4 deployment. Key signal for mobility and software-defined vehicle strategy.',
  'AI Manufacturing':
    'AI in factory and supply chain — digital twins, robotics, quality. Manufacturing AI is becoming a competitive differentiator.',
}

export const partnerships: Partnership[] = []
