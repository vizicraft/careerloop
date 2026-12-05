import { getSupabase } from './db.js';
import { newId, hashPassword } from '../utils/auth.js';
import { config } from '../config.js';

await main();

async function main() {
  const sb = getSupabase();
  const adminEmail = config.adminEmail.toLowerCase();
  const { data: existingAdmin } = await sb.from('users').select('id').eq('email', adminEmail).maybeSingle();
  if (!existingAdmin) {
    const passwordHash = await hashPassword(config.adminPassword);
    const { error } = await sb.from('users').insert({
      id: newId('usr'),
      name: 'CareerLoop Admin',
      email: adminEmail,
      password_hash: passwordHash,
      role: 'admin',
    });
    if (error) throw new Error(error.message);
    console.log(`Created admin: ${adminEmail}`);
  } else {
    console.log('Admin already exists');
  }

  const { count: jobCount } = await sb.from('jobs').select('id', { count: 'exact', head: true });
  if (!jobCount) {
    const jobs = [
      { id: newId('job'), title: 'Frontend Developer (Entry Level)', company: 'Example Studio', location: 'Bengaluru, India', type: 'job', work_mode: 'hybrid', description: 'Work with a product team to build accessible web interfaces. This sample listing demonstrates how opportunities appear on CareerLoop; confirm details on the employer page.', apply_url: 'https://example.com/careers/frontend', tags: JSON.stringify(['Frontend', 'JavaScript', 'Entry level']), is_active: 1 },
      { id: newId('job'), title: 'Product Design Intern', company: 'Sample Labs', location: 'Remote', type: 'internship', work_mode: 'remote', description: 'Assist with user research, wireframes, and design systems. This sample listing demonstrates how internships appear on CareerLoop; confirm details on the employer page.', apply_url: 'https://example.com/careers/design-intern', tags: JSON.stringify(['Design', 'Internship', 'Remote']), is_active: 1 },
      { id: newId('job'), title: 'Data Analyst Intern', company: 'Demo Analytics', location: 'Mumbai, India', type: 'internship', work_mode: 'onsite', description: 'Support reporting and data quality checks while learning real analytics workflows. This sample listing demonstrates how internships appear on CareerLoop; confirm details on the employer page.', apply_url: 'https://example.com/careers/data-intern', tags: JSON.stringify(['Data', 'SQL', 'Internship']), is_active: 1 },
    ];
    const { error } = await sb.from('jobs').insert(jobs);
    if (error) throw new Error(error.message);
    console.log(`Seeded ${jobs.length} jobs`);
  } else {
    console.log('Jobs already exist');
  }

  const { count: eventCount } = await sb.from('events').select('id', { count: 'exact', head: true });
  if (!eventCount) {
    const events = [
      { id: newId('evt'), title: 'Resume Workshop for Students', organizer: 'CareerLoop Community', location: 'Online', mode: 'online', starts_at: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(), ends_at: null, description: 'A practical workshop on building a clear resume and presenting projects confidently. Sample event listing; confirm details on the registration page.', registration_url: 'https://example.com/events/resume-workshop', tags: JSON.stringify(['Resume', 'Workshop']), is_active: 1 },
      { id: newId('evt'), title: 'Mock Interview Meetup', organizer: 'CareerLoop Community', location: 'Pune, India', mode: 'offline', starts_at: new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString(), ends_at: null, description: 'Practice interview answers with peers and get structured feedback. Sample event listing; confirm details on the registration page.', registration_url: 'https://example.com/events/mock-interview', tags: JSON.stringify(['Interview', 'Practice']), is_active: 1 },
    ];
    const { error } = await sb.from('events').insert(events);
    if (error) throw new Error(error.message);
    console.log(`Seeded ${events.length} events`);
  } else {
    console.log('Events already exist');
  }

  console.log('Seed complete');
}
