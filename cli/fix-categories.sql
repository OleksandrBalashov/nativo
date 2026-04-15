-- Fix duplicate categories and add English names
-- Run in Supabase SQL Editor

-- Step 1: Deactivate duplicate categories (plumbing, electrical, painting)
-- These duplicate the existing plumber, electrician, painter categories
UPDATE categories SET is_active = false WHERE slug IN ('plumbing', 'electrical', 'painting');

-- Step 2: Add English names to all categories
UPDATE categories SET name_en = 'Cleaning' WHERE slug = 'cleaning';
UPDATE categories SET name_en = 'Plumbing' WHERE slug = 'plumber';
UPDATE categories SET name_en = 'Electrical' WHERE slug = 'electrician';
UPDATE categories SET name_en = 'Painting' WHERE slug = 'painter';
UPDATE categories SET name_en = 'Moving' WHERE slug = 'moving';
UPDATE categories SET name_en = 'Repair' WHERE slug = 'repair';
UPDATE categories SET name_en = 'Translation' WHERE slug = 'translation';
UPDATE categories SET name_en = 'Beauty' WHERE slug = 'beauty';
UPDATE categories SET name_en = 'IT Services' WHERE slug = 'it';
UPDATE categories SET name_en = 'Tutoring' WHERE slug = 'tutoring';
UPDATE categories SET name_en = 'Childcare' WHERE slug = 'childcare';
UPDATE categories SET name_en = 'Legal Services' WHERE slug = 'legal';
UPDATE categories SET name_en = 'Auto Services' WHERE slug = 'auto';

-- Verify results
SELECT id, slug, name_uk, name_en, is_active FROM categories ORDER BY sort_order;
