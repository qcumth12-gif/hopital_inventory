-- Product photos are stored as WebP (smaller, faster to load). Old JPEGs stay readable until converted.
update storage.buckets
set allowed_mime_types = array['image/webp', 'image/jpeg']
where id = 'product-photos';
