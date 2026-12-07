-- ============================================================================
-- Migration: 004_user_avatars.sql
-- Description: Add avatar_url to users and populate local portrait paths
--              for seeded dev accounts (idempotent).
-- ============================================================================

BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;

UPDATE users SET avatar_url = '/avatars/admin-1.jpg'    WHERE email = 'admin@musicschool.com';
UPDATE users SET avatar_url = '/avatars/teacher-1.jpg'  WHERE email = 'pim@musicschool.com';
UPDATE users SET avatar_url = '/avatars/teacher-2.jpg'  WHERE email = 'krit@musicschool.com';
UPDATE users SET avatar_url = '/avatars/teacher-3.jpg'  WHERE email = 'nicha@musicschool.com';
UPDATE users SET avatar_url = '/avatars/teacher-4.jpg'  WHERE email = 'tan@musicschool.com';

UPDATE users SET avatar_url = '/avatars/student-1.jpg'  WHERE email = 'tonkla@student.com';
UPDATE users SET avatar_url = '/avatars/student-2.jpg'  WHERE email = 'khao@student.com';
UPDATE users SET avatar_url = '/avatars/student-3.jpg'  WHERE email = 'phum@student.com';
UPDATE users SET avatar_url = '/avatars/student-4.jpg'  WHERE email = 'ice@student.com';
UPDATE users SET avatar_url = '/avatars/student-5.jpg'  WHERE email = 'prou@student.com';
UPDATE users SET avatar_url = '/avatars/student-6.jpg'  WHERE email = 'music@student.com';
UPDATE users SET avatar_url = '/avatars/student-7.jpg'  WHERE email = 'fah@student.com';
UPDATE users SET avatar_url = '/avatars/student-8.jpg'  WHERE email = 'beam@student.com';
UPDATE users SET avatar_url = '/avatars/student-9.jpg'  WHERE email = 'nam@student.com';
UPDATE users SET avatar_url = '/avatars/student-10.jpg' WHERE email = 'kao@student.com';
UPDATE users SET avatar_url = '/avatars/student-10.jpg' WHERE email = 'pun@student.com';
UPDATE users SET avatar_url = '/avatars/student-1.jpg'  WHERE email = 'ohm@student.com';
UPDATE users SET avatar_url = '/avatars/student-2.jpg'  WHERE email = 'view@student.com';
UPDATE users SET avatar_url = '/avatars/student-3.jpg'  WHERE email = 'earth@student.com';
UPDATE users SET avatar_url = '/avatars/student-4.jpg'  WHERE email = 'mali@student.com';

COMMIT;
