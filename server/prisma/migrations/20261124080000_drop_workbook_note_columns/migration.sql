-- Workbook note columns: kept in the Excel sheet for the people filling it in, not data.
ALTER TABLE `eos_records`
    DROP COLUMN `esu_exception_flag`,
    DROP COLUMN `terminate_flag`,
    DROP COLUMN `waiting_project_flag`,
    DROP COLUMN `upgrade_flag`,
    DROP COLUMN `manage_flag`,
    DROP COLUMN `no_clarity_flag`;

ALTER TABLE `os_details`
    DROP COLUMN `os_januari_26`,
    DROP COLUMN `cek_os_m_vs_jan26`,
    DROP COLUMN `lkti_ojk`,
    DROP COLUMN `xx`;
