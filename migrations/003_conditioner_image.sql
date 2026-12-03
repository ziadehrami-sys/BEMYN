-- Conditioner products use the conditioner bottle from the range photograph
UPDATE products SET image_url = '/images/product-conditioner.webp'
 WHERE kind = 'conditioner' AND (image_url IS NULL OR image_url IN ('/images/box-rose.webp', '/images/bottle-conditioner-reem.webp'));
