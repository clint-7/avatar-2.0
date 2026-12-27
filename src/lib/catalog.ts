// Seed catalog: categories, achievement types (base XP), skills, missions and
// public-figure profiles. This data is shared by the local store seed, the
// SQL seed migration and the automated tests.

import type { MissionCadence } from "./types";

export const CATEGORY_SEED = [
  { slug: "education", name: "Education & Knowledge", description: "Degrees, certifications, languages and research.", icon: "GraduationCap", accent: "#8b5cf6", sort_order: 1 },
  { slug: "technology", name: "Skills & Technology", description: "Courses, applications, technical skills and open source.", icon: "Code2", accent: "#6366f1", sort_order: 2 },
  { slug: "business", name: "Business & Entrepreneurship", description: "Ventures launched, customers won and revenue milestones.", icon: "Rocket", accent: "#a855f7", sort_order: 3 },
  { slug: "fitness", name: "Fitness & Health", description: "Challenges, races, training milestones and healthy habits.", icon: "Dumbbell", accent: "#22d3ee", sort_order: 4 },
  { slug: "creativity", name: "Creativity", description: "Art, music, design, film and published creative work.", icon: "Palette", accent: "#f472b6", sort_order: 5 },
  { slug: "social-impact", name: "Social Impact", description: "Volunteering, community initiatives and advocacy.", icon: "HeartHandshake", accent: "#34d399", sort_order: 6 },
  { slug: "career", name: "Career & Financial Progress", description: "Promotions, new roles and financial milestones.", icon: "TrendingUp", accent: "#f59e0b", sort_order: 7 },
  { slug: "leadership", name: "Leadership & Recognition", description: "Teams led, communities founded and public recognition.", icon: "Crown", accent: "#eab308", sort_order: 8 },
] as const;

export type CategorySlug = (typeof CATEGORY_SEED)[number]["slug"];

