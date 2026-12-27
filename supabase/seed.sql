-- Project Ascend — catalog seed (safe to run more than once).
-- Mirrors src/lib/catalog.ts. Run after the migrations.

insert into public.categories (slug, name, description, icon, accent, sort_order) values
  ('education', 'Education & Knowledge', 'Degrees, certifications, languages and research.', 'GraduationCap', '#8b5cf6', 1),
  ('technology', 'Skills & Technology', 'Courses, applications, technical skills and open source.', 'Code2', '#6366f1', 2),
  ('business', 'Business & Entrepreneurship', 'Ventures launched, customers won and revenue milestones.', 'Rocket', '#a855f7', 3),
  ('fitness', 'Fitness & Health', 'Challenges, races, training milestones and healthy habits.', 'Dumbbell', '#22d3ee', 4),
  ('creativity', 'Creativity', 'Art, music, design, film and published creative work.', 'Palette', '#f472b6', 5),
  ('social-impact', 'Social Impact', 'Volunteering, community initiatives and advocacy.', 'HeartHandshake', '#34d399', 6),
  ('career', 'Career & Financial Progress', 'Promotions, new roles and financial milestones.', 'TrendingUp', '#f59e0b', 7),
  ('leadership', 'Leadership & Recognition', 'Teams led, communities founded and public recognition.', 'Crown', '#eab308', 8)
on conflict (slug) do update set name = excluded.name, description = excluded.description, icon = excluded.icon, accent = excluded.accent, sort_order = excluded.sort_order;

insert into public.achievement_types (category_id, slug, name, base_xp)
select c.id, v.slug, v.name, v.base_xp
from (values
  ('education', 'professional-certification', 'Professional certification', 250),
  ('education', 'degree-completion', 'Degree completion', 1000),
  ('education', 'language-proficiency', 'Language proficiency', 150),
  ('education', 'research-publication', 'Research publication', 400),
  ('education', 'academic-honours', 'Academic honours', 200),
  ('technology', 'technical-course', 'Complete a technical course', 100),
  ('technology', 'functional-application', 'Build a functional application', 300),
  ('technology', 'advanced-technical-skill', 'Develop an advanced technical skill', 500),
  ('technology', 'open-source-contribution', 'Open-source contribution', 200),
  ('technology', 'hackathon-result', 'Hackathon result', 250),
  ('business', 'launch-business', 'Launch a business', 500),
  ('business', 'first-paying-customer', 'First paying customer', 150),
  ('business', 'revenue-milestone', 'Verified revenue milestone', 300),
  ('business', 'funding-raised', 'Funding raised', 600),
  ('business', 'product-launch', 'Product launch', 250),
  ('fitness', 'fitness-challenge', 'Complete a fitness challenge', 100),
  ('fitness', 'five-k-event', 'Complete a 5K event', 150),
  ('fitness', 'training-milestone', 'Achieve a verified training milestone', 300),
  ('fitness', 'marathon-finish', 'Finish a marathon or half marathon', 450),
  ('fitness', 'strength-milestone', 'Strength milestone', 200),
  ('creativity', 'finished-artwork', 'Finished creative work', 120),
  ('creativity', 'published-work', 'Published work', 250),
  ('creativity', 'exhibition-or-screening', 'Exhibition or screening', 300),
  ('creativity', 'music-release', 'Music release', 250),
  ('creativity', 'design-award', 'Creative award', 350),
  ('social-impact', 'volunteer-program', 'Volunteer program', 150),
  ('social-impact', 'community-initiative', 'Community initiative', 300),
  ('social-impact', 'funds-raised', 'Funds raised for a cause', 350),
  ('social-impact', 'mentorship', 'Mentorship program', 200),
  ('social-impact', 'advocacy-campaign', 'Advocacy campaign', 250),
  ('career', 'promotion', 'Promotion', 250),
  ('career', 'new-role', 'Start a new role', 150),
  ('career', 'salary-milestone', 'Income milestone', 300),
  ('career', 'professional-award', 'Professional award', 400),
  ('career', 'portfolio-project', 'Portfolio project', 200),
  ('leadership', 'led-team', 'Lead a team', 250),
  ('leadership', 'founded-community', 'Found a community', 300),
  ('leadership', 'keynote-talk', 'Keynote or public talk', 200),
  ('leadership', 'board-role', 'Board or committee role', 350),
  ('leadership', 'industry-recognition', 'Industry recognition', 450)
) as v(category_slug, slug, name, base_xp)
join public.categories c on c.slug = v.category_slug
on conflict (slug) do update set name = excluded.name, base_xp = excluded.base_xp, category_id = excluded.category_id;

