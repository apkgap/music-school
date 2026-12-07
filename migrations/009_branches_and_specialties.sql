-- ============================================================================
-- Migration: 009_branches_and_specialties.sql
-- Description: Create branches and specialties tables with comprehensive seeds
-- ============================================================================

CREATE TABLE IF NOT EXISTS branches (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(120) NOT NULL UNIQUE,
    code        VARCHAR(30) UNIQUE,
    phone       VARCHAR(30),
    address     TEXT,
    subdistrict VARCHAR(100),
    district    VARCHAR(100),
    province    VARCHAR(100),
    postal_code VARCHAR(10),
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_branches_is_active ON branches (is_active);

DROP TRIGGER IF EXISTS trg_branches_updated_at ON branches;
CREATE TRIGGER trg_branches_updated_at
    BEFORE UPDATE ON branches
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

INSERT INTO branches (name, code, phone, address, subdistrict, district, province, postal_code)
VALUES
    ('สาขาสยาม (Siam Flagship)', 'BKK-SIAM', '02-111-2201', '999 อาคารสยามเซ็นเตอร์ ชั้น 4 ถนนพระราม 1', 'ปทุมวัน', 'ปทุมวัน', 'กรุงเทพมหานคร', '10330'),
    ('สาขาลาดพร้าว (Ladprao)', 'BKK-LDP', '02-111-2202', '1693 ถนนพหลโยธิน', 'จตุจักร', 'จตุจักร', 'กรุงเทพมหานคร', '10900'),
    ('สาขาบางนา (Bangna)', 'BKK-BNA', '02-111-2203', '39 หมู่ 6 ถนนบางนา-ตราด กม.8', 'บางแก้ว', 'บางพลี', 'สมุทรปราการ', '10540')
ON CONFLICT (name) DO UPDATE
SET code = EXCLUDED.code,
    phone = EXCLUDED.phone,
    address = EXCLUDED.address,
    subdistrict = EXCLUDED.subdistrict,
    district = EXCLUDED.district,
    province = EXCLUDED.province,
    postal_code = EXCLUDED.postal_code;

CREATE TABLE IF NOT EXISTS specialties (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(120) NOT NULL UNIQUE,
    category    VARCHAR(80) NOT NULL DEFAULT 'คีย์บอร์ด',
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_specialties_category ON specialties (category);
CREATE INDEX IF NOT EXISTS idx_specialties_is_active ON specialties (is_active);

DROP TRIGGER IF EXISTS trg_specialties_updated_at ON specialties;
CREATE TRIGGER trg_specialties_updated_at
    BEFORE UPDATE ON specialties
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

INSERT INTO specialties (name, category)
VALUES
    ('Piano (Classical)', 'คีย์บอร์ด'),
    ('Pop & Jazz Piano', 'คีย์บอร์ด'),
    ('Keyboard / Synthesizer', 'คีย์บอร์ด'),
    ('Electone', 'คีย์บอร์ด'),
    ('Acoustic Guitar', 'เครื่องสาย'),
    ('Electric Guitar', 'เครื่องสาย'),
    ('Classical Guitar', 'เครื่องสาย'),
    ('Bass Guitar', 'เครื่องสาย'),
    ('Ukulele', 'เครื่องสาย'),
    ('Violin', 'เครื่องสาย'),
    ('Viola', 'เครื่องสาย'),
    ('Cello', 'เครื่องสาย'),
    ('Drum Set', 'กลองและเพอร์คัชชัน'),
    ('Cajon & Percussion', 'กลองและเพอร์คัชชัน'),
    ('Vocal (Pop & Contemporary)', 'ขับร้อง'),
    ('Classical Voice', 'ขับร้อง'),
    ('Musical Theatre', 'ขับร้อง'),
    ('Saxophone', 'เครื่องเป่า'),
    ('Flute', 'เครื่องเป่า'),
    ('Clarinet', 'เครื่องเป่า'),
    ('Trumpet', 'เครื่องเป่า'),
    ('Music Theory & Ear Training', 'ทฤษฎี โปรดักชัน และรวมวง'),
    ('Music Production (DAW)', 'ทฤษฎี โปรดักชัน และรวมวง'),
    ('Band / Ensemble Coaching', 'ทฤษฎี โปรดักชัน และรวมวง'),
    ('ดนตรีไทย (ขิม / ซอ / จะเข้ / ขลุ่ย)', 'ดนตรีไทย')
ON CONFLICT (name) DO UPDATE
SET category = EXCLUDED.category;