export const ACHIEVEMENT_TYPE_SEED: { category: CategorySlug; slug: string; name: string; base_xp: number }[] = [
  // Education
  { category: "education", slug: "professional-certification", name: "Professional certification", base_xp: 250 },
  { category: "education", slug: "degree-completion", name: "Degree completion", base_xp: 1000 },
  { category: "education", slug: "language-proficiency", name: "Language proficiency", base_xp: 150 },
  { category: "education", slug: "research-publication", name: "Research publication", base_xp: 400 },
  { category: "education", slug: "academic-honours", name: "Academic honours", base_xp: 200 },
  // Technology
  { category: "technology", slug: "technical-course", name: "Complete a technical course", base_xp: 100 },
  { category: "technology", slug: "functional-application", name: "Build a functional application", base_xp: 300 },
  { category: "technology", slug: "advanced-technical-skill", name: "Develop an advanced technical skill", base_xp: 500 },
  { category: "technology", slug: "open-source-contribution", name: "Open-source contribution", base_xp: 200 },
  { category: "technology", slug: "hackathon-result", name: "Hackathon result", base_xp: 250 },
  // Business
  { category: "business", slug: "launch-business", name: "Launch a business", base_xp: 500 },
  { category: "business", slug: "first-paying-customer", name: "First paying customer", base_xp: 150 },
  { category: "business", slug: "revenue-milestone", name: "Verified revenue milestone", base_xp: 300 },
  { category: "business", slug: "funding-raised", name: "Funding raised", base_xp: 600 },
  { category: "business", slug: "product-launch", name: "Product launch", base_xp: 250 },
  // Fitness
  { category: "fitness", slug: "fitness-challenge", name: "Complete a fitness challenge", base_xp: 100 },
  { category: "fitness", slug: "five-k-event", name: "Complete a 5K event", base_xp: 150 },
  { category: "fitness", slug: "training-milestone", name: "Achieve a verified training milestone", base_xp: 300 },
  { category: "fitness", slug: "marathon-finish", name: "Finish a marathon or half marathon", base_xp: 450 },
  { category: "fitness", slug: "strength-milestone", name: "Strength milestone", base_xp: 200 },
  // Creativity
  { category: "creativity", slug: "finished-artwork", name: "Finished creative work", base_xp: 120 },
  { category: "creativity", slug: "published-work", name: "Published work", base_xp: 250 },
  { category: "creativity", slug: "exhibition-or-screening", name: "Exhibition or screening", base_xp: 300 },
  { category: "creativity", slug: "music-release", name: "Music release", base_xp: 250 },
  { category: "creativity", slug: "design-award", name: "Creative award", base_xp: 350 },
  // Social impact
  { category: "social-impact", slug: "volunteer-program", name: "Volunteer program", base_xp: 150 },
  { category: "social-impact", slug: "community-initiative", name: "Community initiative", base_xp: 300 },
  { category: "social-impact", slug: "funds-raised", name: "Funds raised for a cause", base_xp: 350 },
  { category: "social-impact", slug: "mentorship", name: "Mentorship program", base_xp: 200 },
  { category: "social-impact", slug: "advocacy-campaign", name: "Advocacy campaign", base_xp: 250 },
  // Career
  { category: "career", slug: "promotion", name: "Promotion", base_xp: 250 },
  { category: "career", slug: "new-role", name: "Start a new role", base_xp: 150 },
  { category: "career", slug: "salary-milestone", name: "Income milestone", base_xp: 300 },
  { category: "career", slug: "professional-award", name: "Professional award", base_xp: 400 },
  { category: "career", slug: "portfolio-project", name: "Portfolio project", base_xp: 200 },
  // Leadership
  { category: "leadership", slug: "led-team", name: "Lead a team", base_xp: 250 },
  { category: "leadership", slug: "founded-community", name: "Found a community", base_xp: 300 },
  { category: "leadership", slug: "keynote-talk", name: "Keynote or public talk", base_xp: 200 },
  { category: "leadership", slug: "board-role", name: "Board or committee role", base_xp: 350 },
  { category: "leadership", slug: "industry-recognition", name: "Industry recognition", base_xp: 450 },
];

export const SKILL_SEED = [
  { slug: "programming", name: "Programming", description: "Building software, from scripts to systems.", icon: "Code2" },
  { slug: "business", name: "Business", description: "Building ventures, customers and revenue.", icon: "Briefcase" },
  { slug: "communication", name: "Communication", description: "Writing, speaking and explaining ideas.", icon: "MessagesSquare" },
  { slug: "leadership", name: "Leadership", description: "Leading teams and communities.", icon: "Users" },
  { slug: "design", name: "Design", description: "Visual, product and experience design.", icon: "PenTool" },
  { slug: "finance", name: "Finance", description: "Money, investing and financial planning.", icon: "LineChart" },
  { slug: "fitness", name: "Fitness", description: "Training, health and physical milestones.", icon: "Dumbbell" },
  { slug: "writing", name: "Writing", description: "Books, articles, essays and stories.", icon: "Feather" },
  { slug: "languages", name: "Languages", description: "Learning and using new languages.", icon: "Languages" },
  { slug: "creativity", name: "Creativity", description: "Art, music and original creative work.", icon: "Palette" },
] as const;

export type SkillSlug = (typeof SKILL_SEED)[number]["slug"];