insert into public.skills (slug, name, description, icon) values
  ('programming', 'Programming', 'Building software, from scripts to systems.', 'Code2'),
  ('business', 'Business', 'Building ventures, customers and revenue.', 'Briefcase'),
  ('communication', 'Communication', 'Writing, speaking and explaining ideas.', 'MessagesSquare'),
  ('leadership', 'Leadership', 'Leading teams and communities.', 'Users'),
  ('design', 'Design', 'Visual, product and experience design.', 'PenTool'),
  ('finance', 'Finance', 'Money, investing and financial planning.', 'LineChart'),
  ('fitness', 'Fitness', 'Training, health and physical milestones.', 'Dumbbell'),
  ('writing', 'Writing', 'Books, articles, essays and stories.', 'Feather'),
  ('languages', 'Languages', 'Learning and using new languages.', 'Languages'),
  ('creativity', 'Creativity', 'Art, music and original creative work.', 'Palette')
on conflict (slug) do update set name = excluded.name, description = excluded.description, icon = excluded.icon;

insert into public.missions (slug, title, description, cadence, xp_reward, skill_id, sort_order)
select v.slug, v.title, v.description, v.cadence, v.xp_reward, s.id, v.sort_order
from (values
  ('learn-something', 'Learn something new', 'Spend at least 20 focused minutes learning a new concept or skill.', 'daily', 10, 'languages', 1),
  ('complete-a-lesson', 'Complete a lesson', 'Finish a lesson or module in a course you are taking.', 'daily', 15, 'programming', 2),
  ('work-on-a-project', 'Work on a project', 'Make concrete progress on a personal or professional project.', 'daily', 15, 'programming', 3),
  ('exercise', 'Exercise', 'Move your body for at least 20 minutes: run, lift, walk, cycle or stretch.', 'daily', 10, 'fitness', 4),
  ('personal-goal', 'Complete a personal goal', 'Finish a small goal you set for today.', 'daily', 15, null, 5),
  ('weekly-project', 'Ship project progress', 'Reach a weekly milestone on a project and describe what changed.', 'weekly', 40, 'programming', 6),
  ('weekly-training', 'Train three times', 'Complete three training sessions in one week.', 'weekly', 35, 'fitness', 7),
  ('weekly-learning', 'Finish a learning unit', 'Finish a unit, chapter or short course this week.', 'weekly', 35, 'writing', 8),
  ('weekly-impact', 'Help someone', 'Contribute to your community or help a person this week.', 'weekly', 40, 'communication', 9)
) as v(slug, title, description, cadence, xp_reward, skill_slug, sort_order)
left join public.skills s on s.slug = v.skill_slug
on conflict (slug) do update set title = excluded.title, description = excluded.description, cadence = excluded.cadence, xp_reward = excluded.xp_reward;

-- Level thresholds 1–100 (1, 2, 3, 5, 10, 20, 30, 50, 75, 100 are anchors;
-- the levels between anchors use the same geometric interpolation as
-- src/lib/xp.ts buildLevelThresholds()).
insert into public.level_thresholds (level, xp_required)
with recursive anchors(level, xp) as (
  values (1, 0::numeric), (2, 100), (3, 250), (5, 750), (10, 3000), (20, 12000), (30, 30000), (50, 100000), (75, 250000), (100, 500000)
),
levels as (
  select generate_series(1, 100) as level
),
bounded as (
  select l.level,
         (select max(a.level) from anchors a where a.level <= l.level) as la,
         (select min(a.level) from anchors a where a.level >= l.level) as lb
  from levels l
),
raw as (
  select b.level,
         case
           when a.level = b.level then a.xp
           when a.xp = 0 then round(b2.xp * ((b.level - b.la)::numeric / (b.lb - b.la)))
           else round(a.xp * power(b2.xp / a.xp, (b.level - b.la)::numeric / (b.lb - b.la)))
         end as xp
  from bounded b
  join anchors a on a.level = b.la
  join anchors b2 on b2.level = b.lb
),
monotonic as (
  select level,
         greatest(
           xp,
           coalesce(lag(xp) over (order by level), 0) + case when level = 1 then 0 else 1 end
         )::bigint as xp_required
  from raw
)
select level, xp_required from monotonic
on conflict (level) do update set xp_required = excluded.xp_required;
