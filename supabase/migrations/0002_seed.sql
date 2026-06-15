-- Mobility Signal Intelligence — seed data
-- Demo data so the app works immediately after deploy.
-- Source: backend/data/signals.fallback.json, backend/data/partnerships.json

-- ---------------------------------------------------------------------------
-- Signals (id is identity — do NOT insert it)
-- ---------------------------------------------------------------------------

insert into signals (title, source, time, classification, tags, summary, impact) values
('Apple to embed multiple GenAI assistants directly into CarPlay', 'TechCrunch', '2h ago', 'THREAT', ARRAY['OEM','GenAI','CarPlay'], 'Upcoming CarPlay update will integrate several GenAI assistants natively, directly threatening OEM native infotainment strategies and their AI partnerships.', 'HIGH'),
('GM drops CarPlay support on 2026 Blazer EV lineup', 'The Verge', '6h ago', 'OPPORTUNITY', ARRAY['OEM','GenAI','EV'], 'General Motors confirms its shift to a proprietary infotainment OS, forcing users into its native ecosystem — a bold bet on owned UX.', 'HIGH'),
('Volkswagen expands ChatGPT integration to 50M vehicles', 'Reuters', '1d ago', 'WATCH', ARRAY['OEM','GenAI','Voice'], 'VW confirms full rollout of the IDA assistant powered by ChatGPT across the entire MEB platform, covering Golf, ID.4 and Tiguan models.', 'HIGH'),
('J.D. Power: 83% of drivers prefer smartphone mirroring over native systems', 'J.D. Power Report', '3d ago', 'THREAT', ARRAY['OEM','UX','CarPlay'], 'Annual report confirms native infotainment consistently scores below mirroring platforms (805 vs 832/1000), putting OEM UX strategies under pressure.', 'HIGH'),
('SoundHound × Stellantis: Q1 2026 revenue up 34% YoY', 'SoundHound IR', '4d ago', 'WATCH', ARRAY['OEM','GenAI','Voice'], 'The Stellantis partnership now accounts for 28% of SoundHound''s total revenue, with expansion planned across 6 additional brands by end of year.', 'MEDIUM'),
('Hyundai × AWS launch predictive maintenance AI platform', 'AWS Blog', '5d ago', 'OPPORTUNITY', ARRAY['OEM','AI Platform','Data'], 'New cloud platform integrates real-time vehicle data and ML models to predict failures before they occur — a new benchmark for fleet intelligence.', 'MEDIUM'),
('Dealership AI agents drive +47% conversion rate increase', 'McKinsey Automotive', '6d ago', 'OPPORTUNITY', ARRAY['Dealership','GenAI','Sales'], 'Study across 240 European dealerships: 24/7 AI agents significantly improve lead qualification and reduce cost-per-sale across all segments.', 'HIGH'),
('NVIDIA DRIVE Thor adopted by 4 new OEMs in Q1 2026', 'NVIDIA Newsroom', '1w ago', 'WATCH', ARRAY['OEM','AI Chip','ADAS'], 'DRIVE Thor centralizes compute for autonomous driving and in-vehicle AI, gaining ground on Qualcomm Snapdragon as the embedded AI standard.', 'MEDIUM'),
('Toyota launches ''Yui'' GenAI assistant on US market', 'Automotive News', '1w ago', 'WATCH', ARRAY['OEM','GenAI','Voice'], 'Toyota deploys its GPT-4o powered native assistant targeting a vehicle-data-aware experience that smartphone mirroring cannot replicate.', 'MEDIUM'),
('Amazon Alexa Auto surpasses 80M connected vehicles', 'Amazon Press', '1w ago', 'THREAT', ARRAY['OEM','Voice','Ecosystem'], 'Alexa Auto expansion accelerates with 8 new OEM partners announced for 2026, strengthening Amazon''s position in the in-car ecosystem.', 'MEDIUM'),
('Qualcomm Snapdragon: 25 new OEM deals announced', 'Qualcomm IR', '10d ago', 'WATCH', ARRAY['OEM','AI Chip','GenAI'], 'Qualcomm accelerates its automotive push, with the Snapdragon Digital Chassis targeting the role of default embedded AI standard across segments.', 'HIGH'),
('BYD deploys advanced AI platform across full 2026 lineup', 'Bloomberg', '10d ago', 'THREAT', ARRAY['OEM','GenAI','EV'], 'BYD integrates conversational AI on all 2026 models, combining driving data and an intelligent assistant — raising the bar on EV software experience.', 'HIGH'),
('EV demand forecasting: ML outperforms traditional methods by 34%', 'Gartner Mobility', '2w ago', 'OPPORTUNITY', ARRAY['EV','Data','AI Platform'], 'Predictive AI models outperform classical approaches on regional EV demand forecasting, opening new opportunities for data-driven market intelligence.', 'HIGH'),
('EU Digital Vehicle Data Regulation: 2027 framework confirmed', 'EUR-Lex', '2w ago', 'WATCH', ARRAY['EV','Regulation','Data'], 'European regulation on connected vehicle data sets new standards for access and portability — reshaping how automotive data can be monetized.', 'HIGH'),
('Ford × IBM Watson: predictive analytics expansion', 'Ford Media', '2w ago', 'WATCH', ARRAY['OEM','AI Platform','Data'], 'Ford deploys Watson across its global supply chain for stock forecasting and quality anomaly detection, reducing operational blind spots.', 'MEDIUM'),
('Android Automotive OS reaches 18M active vehicles', 'Google I/O', '2w ago', 'THREAT', ARRAY['OEM','GenAI','Ecosystem'], 'Google''s vehicle OS adoption accelerates, threatening the software sovereignty of OEMs not yet in the Android Automotive ecosystem.', 'HIGH'),
('Mobility Signal Intelligence featured in Mobility News Podcast', 'Mobility News', '3w ago', 'OPPORTUNITY', ARRAY['Mobility Signal Intelligence','Brand','Intelligence','OEM'], 'Mobility Signal Intelligence cited as a sector reference for automotive market analytics in a widely distributed episode — strong brand signal.', 'LOW'),
('BMW iDrive 9 AI scores highest satisfaction in luxury segment', 'Consumer Reports', '3w ago', 'WATCH', ARRAY['OEM','UX','GenAI'], 'BMW wins top infotainment experience score in the premium segment, powered by context-aware AI integration across its lineup.', 'MEDIUM'),
('Waymo OEM licensing model gains traction in Europe', 'FT Automotive', '3w ago', 'WATCH', ARRAY['OEM','ADAS','Autonomous'], 'Waymo is exploring licensing agreements with 3 European OEMs, shifting its distribution model and changing the autonomous stack landscape.', 'MEDIUM'),
('AI dealer agents: 60% of EU dealerships piloting by end of 2026', 'Capgemini Invent', '4w ago', 'OPPORTUNITY', ARRAY['Dealership','GenAI','Sales'], 'Capgemini projects majority adoption of AI agents in European dealerships within 12 months — the digital-to-physical transition is accelerating.', 'HIGH');