export const MISSION_SEED: {
  slug: string;
  title: string;
  description: string;
  cadence: MissionCadence;
  xp_reward: number;
  skill: SkillSlug | null;
  sort_order: number;
}[] = [
  { slug: "learn-something", title: "Learn something new", description: "Spend at least 20 focused minutes learning a new concept or skill.", cadence: "daily", xp_reward: 10, skill: "languages", sort_order: 1 },
  { slug: "complete-a-lesson", title: "Complete a lesson", description: "Finish a lesson or module in a course you are taking.", cadence: "daily", xp_reward: 15, skill: "programming", sort_order: 2 },
  { slug: "work-on-a-project", title: "Work on a project", description: "Make concrete progress on a personal or professional project.", cadence: "daily", xp_reward: 15, skill: "programming", sort_order: 3 },
  { slug: "exercise", title: "Exercise", description: "Move your body for at least 20 minutes: run, lift, walk, cycle or stretch.", cadence: "daily", xp_reward: 10, skill: "fitness", sort_order: 4 },
  { slug: "personal-goal", title: "Complete a personal goal", description: "Finish a small goal you set for today.", cadence: "daily", xp_reward: 15, skill: null, sort_order: 5 },
  { slug: "weekly-project", title: "Ship project progress", description: "Reach a weekly milestone on a project and describe what changed.", cadence: "weekly", xp_reward: 40, skill: "programming", sort_order: 6 },
  { slug: "weekly-training", title: "Train three times", description: "Complete three training sessions in one week.", cadence: "weekly", xp_reward: 35, skill: "fitness", sort_order: 7 },
  { slug: "weekly-learning", title: "Finish a learning unit", description: "Finish a unit, chapter or short course this week.", cadence: "weekly", xp_reward: 35, skill: "writing", sort_order: 8 },
  { slug: "weekly-impact", title: "Help someone", description: "Contribute to your community or help a person this week.", cadence: "weekly", xp_reward: 40, skill: "communication", sort_order: 9 },
];

export const MISSION_RULES = {
  // Anti-abuse limits for mission XP.
  maxDailyCompleted: 3,
  maxWeeklyCompleted: 4,
  minNoteLength: 20,
  maxNoteLength: 600,
  // Mission XP is unverified (not counted on verified-XP leaderboards).
  verified: false,
} as const;

export const PUBLIC_FIGURE_DISCLAIMER =
  "Independent, publicly sourced profile. This person has not joined, endorsed or verified this page. The level and XP shown are Ascend estimates based on public reporting, not self-reported data.";

export interface PublicFigureSeed {
  slug: string;
  full_name: string;
  headline: string;
  bio: string;
  country: string;
  field: string;
  skills: { name: string; level: number }[];
  estimated_xp: number;
  timeline: { date: string; title: string; description: string }[];
  achievements: { title: string; date: string; description: string; source: string }[];
  sources: { key: string; title: string; url: string; publisher: string }[];
}

