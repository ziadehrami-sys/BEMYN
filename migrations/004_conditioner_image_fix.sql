-- Databases that already ran an earlier 003 point at a removed file; move them to the range photograph crop
UPDATE products SET image_url = '/images/product-conditioner.webp'
 WHERE kind = 'conditioner' AND image_url = '/images/bottle-conditioner-reem.webp';