-- ---------------------------------------------------------------------------
-- Partnerships (use existing ids; techPartner -> tech_partner)
-- ---------------------------------------------------------------------------

insert into partnerships (id, oem, tech_partner, type, region, year, status, description, signal, source) values
('p001', 'Volkswagen', 'OpenAI', 'Voice AI', 'Europe', 2026, 'Announced', 'VW plans to integrate OpenAI''s technology into its voice assistant systems to enhance user interaction in its vehicles.', 'This partnership indicates a growing trend among OEMs to leverage advanced AI for improving in-car user experiences.', 'https://sixcolors.com/post/2026/02/2025reportcardcommentary/'),
('p002', 'Tesla', '', '', '', 2026, 'Announced', 'The Model Y''s success highlights accelerating mainstream adoption of electric SUVs, which offer spacious interiors, impressive range, rapid acceleration, and low operating costs.', 'Tesla''s dominance in the electric SUV market signals a shift towards electric vehicles as a mainstream choice for consumers.', 'https://www.teslarati.com/tesla-model-y-outsells-everything-in-three-states-ford-dominates/'),
('p003', 'Rivian', 'Apple', 'AI Platform', 'North America', 2026, 'Active', 'Rivian has begun rolling out Apple Watch support for its app, allowing vehicle owners easier access to their vehicles.', 'Rivian''s integration with Apple highlights the growing trend of smart device connectivity in the automotive sector.', 'http://electrek.co/2026/02/19/rivians-new-apple-watch-companion-app-video/')
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Default watchlist
-- ---------------------------------------------------------------------------

insert into watchlists (id, name, active, schedule, schedule_preset, queries, filters, delivery) values
('mobility-default', 'Mobility Signal Intelligence — Default', true, '0 7 * * 1-5', 'daily', ARRAY['automotive AI partnership','OEM GenAI']::text[], '{"minImpact":"MEDIUM"}'::jsonb, '{}'::jsonb)
on conflict (id) do nothing;