// Facts below are drawn from widely reported public records. Each claim links
// to a public source. No score is presented as self-reported.
export const PUBLIC_FIGURE_SEED: PublicFigureSeed[] = [
  {
    slug: "elon-musk",
    full_name: "Elon Musk",
    headline: "Entrepreneur · SpaceX, Tesla",
    bio: "Engineer and entrepreneur who co-founded Zip2 and X.com (later PayPal), founded SpaceX, and leads Tesla. Publicly documented for repeated high-difficulty ventures in software, spaceflight and electric vehicles.",
    country: "United States",
    field: "Entrepreneurship & Engineering",
    estimated_xp: 452000,
    skills: [
      { name: "Business", level: 19 },
      { name: "Programming", level: 15 },
      { name: "Leadership", level: 18 },
      { name: "Finance", level: 16 },
      { name: "Design", level: 12 },
    ],
    timeline: [
      { date: "1995", title: "Co-founded Zip2", description: "City-guide software company sold to Compaq in 1999." },
      { date: "1999", title: "Co-founded X.com", description: "Online banking startup that became PayPal after the 2000 merger." },
      { date: "2002", title: "Founded SpaceX", description: "Founded Space Exploration Technologies Corp." },
      { date: "2008", title: "Falcon 1 reaches orbit", description: "First privately developed liquid-fuel rocket to reach orbit." },
      { date: "2008", title: "Became Tesla CEO", description: "Took over as chief executive of Tesla." },
      { date: "2015", title: "Falcon 9 first booster landing", description: "First orbital-class rocket first stage to land vertically." },
      { date: "2022", title: "Acquired Twitter", description: "Completed acquisition of Twitter, later renamed X." },
    ],
    achievements: [
      { title: "Co-founded Zip2", date: "1995", description: "Built and sold a city-guide software company.", source: "wikipedia" },
      { title: "Co-founded X.com / PayPal", date: "1999", description: "Online payments company acquired by eBay in 2002.", source: "britannica" },
      { title: "Founded SpaceX", date: "2002", description: "Founded a private spaceflight company.", source: "spacex" },
      { title: "First privately built rocket in orbit", date: "2008-09-28", description: "Falcon 1 reached orbit on its fourth flight.", source: "wikipedia" },
      { title: "Falcon 9 first booster landing", date: "2015-12-21", description: "First vertical landing of an orbital-class first stage.", source: "wikipedia" },
    ],
    sources: [
      { key: "wikipedia", title: "Elon Musk — Wikipedia", url: "https://en.wikipedia.org/wiki/Elon_Musk", publisher: "Wikipedia" },
      { key: "britannica", title: "Elon Musk — Britannica", url: "https://www.britannica.com/money/Elon-Musk", publisher: "Encyclopaedia Britannica" },
      { key: "spacex", title: "SpaceX — Company", url: "https://www.spacex.com/", publisher: "SpaceX" },
    ],
  },
  {
    slug: "cristiano-ronaldo",
    full_name: "Cristiano Ronaldo",
    headline: "Footballer · Five-time Ballon d'Or winner",
    bio: "Portuguese footballer widely documented for sustained elite performance across two decades. Five-time Ballon d'Or winner, five-time UEFA Champions League winner and international trophy winner with Portugal.",
    country: "Portugal",
    field: "Sport",
    estimated_xp: 486000,
    skills: [
      { name: "Fitness", level: 20 },
      { name: "Leadership", level: 16 },
      { name: "Creativity", level: 14 },
      { name: "Communication", level: 13 },
    ],
    timeline: [
      { date: "2002", title: "Professional debut", description: "Debuted for Sporting CP." },
      { date: "2003", title: "Joined Manchester United", description: "Signed for Manchester United." },
      { date: "2008", title: "First Ballon d'Or and Champions League", description: "Won his first Champions League and first Ballon d'Or." },
      { date: "2014", title: "All-time Champions League top scorer", description: "Became the competition's record goalscorer." },
      { date: "2016", title: "UEFA Euro champion", description: "Won UEFA Euro 2016 with Portugal." },
      { date: "2018", title: "Joined Juventus", description: "Moved to Juventus and won Serie A titles." },
      { date: "2021", title: "All-time men's international top scorer", description: "Passed Ali Daei's record for men's international goals." },
    ],
    achievements: [
      { title: "Five Ballon d'Or awards", date: "2017", description: "Won the Ballon d'Or in 2008, 2013, 2014, 2016 and 2017.", source: "wikipedia" },
      { title: "Five UEFA Champions League titles", date: "2018", description: "Won with Manchester United (2008) and Real Madrid (2014–2018).", source: "uefa" },
      { title: "UEFA Euro 2016 winner", date: "2016-07-10", description: "Captained Portugal to the European title.", source: "uefa" },
      { title: "Men's international goals record", date: "2021-09-01", description: "Became the all-time leading men's international goalscorer.", source: "wikipedia" },
    ],
    sources: [
      { key: "wikipedia", title: "Cristiano Ronaldo — Wikipedia", url: "https://en.wikipedia.org/wiki/Cristiano_Ronaldo", publisher: "Wikipedia" },
      { key: "uefa", title: "UEFA — Cristiano Ronaldo", url: "https://www.uefa.com/", publisher: "UEFA" },
    ],
  },
  {
    slug: "taylor-swift",
    full_name: "Taylor Swift",
    headline: "Musician · Singer-songwriter",
    bio: "American singer-songwriter documented for a multi-decade catalog, record-breaking tours and repeated Grammy recognition. Her Eras Tour is widely reported as the first tour to gross more than one billion US dollars.",
    country: "United States",
    field: "Music",
    estimated_xp: 471000,
    skills: [
      { name: "Creativity", level: 20 },
      { name: "Writing", level: 19 },
      { name: "Communication", level: 17 },
      { name: "Business", level: 16 },
    ],
    timeline: [
      { date: "2006", title: "Debut album", description: "Released her self-titled debut album." },
      { date: "2010", title: "First Album of the Year Grammy", description: "Fearless won Album of the Year at 20, then the youngest winner." },
      { date: "2016", title: "Second Album of the Year Grammy", description: "1989 won Album of the Year." },
      { date: "2021", title: "Third Album of the Year Grammy", description: "Folklore won Album of the Year." },
      { date: "2023", title: "The Eras Tour begins", description: "Record-breaking stadium tour spanning 2023–2024." },
      { date: "2024", title: "Fourth Album of the Year Grammy", description: "Midnights won Album of the Year." },
    ],
    achievements: [
      { title: "Youngest Album of the Year winner at the time", date: "2010-01-31", description: "Won Album of the Year for Fearless.", source: "grammy" },
      { title: "Four Grammy Awards for Album of the Year", date: "2024-02-04", description: "Won for Fearless, 1989, Folklore and Midnights.", source: "grammy" },
      { title: "First tour to gross over $1 billion", date: "2024-12-08", description: "The Eras Tour concluded as the highest-grossing tour ever reported.", source: "wikipedia" },
    ],
    sources: [
      { key: "wikipedia", title: "Taylor Swift — Wikipedia", url: "https://en.wikipedia.org/wiki/Taylor_Swift", publisher: "Wikipedia" },
      { key: "grammy", title: "Taylor Swift — GRAMMY.com", url: "https://www.grammy.com/artists/taylor-swift/15485", publisher: "Recording Academy" },
    ],
  },
  {
    slug: "mrbeast",
    full_name: "MrBeast (Jimmy Donaldson)",
    headline: "Creator · Philanthropist",
    bio: "American video creator whose main YouTube channel became the most-subscribed on the platform. Publicly documented for large-scale challenges and fundraising projects such as #TeamTrees.",
    country: "United States",
    field: "Digital Media",
    estimated_xp: 393000,
    skills: [
      { name: "Creativity", level: 19 },
      { name: "Business", level: 17 },
      { name: "Communication", level: 17 },
      { name: "Leadership", level: 15 },
    ],
    timeline: [
      { date: "2012", title: "Started YouTube channel", description: "Created the channel now known as MrBeast." },
      { date: "2017", title: "Counting videos go viral", description: "Videos counting to large numbers attracted wide attention." },
      { date: "2019", title: "#TeamTrees", description: "Crowdfunded tree planting with a goal of 20 million trees." },
      { date: "2022", title: "Launched Feastables", description: "Launched a snack brand." },
      { date: "2024", title: "Most-subscribed YouTube channel", description: "Became the most-subscribed channel on YouTube." },
    ],
    achievements: [
      { title: "#TeamTrees campaign", date: "2019-10-25", description: "Raised funds to plant more than 20 million trees.", source: "wikipedia" },
      { title: "Launched Feastables", date: "2022-01-29", description: "Launched a food brand.", source: "wikipedia" },
      { title: "Most-subscribed channel on YouTube", date: "2024-06-02", description: "Surpassed T-Series to become the most-subscribed channel.", source: "wikipedia" },
    ],
    sources: [
      { key: "wikipedia", title: "MrBeast — Wikipedia", url: "https://en.wikipedia.org/wiki/MrBeast", publisher: "Wikipedia" },
      { key: "teamTrees", title: "#TeamTrees", url: "https://teamtrees.org/", publisher: "#TeamTrees" },
    ],
  },
  {
    slug: "serena-williams",
    full_name: "Serena Williams",
    headline: "Professional tennis player",
    bio: "American former professional tennis player documented as a 23-time Grand Slam singles champion and four-time Olympic gold medallist.",
    country: "United States",
    field: "Sport",
    estimated_xp: 428000,
    skills: [
      { name: "Fitness", level: 20 },
      { name: "Leadership", level: 15 },
      { name: "Business", level: 14 },
      { name: "Communication", level: 14 },
    ],
    timeline: [
      { date: "1995", title: "Professional debut", description: "Turned professional at 14." },
      { date: "1999", title: "First Grand Slam singles title", description: "Won the US Open." },
      { date: "2002–2003", title: "Serena Slam", description: "Held all four Grand Slam singles titles at once." },
      { date: "2012", title: "Olympic gold in singles and doubles", description: "Won gold in London in both events." },
      { date: "2017", title: "23rd Grand Slam title", description: "Won the Australian Open while pregnant." },
    ],
    achievements: [
      { title: "23 Grand Slam singles titles", date: "2017-01-28", description: "Won her 23rd Grand Slam singles title at the Australian Open.", source: "wikipedia" },
      { title: "Four Olympic gold medals", date: "2012-08-04", description: "Won singles and doubles gold in 2012 and doubles gold in 2000 and 2008.", source: "olympics" },
    ],
    sources: [
      { key: "wikipedia", title: "Serena Williams — Wikipedia", url: "https://en.wikipedia.org/wiki/Serena_Williams", publisher: "Wikipedia" },
      { key: "olympics", title: "Serena Williams — Olympics.com", url: "https://www.olympics.com/en/athletes/serena-williams", publisher: "International Olympic Committee" },
    ],
  },
  {
    slug: "malala-yousafzai",
    full_name: "Malala Yousafzai",
    headline: "Education activist · Nobel Peace Prize laureate",
    bio: "Pakistani education activist and the youngest Nobel Peace Prize laureate. Publicly documented for advocacy for girls' education and the Malala Fund.",
    country: "Pakistan",
    field: "Social Impact",
    estimated_xp: 404000,
    skills: [
      { name: "Communication", level: 19 },
      { name: "Writing", level: 17 },
      { name: "Leadership", level: 17 },
      { name: "Languages", level: 15 },
    ],
    timeline: [
      { date: "2009", title: "Began writing for BBC Urdu", description: "Wrote about life under the Taliban as a schoolgirl." },
      { date: "2012", title: "Survived an assassination attempt", description: "Attacked on her way home from school." },
      { date: "2013", title: "Addressed the United Nations", description: "Spoke at the UN on girls' education." },
      { date: "2014", title: "Nobel Peace Prize", description: "Awarded the prize at 17, the youngest laureate." },
      { date: "2020", title: "Graduated from Oxford", description: "Completed a degree in Philosophy, Politics and Economics." },
    ],
    achievements: [
      { title: "Nobel Peace Prize", date: "2014-10-10", description: "Awarded jointly with Kailash Satyarthi.", source: "nobel" },
      { title: "UN speech on girls' education", date: "2013-07-12", description: "Spoke at the United Nations headquarters.", source: "un" },
      { title: "Oxford University degree", date: "2020-06-19", description: "Graduated in Philosophy, Politics and Economics.", source: "wikipedia" },
    ],
    sources: [
      { key: "nobel", title: "Malala Yousafzai — Nobel Prize", url: "https://www.nobelprize.org/prizes/peace/2014/yousafzai/facts/", publisher: "Nobel Prize Outreach" },
      { key: "wikipedia", title: "Malala Yousafzai — Wikipedia", url: "https://en.wikipedia.org/wiki/Malala_Yousafzai", publisher: "Wikipedia" },
      { key: "un", title: "Malala Day — United Nations", url: "https://www.un.org/en/events/malaladay/", publisher: "United Nations" },
    ],
  },
];
