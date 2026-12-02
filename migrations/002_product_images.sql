-- Product photos: a public path (/images/...) or a media-library URL (/api/media/<id>)
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url text;
UPDATE products SET image_url = '/images/bottle-shampoo.webp' WHERE image_url IS NULL AND kind = 'shampoo';
UPDATE products SET image_url = '/images/box-rose.webp' WHERE image_url IS NULL AND kind = 'conditioner';
