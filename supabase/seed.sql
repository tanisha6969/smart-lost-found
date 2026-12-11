-- Optional Demo Seed Data for Supabase (for manual demonstration only).
-- Replace password hashes or generate real bcrypt hashes via registration / admin setup.
-- Demo credentials below correspond to:
--   admin@campus.edu / Admin@123
--   aarav@campus.edu / Student@123
--   priya@campus.edu / Student@123

insert into public.users (id, full_name, email, password_hash, role, phone, department)
values
  ('11111111-1111-4111-8111-111111111111', 'Campus Administrator', 'admin@campus.edu', '$2a$10$UKekGk0eHr98oOzv8tTsS.ek8PTsiQEhrNeWfr3IGWTZeZAMlM87K', 'admin', '+91-9800000001', 'Student Affairs'),
  ('22222222-2222-4222-8222-222222222222', 'Aarav Sharma', 'aarav@campus.edu', '$2a$10$2.ci8Cu5.p3W.S5xIc6gMOJeQy6k7H7WXpVDQ9u3eKX2IXItv.JkO', 'user', '+91-9800000002', 'Computer Science'),
  ('33333333-3333-4333-8333-333333333333', 'Priya Nair', 'priya@campus.edu', '$2a$10$2.ci8Cu5.p3W.S5xIc6gMOJeQy6k7H7WXpVDQ9u3eKX2IXItv.JkO', 'user', '+91-9800000003', 'Electronics Engineering')
on conflict (email) do nothing;

-- Note: For guaranteed matching bcrypt hashes, you can also register users through POST /api/auth/register
-- and promote an admin directly in Supabase Table Editor (`role = 'admin'`).
