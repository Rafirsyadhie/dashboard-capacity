-- Q EOES and Q Penyelesaian are workbook formulas: the quarter ("27-Q1") of EOS_EOES_OS and of
-- Timeline. The app computes them, so they are no longer stored (decided 2026-11-25).
-- Imported cells stay in eos_record_source_values.
ALTER TABLE `os_details`
    DROP COLUMN `eos_eos`,
    DROP COLUMN `q_penyelesaian`;
