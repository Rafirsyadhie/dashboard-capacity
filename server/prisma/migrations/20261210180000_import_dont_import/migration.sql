-- "Don't import" in the column mapping (2026-12-10): a saved mapping can now say the column is not
-- read at all (target_field '__skip'; '' still means kept as an original value only).
-- Workbook note columns were never kept, even when an earlier import saved them as ''; they become
-- Don't import, which the mapping now suggests for them. Headers are compared like normKey() does.
WITH n AS (
  SELECT id,
         trim(regexp_replace(regexp_replace(regexp_replace(lower(source_header), '[\r\n\t]+', ' ', 'g'), '\s*([?/(),:''-])\s*', '\1', 'g'), '\s+', ' ', 'g')) AS k
  FROM source_column_mappings
  WHERE target_field = ''
)
UPDATE source_column_mappings AS m
SET target_field = '__skip'
FROM n
WHERE m.id = n.id
  AND (n.k IN ('os januari''26', 'os januari 26', 'os jan 26', 'cek os m vs jan26', 'cek os m vs jan 26', 'lkti ojk', 'xx')
       OR n.k ~ '^(ada esu/eksepsi\?|terminate\?|menunggu proyek\?|upgrade\?|manage\?|tidak ada kejelasan\?)');
