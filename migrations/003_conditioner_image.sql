-- Use the conditioner bottle photo instead of the box mock-up
UPDATE products SET image_url = '/images/bottle-conditioner-reem.webp'
 WHERE kind = 'conditioner' AND (image_url IS NULL OR image_url = '/images/box-rose.webp');
