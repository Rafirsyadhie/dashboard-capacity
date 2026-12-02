-- =============================================================================
-- EOS Monitoring System — FICTIONAL dummy data (data only, PostgreSQL)
-- Equivalent to 'npm run db:seed'. Load into an empty schema created by migrations
-- (npm run db:deploy) or by database/02_schema.sql, connected to eos_monitoring:
--   psql -U eos_app -d eos_monitoring -f database/03_seed_dummy_data.sql
-- Contains demo accounts (admin, cm.rina, cm.bayu, viewer.ops, viewer.audit, viewer.patch,
-- viewer.secops, viewer.apps) whose passwords are the SEED_*_PASSWORD values in
-- server/.env.example. Development only.
-- =============================================================================
--
-- PostgreSQL database dump
--

\restrict dMxxzBYnTkrHhOnlw9VELOpM6t9OANQLfW3W8tw48l3W2j3EkMPnLijVjWVyo0v

-- Dumped from database version 19.0
-- Dumped by pg_dump version 19.0

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: app_settings; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.app_settings VALUES
	('recommendation.priority.criticalMin', '70', 'number', 'Minimum score for Critical priority', NULL, '2026-12-02 02:49:22.827'),
	('recommendation.priority.highMin', '45', 'number', 'Minimum score for High priority', NULL, '2026-12-02 02:49:22.829'),
	('recommendation.priority.mediumMin', '25', 'number', 'Minimum score for Medium priority', NULL, '2026-12-02 02:49:22.831'),
	('recommendation.rulesVersion', '1', 'number', 'Incremented whenever recommendation rules change (audit reference)', NULL, '2026-12-02 02:49:22.832'),
	('dashboard.approachingWindowMonths', '12', 'number', 'Months ahead counted as "approaching EOS" on the dashboard', NULL, '2026-12-02 02:49:22.833');


--
-- Data for Name: applications; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.applications VALUES
	(22, 'ATM Monitoring', '2026-12-02 02:55:18.875', '2026-12-02 02:55:18.875'),
	(23, 'Customer Data Hub', '2026-12-02 02:55:18.885', '2026-12-02 02:55:18.885'),
	(24, 'Email & Collaboration', '2026-12-02 02:55:18.893', '2026-12-02 02:55:18.893'),
	(25, 'Network Access Control', '2026-12-02 02:55:18.899', '2026-12-02 02:55:18.899'),
	(26, 'Loan Origination', '2026-12-02 02:55:18.906', '2026-12-02 02:55:18.906'),
	(27, 'Virtualization Cluster', '2026-12-02 02:55:18.913', '2026-12-02 02:55:18.913'),
	(28, 'Security Event Monitoring', '2026-12-02 02:55:18.919', '2026-12-02 02:55:18.919'),
	(29, 'Mobile Banking Gateway', '2026-12-02 02:55:18.926', '2026-12-02 02:55:18.926'),
	(30, 'Internet Banking', '2026-12-02 02:55:18.933', '2026-12-02 02:55:18.933'),
	(31, 'Backup Platform', '2026-12-02 02:55:18.939', '2026-12-02 02:55:18.939'),
	(32, 'HR Information System', '2026-12-02 02:55:18.946', '2026-12-02 02:55:18.946'),
	(33, 'Big Data Analytics', '2026-12-02 02:55:18.952', '2026-12-02 02:55:18.952'),
	(34, 'Procurement Portal', '2026-12-02 02:55:18.958', '2026-12-02 02:55:18.958'),
	(35, 'Endpoint Protection', '2026-12-02 02:55:18.965', '2026-12-02 02:55:18.965'),
	(36, 'Payment Switching', '2026-12-02 02:55:18.978', '2026-12-02 02:55:18.978'),
	(37, 'Card Management', '2026-12-02 02:55:19.008', '2026-12-02 02:55:19.008'),
	(38, 'Core Banking System', '2026-12-02 02:55:19.064', '2026-12-02 02:55:19.064'),
	(39, 'Branch Delivery System', '2026-12-02 02:55:19.079', '2026-12-02 02:55:19.079'),
	(40, 'Directory Services', '2026-12-02 02:55:19.118', '2026-12-02 02:55:19.118'),
	(41, 'Regulatory Reporting', '2026-12-02 02:55:19.139', '2026-12-02 02:55:19.139'),
	(42, 'Treasury Management', '2026-12-02 02:55:19.152', '2026-12-02 02:55:19.152');


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.roles VALUES
	(1, 'ADMIN', 'Administrator', 'Full access including users and settings', '2026-12-02 02:49:20.772', '2026-12-02 02:55:18.748'),
	(2, 'CAPACITY', 'Capacity Management', 'Full operational access: import, edit records, follow-up, reports, audit', '2026-12-02 02:49:20.785', '2026-12-02 02:55:18.756'),
	(3, 'VIEWER', 'Viewer · EOS', 'Read-only: EOS Operating System, DB and Hardware, the inventory and the EOS dashboard', '2026-12-02 02:49:20.787', '2026-12-02 02:55:18.758'),
	(4, 'VIEWER_PATCHING', 'Viewer · Patching', 'Read-only: Patching findings and the Patching dashboard', '2026-12-02 02:49:20.789', '2026-12-02 02:55:18.759'),
	(5, 'VIEWER_ALL', 'Viewer · EOS & Patching', 'Read-only: everything Viewer · EOS and Viewer · Patching can see', '2026-12-02 02:49:20.791', '2026-12-02 02:55:18.76');


--
-- Data for Name: teams; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.teams VALUES
	(1, 'Capacity Management', 'Owns EOS monitoring and follow-up', '2026-12-02 02:49:20.793', '2026-12-02 02:49:20.793'),
	(2, 'Infrastructure Operations', 'Server and platform operations', '2026-12-02 02:49:20.799', '2026-12-02 02:49:20.799'),
	(3, 'Application Support', 'Application owners and SMEs', '2026-12-02 02:49:20.8', '2026-12-02 02:49:20.8'),
	(4, 'Information Security', 'Security governance', '2026-12-02 02:49:20.801', '2026-12-02 02:49:20.801'),
	(5, 'Internal Audit', 'Independent assurance', '2026-12-02 02:49:20.801', '2026-12-02 02:49:20.801');


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.users VALUES
	(6, 'viewer.patch', 'Dimas Pratama', 'dimas.p@example.local', 'scrypt$131072$8$1$mMeunRY7Uy/Fx9beohCBGw==$s3YkkCWSlxHHqorq9McFe8gSmlZ42pVsdhHuNEaYWeWl70OYzWxVAlvcR67WDyg8iDnteeu2Ugom6dn2Fh1aPg==', 4, 2, true, 0, NULL, NULL, NULL, '2026-12-02 02:49:22.317', '2026-12-02 02:49:22.317'),
	(7, 'viewer.secops', 'Nadia Rahmawati', 'nadia.r@example.local', 'scrypt$131072$8$1$ZlTU0cWiqY6mDUYYlaxC/w==$Tm50AO5A0Mhy3Y7l2su7iPujpKGU71yVw13v7ub3kALDEakTKOxI8Qo1Etlm6B74YcObKbNUxoH/EUeU4fiaug==', 4, 4, true, 0, NULL, NULL, NULL, '2026-12-02 02:49:22.563', '2026-12-02 02:49:22.563'),
	(8, 'viewer.apps', 'Hendra Wijaya', 'hendra.w@example.local', 'scrypt$131072$8$1$HXLQbNzbpRTRv26fsx4TbQ==$Vda+HsbsUpKnceAAgezqpwPuP9SYZYmUwoI3nwqlwEpNqqIxdVa0Ejnwsj5Xoprhau1MP+3WksrYZ65Pp3qGZg==', 4, 3, true, 0, NULL, NULL, NULL, '2026-12-02 02:49:22.81', '2026-12-02 02:49:22.81'),
	(1, 'admin', 'System Administrator', 'admin@example.local', 'scrypt$131072$8$1$/D0n0qEqKqXAcMgWpJmYeA==$ZX7HBeBcNI2HofBaFqW69Jixq0dMZtUWiE8GuCStIqakdX1QGo/WZ79IDQkX8ARUJn0CJCxq1XXYZcCfWfKBog==', 1, 1, true, 0, NULL, '2026-12-02 02:54:17.686', NULL, '2026-12-02 02:49:21.06', '2026-12-02 02:54:17.688'),
	(2, 'cm.rina', 'Rina Kusumawardani', 'rina.k@example.local', 'scrypt$131072$8$1$GNH+sgXMyVeg7lx9paFScg==$s3Um16tgche6OnKy0PYWeeA4S2R4OjT6mG77Q6j/RD9+K7SVUGXK9fKLQ2tqLy1WEXDGOyFQo6Q+eNejThc5uQ==', 2, 1, true, 0, NULL, '2026-12-02 02:50:45.019', NULL, '2026-12-02 02:49:21.307', '2026-12-02 02:50:45.02'),
	(4, 'viewer.ops', 'Andi Saputra', 'andi.s@example.local', 'scrypt$131072$8$1$k3YmpdAnx16CIj6pZbqkHw==$ojeV5By17i7TdaCKImg+d5sJ8C5QGCo5hYIfrjMuXcMlh8frh06XHp7bPs1GWb/61knu/NGSJrIiPvVMUik2SA==', 3, 2, true, 0, NULL, '2026-12-02 02:50:45.29', NULL, '2026-12-02 02:49:21.818', '2026-12-02 02:50:45.291'),
	(3, 'cm.bayu', 'Bayu Nugroho', 'bayu.n@example.local', 'scrypt$131072$8$1$yDlvSbd2L/Y6z/Yz0Dv5pA==$hW9cYy6kj/dlRHM3EUYkNS2yb4IFg4U7+Qo5fSxlTlfO44mWoXu0EkwyCzqTaJK5OIMkXyHoNAeS010jKvvC8Q==', 2, 1, true, 0, NULL, '2026-12-02 02:50:52.795', '2026-12-02 02:50:52.251', '2026-12-02 02:49:21.565', '2026-12-02 02:50:52.811'),
	(5, 'viewer.audit', 'Maya Lestari', 'maya.l@example.local', 'scrypt$131072$8$1$mLZasjWEtbAVdQ2mTONkTg==$9raTSRMa3x8kuQIBCHWhDrve6YFfTuRIUt3kKqUnQNltTjdYjTDxDmLuQQgU6GgTBL6H+9SX3LTAUxHKXkrAeQ==', 3, 5, true, 0, NULL, '2026-12-02 02:50:53.111', NULL, '2026-12-02 02:49:22.062', '2026-12-02 02:50:53.119');


--
-- Data for Name: import_batches; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: infrastructure_assets; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.infrastructure_assets VALUES
	(53, 'patmbatch20.corp.example.local', '10.130.101.107', '10.130.101.107', 'n:patmbatch20.corp.example.local|ip:10.130.101.107', '2026-12-02 02:55:18.873', '2026-12-02 02:55:18.873'),
	(54, 'pcdhdb24.corp.example.local', '10.130.102.114', '10.130.102.114', 'n:pcdhdb24.corp.example.local|ip:10.130.102.114', '2026-12-02 02:55:18.884', '2026-12-02 02:55:18.884'),
	(55, 'uemlapp08.corp.example.local', '10.120.103.121', '10.120.103.121', 'n:uemlapp08.corp.example.local|ip:10.120.103.121', '2026-12-02 02:55:18.892', '2026-12-02 02:55:18.892'),
	(56, 'pnacbatch09.corp.example.local', '10.120.104.128', '10.120.104.128', 'n:pnacbatch09.corp.example.local|ip:10.120.104.128', '2026-12-02 02:55:18.899', '2026-12-02 02:55:18.899'),
	(57, 'plnoapp23.corp.example.local', '10.130.105.135', '10.130.105.135', 'n:plnoapp23.corp.example.local|ip:10.130.105.135', '2026-12-02 02:55:18.905', '2026-12-02 02:55:18.905'),
	(58, 'pvrtbatch08.corp.example.local', '10.120.106.142', '10.120.106.142', 'n:pvrtbatch08.corp.example.local|ip:10.120.106.142', '2026-12-02 02:55:18.912', '2026-12-02 02:55:18.912'),
	(59, 'psemapi14.corp.example.local', '10.130.107.149', '10.130.107.149', 'n:psemapi14.corp.example.local|ip:10.130.107.149', '2026-12-02 02:55:18.919', '2026-12-02 02:55:18.919'),
	(60, 'pmbgweb15.corp.example.local', '10.110.108.156', '10.110.108.156', 'n:pmbgweb15.corp.example.local|ip:10.110.108.156', '2026-12-02 02:55:18.925', '2026-12-02 02:55:18.925'),
	(61, 'pibkweb01.corp.example.local', '10.110.109.163', '10.110.109.163', 'n:pibkweb01.corp.example.local|ip:10.110.109.163', '2026-12-02 02:55:18.932', '2026-12-02 02:55:18.932'),
	(62, 'bkpnode65s7616', '10,120,110,170', '10.120.110.170', 'n:bkpnode65s7616|ip:10.120.110.170', '2026-12-02 02:55:18.938', '2026-12-02 02:55:18.938'),
	(63, 'dhrsdb05.corp.example.local', '10.130.111.177', '10.130.111.177', 'n:dhrsdb05.corp.example.local|ip:10.130.111.177', '2026-12-02 02:55:18.945', '2026-12-02 02:55:18.945'),
	(64, 'pbdadb15.corp.example.local', '10.120.112.184', '10.120.112.184', 'n:pbdadb15.corp.example.local|ip:10.120.112.184', '2026-12-02 02:55:18.952', '2026-12-02 02:55:18.952'),
	(65, 'dprcbatch18.corp.example.local', '10.110.113.191', '10.110.113.191', 'n:dprcbatch18.corp.example.local|ip:10.110.113.191', '2026-12-02 02:55:18.958', '2026-12-02 02:55:18.958'),
	(66, 'peppbatch02.corp.example.local', '10,120,114,198', '10.120.114.198', 'n:peppbatch02.corp.example.local|ip:10.120.114.198', '2026-12-02 02:55:18.964', '2026-12-02 02:55:18.964'),
	(67, 'phrsdb01.corp.example.local', '10.110.115.205', '10.110.115.205', 'n:phrsdb01.corp.example.local|ip:10.110.115.205', '2026-12-02 02:55:18.971', '2026-12-02 02:55:18.971'),
	(68, 'upswdb18.corp.example.local', '10.110.116.212', '10.110.116.212', 'n:upswdb18.corp.example.local|ip:10.110.116.212', '2026-12-02 02:55:18.977', '2026-12-02 02:55:18.977'),
	(69, 'esxn016.corp.example.local', '10.110.117.219', '10.110.117.219', 'n:esxn016.corp.example.local|ip:10.110.117.219', '2026-12-02 02:55:18.984', '2026-12-02 02:55:18.984'),
	(70, 'phrsweb01.corp.example.local', '10.120.118.226', '10.120.118.226', 'n:phrsweb01.corp.example.local|ip:10.120.118.226', '2026-12-02 02:55:18.99', '2026-12-02 02:55:18.99'),
	(71, 'bkpnode47s4508', '10.120.119.233', '10.120.119.233', 'n:bkpnode47s4508|ip:10.120.119.233', '2026-12-02 02:55:18.996', '2026-12-02 02:55:18.996'),
	(72, 'phrsapi12.corp.example.local', '10.110.120.240', '10.110.120.240', 'n:phrsapi12.corp.example.local|ip:10.110.120.240', '2026-12-02 02:55:19.002', '2026-12-02 02:55:19.002'),
	(73, 'ncrdapi18.corp.example.local', '10.110.121.247', '10.110.121.247', 'n:ncrdapi18.corp.example.local|ip:10.110.121.247', '2026-12-02 02:55:19.007', '2026-12-02 02:55:19.007'),
	(74, 'esxn021.corp.example.local', '10.130.122.104', '10.130.122.104', 'n:esxn021.corp.example.local|ip:10.130.122.104', '2026-12-02 02:55:19.014', '2026-12-02 02:55:19.014'),
	(75, 'pcdhdb03.corp.example.local', '10.110.123.111', '10.110.123.111', 'n:pcdhdb03.corp.example.local|ip:10.110.123.111', '2026-12-02 02:55:19.02', '2026-12-02 02:55:19.02'),
	(76, 'pvrtbatch13.corp.example.local', '10.130.124.118', '10.130.124.118', 'n:pvrtbatch13.corp.example.local|ip:10.130.124.118', '2026-12-02 02:55:19.026', '2026-12-02 02:55:19.026'),
	(77, 'esxs024.corp.example.local', '10.120.125.125', '10.120.125.125', 'n:esxs024.corp.example.local|ip:10.120.125.125', '2026-12-02 02:55:19.031', '2026-12-02 02:55:19.031'),
	(78, 'plnoapi05.corp.example.local', '10.130.126.132', '10.130.126.132', 'n:plnoapi05.corp.example.local|ip:10.130.126.132', '2026-12-02 02:55:19.036', '2026-12-02 02:55:19.036'),
	(79, 'pibkdb06.corp.example.local', '10.110.127.139', '10.110.127.139', 'n:pibkdb06.corp.example.local|ip:10.110.127.139', '2026-12-02 02:55:19.042', '2026-12-02 02:55:19.042'),
	(80, 'plnodb21.corp.example.local', '10.120.128.146', '10.120.128.146', 'n:plnodb21.corp.example.local|ip:10.120.128.146', '2026-12-02 02:55:19.053', '2026-12-02 02:55:19.053'),
	(81, 'pcbsdb29.corp.example.local', '10.120.129.153', '10.120.129.153', 'n:pcbsdb29.corp.example.local|ip:10.120.129.153', '2026-12-02 02:55:19.063', '2026-12-02 02:55:19.063'),
	(82, NULL, '10,110,130,160', '10.110.130.160', 'rec:07155230-5500-4c1d-9153-6a18e6ea7968', '2026-12-02 02:55:19.069', '2026-12-02 02:55:19.069'),
	(83, 'pbdsdb10.corp.example.local', '10.130.131.167', '10.130.131.167', 'n:pbdsdb10.corp.example.local|ip:10.130.131.167', '2026-12-02 02:55:19.078', '2026-12-02 02:55:19.078'),
	(84, NULL, '10.110.132.174', '10.110.132.174', 'rec:06e3a713-cda9-4ca4-9a5b-121cd8c39bc2', '2026-12-02 02:55:19.083', '2026-12-02 02:55:19.083'),
	(85, 'hw-bkp-000.corp.example.local', '10.110.133.181', '10.110.133.181', 'n:hw-bkp-000.corp.example.local|ip:10.110.133.181', '2026-12-02 02:55:19.089', '2026-12-02 02:55:19.089'),
	(86, 'hw-vrt-001.corp.example.local', '10.120.134.188', '10.120.134.188', 'n:hw-vrt-001.corp.example.local|ip:10.120.134.188', '2026-12-02 02:55:19.095', '2026-12-02 02:55:19.095'),
	(87, NULL, '10.130.135.195', '10.130.135.195', 's:8cdcb7d|ip:10.130.135.195', '2026-12-02 02:55:19.1', '2026-12-02 02:55:19.1'),
	(88, NULL, '10.120.136.202', '10.120.136.202', 's:7n08312|ip:10.120.136.202', '2026-12-02 02:55:19.106', '2026-12-02 02:55:19.106'),
	(89, NULL, '10.110.137.209', '10.110.137.209', 's:cze19bc|ip:10.110.137.209', '2026-12-02 02:55:19.111', '2026-12-02 02:55:19.111'),
	(90, 'hw-dir-005.corp.example.local', '10.120.138.216', '10.120.138.216', 'n:hw-dir-005.corp.example.local|ip:10.120.138.216', '2026-12-02 02:55:19.117', '2026-12-02 02:55:19.117'),
	(91, NULL, '10.110.139.223', '10.110.139.223', 's:99cd6e0|ip:10.110.139.223', '2026-12-02 02:55:19.123', '2026-12-02 02:55:19.123'),
	(92, NULL, '10.130.140.230', '10.130.140.230', 's:j3a6d26|ip:10.130.140.230', '2026-12-02 02:55:19.128', '2026-12-02 02:55:19.128'),
	(93, 'hw-prc-008.corp.example.local', '10.130.141.237', '10.130.141.237', 'n:hw-prc-008.corp.example.local|ip:10.130.141.237', '2026-12-02 02:55:19.133', '2026-12-02 02:55:19.133'),
	(94, NULL, '10.130.142.244', '10.130.142.244', 's:8ceb8fe|ip:10.130.142.244', '2026-12-02 02:55:19.138', '2026-12-02 02:55:19.138'),
	(95, 'hw-rgr-010.corp.example.local', '10.130.143.101', '10.130.143.101', 'n:hw-rgr-010.corp.example.local|ip:10.130.143.101', '2026-12-02 02:55:19.144', '2026-12-02 02:55:19.144'),
	(96, 'ptrsapp07.corp.example.local', '10.110.240.17', '10.110.240.17', 'n:ptrsapp07.corp.example.local|ip:10.110.240.17', '2026-12-02 02:55:19.151', '2026-12-02 02:55:19.151'),
	(97, 'pcdhdb31.corp.example.local', '10.120.241.31', '10.120.241.31', 'n:pcdhdb31.corp.example.local|ip:10.120.241.31', '2026-12-02 02:55:19.158', '2026-12-02 02:55:19.158'),
	(98, 'hw-bkp-901.corp.example.local', '10.130.242.9', '10.130.242.9', 'n:hw-bkp-901.corp.example.local|ip:10.130.242.9', '2026-12-02 02:55:19.166', '2026-12-02 02:55:19.166');


--
-- Data for Name: eos_records; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.eos_records VALUES
	(56, 'OS', 53, 'OS|n:patmbatch20.corp.example.local|ip:10.130.101.107', 22, 'Moderate', 'SECOPS', 'Galih Pratama', '36209d6b-36b9-4b6b-92b7-f42b79b44d17', 'Production', 'Virtual', 'VMware, Inc.', 'VMware Virtual Platform', 'DC South', 'Konven', '2028-06-30', '2028-06-30', 2028, 2, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 2, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.876', '2026-12-02 02:55:18.876'),
	(57, 'OS', 54, 'OS|n:pcdhdb24.corp.example.local|ip:10.130.102.114', 23, 'Moderate', 'DATA', 'Nadia Rahmawati', '50f25cda-701d-45d8-a880-07d179399e03', 'Production', 'Virtual', 'VMware, Inc.', 'VMware Virtual Platform', 'DC North', 'Konven-OLVM', '2027-05-31', '2027-05-31', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 3, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.886', '2026-12-02 02:55:18.886'),
	(58, 'OS', 55, 'OS|n:uemlapp08.corp.example.local|ip:10.120.103.121', 24, 'Moderate', 'EUC', 'Rizky Maulana', '6f61b098-58ae-4b7a-83e9-370304a2d012', 'UAT', 'Virtual', 'oVirt', 'VMware Virtual Platform', 'DC North', 'VPC-OLVM', '2028-06-30', '2028-06-30', 2028, 2, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 4, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.893', '2026-12-02 02:55:18.893'),
	(59, 'OS', 56, 'OS|n:pnacbatch09.corp.example.local|ip:10.120.104.128', 25, 'Moderate', 'SECOPS', 'Teguh Wibowo', '7fdd0ed7-a259-40fa-8ed0-6c6b5223dd3c', 'Production', 'Virtual', 'oVirt', 'RHEL', 'DC North', 'VPC', '2027-04-30', '2027-04-30', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 5, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.9', '2026-12-02 02:55:18.9'),
	(60, 'OS', 57, 'OS|n:plnoapp23.corp.example.local|ip:10.130.105.135', 26, 'Moderate', 'APPS', 'Kartika Putri', '51ae297b-5d99-4b5a-8c1a-ca3af4a15c41', 'Production', 'Virtual', 'VMware, Inc.', 'VMware Virtual Platform', 'DC North', 'Konven', '2027-01-12', '2027-01-12', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 6, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.907', '2026-12-02 02:55:18.907'),
	(61, 'OS', 58, 'OS|n:pvrtbatch08.corp.example.local|ip:10.120.106.142', 27, 'Critical', 'INFRA', 'Joko Santoso', '8C21263', 'Production', 'Physic', 'HPE', 'ProLiant BL460c Gen10', 'DC South', 'Physic', '2027-11-30', '2027-11-30', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 7, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.913', '2026-12-02 02:55:18.913'),
	(62, 'OS', 59, 'OS|n:psemapi14.corp.example.local|ip:10.130.107.149', 28, 'Critical', 'SECOPS', 'Sinta Permata', '22eaf744-2267-42af-b1b3-ae2d83223d90', 'Production', 'Virtual', 'oVirt', 'RHEL', 'DC North', 'VPC-OLVM', '2027-01-12', '2027-01-12', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 8, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.92', '2026-12-02 02:55:18.92'),
	(63, 'OS', 60, 'OS|n:pmbgweb15.corp.example.local|ip:10.110.108.156', 29, 'Critical', 'APPS', 'Hana Safitri', '7a3815d9-b9cf-4bc1-aa9b-4490e0e870d1', 'Production', 'Virtual', 'oVirt', 'VMware Virtual Platform', 'DC South', 'Konven-OLVM', '2027-05-31', '2027-05-31', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 9, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.926', '2026-12-02 02:55:18.926'),
	(64, 'OS', 61, 'OS|n:pibkweb01.corp.example.local|ip:10.110.109.163', 30, 'Critical', 'APPS', 'Fajar Ramadhan', '2b63849f-ef04-45c4-813d-b2a86a37f544', 'Production', 'Virtual', 'VMware, Inc.', 'VMware Virtual Platform', 'DC North', 'VPC-OLVM', '2027-05-31', '2027-05-31', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 10, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.933', '2026-12-02 02:55:18.933'),
	(65, 'OS', 62, 'OS|n:bkpnode65s7616|ip:10.120.110.170', 31, 'Critical', 'INFRA', 'Lukman Hakim', '7ND3A4B', 'Development', 'Physic', 'Unknown', NULL, 'DC North', 'Physic', '2027-01-14', '2027-01-14', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 11, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.94', '2026-12-02 02:55:18.94'),
	(66, 'OS', 63, 'OS|n:dhrsdb05.corp.example.local|ip:10.130.111.177', 32, 'Non Critical', 'APPS', 'Wulan Sari', 'J361521', 'Development', 'Physic', 'HPE', 'Synergy 480 Gen10', 'DC North', 'Physic', '2027-11-30', '2027-11-30', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 12, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.946', '2026-12-02 02:55:18.946'),
	(67, 'OS', 64, 'OS|n:pbdadb15.corp.example.local|ip:10.120.112.184', 33, 'Moderate', 'DATA', 'Oki Firmansyah', 'fcef86a6-dec6-453b-a6ee-b0a367fdad01', 'Production', 'Virtual', 'oVirt', 'RHEL', 'DC North', 'VPC-OLVM', '2028-06-30', '2028-06-30', 2028, 2, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 13, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.953', '2026-12-02 02:55:18.953'),
	(68, 'OS', 65, 'OS|n:dprcbatch18.corp.example.local|ip:10.110.113.191', 34, 'Non Critical', 'APPS', 'Rizky Maulana', '3e3e626b-e2de-4361-b69b-089bca0c9604', 'Development', 'Virtual', 'VMware, Inc.', 'RHEL', 'DC South', 'VPC', '2028-06-30', '2028-06-30', 2028, 2, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 14, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.959', '2026-12-02 02:55:18.959'),
	(69, 'OS', 66, 'OS|n:peppbatch02.corp.example.local|ip:10.120.114.198', 35, 'Moderate', 'SECOPS', 'Sinta Permata', '17ec2181-2457-4d5f-b694-026abdbed639', 'Production', 'Virtual', 'oVirt', 'RHEL', 'DC South', 'Konven', '2026-12-31', '2026-12-31', 2026, 4, '2. EOES 2026', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 15, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.965', '2026-12-02 02:55:18.965'),
	(70, 'OS', 67, 'OS|n:phrsdb01.corp.example.local|ip:10.110.115.205', 32, 'Non Critical', 'APPS', 'Wulan Sari', '5aa3028b-4f69-4f62-b4ca-7eda2d57b585', 'Production', 'Virtual', 'oVirt', 'VMware Virtual Platform', 'DC North', 'Konven-OLVM', '2027-01-12', '2027-01-12', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 16, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.972', '2026-12-02 02:55:18.972'),
	(71, 'OS', 68, 'OS|n:upswdb18.corp.example.local|ip:10.110.116.212', 36, 'Critical', 'APPS', 'Galih Pratama', '7162df1e-da31-4567-9b77-8814aaadcce5', 'UAT', 'Virtual', 'VMware, Inc.', 'VMware Virtual Platform', 'DC North', 'Konven', '2028-06-30', '2028-06-30', 2028, 2, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 17, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.979', '2026-12-02 02:55:18.979'),
	(72, 'OS', 69, 'OS|n:esxn016.corp.example.local|ip:10.110.117.219', 27, 'Critical', 'INFRA', 'Joko Santoso', '7NF4E5B', 'Production', 'Physic', 'HPE', 'ProLiant DL380 Gen10', 'DC North', 'Physic', '2027-10-11', '2027-10-11', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 18, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.985', '2026-12-02 02:55:18.985'),
	(73, 'OS', 70, 'OS|n:phrsweb01.corp.example.local|ip:10.120.118.226', 32, 'Non Critical', 'APPS', 'Wulan Sari', '5c941b1c-1cc2-43e6-8939-1245831c9fb5', 'Production', 'Virtual', 'VMware, Inc.', 'RHEL', 'DC North', 'Konven-OLVM', '2027-04-30', '2027-04-30', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 19, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.991', '2026-12-02 02:55:18.991'),
	(74, 'OS', 71, 'OS|n:bkpnode47s4508|ip:10.120.119.233', 31, 'Critical', 'INFRA', 'Lukman Hakim', 'J32A098', 'Production', 'Physic', 'Unknown', NULL, 'DC South', 'Physic', '2027-01-14', '2027-01-14', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 20, NULL, NULL, NULL, NULL, '2026-12-02 02:55:18.997', '2026-12-02 02:55:18.997'),
	(75, 'OS', 72, 'OS|n:phrsapi12.corp.example.local|ip:10.110.120.240', 32, 'Non Critical', 'APPS', 'Wulan Sari', '1a7fd61b-c10c-4c04-a610-ff4f69adc2c5', 'Production', 'Virtual', 'VMware, Inc.', 'RHEL', 'DC North', 'Konven', '2027-01-12', '2027-01-12', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 21, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.002', '2026-12-02 02:55:19.002'),
	(76, 'OS', 73, 'OS|n:ncrdapi18.corp.example.local|ip:10.110.121.247', 37, 'Critical', 'APPS', 'Hana Safitri', '6f346be1-75c1-4641-9277-01719bd77ea2', 'Non Operational', 'Virtual', 'oVirt', 'RHEL', 'DC South', 'VPC', '2028-06-30', '2028-06-30', 2028, 2, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 22, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.009', '2026-12-02 02:55:19.009'),
	(77, 'OS', 74, 'OS|n:esxn021.corp.example.local|ip:10.130.122.104', 27, 'Critical', 'INFRA', 'Joko Santoso', 'MXC3C09', 'UAT', 'Physic', 'Cisco', 'UCS B200 M5', 'DC North', 'Physic', '2027-10-11', '2027-10-11', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 23, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.014', '2026-12-02 02:55:19.014'),
	(78, 'OS', 75, 'OS|n:pcdhdb03.corp.example.local|ip:10.110.123.111', 23, 'Moderate', 'DATA', 'Nadia Rahmawati', 'J33662E', 'Production', 'Physic', 'HPE', 'ProLiant DL380 Gen10', 'DC South', 'Physic', '2028-06-10', '2028-06-10', 2028, 2, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 24, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.021', '2026-12-02 02:55:19.021'),
	(79, 'OS', 76, 'OS|n:pvrtbatch13.corp.example.local|ip:10.130.124.118', 27, 'Critical', 'INFRA', 'Teguh Wibowo', 'a09157fe-9cd0-4abf-bbe5-38d92edb3015', 'Production', 'Virtual', 'oVirt', 'VMware Virtual Platform', 'DC South', 'VPC-OLVM', '2027-04-30', '2027-04-30', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 25, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.026', '2026-12-02 02:55:19.026'),
	(80, 'OS', 77, 'OS|n:esxs024.corp.example.local|ip:10.120.125.125', 27, 'Critical', 'INFRA', 'Joko Santoso', 'J3FE012', 'Non Operational', 'Physic', 'IBM', '9009-42A', 'DC South', 'Physic', '2027-10-11', '2027-10-11', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 26, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.032', '2026-12-02 02:55:19.032'),
	(81, 'OS', 78, 'OS|n:plnoapi05.corp.example.local|ip:10.130.126.132', 26, 'Moderate', 'APPS', 'Kartika Putri', 'b99bde6e-9ab9-4097-a891-b273c2c46faa', 'Production', 'Virtual', 'VMware, Inc.', 'RHEL', 'DC South', 'VPC', '2027-12-31', '2027-12-31', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 27, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.037', '2026-12-02 02:55:19.037'),
	(82, 'DB', 79, 'DB|n:pibkdb06.corp.example.local|ip:10.110.127.139|db:oracle 21c', 30, 'Critical', 'APPS', 'Fajar Ramadhan', NULL, NULL, NULL, NULL, NULL, 'DC South', NULL, '2027-07-31', '2027-07-31', 2027, 3, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 2, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.042', '2026-12-02 02:55:19.042'),
	(83, 'DB', 58, 'DB|n:pvrtbatch08.corp.example.local|ip:10.120.106.142|db:postgresql 15.10', 27, 'Critical', 'INFRA', 'Teguh Wibowo', NULL, NULL, NULL, NULL, NULL, 'DC South', NULL, '2027-11-11', '2027-11-11', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 3, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.048', '2026-12-02 02:55:19.048'),
	(84, 'DB', 80, 'DB|n:plnodb21.corp.example.local|ip:10.120.128.146|db:postgresql 15.10', 26, 'Moderate', 'APPS', 'Kartika Putri', NULL, NULL, NULL, NULL, NULL, 'DC North', NULL, '2027-11-11', '2027-11-11', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 4, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.054', '2026-12-02 02:55:19.054'),
	(85, 'DB', 67, 'DB|n:phrsdb01.corp.example.local|ip:10.110.115.205|db:ibm db2 11.5', 32, 'Non Critical', 'DATA', 'Wulan Sari', NULL, NULL, NULL, NULL, NULL, 'DC North', NULL, '2027-04-30', '2027-04-30', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 5, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.059', '2026-12-02 02:55:19.059'),
	(86, 'DB', 81, 'DB|n:pcbsdb29.corp.example.local|ip:10.120.129.153|db:postgresql 15.10', 38, 'Critical', 'DATA', 'Arif Hidayat', NULL, NULL, NULL, NULL, NULL, 'DC South', NULL, '2027-11-11', '2027-11-11', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 6, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.065', '2026-12-02 02:55:19.065'),
	(87, 'DB', 82, 'DB|n:|ip:10.110.130.160|db:postgresql 16.6', 29, 'Critical', 'APPS', 'Fajar Ramadhan', NULL, NULL, NULL, NULL, NULL, 'DC South', NULL, '2028-11-09', '2028-11-09', 2028, 4, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 7, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.07', '2026-12-02 02:55:19.07'),
	(88, 'DB', 56, 'DB|n:pnacbatch09.corp.example.local|ip:10.120.104.128|db:microsoft sql 2017', 25, 'Moderate', 'SECOPS', 'Teguh Wibowo', NULL, NULL, NULL, NULL, NULL, 'DC North', NULL, '2027-10-12', '2027-10-12', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 8, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.074', '2026-12-02 02:55:19.074'),
	(89, 'DB', 83, 'DB|n:pbdsdb10.corp.example.local|ip:10.130.131.167|db:ibm db2 11.5', 39, 'Moderate', 'APPS', 'Indra Wijaya', NULL, NULL, NULL, NULL, NULL, 'DC North', NULL, '2027-04-30', '2027-04-30', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 9, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.08', '2026-12-02 02:55:19.08'),
	(90, 'DB', 84, 'DB|n:|ip:10.110.132.174|db:mongodb 7.0', 31, 'Critical', 'INFRA', 'Lukman Hakim', NULL, NULL, NULL, NULL, NULL, 'DC North', NULL, '2027-08-31', '2027-08-31', 2027, 3, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 10, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.084', '2026-12-02 02:55:19.084'),
	(91, 'HW', 85, 'HW|s:j38c725|n:hw-bkp-000.corp.example.local|ip:10.110.133.181', 31, 'Critical', 'INFRA', 'Lukman Hakim', 'J38C725', NULL, 'Physic', 'HPE', 'ProLiant BL460c Gen10', 'DC North', NULL, '2027-06-30', '2027-06-30', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 2, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.09', '2026-12-02 02:55:19.09'),
	(92, 'HW', 86, 'HW|s:cz98e2a|n:hw-vrt-001.corp.example.local|ip:10.120.134.188', 27, 'Critical', 'INFRA', 'Teguh Wibowo', 'CZ98E2A', NULL, 'Physic', 'HPE', 'ProLiant BL460c Gen10', 'DC North', NULL, '2027-06-30', '2027-06-30', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 3, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.096', '2026-12-02 02:55:19.096'),
	(93, 'HW', 87, 'HW|s:8cdcb7d|n:|ip:10.130.135.195', 25, NULL, 'SECOPS', 'Teguh Wibowo', '8CDCB7D', NULL, 'Physic', 'Huawei', 'FusionServer 2288H V5', 'DC South', NULL, '2027-08-31', '2027-08-31', 2027, 3, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 4, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.101', '2026-12-02 02:55:19.101'),
	(94, 'HW', 88, 'HW|s:7n08312|n:|ip:10.120.136.202', 28, 'Critical', 'SECOPS', 'Sinta Permata', '7N08312', NULL, 'Physic', 'IBM', '9009-42A', 'DC South', NULL, '2027-03-13', '2027-03-13', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 5, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.106', '2026-12-02 02:55:19.106'),
	(95, 'HW', 89, 'HW|s:cze19bc|n:|ip:10.110.137.209', 25, NULL, 'SECOPS', 'Teguh Wibowo', 'CZE19BC', NULL, 'Physic', 'Dell Inc.', 'PowerEdge R740xd', 'DC South', NULL, '2027-03-04', '2027-03-04', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 6, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.111', '2026-12-02 02:55:19.111'),
	(96, 'HW', 90, 'HW|s:99750fc|n:hw-dir-005.corp.example.local|ip:10.120.138.216', 40, NULL, 'INFRA', 'Joko Santoso', '99750FC', NULL, 'Physic', 'Dell Inc.', 'PowerEdge R640', 'DC South', NULL, '2027-01-31', '2027-01-31', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 7, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.119', '2026-12-02 02:55:19.119'),
	(97, 'HW', 91, 'HW|s:99cd6e0|n:|ip:10.110.139.223', 24, 'Moderate', 'EUC', 'Rizky Maulana', '99CD6E0', NULL, 'Physic', 'HPE', 'ProLiant DL380 Gen10', 'DC North', NULL, '2028-01-31', '2028-01-31', 2028, 1, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 8, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.124', '2026-12-02 02:55:19.124'),
	(98, 'HW', 92, 'HW|s:j3a6d26|n:|ip:10.130.140.230', 26, 'Moderate', 'INFRA', 'Kartika Putri', 'J3A6D26', NULL, 'Physic', 'IBM', '9009-42A', 'DC North', NULL, '2027-03-13', '2027-03-13', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 9, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.129', '2026-12-02 02:55:19.129'),
	(99, 'HW', 93, 'HW|s:8c6e2e6|n:hw-prc-008.corp.example.local|ip:10.130.141.237', 34, 'Non Critical', 'INFRA', 'Rizky Maulana', '8C6E2E6', NULL, 'Physic', 'Dell Inc.', 'PowerEdge R750', 'DC North', NULL, '2028-10-31', '2028-10-31', 2028, 4, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 10, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.134', '2026-12-02 02:55:19.134'),
	(100, 'HW', 94, 'HW|s:8ceb8fe|n:|ip:10.130.142.244', 41, 'Moderate', 'DATA', 'Putri Ayu Lestari', '8CEB8FE', NULL, 'Physic', 'Huawei', 'FusionServer Pro CH121 V5', 'DC South', NULL, '2028-09-30', '2028-09-30', 2028, 3, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 11, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.139', '2026-12-02 02:55:19.139'),
	(101, 'HW', 95, 'HW|s:cz81d4c|n:hw-rgr-010.corp.example.local|ip:10.130.143.101', 41, NULL, 'DATA', 'Putri Ayu Lestari', 'CZ81D4C', NULL, 'Physic', 'Huawei', 'FusionServer Pro CH121 V5', 'DC North', NULL, '2028-09-30', '2028-09-30', 2028, 3, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 12, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.144', '2026-12-02 02:55:19.144'),
	(102, 'OS', 96, 'OS|n:ptrsapp07.corp.example.local|ip:10.110.240.17', 42, 'Critical', 'APPS', 'Indra Wijaya', '4a1c9e2b-7d35-4f0a-9b6e-2f8d1c3e5a70', 'Production', 'Virtual', 'VMware, Inc.', 'VMware Virtual Platform', 'DC North', 'Konven', '2023-10-10', '2023-10-10', 2023, 4, '1. Sudah EOES', 'EOES', 'EOES', 'SEED', 'OS-Isi Disini (dummy)', 9001, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.152', '2026-12-02 02:55:19.152'),
	(103, 'DB', 97, 'DB|n:pcdhdb31.corp.example.local|ip:10.120.241.31|db:microsoft sql 2014', 23, 'Moderate', 'DATA', 'Nadia Rahmawati', NULL, NULL, NULL, NULL, NULL, 'DC South', NULL, '2024-07-09', '2024-07-09', 2024, 3, '1. Sudah EOES', 'EOES', 'EOES', 'SEED', 'DB-Isi Disini (dummy)', 9002, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.159', '2026-12-02 02:55:19.159'),
	(104, 'HW', 98, 'HW|s:cz2dl9g9a1|n:hw-bkp-901.corp.example.local|ip:10.130.242.9', 31, 'Critical', 'INFRA', 'Lukman Hakim', 'CZ2DL9G9A1', NULL, 'Physic', 'HPE', 'ProLiant DL380 Gen9', 'DC North', NULL, '2025-07-31', '2025-07-31', 2025, 3, '1. Sudah EOES', 'EOES', 'EOES', 'SEED', 'HW-Isi Disini (dummy)', 9003, NULL, NULL, NULL, NULL, '2026-12-02 02:55:19.167', '2026-12-02 02:55:19.167');


--
-- Data for Name: database_details; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.database_details VALUES
	(82, 'Oracle 21c', 'Oracle', '21c'),
	(83, 'PostgreSQL 15.10', 'PostgreSQL', '15.10'),
	(84, 'PostgreSQL 15.10', 'PostgreSQL', '15.10'),
	(85, 'IBM Db2 11.5', 'IBM Db2', '11.5'),
	(86, 'PostgreSQL 15.10', 'PostgreSQL', '15.10'),
	(87, 'PostgreSQL 16.6', 'PostgreSQL', '16.6'),
	(88, 'Microsoft SQL 2017', 'Microsoft SQL Server', '2017'),
	(89, 'IBM Db2 11.5', 'IBM Db2', '11.5'),
	(90, 'MongoDB 7.0', 'MongoDB', '7.0'),
	(103, 'Microsoft SQL 2014', 'Microsoft SQL Server', '2014');


--
-- Data for Name: eos_actions; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.eos_actions VALUES
	(71, 65, true, 'EOS follow-up', 'MANAGE', 'Manage', '2027-01-13', '2027-01-13', 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, 'ESU sudah dibeli sampai akhir tahun berjalan', 'In Progress Completion', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 02:55:18.942', '2026-12-02 02:55:18.942', NULL),
	(74, 68, true, 'EOS follow-up', 'UNDECIDED', NULL, NULL, NULL, 'UNMAPPED', 'SEED', '#N/A', 0, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait', NULL, 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:18.96', '2026-12-02 02:55:18.96', NULL),
	(75, 69, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2026-08-28', '2026-08-28', 'COMPLETED', 'SEED', '2. Done', 100, NULL, NULL, 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL, 'Laporan Awal tahun 2026', '2026-12-02 02:55:18.966', NULL, NULL, '2026-12-02 02:55:18.967', '2026-12-02 02:55:18.967', NULL),
	(63, 57, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2027-02-26', '2027-02-26', 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, NULL, 'In Progress Completion', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 02:55:18.887', '2026-12-02 02:55:18.887', NULL),
	(64, 58, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2028-07-21', '2028-07-21', 'COMPLETED', 'SEED', '2. Done', 100, NULL, NULL, 'Migrasi ke platform baru bersamaan dengan refresh hardware', 'Project Dependency', 'Laporan Jun 2026', '2026-12-02 02:55:18.894', NULL, NULL, '2026-12-02 02:55:18.895', '2026-12-02 02:55:18.895', NULL),
	(65, 59, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-04-12', '2027-04-12', 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, NULL, 'Project Dependency', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:18.902', '2026-12-02 02:55:18.902', NULL),
	(77, 71, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2028-08-12', '2028-08-12', 'UNMAPPED', 'SEED', '#N/A', 0, NULL, NULL, 'Sudah masuk inisiatif project tahun 2026 dan akan create server baru', 'Project Dependency', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 02:55:18.98', '2026-12-02 02:55:18.98', NULL),
	(79, 73, true, 'EOS follow-up', 'MANAGE', 'Manage', '2027-02-02', '2027-02-02', 'ON_HOLD', 'SEED', '4. On Hold', 0, NULL, NULL, 'Akan dilakukan perpanjangan kontrak ATS', 'In Progress Completion', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 02:55:18.993', '2026-12-02 02:55:18.993', NULL),
	(82, 76, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2028-01-29', '2028-01-29', 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, 'Dalam proses pengadaan lisensi versi terbaru', 'In Progress Completion', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.01', '2026-12-02 02:55:19.01', NULL),
	(83, 77, true, 'EOS follow-up', 'UNDECIDED', NULL, NULL, NULL, 'UNMAPPED', 'SEED', '#N/A', 0, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait', 'No Action Plan', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.016', '2026-12-02 02:55:19.016', NULL),
	(84, 78, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2028-03-01', '2028-03-01', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 0, NULL, NULL, 'Menunggu kesiapan aplikasi untuk versi terbaru', 'In Progress Completion', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.022', '2026-12-02 02:55:19.022', NULL),
	(85, 79, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-06-30', '2027-06-30', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Dalam proses pengadaan lisensi versi terbaru', 'Budget Approval', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.028', '2026-12-02 02:55:19.028', NULL),
	(86, 80, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-11-22', '2027-11-22', 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, 'Akan dilakukan upgrade cluster pada awal Januari 2027', 'Project Dependency', 'Laporan Akhir tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.033', '2026-12-02 02:55:19.033', NULL),
	(87, 81, true, 'EOS follow-up', 'UNDECIDED', NULL, NULL, NULL, 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait', NULL, 'Laporan Akhir tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.039', '2026-12-02 02:55:19.039', NULL),
	(88, 82, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-08-05', '2027-08-05', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 0, NULL, NULL, 'Migrasi ke platform baru bersamaan dengan refresh hardware', 'In Progress Completion', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.044', '2026-12-02 02:55:19.044', NULL),
	(89, 83, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-07-25', '2027-07-25', 'COMPLETED', 'SEED', '2. Done', 100, NULL, NULL, 'Migrasi ke platform baru bersamaan dengan refresh hardware', 'In Progress Completion', 'Laporan Awal tahun 2026', '2026-12-02 02:55:19.049', NULL, NULL, '2026-12-02 02:55:19.05', '2026-12-02 02:55:19.05', NULL),
	(90, 84, true, 'EOS follow-up', 'MANAGE', 'Manage', '2027-07-14', '2027-07-14', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Akan dilakukan perpanjangan kontrak ATS', 'In Progress Completion', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.056', '2026-12-02 02:55:19.056', NULL),
	(91, 85, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2026-12-24', '2026-12-24', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Upgrade in-place dijadwalkan pada window maintenance Q1', NULL, 'Laporan Akhir tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.061', '2026-12-02 02:55:19.061', NULL),
	(92, 86, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2027-07-15', '2027-07-15', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 0, NULL, NULL, 'Dependensi dengan project migrasi core system', 'Vendor Dependency', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.066', '2026-12-02 02:55:19.066', NULL),
	(93, 87, true, 'EOS follow-up', 'MANAGE', 'Manage', '2028-07-08', '2028-07-08', 'COMPLETED', 'SEED', '2. Done', 100, NULL, NULL, 'Sedang menyusun dokumen eksepsi untuk persetujuan Direksi', NULL, 'Laporan Awal tahun 2026', '2026-12-02 02:55:19.07', NULL, NULL, '2026-12-02 02:55:19.071', '2026-12-02 02:55:19.071', NULL),
	(94, 88, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-10-01', '2027-10-01', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Sudah masuk inisiatif project tahun 2026 dan akan create server baru', 'In Progress Completion', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.076', '2026-12-02 02:55:19.076', NULL),
	(95, 89, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-04-04', '2027-04-04', 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, 'Upgrade in-place dijadwalkan pada window maintenance Q1', 'Project Dependency', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.081', '2026-12-02 02:55:19.081', NULL),
	(96, 90, true, 'EOS follow-up', 'UNDECIDED', NULL, NULL, NULL, 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait', NULL, 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.085', '2026-12-02 02:55:19.085', NULL),
	(97, 91, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2026-12-23', '2026-12-23', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Dependensi dengan project migrasi core system', 'In Progress Completion', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.091', '2026-12-02 02:55:19.091', NULL),
	(98, 92, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2027-06-14', '2027-06-14', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Dependensi dengan project migrasi core system', 'In Progress Completion', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.097', '2026-12-02 02:55:19.097', NULL),
	(66, 60, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2026-12-31', '2026-12-31', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 30, NULL, NULL, 'Dalam proses pengadaan lisensi versi terbaru', 'Budget Approval', 'Laporan Jun 2026', NULL, NULL, 2, '2026-12-02 02:55:18.908', '2026-12-02 02:55:19.345', NULL),
	(67, 61, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-07-07', '2027-07-07', 'IN_PROGRESS', 'SEED', '1. In Progress', 47, NULL, NULL, 'Akan dilakukan upgrade cluster pada awal Januari 2027', 'Vendor Dependency', 'Laporan Awal tahun 2026', NULL, NULL, 2, '2026-12-02 02:55:18.915', '2026-12-02 02:55:19.347', NULL),
	(68, 62, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2026-09-26', '2026-09-26', 'IN_PROGRESS', 'SEED', '1. In Progress', 30, NULL, NULL, 'Menunggu kesiapan aplikasi untuk versi terbaru', 'In Progress Completion', 'Laporan Jun 2026', NULL, NULL, 2, '2026-12-02 02:55:18.922', '2026-12-02 02:55:19.35', NULL),
	(69, 63, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2026-12-03', '2026-12-03', 'IN_PROGRESS', 'SEED', '1. In Progress', 45, NULL, NULL, 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL, 'Laporan Akhir tahun 2026', NULL, NULL, 2, '2026-12-02 02:55:18.928', '2026-12-02 02:55:19.353', NULL),
	(70, 64, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2027-08-05', '2027-08-05', 'IN_PROGRESS', 'SEED', '1. In Progress', 32, NULL, NULL, 'Aplikasi akan dimatikan setelah migrasi data selesai', 'In Progress Completion', 'Laporan Jun 2026', NULL, NULL, 2, '2026-12-02 02:55:18.935', '2026-12-02 02:55:19.356', NULL),
	(72, 66, true, 'EOS follow-up', 'UNDECIDED', NULL, NULL, NULL, 'IN_PROGRESS', 'SEED', '1. In Progress', 67, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait', 'No Action Plan', 'Laporan Awal tahun 2026', NULL, NULL, 2, '2026-12-02 02:55:18.948', '2026-12-02 02:55:19.358', NULL),
	(73, 67, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2028-08-14', '2028-08-14', 'IN_PROGRESS', 'SEED', '1. In Progress', 68, NULL, NULL, NULL, 'Project Dependency', 'Laporan Jun 2026', NULL, NULL, 2, '2026-12-02 02:55:18.954', '2026-12-02 02:55:19.361', NULL),
	(76, 70, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-01-22', '2027-01-22', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 44, NULL, NULL, 'Dalam proses pengadaan lisensi versi terbaru', 'Project Dependency', 'Laporan Akhir tahun 2026', NULL, NULL, 2, '2026-12-02 02:55:18.973', '2026-12-02 02:55:19.363', NULL),
	(78, 72, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', NULL, NULL, 'IN_PROGRESS', 'SEED', '1. In Progress', 80, NULL, NULL, 'Menunggu kesiapan aplikasi untuk versi terbaru', 'In Progress Completion', 'Laporan Awal tahun 2026', NULL, NULL, 2, '2026-12-02 02:55:18.986', '2026-12-02 02:55:19.365', NULL),
	(80, 74, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2026-09-16', '2026-09-16', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 70, NULL, NULL, 'Dalam proses pengadaan lisensi versi terbaru', 'In Progress Completion', 'Laporan Awal tahun 2026', NULL, NULL, 2, '2026-12-02 02:55:18.999', '2026-12-02 02:55:19.367', NULL),
	(81, 75, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', NULL, NULL, 'IN_PROGRESS', 'SEED', '1. In Progress', 54, NULL, NULL, 'Akan dilakukan upgrade cluster pada awal Januari 2027', 'Project Dependency', 'Laporan Awal tahun 2026', NULL, NULL, 2, '2026-12-02 02:55:19.004', '2026-12-02 02:55:19.369', NULL),
	(99, 93, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2027-06-13', '2027-06-13', 'COMPLETED', 'SEED', '2. Done', 100, NULL, NULL, 'Replace dengan perangkat baru, menunggu takeout CMDB', 'In Progress Completion', 'Laporan Awal tahun 2026', '2026-12-02 02:55:19.101', NULL, NULL, '2026-12-02 02:55:19.102', '2026-12-02 02:55:19.102', NULL),
	(100, 94, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-05-23', '2027-05-23', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL, 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.107', '2026-12-02 02:55:19.107', NULL),
	(101, 95, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2027-03-19', '2027-03-19', 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, 'Aplikasi akan dimatikan setelah migrasi data selesai', 'In Progress Completion', 'Laporan Akhir tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.112', '2026-12-02 02:55:19.112', NULL),
	(102, 96, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2027-03-15', '2027-03-15', 'PENDING', 'SEED', '3. Pending', 0, NULL, NULL, 'Aplikasi akan dimatikan setelah migrasi data selesai', NULL, 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.12', '2026-12-02 02:55:19.12', NULL),
	(103, 97, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-09-24', '2027-09-24', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 0, NULL, NULL, 'Upgrade in-place dijadwalkan pada window maintenance Q1', 'In Progress Completion', 'Laporan Akhir tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.125', '2026-12-02 02:55:19.125', NULL),
	(104, 98, true, 'EOS follow-up', 'TERMINATE', 'Terminate', NULL, NULL, 'COMPLETED', 'SEED', '2. Done', 100, NULL, NULL, 'Aplikasi akan dimatikan setelah migrasi data selesai', 'Project Dependency', 'Laporan Awal tahun 2026', '2026-12-02 02:55:19.129', NULL, NULL, '2026-12-02 02:55:19.13', '2026-12-02 02:55:19.13', NULL),
	(105, 99, true, 'EOS follow-up', 'MANAGE', 'Manage', '2028-05-13', '2028-05-13', 'UNMAPPED', 'SEED', 'Waiting Vendor', 0, NULL, NULL, 'Mempertimbangkan opsi extended support dari vendor', 'Project Dependency', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.135', '2026-12-02 02:55:19.135', NULL),
	(106, 100, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2028-04-28', '2028-04-28', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 0, NULL, NULL, 'Replace dengan perangkat baru, menunggu takeout CMDB', 'In Progress Completion', 'Laporan Akhir tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.14', '2026-12-02 02:55:19.14', NULL),
	(107, 101, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2028-07-22', '2028-07-22', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Server sudah tidak digunakan, menunggu proses decommission', 'In Progress Completion', 'Laporan Akhir tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.145', '2026-12-02 02:55:19.145', NULL),
	(108, 102, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2026-10-18', '2026-10-18', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Migrasi ke server baru tertunda, menunggu kesiapan vendor aplikasi', 'Vendor Dependency', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.154', '2026-12-02 02:55:19.154', NULL),
	(109, 103, true, 'EOS follow-up', 'MANAGE', 'Manage', '2027-01-31', '2027-01-31', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'ESU sudah dibeli sampai akhir tahun berjalan', 'Budget Approval', 'Laporan Akhir tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.161', '2026-12-02 02:55:19.161', NULL),
	(110, 104, true, 'EOS follow-up', 'UNDECIDED', NULL, NULL, NULL, 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, 'Belum ada action plan dari SME', 'No Action Plan', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 02:55:19.168', '2026-12-02 02:55:19.168', NULL),
	(62, 56, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2028-01-18', '2028-01-18', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 49, NULL, NULL, 'Server sudah tidak digunakan, menunggu proses decommission', 'In Progress Completion', 'Laporan Akhir tahun 2026', NULL, NULL, 2, '2026-12-02 02:55:18.879', '2026-12-02 02:55:19.339', NULL);


--
-- Data for Name: eos_action_history; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.eos_action_history VALUES
	(104, 62, '183447bb-bab7-4599-a007-6e6205728d5a', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.88'),
	(105, 63, '5536fcda-72b2-4fef-b150-dfe99399196a', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.888'),
	(106, 64, '2be15919-7141-4f5e-b84d-64670495bdc6', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.896'),
	(107, 65, '9ac2480b-58bb-4537-a3fb-99ecb100057e', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.902'),
	(108, 66, '1e096d54-d316-4122-8e12-ff8ea4590504', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.909'),
	(109, 67, 'f484a8f1-ebfd-4609-987e-5f0e43ca0ad4', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.916'),
	(110, 68, 'f19a983f-964b-4cdb-824a-52c76ce9940b', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.922'),
	(111, 69, 'cd3b6b64-07b9-4063-ada4-75d265388820', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.929'),
	(112, 70, 'e75f4f63-5c2a-4b7f-a5c2-142eb9afe98d', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.935'),
	(113, 71, '063c7797-dbc0-462e-84b8-558eafc1c75b', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.942'),
	(114, 72, '09e126c4-1932-48a4-bafe-a2b580e459d4', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.949'),
	(115, 73, '8cc52843-d283-47ac-8ba2-1f212875c5eb', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.955'),
	(116, 74, '7630cf00-65bd-4bec-b039-b369cceec3f5', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.961'),
	(117, 75, '37c4f70d-b63b-4f7d-8a8a-ee2c6e6d4714', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.968'),
	(118, 76, '17e98ffa-9003-4e55-9643-d971b3091c20', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.974'),
	(119, 77, '0dbe9e56-5846-4573-bbaf-39d1c3b9488a', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.981'),
	(120, 78, 'ecd38070-afdb-46fc-98b0-5a58b19869b8', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.987'),
	(121, 79, 'abee168c-2521-4a17-b4b0-c4713ab20e6d', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.994'),
	(122, 80, 'c825c355-a79f-41c4-9404-7f41b230c007', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:18.999'),
	(123, 81, '8d5ff90d-ccc2-4ad6-8e04-bcedd684a3ab', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.005'),
	(124, 82, 'c3df2585-a12e-4e17-8269-0efd35768ae6', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.011'),
	(125, 83, '8af717c5-064b-4518-af80-8deb92a0ad07', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.017'),
	(126, 84, 'e819a0a8-b0c4-416c-b06a-a676a6aca6f4', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.023'),
	(127, 85, 'db9f675f-796d-4683-b117-bad8d31cd7d1', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.029'),
	(128, 86, '1202c46e-9e53-4007-ae5c-1e62bfd37d64', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.034'),
	(129, 87, '375b0c15-598d-4b00-a4e5-10001ed8b3fb', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.039'),
	(130, 88, '7b16693e-17f3-4067-bd88-71b536c03577', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.045'),
	(131, 89, 'a2355f89-b170-48a4-90d2-5c3e768f2891', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.051'),
	(132, 90, 'da7ecd07-7193-4fda-b2f6-51beaf1b4363', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.056'),
	(133, 91, '802db4a1-26ff-45d6-9441-67bf78b390d3', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.061'),
	(134, 92, 'd3dc107c-9738-4b9f-8dbb-281c0a5b62bf', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.067'),
	(135, 93, 'b7b0cb5c-2223-483b-b0b2-1c3e433d52c4', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.072'),
	(136, 94, '9412519d-8e15-4295-bf67-2b227b5383ff', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.076'),
	(137, 95, '27e8318f-87e3-4d93-84a4-13567909dce0', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.082'),
	(138, 96, '31fe1d8f-d4c4-4158-94cc-f443f070cce0', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.086'),
	(139, 97, 'a58f754a-8fbd-4f66-b7b2-90f864360da5', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.092'),
	(140, 98, '34cc26be-5a18-4b64-add3-0c8425bc82d1', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.098'),
	(141, 99, 'cfb27c22-53f0-41a8-a60c-02d7cb155c9c', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.103'),
	(142, 100, '1354f5cf-a4db-44c7-a5d9-d3e6fdf30742', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.108'),
	(143, 101, '64af270e-2b54-4351-947c-f2c936e77a2b', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.113'),
	(144, 102, '247dabed-ff72-4111-8fa7-d7d229f12ecf', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.121'),
	(145, 103, '19d929d2-39a2-4995-99a8-5e01f7001e37', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.126'),
	(146, 104, '6b6b9d9e-c6b4-4924-8c03-f2c38224213d', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.131'),
	(147, 105, '51092b19-60d7-4732-bdee-7dabd6277e85', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.135'),
	(148, 106, '02844335-8b29-49e0-ace9-77c8cca2b393', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.141'),
	(149, 107, '533d76ef-6022-432e-ac19-5e0c86eaa36e', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.146'),
	(150, 108, '9ba14f73-3f85-44c4-bdc5-70f4e11182dc', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.155'),
	(151, 109, '94cd5fb9-7d18-4bd1-9d0a-b417774a8da8', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.161'),
	(152, 110, 'ba6db7d4-7d09-49ad-988a-b314823c775a', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 02:55:19.169'),
	(153, 62, 'e634b6d1-f036-455c-80e5-a3ff8ff48c9d', 'UPDATED', 'progressPercent', '0', '42', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 02:55:19.341'),
	(154, 66, '264e3da3-973e-4c51-8c5f-ac97304ae5a5', 'UPDATED', 'progressPercent', '0', '68', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 02:55:19.346'),
	(155, 67, '8c58b102-c607-4a11-9f46-94a21e3ec256', 'UPDATED', 'progressPercent', '0', '31', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 02:55:19.348'),
	(156, 68, 'dfebacf6-cbd8-45e1-a317-4f93d7b70796', 'UPDATED', 'progressPercent', '0', '45', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 02:55:19.351'),
	(157, 69, '9feee829-81ce-4fc6-8329-60af2794c8c4', 'UPDATED', 'progressPercent', '0', '53', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 02:55:19.354'),
	(158, 70, '2a0a9afd-2d6e-4783-9bfd-6d65ecf3f08b', 'UPDATED', 'progressPercent', '0', '59', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 02:55:19.357'),
	(159, 72, '4d192aaa-f78f-47ef-a06a-39b739c3172f', 'UPDATED', 'progressPercent', '0', '77', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 02:55:19.36'),
	(160, 73, '5a940223-b75d-4b44-8472-790b9a634347', 'UPDATED', 'progressPercent', '0', '76', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 02:55:19.362'),
	(161, 76, '1cbf288f-00bb-4567-b486-c595032259dc', 'UPDATED', 'progressPercent', '0', '43', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 02:55:19.364'),
	(162, 78, '95f43d63-a2ac-4100-9866-fe4f6e2214ac', 'UPDATED', 'progressPercent', '0', '52', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 02:55:19.366'),
	(163, 80, 'fb2e3e45-166c-4694-a7a3-b93af1dea30b', 'UPDATED', 'progressPercent', '0', '62', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 02:55:19.368'),
	(164, 81, '3a3462c3-b0fc-459c-b912-0dba43d70f85', 'UPDATED', 'progressPercent', '0', '26', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 02:55:19.37');


--
-- Data for Name: eos_recommendations; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.eos_recommendations VALUES
	(56, 'MEDIUM', 25, 'LONG_TERM', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2027-06-30', '2028-01-18', 576, false, true, 'EOS in 576 days — inside the 24-month long-term window (+10)
Criticality "Moderate" (+10)
System environment "Production" (+5)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(57, 'HIGH', 60, 'IMMEDIATE', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2026-05-31', '2027-02-26', 180, false, true, 'EOS in 180 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Moderate" (+10)
System environment "Production" (+5)
Start overdue: recommended start date 31 May 2026, work not started (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(58, 'LOW', 0, 'LONG_TERM', 'UPGRADE', 'Verify completion evidence and confirm the asset is now supported, replaced or decommissioned.', '2027-06-30', NULL, 576, false, true, 'Mitigation recorded as completed (source status "2. Done"); no further priority applied.', 1, '2026-12-02 02:55:19.434'),
	(59, 'HIGH', 60, 'IMMEDIATE', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-04-30', '2027-03-31', 149, false, true, 'EOS in 149 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Moderate" (+10)
System environment "Production" (+5)
Start overdue: recommended start date 30 Apr 2026, work not started (+10)
Escalation trigger: "Project Dependency"', 1, '2026-12-02 02:55:19.434'),
	(60, 'HIGH', 50, 'IMMEDIATE', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-01-12', '2026-12-13', 41, false, true, 'EOS in 41 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Moderate" (+10)
System environment "Production" (+5)
Escalation trigger: "Budget Approval"', 1, '2026-12-02 02:55:19.434'),
	(61, 'HIGH', 45, 'MEDIUM_TERM', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-08-30', '2027-07-07', 363, false, true, 'EOS in 363 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
System environment "Production" (+5)
Escalation trigger: "Vendor Dependency"', 1, '2026-12-02 02:55:19.434'),
	(62, 'CRITICAL', 75, 'IMMEDIATE', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2025-10-12', '2026-09-26', 41, true, true, 'EOS in 41 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Critical" (+20)
System environment "Production" (+5)
Timeline 26 Sep 2026 overdue by 67 days (+15)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(63, 'HIGH', 60, 'IMMEDIATE', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-02-28', '2026-12-03', 180, false, true, 'EOS in 180 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Critical" (+20)
System environment "Production" (+5)', 1, '2026-12-02 02:55:19.434'),
	(64, 'CRITICAL', 70, 'IMMEDIATE', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2026-02-28', '2027-05-01', 180, false, true, 'EOS in 180 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Critical" (+20)
System environment "Production" (+5)
Timeline 5 Aug 2027 is after the EOS date (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(65, 'HIGH', 65, 'IMMEDIATE', 'MANAGE', 'Confirm the vendor extended-support / ESU option or an approved exception: eligibility, cost, coverage and validity period.', '2025-10-14', '2026-12-15', 43, false, true, 'EOS in 43 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Critical" (+20)
Start overdue: recommended start date 14 Oct 2025, work not started (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(66, 'MEDIUM', 35, 'MEDIUM_TERM', 'UNDECIDED', 'No mitigation decision recorded. Agree with the SME whether to upgrade, extend/manage or terminate.', '2026-11-30', '2027-10-31', 363, false, false, 'EOS in 363 days — inside the 12-month medium-term window (+20)
Criticality "Non Critical"
No mitigation decision (Tindak Lanjut) recorded (+15)
Escalation trigger: "No Action Plan"', 1, '2026-12-02 02:55:19.434'),
	(67, 'MEDIUM', 35, 'LONG_TERM', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2027-06-30', '2028-05-31', 576, false, true, 'EOS in 576 days — inside the 24-month long-term window (+10)
Criticality "Moderate" (+10)
System environment "Production" (+5)
Timeline 14 Aug 2028 is after the EOS date (+10)
Escalation trigger: "Project Dependency"', 1, '2026-12-02 02:55:19.434'),
	(68, 'LOW', 20, 'LONG_TERM', 'UNDECIDED', 'No mitigation decision recorded. Agree with the SME whether to upgrade, extend/manage or terminate.', '2027-06-30', '2028-05-31', 576, false, false, 'EOS in 576 days — inside the 24-month long-term window (+10)
Criticality "Non Critical"
No mitigation decision (Tindak Lanjut) recorded (+5)
Status "#N/A" is not mapped to a standard status (+5)', 1, '2026-12-02 02:55:19.434'),
	(69, 'LOW', 0, 'IMMEDIATE', 'UPGRADE', 'Verify completion evidence and confirm the asset is now supported, replaced or decommissioned.', '2025-12-31', NULL, 29, false, true, 'Mitigation recorded as completed (source status "2. Done"); no further priority applied.', 1, '2026-12-02 02:55:19.434'),
	(70, 'HIGH', 50, 'IMMEDIATE', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-01-12', '2026-12-13', 41, false, true, 'EOS in 41 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Non Critical"
System environment "Production" (+5)
Timeline 22 Jan 2027 is after the EOS date (+10)
Escalation trigger: "Project Dependency"', 1, '2026-12-02 02:55:19.434'),
	(71, 'HIGH', 45, 'LONG_TERM', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2027-03-30', '2028-05-31', 576, false, true, 'EOS in 576 days — inside the 24-month long-term window (+10)
Criticality "Critical" (+20)
Timeline 12 Aug 2028 is after the EOS date (+10)
Status "#N/A" is not mapped to a standard status (+5)
Escalation trigger: "Project Dependency"', 1, '2026-12-02 02:55:19.434'),
	(72, 'HIGH', 50, 'MEDIUM_TERM', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-07-11', '2027-09-11', 313, false, false, 'EOS in 313 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
System environment "Production" (+5)
No Timeline recorded (+5)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(73, 'MEDIUM', 40, 'IMMEDIATE', 'MANAGE', 'Confirm the vendor extended-support / ESU option or an approved exception: eligibility, cost, coverage and validity period.', '2026-04-30', '2027-02-02', 149, false, true, 'EOS in 149 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Non Critical"
System environment "Production" (+5)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(74, 'CRITICAL', 75, 'IMMEDIATE', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2025-10-14', '2026-09-16', 43, true, true, 'EOS in 43 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Critical" (+20)
System environment "Production" (+5)
Timeline 16 Sep 2026 overdue by 77 days (+15)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(75, 'HIGH', 45, 'IMMEDIATE', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-01-12', '2026-12-13', 41, false, false, 'EOS in 41 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Non Critical"
System environment "Production" (+5)
No Timeline recorded (+5)
Escalation trigger: "Project Dependency"', 1, '2026-12-02 02:55:19.434'),
	(76, 'MEDIUM', 30, 'LONG_TERM', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2027-03-30', '2028-01-29', 576, false, true, 'EOS in 576 days — inside the 24-month long-term window (+10)
Criticality "Critical" (+20)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(77, 'CRITICAL', 70, 'MEDIUM_TERM', 'UNDECIDED', 'No mitigation decision recorded. Agree with the SME whether to upgrade, extend/manage or terminate.', '2026-07-11', '2027-09-11', 313, false, false, 'EOS in 313 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
No mitigation decision (Tindak Lanjut) recorded (+15)
Start overdue: recommended start date 11 Jul 2026, work not started (+10)
Status "#N/A" is not mapped to a standard status (+5)
Escalation trigger: "No Action Plan"', 1, '2026-12-02 02:55:19.434'),
	(78, 'MEDIUM', 25, 'LONG_TERM', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2027-06-10', '2028-03-01', 556, false, true, 'EOS in 556 days — inside the 24-month long-term window (+10)
Criticality "Moderate" (+10)
System environment "Production" (+5)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(79, 'CRITICAL', 70, 'IMMEDIATE', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-01-30', '2027-03-31', 149, false, true, 'EOS in 149 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Critical" (+20)
System environment "Production" (+5)
Timeline 30 Jun 2027 is after the EOS date (+10)
Escalation trigger: "Budget Approval"', 1, '2026-12-02 02:55:19.434'),
	(80, 'HIGH', 60, 'MEDIUM_TERM', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-07-11', '2027-09-11', 313, false, true, 'EOS in 313 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
Timeline 22 Nov 2027 is after the EOS date (+10)
Start overdue: recommended start date 11 Jul 2026, work not started (+10)
Escalation trigger: "Project Dependency"', 1, '2026-12-02 02:55:19.434'),
	(81, 'MEDIUM', 30, 'LONG_TERM', 'UNDECIDED', 'No mitigation decision recorded. Agree with the SME whether to upgrade, extend/manage or terminate.', '2026-12-31', '2027-12-01', 394, false, false, 'EOS in 394 days — inside the 24-month long-term window (+10)
Criticality "Moderate" (+10)
System environment "Production" (+5)
No mitigation decision (Tindak Lanjut) recorded (+5)', 1, '2026-12-02 02:55:19.434'),
	(82, 'HIGH', 50, 'MEDIUM_TERM', 'UPGRADE', 'Plan the database version upgrade, including application compatibility, data migration and rollback testing.', '2026-04-30', '2027-07-01', 241, false, true, 'EOS in 241 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
Timeline 5 Aug 2027 is after the EOS date (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(83, 'LOW', 0, 'MEDIUM_TERM', 'UPGRADE', 'Verify completion evidence and confirm the asset is now supported, replaced or decommissioned.', '2026-08-11', NULL, 344, false, true, 'Mitigation recorded as completed (source status "2. Done"); no further priority applied.', 1, '2026-12-02 02:55:19.434'),
	(84, 'MEDIUM', 30, 'MEDIUM_TERM', 'MANAGE', 'Confirm the vendor extended-support / ESU option or an approved exception: eligibility, cost, coverage and validity period.', '2026-11-11', '2027-07-14', 344, false, true, 'EOS in 344 days — inside the 12-month medium-term window (+20)
Criticality "Moderate" (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(85, 'MEDIUM', 35, 'IMMEDIATE', 'UPGRADE', 'Plan the database version upgrade, including application compatibility, data migration and rollback testing.', '2026-04-30', '2026-12-24', 149, false, true, 'EOS in 149 days — inside the 6-month immediate window for Database (+35)
Criticality "Non Critical"', 1, '2026-12-02 02:55:19.434'),
	(86, 'MEDIUM', 40, 'MEDIUM_TERM', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2026-08-11', '2027-07-15', 344, false, true, 'EOS in 344 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
Escalation trigger: "Vendor Dependency"', 1, '2026-12-02 02:55:19.434'),
	(87, 'LOW', 0, 'LONG_TERM', 'MANAGE', 'Verify completion evidence and confirm the asset is now supported, replaced or decommissioned.', '2027-08-09', NULL, 708, false, true, 'Mitigation recorded as completed (source status "2. Done"); no further priority applied.', 1, '2026-12-02 02:55:19.434'),
	(88, 'MEDIUM', 30, 'MEDIUM_TERM', 'UPGRADE', 'Plan the database version upgrade, including application compatibility, data migration and rollback testing.', '2026-10-12', '2027-09-12', 314, false, true, 'EOS in 314 days — inside the 12-month medium-term window (+20)
Criticality "Moderate" (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(89, 'HIGH', 55, 'IMMEDIATE', 'UPGRADE', 'Plan the database version upgrade, including application compatibility, data migration and rollback testing.', '2026-04-30', '2027-03-31', 149, false, true, 'EOS in 149 days — inside the 6-month immediate window for Database (+35)
Criticality "Moderate" (+10)
Start overdue: recommended start date 30 Apr 2026, work not started (+10)
Escalation trigger: "Project Dependency"', 1, '2026-12-02 02:55:19.434'),
	(90, 'HIGH', 65, 'MEDIUM_TERM', 'UNDECIDED', 'No mitigation decision recorded. Agree with the SME whether to upgrade, extend/manage or terminate.', '2026-05-31', '2027-08-01', 272, false, false, 'EOS in 272 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
No mitigation decision (Tindak Lanjut) recorded (+15)
Start overdue: recommended start date 31 May 2026, work not started (+10)', 1, '2026-12-02 02:55:19.434'),
	(91, 'MEDIUM', 40, 'MEDIUM_TERM', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2026-03-30', '2026-12-23', 210, false, true, 'EOS in 210 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(92, 'MEDIUM', 40, 'MEDIUM_TERM', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2026-03-30', '2027-05-31', 210, false, true, 'EOS in 210 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(93, 'LOW', 0, 'MEDIUM_TERM', 'TERMINATE', 'Verify completion evidence and confirm the asset is now supported, replaced or decommissioned.', '2026-08-31', NULL, 272, false, true, 'Mitigation recorded as completed (source status "2. Done"); no further priority applied.', 1, '2026-12-02 02:55:19.434'),
	(94, 'HIGH', 65, 'IMMEDIATE', 'UPGRADE', 'Plan the hardware refresh or replacement (procurement, capacity, workload migration) to finish before EOS.', '2025-12-13', '2027-02-11', 101, false, true, 'EOS in 101 days — inside the 6-month immediate window for Hardware (+35)
Criticality "Critical" (+20)
Timeline 23 May 2027 is after the EOS date (+10)', 1, '2026-12-02 02:55:19.434'),
	(95, 'HIGH', 60, 'IMMEDIATE', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2026-03-04', '2027-02-02', 92, false, true, 'EOS in 92 days — inside the 6-month immediate window for Hardware (+35)
Criticality not recorded (+5)
Timeline 19 Mar 2027 is after the EOS date (+10)
Start overdue: recommended start date 4 Mar 2026, work not started (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(96, 'HIGH', 50, 'IMMEDIATE', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2026-01-31', '2027-01-01', 60, false, true, 'EOS in 60 days — inside the 6-month immediate window for Hardware (+35)
Criticality not recorded (+5)
Timeline 15 Mar 2027 is after the EOS date (+10)', 1, '2026-12-02 02:55:19.434'),
	(97, 'LOW', 20, 'LONG_TERM', 'UPGRADE', 'Plan the hardware refresh or replacement (procurement, capacity, workload migration) to finish before EOS.', '2027-01-31', '2027-09-24', 425, false, true, 'EOS in 425 days — inside the 24-month long-term window (+10)
Criticality "Moderate" (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(98, 'LOW', 0, 'IMMEDIATE', 'TERMINATE', 'Verify completion evidence and confirm the asset is now supported, replaced or decommissioned.', '2026-03-13', NULL, 101, false, false, 'Mitigation recorded as completed (source status "2. Done"); no further priority applied.', 1, '2026-12-02 02:55:19.434'),
	(99, 'LOW', 15, 'LONG_TERM', 'MANAGE', 'Confirm the vendor extended-support / ESU option or an approved exception: eligibility, cost, coverage and validity period.', '2027-10-31', '2028-05-13', 699, false, true, 'EOS in 699 days — inside the 24-month long-term window (+10)
Criticality "Non Critical"
Status "Waiting Vendor" is not mapped to a standard status (+5)
Escalation trigger: "Project Dependency"', 1, '2026-12-02 02:55:19.434'),
	(100, 'LOW', 20, 'LONG_TERM', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2027-09-30', '2028-04-28', 668, false, true, 'EOS in 668 days — inside the 24-month long-term window (+10)
Criticality "Moderate" (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(101, 'LOW', 15, 'LONG_TERM', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2027-09-30', '2028-07-22', 668, false, true, 'EOS in 668 days — inside the 24-month long-term window (+10)
Criticality not recorded (+5)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 02:55:19.434'),
	(102, 'CRITICAL', 100, 'REACHED', 'UPGRADE', 'EOS has passed — act as soon as possible. Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2022-07-10', NULL, -1149, true, true, 'EOS date 10 Oct 2023 passed 1149 days ago (+50)
Criticality "Critical" (+20)
System environment "Production" (+5)
Timeline 18 Oct 2026 overdue by 45 days (+15)
Timeline 18 Oct 2026 is after the EOS date (+10)
Escalation trigger: "Vendor Dependency"', 1, '2026-12-02 02:55:19.434'),
	(103, 'CRITICAL', 70, 'REACHED', 'MANAGE', 'EOS has passed — act as soon as possible. Confirm the vendor extended-support / ESU option or an approved exception: eligibility, cost, coverage and validity period.', '2023-07-09', '2027-01-31', -876, false, true, 'EOS date 9 Jul 2024 passed 876 days ago (+50)
Criticality "Moderate" (+10)
Timeline 31 Jan 2027 is after the EOS date (+10)
Escalation trigger: "Budget Approval"', 1, '2026-12-02 02:55:19.434'),
	(104, 'CRITICAL', 85, 'REACHED', 'UNDECIDED', 'EOS has passed — act as soon as possible. No mitigation decision recorded. Agree with the SME whether to upgrade, extend/manage or terminate.', '2024-04-30', NULL, -489, false, false, 'EOS date 31 Jul 2025 passed 489 days ago (+50)
Criticality "Critical" (+20)
No mitigation decision (Tindak Lanjut) recorded (+15)
Escalation trigger: "No Action Plan"', 1, '2026-12-02 02:55:19.434');


--
-- Data for Name: eos_record_notes; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.eos_record_notes VALUES
	(16, 56, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 02:55:19.343'),
	(17, 60, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 02:55:19.347'),
	(18, 61, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 02:55:19.349'),
	(19, 62, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 02:55:19.352'),
	(20, 63, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 02:55:19.355'),
	(21, 64, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 02:55:19.358'),
	(22, 66, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 02:55:19.36'),
	(23, 67, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 02:55:19.362'),
	(24, 70, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 02:55:19.365'),
	(25, 72, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 02:55:19.367'),
	(26, 74, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 02:55:19.369'),
	(27, 75, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 02:55:19.371');


--
-- Data for Name: eos_record_source_values; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.eos_record_source_values VALUES
	(1246, 56, 1, 'Name', 'patmbatch20.corp.example.local', NULL),
	(1247, 56, 2, 'IP Address', '10.130.101.107', NULL),
	(1248, 56, 3, 'IP Address (Normalized)', '10.130.101.107', NULL),
	(1249, 56, 4, 'System Environment', 'Production', NULL),
	(1250, 56, 5, 'Application', 'ATM Monitoring', NULL),
	(1251, 56, 6, 'Critical', 'Moderate', NULL),
	(1252, 56, 7, 'Support Group', 'SECOPS', NULL),
	(1253, 56, 8, 'PIC', 'Galih Pratama', NULL),
	(1254, 56, 9, 'OS Normalized', 'Red Hat Enterprise Linux 7.9', NULL),
	(1255, 56, 10, 'EOS OS Date', '2028-06-30', NULL),
	(1256, 56, 11, 'Tahun EOS', '4. EOES 2028', NULL),
	(1257, 56, 12, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(1258, 56, 13, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(1259, 56, 14, 'Serial Number', '36209d6b-36b9-4b6b-92b7-f42b79b44d17', NULL),
	(1260, 56, 15, 'Environment', 'Virtual', NULL),
	(1261, 56, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1262, 56, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1263, 56, 18, 'Lokasi Server', 'DC South', NULL),
	(1264, 56, 19, 'Jenis Jaringan', 'Konven', NULL),
	(1265, 56, 20, 'EOS Action', 'Terminate', NULL),
	(1266, 56, 21, 'EOS Action Target Date', '2028-01-12', NULL),
	(1267, 56, 22, 'EOS Remarks', 'Server sudah tidak digunakan, menunggu proses decommission', NULL),
	(1268, 56, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(1269, 56, 24, 'Timeline', '2028-01-18', NULL),
	(1270, 56, 25, 'Remark', 'Server sudah tidak digunakan, menunggu proses decommission', NULL),
	(1271, 56, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1272, 56, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(1273, 56, 28, 'Summary Status', 'In Progress Completion', NULL),
	(1274, 57, 1, 'Name', 'pcdhdb24.corp.example.local', NULL),
	(1275, 57, 2, 'IP Address', '10.130.102.114', NULL),
	(1276, 57, 3, 'IP Address (Normalized)', '10.130.102.114', NULL),
	(1277, 57, 4, 'System Environment', 'Production', NULL),
	(1278, 57, 5, 'Application', 'Customer Data Hub', NULL),
	(1279, 57, 6, 'Critical', 'Moderate', NULL),
	(1280, 57, 7, 'Support Group', 'DATA', NULL),
	(1281, 57, 8, 'PIC', 'Nadia Rahmawati', NULL),
	(1282, 57, 9, 'OS Normalized', 'CentOS Stream 9', NULL),
	(1283, 57, 10, 'EOS OS Date', '2027-05-31', NULL),
	(1284, 57, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1285, 57, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1286, 57, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1287, 57, 14, 'Serial Number', '50f25cda-701d-45d8-a880-07d179399e03', NULL),
	(1288, 57, 15, 'Environment', 'Virtual', NULL),
	(1289, 57, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1290, 57, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1291, 57, 18, 'Lokasi Server', 'DC North', NULL),
	(1292, 57, 19, 'Jenis Jaringan', 'Konven-OLVM', NULL),
	(1293, 57, 20, 'EOS Action', 'Terminate', NULL),
	(1294, 57, 21, 'EOS Action Target Date', '2027-02-13', NULL),
	(1295, 57, 22, 'EOS Remarks', NULL, NULL),
	(1296, 57, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(1297, 57, 24, 'Timeline', '2027-02-26', NULL),
	(1298, 57, 25, 'Remark', NULL, NULL),
	(1299, 57, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1300, 57, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1301, 57, 28, 'Summary Status', NULL, NULL),
	(1302, 57, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1303, 58, 1, 'Name', 'uemlapp08.corp.example.local', NULL),
	(1304, 58, 2, 'IP Address', '10.120.103.121', NULL),
	(1305, 58, 3, 'IP Address (Normalized)', '10.120.103.121', NULL),
	(1306, 58, 4, 'System Environment', 'UAT', NULL),
	(1307, 58, 5, 'Application', 'Email & Collaboration', NULL),
	(1308, 58, 6, 'Critical', 'Moderate', NULL),
	(1309, 58, 7, 'Support Group', 'EUC', NULL),
	(1310, 58, 8, 'PIC', 'Rizky Maulana', NULL),
	(1311, 58, 9, 'OS Normalized', 'Red Hat Enterprise Linux 7.9', NULL),
	(1312, 58, 10, 'EOS OS Date', '2028-06-30', NULL),
	(1313, 58, 11, 'Tahun EOS', '4. EOES 2028', NULL),
	(1314, 58, 12, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(1315, 58, 13, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(1316, 58, 14, 'Serial Number', '6f61b098-58ae-4b7a-83e9-370304a2d012', NULL),
	(1317, 58, 15, 'Environment', 'Virtual', NULL),
	(1318, 58, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1319, 58, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1320, 58, 18, 'Lokasi Server', 'DC North', NULL),
	(1321, 58, 19, 'Jenis Jaringan', 'VPC-OLVM', NULL),
	(1322, 58, 20, 'EOS Action', 'Upgrade Create New Server', NULL),
	(1323, 58, 21, 'EOS Action Target Date', '2028-07-16', NULL),
	(1324, 58, 22, 'EOS Remarks', 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL),
	(1325, 58, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1326, 58, 24, 'Timeline', '2028-07-21', NULL),
	(1327, 58, 25, 'Remark', 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL),
	(1328, 58, 26, 'Escalation Trigger', 'Project Dependency', NULL),
	(1329, 58, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1330, 58, 28, 'Summary Status', '2. Done', NULL),
	(1331, 58, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1332, 59, 1, 'Name', 'pnacbatch09.corp.example.local', NULL),
	(1333, 59, 2, 'IP Address', '10.120.104.128', NULL),
	(1334, 59, 3, 'IP Address (Normalized)', '10.120.104.128', NULL),
	(1335, 59, 4, 'System Environment', 'Production', NULL),
	(1336, 59, 5, 'Application', 'Network Access Control', NULL),
	(1337, 59, 6, 'Critical', 'Moderate', NULL),
	(1338, 59, 7, 'Support Group', 'SECOPS', NULL),
	(1339, 59, 8, 'PIC', 'Teguh Wibowo', NULL),
	(1340, 59, 9, 'OS Normalized', 'Ubuntu 22.04 LTS', NULL),
	(1341, 59, 10, 'EOS OS Date', '2027-04-30', NULL),
	(1342, 59, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1343, 59, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1344, 59, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1345, 59, 14, 'Serial Number', '7fdd0ed7-a259-40fa-8ed0-6c6b5223dd3c', NULL),
	(1346, 59, 15, 'Environment', 'Virtual', NULL),
	(1347, 59, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1348, 59, 17, 'Model', 'RHEL', NULL),
	(1349, 59, 18, 'Lokasi Server', 'DC North', NULL),
	(1350, 59, 19, 'Jenis Jaringan', 'VPC', NULL),
	(1351, 59, 20, 'EOS Action', 'Upgrade', NULL),
	(1352, 59, 21, 'EOS Action Target Date', '2027-03-05', NULL),
	(1353, 59, 22, 'EOS Remarks', NULL, NULL),
	(1354, 59, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1355, 59, 24, 'Timeline', '2027-04-12', NULL),
	(1356, 59, 25, 'Remark', NULL, NULL),
	(1357, 59, 26, 'Escalation Trigger', 'Project Dependency', NULL),
	(1358, 59, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1359, 59, 28, 'Summary Status', NULL, NULL),
	(1360, 60, 1, 'Name', 'plnoapp23.corp.example.local', NULL),
	(1361, 60, 2, 'IP Address', '10.130.105.135', NULL),
	(1362, 60, 3, 'IP Address (Normalized)', '10.130.105.135', NULL),
	(1363, 60, 4, 'System Environment', 'Production', NULL),
	(1364, 60, 5, 'Application', 'Loan Origination', NULL),
	(1365, 60, 6, 'Critical', 'Moderate', NULL),
	(1366, 60, 7, 'Support Group', 'APPS', NULL),
	(1367, 60, 8, 'PIC', 'Kartika Putri', NULL),
	(1368, 60, 9, 'OS Normalized', 'Windows Server 2016', NULL),
	(1369, 60, 10, 'EOS OS Date', '2027-01-12', NULL),
	(1370, 60, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1371, 60, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1372, 60, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1373, 60, 14, 'Serial Number', '51ae297b-5d99-4b5a-8c1a-ca3af4a15c41', NULL),
	(1374, 60, 15, 'Environment', 'Virtual', NULL),
	(1375, 60, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1376, 60, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1377, 60, 18, 'Lokasi Server', 'DC North', NULL),
	(1378, 60, 19, 'Jenis Jaringan', 'Konven', NULL),
	(1379, 60, 20, 'EOS Action', 'Upgrade In Place', NULL),
	(1380, 60, 21, 'EOS Action Target Date', '2026-12-21', NULL),
	(1381, 60, 22, 'EOS Remarks', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1382, 60, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1383, 60, 24, 'Timeline', '2026-12-31', NULL),
	(1384, 60, 25, 'Remark', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1385, 60, 26, 'Escalation Trigger', 'Budget Approval', NULL),
	(1386, 60, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1387, 60, 28, 'Summary Status', 'In Progress Completion', NULL),
	(1388, 60, 29, 'Backup Summary Status per 170626', 'In Progress Completion', NULL),
	(1389, 61, 1, 'Name', 'pvrtbatch08.corp.example.local', NULL),
	(1390, 61, 2, 'IP Address', '10.120.106.142', NULL),
	(1391, 61, 3, 'IP Address (Normalized)', '10.120.106.142', NULL),
	(1392, 61, 4, 'System Environment', 'Production', NULL),
	(1393, 61, 5, 'Application', 'Virtualization Cluster', NULL),
	(1394, 61, 6, 'Critical', 'Critical', NULL),
	(1395, 61, 7, 'Support Group', 'INFRA', NULL),
	(1396, 61, 8, 'PIC', 'Joko Santoso', NULL),
	(1397, 61, 9, 'OS Normalized', 'AIX 7.3 TL2', NULL),
	(1398, 61, 10, 'EOS OS Date', '2027-11-30', NULL),
	(1399, 61, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1400, 61, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1401, 61, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1402, 61, 14, 'Serial Number', '8C21263', NULL),
	(1403, 61, 15, 'Environment', 'Physic', NULL),
	(1404, 61, 16, 'Hardware Vendor', 'HPE', NULL),
	(1405, 61, 17, 'Model', 'ProLiant BL460c Gen10', NULL),
	(1406, 61, 18, 'Lokasi Server', 'DC South', NULL),
	(1407, 61, 19, 'Jenis Jaringan', 'Physic', NULL),
	(1408, 61, 20, 'EOS Action', 'Upgrade Create New Server', NULL),
	(1409, 61, 21, 'EOS Action Target Date', '2027-06-20', NULL),
	(1410, 61, 22, 'EOS Remarks', 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL),
	(1411, 61, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1412, 61, 24, 'Timeline', '2027-07-07', NULL),
	(1413, 61, 25, 'Remark', 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL),
	(1414, 61, 26, 'Escalation Trigger', 'Vendor Dependency', NULL),
	(1415, 61, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1416, 61, 28, 'Summary Status', '1. In Progress', NULL),
	(1417, 61, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1418, 62, 1, 'Name', 'psemapi14.corp.example.local', NULL),
	(1419, 62, 2, 'IP Address', '10.130.107.149', NULL),
	(1420, 62, 3, 'IP Address (Normalized)', '10.130.107.149', NULL),
	(1421, 62, 4, 'System Environment', 'Production', NULL),
	(1422, 62, 5, 'Application', 'Security Event Monitoring', NULL),
	(1423, 62, 6, 'Critical', 'Critical', NULL),
	(1424, 62, 7, 'Support Group', 'SECOPS', NULL),
	(1425, 62, 8, 'PIC', 'Sinta Permata', NULL),
	(1426, 62, 9, 'OS Normalized', 'Windows Server 2016', NULL),
	(1427, 62, 10, 'EOS OS Date', '2027-01-12', NULL),
	(1428, 62, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1429, 62, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1430, 62, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1431, 62, 14, 'Serial Number', '22eaf744-2267-42af-b1b3-ae2d83223d90', NULL),
	(1432, 62, 15, 'Environment', 'Virtual', NULL),
	(1433, 62, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1434, 62, 17, 'Model', 'RHEL', NULL),
	(1435, 62, 18, 'Lokasi Server', 'DC North', NULL),
	(1436, 62, 19, 'Jenis Jaringan', 'VPC-OLVM', NULL),
	(1437, 62, 20, 'EOS Action', 'Upgrade Create New Server', NULL),
	(1438, 62, 21, 'EOS Action Target Date', '2026-08-17', NULL),
	(1439, 62, 22, 'EOS Remarks', 'Menunggu kesiapan aplikasi untuk versi terbaru', NULL),
	(1440, 62, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1441, 62, 24, 'Timeline', '2026-09-26', NULL),
	(1442, 62, 25, 'Remark', 'Menunggu kesiapan aplikasi untuk versi terbaru', NULL),
	(1443, 62, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1444, 62, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1445, 62, 28, 'Summary Status', '1. In Progress', NULL);
INSERT INTO public.eos_record_source_values VALUES
	(1446, 63, 1, 'Name', 'pmbgweb15.corp.example.local', NULL),
	(1447, 63, 2, 'IP Address', '10.110.108.156', NULL),
	(1448, 63, 3, 'IP Address (Normalized)', '10.110.108.156', NULL),
	(1449, 63, 4, 'System Environment', 'Production', NULL),
	(1450, 63, 5, 'Application', 'Mobile Banking Gateway', NULL),
	(1451, 63, 6, 'Critical', 'Critical', NULL),
	(1452, 63, 7, 'Support Group', 'APPS', NULL),
	(1453, 63, 8, 'PIC', 'Hana Safitri', NULL),
	(1454, 63, 9, 'OS Normalized', 'Red Hat Enterprise Linux 9.6', NULL),
	(1455, 63, 10, 'EOS OS Date', '2027-05-31', NULL),
	(1456, 63, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1457, 63, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1458, 63, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1459, 63, 14, 'Serial Number', '7a3815d9-b9cf-4bc1-aa9b-4490e0e870d1', NULL),
	(1460, 63, 15, 'Environment', 'Virtual', NULL),
	(1461, 63, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1462, 63, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1463, 63, 18, 'Lokasi Server', 'DC South', NULL),
	(1464, 63, 19, 'Jenis Jaringan', 'Konven-OLVM', NULL),
	(1465, 63, 20, 'EOS Action', 'Upgrade Create New Server', NULL),
	(1466, 63, 21, 'EOS Action Target Date', '2026-10-31', NULL),
	(1467, 63, 22, 'EOS Remarks', 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL),
	(1468, 63, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1469, 63, 24, 'Timeline', '2026-12-03', NULL),
	(1470, 63, 25, 'Remark', 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL),
	(1471, 63, 26, 'Escalation Trigger', NULL, NULL),
	(1472, 63, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(1473, 63, 28, 'Summary Status', '1. In Progress', NULL),
	(1474, 63, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1475, 64, 1, 'Name', 'pibkweb01.corp.example.local', NULL),
	(1476, 64, 2, 'IP Address', '10.110.109.163', NULL),
	(1477, 64, 3, 'IP Address (Normalized)', '10.110.109.163', NULL),
	(1478, 64, 4, 'System Environment', 'Production', NULL),
	(1479, 64, 5, 'Application', 'Internet Banking', NULL),
	(1480, 64, 6, 'Critical', 'Critical', NULL),
	(1481, 64, 7, 'Support Group', 'APPS', NULL),
	(1482, 64, 8, 'PIC', 'Fajar Ramadhan', NULL),
	(1483, 64, 9, 'OS Normalized', 'Red Hat Enterprise Linux 9.6', NULL),
	(1484, 64, 10, 'EOS OS Date', '2027-05-31', NULL),
	(1485, 64, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1486, 64, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1487, 64, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1488, 64, 14, 'Serial Number', '2b63849f-ef04-45c4-813d-b2a86a37f544', NULL),
	(1489, 64, 15, 'Environment', 'Virtual', NULL),
	(1490, 64, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1491, 64, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1492, 64, 18, 'Lokasi Server', 'DC North', NULL),
	(1493, 64, 19, 'Jenis Jaringan', 'VPC-OLVM', NULL),
	(1494, 64, 20, 'EOS Action', 'Terminate', NULL),
	(1495, 64, 21, 'EOS Action Target Date', '2027-07-14', NULL),
	(1496, 64, 22, 'EOS Remarks', 'Aplikasi akan dimatikan setelah migrasi data selesai', NULL),
	(1497, 64, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(1498, 64, 24, 'Timeline', '2027-08-05', NULL),
	(1499, 64, 25, 'Remark', 'Aplikasi akan dimatikan setelah migrasi data selesai', NULL),
	(1500, 64, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1501, 64, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1502, 64, 28, 'Summary Status', '1. In Progress', NULL),
	(1503, 64, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1504, 65, 1, 'Name', 'bkpnode65s7616', NULL),
	(1505, 65, 2, 'IP Address', '10,120,110,170', NULL),
	(1506, 65, 3, 'IP Address (Normalized)', '10.120.110.170', NULL),
	(1507, 65, 4, 'System Environment', 'Development', NULL),
	(1508, 65, 5, 'Application', 'Backup Platform', NULL),
	(1509, 65, 6, 'Critical', 'Critical', NULL),
	(1510, 65, 7, 'Support Group', 'INFRA', NULL),
	(1511, 65, 8, 'PIC', 'Lukman Hakim', NULL),
	(1512, 65, 9, 'OS Normalized', 'Backup Appliance OS 9.4.2', NULL),
	(1513, 65, 10, 'EOS OS Date', '2027-01-14', NULL),
	(1514, 65, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1515, 65, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1516, 65, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1517, 65, 14, 'Serial Number', '7ND3A4B', NULL),
	(1518, 65, 15, 'Environment', 'Physic', NULL),
	(1519, 65, 16, 'Hardware Vendor', 'Unknown', NULL),
	(1520, 65, 17, 'Model', NULL, NULL),
	(1521, 65, 18, 'Lokasi Server', 'DC North', NULL),
	(1522, 65, 19, 'Jenis Jaringan', 'Physic', NULL),
	(1523, 65, 20, 'EOS Action', NULL, NULL),
	(1524, 65, 21, 'EOS Action Target Date', '2026-12-24', NULL),
	(1525, 65, 22, 'EOS Remarks', 'ESU sudah dibeli sampai akhir tahun berjalan', NULL),
	(1526, 65, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Manage', NULL),
	(1527, 65, 24, 'Timeline', '2027-01-13', NULL),
	(1528, 65, 25, 'Remark', 'ESU sudah dibeli sampai akhir tahun berjalan', NULL),
	(1529, 65, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1530, 65, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1531, 65, 28, 'Summary Status', NULL, NULL),
	(1532, 66, 1, 'Name', 'dhrsdb05.corp.example.local', NULL),
	(1533, 66, 2, 'IP Address', '10.130.111.177', NULL),
	(1534, 66, 3, 'IP Address (Normalized)', '10.130.111.177', NULL),
	(1535, 66, 4, 'System Environment', 'Development', NULL),
	(1536, 66, 5, 'Application', 'HR Information System', NULL),
	(1537, 66, 6, 'Critical', 'Non Critical', NULL),
	(1538, 66, 7, 'Support Group', 'APPS', NULL),
	(1539, 66, 8, 'PIC', 'Wulan Sari', NULL),
	(1540, 66, 9, 'OS Normalized', 'AIX 7.3 TL2', NULL),
	(1541, 66, 10, 'EOS OS Date', '2027-11-30', NULL),
	(1542, 66, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1543, 66, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1544, 66, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1545, 66, 14, 'Serial Number', 'J361521', NULL),
	(1546, 66, 15, 'Environment', 'Physic', NULL),
	(1547, 66, 16, 'Hardware Vendor', 'HPE', NULL),
	(1548, 66, 17, 'Model', 'Synergy 480 Gen10', NULL),
	(1549, 66, 18, 'Lokasi Server', 'DC North', NULL),
	(1550, 66, 19, 'Jenis Jaringan', 'Physic', NULL),
	(1551, 66, 20, 'EOS Action', NULL, NULL),
	(1552, 66, 21, 'EOS Action Target Date', NULL, NULL),
	(1553, 66, 22, 'EOS Remarks', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(1554, 66, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', NULL, NULL),
	(1555, 66, 24, 'Timeline', NULL, NULL),
	(1556, 66, 25, 'Remark', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(1557, 66, 26, 'Escalation Trigger', 'No Action Plan', NULL),
	(1558, 66, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1559, 66, 28, 'Summary Status', '1. In Progress', NULL),
	(1560, 66, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1561, 67, 1, 'Name', 'pbdadb15.corp.example.local', NULL),
	(1562, 67, 2, 'IP Address', '10.120.112.184', NULL),
	(1563, 67, 3, 'IP Address (Normalized)', '10.120.112.184', NULL),
	(1564, 67, 4, 'System Environment', 'Production', NULL),
	(1565, 67, 5, 'Application', 'Big Data Analytics', NULL),
	(1566, 67, 6, 'Critical', 'Moderate', NULL),
	(1567, 67, 7, 'Support Group', 'DATA', NULL),
	(1568, 67, 8, 'PIC', 'Oki Firmansyah', NULL),
	(1569, 67, 9, 'OS Normalized', 'Oracle Linux 7.9', NULL),
	(1570, 67, 10, 'EOS OS Date', '2028-06-30', NULL),
	(1571, 67, 11, 'Tahun EOS', '4. EOES 2028', NULL),
	(1572, 67, 12, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(1573, 67, 13, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(1574, 67, 14, 'Serial Number', 'fcef86a6-dec6-453b-a6ee-b0a367fdad01', NULL),
	(1575, 67, 15, 'Environment', 'Virtual', NULL),
	(1576, 67, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1577, 67, 17, 'Model', 'RHEL', NULL),
	(1578, 67, 18, 'Lokasi Server', 'DC North', NULL),
	(1579, 67, 19, 'Jenis Jaringan', 'VPC-OLVM', NULL),
	(1580, 67, 20, 'EOS Action', 'Upgrade', NULL),
	(1581, 67, 21, 'EOS Action Target Date', '2028-08-05', NULL),
	(1582, 67, 22, 'EOS Remarks', NULL, NULL),
	(1583, 67, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1584, 67, 24, 'Timeline', '2028-08-14', NULL),
	(1585, 67, 25, 'Remark', NULL, NULL),
	(1586, 67, 26, 'Escalation Trigger', 'Project Dependency', NULL),
	(1587, 67, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1588, 67, 28, 'Summary Status', '1. In Progress', NULL),
	(1589, 68, 1, 'Name', 'dprcbatch18.corp.example.local', NULL),
	(1590, 68, 2, 'IP Address', '10.110.113.191', NULL),
	(1591, 68, 3, 'IP Address (Normalized)', '10.110.113.191', NULL),
	(1592, 68, 4, 'System Environment', 'Development', NULL),
	(1593, 68, 5, 'Application', 'Procurement Portal', NULL),
	(1594, 68, 6, 'Critical', 'Non Critical', NULL),
	(1595, 68, 7, 'Support Group', 'APPS', NULL),
	(1596, 68, 8, 'PIC', 'Rizky Maulana', NULL),
	(1597, 68, 9, 'OS Normalized', 'Red Hat Enterprise Linux 7.9', NULL),
	(1598, 68, 10, 'EOS OS Date', '2028-06-30', NULL),
	(1599, 68, 11, 'Tahun EOS', '4. EOES 2028', NULL),
	(1600, 68, 12, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(1601, 68, 13, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(1602, 68, 14, 'Serial Number', '3e3e626b-e2de-4361-b69b-089bca0c9604', NULL),
	(1603, 68, 15, 'Environment', 'Virtual', NULL),
	(1604, 68, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1605, 68, 17, 'Model', 'RHEL', NULL),
	(1606, 68, 18, 'Lokasi Server', 'DC South', NULL),
	(1607, 68, 19, 'Jenis Jaringan', 'VPC', NULL),
	(1608, 68, 20, 'EOS Action', NULL, NULL),
	(1609, 68, 21, 'EOS Action Target Date', NULL, NULL),
	(1610, 68, 22, 'EOS Remarks', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(1611, 68, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', NULL, NULL),
	(1612, 68, 24, 'Timeline', NULL, NULL),
	(1613, 68, 25, 'Remark', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(1614, 68, 26, 'Escalation Trigger', NULL, NULL),
	(1615, 68, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1616, 68, 28, 'Summary Status', '#N/A', NULL),
	(1617, 68, 29, 'Backup Summary Status per 170626', '#N/A', NULL),
	(1618, 69, 1, 'Name', 'peppbatch02.corp.example.local', NULL),
	(1619, 69, 2, 'IP Address', '10,120,114,198', NULL),
	(1620, 69, 3, 'IP Address (Normalized)', '10.120.114.198', NULL),
	(1621, 69, 4, 'System Environment', 'Production', NULL),
	(1622, 69, 5, 'Application', 'Endpoint Protection', NULL),
	(1623, 69, 6, 'Critical', 'Moderate', NULL),
	(1624, 69, 7, 'Support Group', 'SECOPS', NULL),
	(1625, 69, 8, 'PIC', 'Sinta Permata', NULL),
	(1626, 69, 9, 'OS Normalized', 'SUSE Linux Enterprise Server 15 SP4', NULL),
	(1627, 69, 10, 'EOS OS Date', '2026-12-31', NULL),
	(1628, 69, 11, 'Tahun EOS', '2. EOES 2026', NULL),
	(1629, 69, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1630, 69, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1631, 69, 14, 'Serial Number', '17ec2181-2457-4d5f-b694-026abdbed639', NULL),
	(1632, 69, 15, 'Environment', 'Virtual', NULL),
	(1633, 69, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1634, 69, 17, 'Model', 'RHEL', NULL),
	(1635, 69, 18, 'Lokasi Server', 'DC South', NULL),
	(1636, 69, 19, 'Jenis Jaringan', 'Konven', NULL),
	(1637, 69, 20, 'EOS Action', 'Upgrade', NULL),
	(1638, 69, 21, 'EOS Action Target Date', '2026-07-30', NULL),
	(1639, 69, 22, 'EOS Remarks', 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL),
	(1640, 69, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1641, 69, 24, 'Timeline', '2026-08-28', NULL),
	(1642, 69, 25, 'Remark', 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL),
	(1643, 69, 26, 'Escalation Trigger', NULL, NULL),
	(1644, 69, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1645, 69, 28, 'Summary Status', '2. Done', NULL);
INSERT INTO public.eos_record_source_values VALUES
	(1646, 69, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1647, 70, 1, 'Name', 'phrsdb01.corp.example.local', NULL),
	(1648, 70, 2, 'IP Address', '10.110.115.205', NULL),
	(1649, 70, 3, 'IP Address (Normalized)', '10.110.115.205', NULL),
	(1650, 70, 4, 'System Environment', 'Production', NULL),
	(1651, 70, 5, 'Application', 'HR Information System', NULL),
	(1652, 70, 6, 'Critical', 'Non Critical', NULL),
	(1653, 70, 7, 'Support Group', 'APPS', NULL),
	(1654, 70, 8, 'PIC', 'Wulan Sari', NULL),
	(1655, 70, 9, 'OS Normalized', 'Windows Server 2016', NULL),
	(1656, 70, 10, 'EOS OS Date', '2027-01-12', NULL),
	(1657, 70, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1658, 70, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1659, 70, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1660, 70, 14, 'Serial Number', '5aa3028b-4f69-4f62-b4ca-7eda2d57b585', NULL),
	(1661, 70, 15, 'Environment', 'Virtual', NULL),
	(1662, 70, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1663, 70, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1664, 70, 18, 'Lokasi Server', 'DC North', NULL),
	(1665, 70, 19, 'Jenis Jaringan', 'Konven-OLVM', NULL),
	(1666, 70, 20, 'EOS Action', 'Upgrade In Place', NULL),
	(1667, 70, 21, 'EOS Action Target Date', '2026-12-15', NULL),
	(1668, 70, 22, 'EOS Remarks', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1669, 70, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1670, 70, 24, 'Timeline', '2027-01-22', NULL),
	(1671, 70, 25, 'Remark', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1672, 70, 26, 'Escalation Trigger', 'Project Dependency', NULL),
	(1673, 70, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(1674, 70, 28, 'Summary Status', 'In Progress Completion', NULL),
	(1675, 70, 29, 'Backup Summary Status per 170626', 'In Progress Completion', NULL),
	(1676, 71, 1, 'Name', 'upswdb18.corp.example.local', NULL),
	(1677, 71, 2, 'IP Address', '10.110.116.212', NULL),
	(1678, 71, 3, 'IP Address (Normalized)', '10.110.116.212', NULL),
	(1679, 71, 4, 'System Environment', 'UAT', NULL),
	(1680, 71, 5, 'Application', 'Payment Switching', NULL),
	(1681, 71, 6, 'Critical', 'Critical', NULL),
	(1682, 71, 7, 'Support Group', 'APPS', NULL),
	(1683, 71, 8, 'PIC', 'Galih Pratama', NULL),
	(1684, 71, 9, 'OS Normalized', 'Oracle Linux 7.9', NULL),
	(1685, 71, 10, 'EOS OS Date', '2028-06-30', NULL),
	(1686, 71, 11, 'Tahun EOS', '4. EOES 2028', NULL),
	(1687, 71, 12, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(1688, 71, 13, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(1689, 71, 14, 'Serial Number', '7162df1e-da31-4567-9b77-8814aaadcce5', NULL),
	(1690, 71, 15, 'Environment', 'Virtual', NULL),
	(1691, 71, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1692, 71, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1693, 71, 18, 'Lokasi Server', 'DC North', NULL),
	(1694, 71, 19, 'Jenis Jaringan', 'Konven', NULL),
	(1695, 71, 20, 'EOS Action', 'Upgrade In Place', NULL),
	(1696, 71, 21, 'EOS Action Target Date', '2028-08-03', NULL),
	(1697, 71, 22, 'EOS Remarks', 'Sudah masuk inisiatif project tahun 2026 dan akan create server baru', NULL),
	(1698, 71, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1699, 71, 24, 'Timeline', '2028-08-12', NULL),
	(1700, 71, 25, 'Remark', 'Sudah masuk inisiatif project tahun 2026 dan akan create server baru', NULL),
	(1701, 71, 26, 'Escalation Trigger', 'Project Dependency', NULL),
	(1702, 71, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1703, 71, 28, 'Summary Status', '#N/A', NULL),
	(1704, 71, 29, 'Backup Summary Status per 170626', '#N/A', NULL),
	(1705, 72, 1, 'Name', 'esxn016.corp.example.local', NULL),
	(1706, 72, 2, 'IP Address', '10.110.117.219', NULL),
	(1707, 72, 3, 'IP Address (Normalized)', '10.110.117.219', NULL),
	(1708, 72, 4, 'System Environment', 'Production', NULL),
	(1709, 72, 5, 'Application', 'Virtualization Cluster', NULL),
	(1710, 72, 6, 'Critical', 'Critical', NULL),
	(1711, 72, 7, 'Support Group', 'INFRA', NULL),
	(1712, 72, 8, 'PIC', 'Joko Santoso', NULL),
	(1713, 72, 9, 'OS Normalized', 'VMware ESXi 8.0', NULL),
	(1714, 72, 10, 'EOS OS Date', '2027-10-11', NULL),
	(1715, 72, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1716, 72, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1717, 72, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1718, 72, 14, 'Serial Number', '7NF4E5B', NULL),
	(1719, 72, 15, 'Environment', 'Physic', NULL),
	(1720, 72, 16, 'Hardware Vendor', 'HPE', NULL),
	(1721, 72, 17, 'Model', 'ProLiant DL380 Gen10', NULL),
	(1722, 72, 18, 'Lokasi Server', 'DC North', NULL),
	(1723, 72, 19, 'Jenis Jaringan', 'Physic', NULL),
	(1724, 72, 20, 'EOS Action', 'Upgrade In Place', NULL),
	(1725, 72, 21, 'EOS Action Target Date', NULL, NULL),
	(1726, 72, 22, 'EOS Remarks', 'Menunggu kesiapan aplikasi untuk versi terbaru', NULL),
	(1727, 72, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1728, 72, 24, 'Timeline', NULL, NULL),
	(1729, 72, 25, 'Remark', 'Menunggu kesiapan aplikasi untuk versi terbaru', NULL),
	(1730, 72, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1731, 72, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1732, 72, 28, 'Summary Status', '1. In Progress', NULL),
	(1733, 72, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1734, 73, 1, 'Name', 'phrsweb01.corp.example.local', NULL),
	(1735, 73, 2, 'IP Address', '10.120.118.226', NULL),
	(1736, 73, 3, 'IP Address (Normalized)', '10.120.118.226', NULL),
	(1737, 73, 4, 'System Environment', 'Production', NULL),
	(1738, 73, 5, 'Application', 'HR Information System', NULL),
	(1739, 73, 6, 'Critical', 'Non Critical', NULL),
	(1740, 73, 7, 'Support Group', 'APPS', NULL),
	(1741, 73, 8, 'PIC', 'Wulan Sari', NULL),
	(1742, 73, 9, 'OS Normalized', 'Ubuntu 22.04 LTS', NULL),
	(1743, 73, 10, 'EOS OS Date', '2027-04-30', NULL),
	(1744, 73, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1745, 73, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1746, 73, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1747, 73, 14, 'Serial Number', '5c941b1c-1cc2-43e6-8939-1245831c9fb5', NULL),
	(1748, 73, 15, 'Environment', 'Virtual', NULL),
	(1749, 73, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1750, 73, 17, 'Model', 'RHEL', NULL),
	(1751, 73, 18, 'Lokasi Server', 'DC North', NULL),
	(1752, 73, 19, 'Jenis Jaringan', 'Konven-OLVM', NULL),
	(1753, 73, 20, 'EOS Action', NULL, NULL),
	(1754, 73, 21, 'EOS Action Target Date', '2027-01-21', NULL),
	(1755, 73, 22, 'EOS Remarks', 'Akan dilakukan perpanjangan kontrak ATS', NULL),
	(1756, 73, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Manage', NULL),
	(1757, 73, 24, 'Timeline', '2027-02-02', NULL),
	(1758, 73, 25, 'Remark', 'Akan dilakukan perpanjangan kontrak ATS', NULL),
	(1759, 73, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1760, 73, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1761, 73, 28, 'Summary Status', '4. On Hold', NULL),
	(1762, 73, 29, 'Backup Summary Status per 170626', '4. On Hold', NULL),
	(1763, 74, 1, 'Name', 'bkpnode47s4508', NULL),
	(1764, 74, 2, 'IP Address', '10.120.119.233', NULL),
	(1765, 74, 3, 'IP Address (Normalized)', '10.120.119.233', NULL),
	(1766, 74, 4, 'System Environment', 'Production', NULL),
	(1767, 74, 5, 'Application', 'Backup Platform', NULL),
	(1768, 74, 6, 'Critical', 'Critical', NULL),
	(1769, 74, 7, 'Support Group', 'INFRA', NULL),
	(1770, 74, 8, 'PIC', 'Lukman Hakim', NULL),
	(1771, 74, 9, 'OS Normalized', 'Backup Appliance OS 9.4.2', NULL),
	(1772, 74, 10, 'EOS OS Date', '2027-01-14', NULL),
	(1773, 74, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1774, 74, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1775, 74, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1776, 74, 14, 'Serial Number', 'J32A098', NULL),
	(1777, 74, 15, 'Environment', 'Physic', NULL),
	(1778, 74, 16, 'Hardware Vendor', 'Unknown', NULL),
	(1779, 74, 17, 'Model', NULL, NULL),
	(1780, 74, 18, 'Lokasi Server', 'DC South', NULL),
	(1781, 74, 19, 'Jenis Jaringan', 'Physic', NULL),
	(1782, 74, 20, 'EOS Action', 'Upgrade', NULL),
	(1783, 74, 21, 'EOS Action Target Date', '2026-08-21', NULL),
	(1784, 74, 22, 'EOS Remarks', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1785, 74, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1786, 74, 24, 'Timeline', '2026-09-16', NULL),
	(1787, 74, 25, 'Remark', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1788, 74, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1789, 74, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1790, 74, 28, 'Summary Status', 'In Progress Completion', NULL),
	(1791, 74, 29, 'Backup Summary Status per 170626', 'In Progress Completion', NULL),
	(1792, 75, 1, 'Name', 'phrsapi12.corp.example.local', NULL),
	(1793, 75, 2, 'IP Address', '10.110.120.240', NULL),
	(1794, 75, 3, 'IP Address (Normalized)', '10.110.120.240', NULL),
	(1795, 75, 4, 'System Environment', 'Production', NULL),
	(1796, 75, 5, 'Application', 'HR Information System', NULL),
	(1797, 75, 6, 'Critical', 'Non Critical', NULL),
	(1798, 75, 7, 'Support Group', 'APPS', NULL),
	(1799, 75, 8, 'PIC', 'Wulan Sari', NULL),
	(1800, 75, 9, 'OS Normalized', 'Windows Server 2016', NULL),
	(1801, 75, 10, 'EOS OS Date', '2027-01-12', NULL),
	(1802, 75, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1803, 75, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1804, 75, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1805, 75, 14, 'Serial Number', '1a7fd61b-c10c-4c04-a610-ff4f69adc2c5', NULL),
	(1806, 75, 15, 'Environment', 'Virtual', NULL),
	(1807, 75, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1808, 75, 17, 'Model', 'RHEL', NULL),
	(1809, 75, 18, 'Lokasi Server', 'DC North', NULL),
	(1810, 75, 19, 'Jenis Jaringan', 'Konven', NULL),
	(1811, 75, 20, 'EOS Action', 'Upgrade In Place', NULL),
	(1812, 75, 21, 'EOS Action Target Date', NULL, NULL),
	(1813, 75, 22, 'EOS Remarks', 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL),
	(1814, 75, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1815, 75, 24, 'Timeline', NULL, NULL),
	(1816, 75, 25, 'Remark', 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL),
	(1817, 75, 26, 'Escalation Trigger', 'Project Dependency', NULL),
	(1818, 75, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1819, 75, 28, 'Summary Status', '1. In Progress', NULL),
	(1820, 75, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1821, 76, 1, 'Name', 'ncrdapi18.corp.example.local', NULL),
	(1822, 76, 2, 'IP Address', '10.110.121.247', NULL),
	(1823, 76, 3, 'IP Address (Normalized)', '10.110.121.247', NULL),
	(1824, 76, 4, 'System Environment', 'Non Operational', NULL),
	(1825, 76, 5, 'Application', 'Card Management', NULL),
	(1826, 76, 6, 'Critical', 'Critical', NULL),
	(1827, 76, 7, 'Support Group', 'APPS', NULL),
	(1828, 76, 8, 'PIC', 'Hana Safitri', NULL),
	(1829, 76, 9, 'OS Normalized', 'Red Hat Enterprise Linux 7.9', NULL),
	(1830, 76, 10, 'EOS OS Date', '2028-06-30', NULL),
	(1831, 76, 11, 'Tahun EOS', '4. EOES 2028', NULL),
	(1832, 76, 12, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(1833, 76, 13, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(1834, 76, 14, 'Serial Number', '6f346be1-75c1-4641-9277-01719bd77ea2', NULL),
	(1835, 76, 15, 'Environment', 'Virtual', NULL),
	(1836, 76, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1837, 76, 17, 'Model', 'RHEL', NULL),
	(1838, 76, 18, 'Lokasi Server', 'DC South', NULL),
	(1839, 76, 19, 'Jenis Jaringan', 'VPC', NULL),
	(1840, 76, 20, 'EOS Action', 'Upgrade Create New Server', NULL),
	(1841, 76, 21, 'EOS Action Target Date', '2027-12-21', NULL),
	(1842, 76, 22, 'EOS Remarks', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1843, 76, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1844, 76, 24, 'Timeline', '2028-01-29', NULL),
	(1845, 76, 25, 'Remark', 'Dalam proses pengadaan lisensi versi terbaru', NULL);
INSERT INTO public.eos_record_source_values VALUES
	(1846, 76, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1847, 76, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1848, 76, 28, 'Summary Status', NULL, NULL),
	(1849, 76, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1850, 77, 1, 'Name', 'esxn021.corp.example.local', NULL),
	(1851, 77, 2, 'IP Address', '10.130.122.104', NULL),
	(1852, 77, 3, 'IP Address (Normalized)', '10.130.122.104', NULL),
	(1853, 77, 4, 'System Environment', 'UAT', NULL),
	(1854, 77, 5, 'Application', 'Virtualization Cluster', NULL),
	(1855, 77, 6, 'Critical', 'Critical', NULL),
	(1856, 77, 7, 'Support Group', 'INFRA', NULL),
	(1857, 77, 8, 'PIC', 'Joko Santoso', NULL),
	(1858, 77, 9, 'OS Normalized', 'VMware ESXi 8.0', NULL),
	(1859, 77, 10, 'EOS OS Date', '2027-10-11', NULL),
	(1860, 77, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1861, 77, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1862, 77, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1863, 77, 14, 'Serial Number', 'MXC3C09', NULL),
	(1864, 77, 15, 'Environment', 'Physic', NULL),
	(1865, 77, 16, 'Hardware Vendor', 'Cisco', NULL),
	(1866, 77, 17, 'Model', 'UCS B200 M5', NULL),
	(1867, 77, 18, 'Lokasi Server', 'DC North', NULL),
	(1868, 77, 19, 'Jenis Jaringan', 'Physic', NULL),
	(1869, 77, 20, 'EOS Action', NULL, NULL),
	(1870, 77, 21, 'EOS Action Target Date', NULL, NULL),
	(1871, 77, 22, 'EOS Remarks', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(1872, 77, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', NULL, NULL),
	(1873, 77, 24, 'Timeline', NULL, NULL),
	(1874, 77, 25, 'Remark', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(1875, 77, 26, 'Escalation Trigger', 'No Action Plan', NULL),
	(1876, 77, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1877, 77, 28, 'Summary Status', '#N/A', NULL),
	(1878, 77, 29, 'Backup Summary Status per 170626', '#N/A', NULL),
	(1879, 78, 1, 'Name', 'pcdhdb03.corp.example.local', NULL),
	(1880, 78, 2, 'IP Address', '10.110.123.111', NULL),
	(1881, 78, 3, 'IP Address (Normalized)', '10.110.123.111', NULL),
	(1882, 78, 4, 'System Environment', 'Production', NULL),
	(1883, 78, 5, 'Application', 'Customer Data Hub', NULL),
	(1884, 78, 6, 'Critical', 'Moderate', NULL),
	(1885, 78, 7, 'Support Group', 'DATA', NULL),
	(1886, 78, 8, 'PIC', 'Nadia Rahmawati', NULL),
	(1887, 78, 9, 'OS Normalized', 'Debian 12', NULL),
	(1888, 78, 10, 'EOS OS Date', '2028-06-10', NULL),
	(1889, 78, 11, 'Tahun EOS', '4. EOES 2028', NULL),
	(1890, 78, 12, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(1891, 78, 13, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(1892, 78, 14, 'Serial Number', 'J33662E', NULL),
	(1893, 78, 15, 'Environment', 'Physic', NULL),
	(1894, 78, 16, 'Hardware Vendor', 'HPE', NULL),
	(1895, 78, 17, 'Model', 'ProLiant DL380 Gen10', NULL),
	(1896, 78, 18, 'Lokasi Server', 'DC South', NULL),
	(1897, 78, 19, 'Jenis Jaringan', 'Physic', NULL),
	(1898, 78, 20, 'EOS Action', 'Upgrade In Place', NULL),
	(1899, 78, 21, 'EOS Action Target Date', '2028-02-01', NULL),
	(1900, 78, 22, 'EOS Remarks', 'Menunggu kesiapan aplikasi untuk versi terbaru', NULL),
	(1901, 78, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1902, 78, 24, 'Timeline', '2028-03-01', NULL),
	(1903, 78, 25, 'Remark', 'Menunggu kesiapan aplikasi untuk versi terbaru', NULL),
	(1904, 78, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1905, 78, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1906, 78, 28, 'Summary Status', 'In Progress Completion', NULL),
	(1907, 78, 29, 'Backup Summary Status per 170626', 'In Progress Completion', NULL),
	(1908, 79, 1, 'Name', 'pvrtbatch13.corp.example.local', NULL),
	(1909, 79, 2, 'IP Address', '10.130.124.118', NULL),
	(1910, 79, 3, 'IP Address (Normalized)', '10.130.124.118', NULL),
	(1911, 79, 4, 'System Environment', 'Production', NULL),
	(1912, 79, 5, 'Application', 'Virtualization Cluster', NULL),
	(1913, 79, 6, 'Critical', 'Critical', NULL),
	(1914, 79, 7, 'Support Group', 'INFRA', NULL),
	(1915, 79, 8, 'PIC', 'Teguh Wibowo', NULL),
	(1916, 79, 9, 'OS Normalized', 'Ubuntu 22.04 LTS', NULL),
	(1917, 79, 10, 'EOS OS Date', '2027-04-30', NULL),
	(1918, 79, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1919, 79, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1920, 79, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1921, 79, 14, 'Serial Number', 'a09157fe-9cd0-4abf-bbe5-38d92edb3015', NULL),
	(1922, 79, 15, 'Environment', 'Virtual', NULL),
	(1923, 79, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1924, 79, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1925, 79, 18, 'Lokasi Server', 'DC South', NULL),
	(1926, 79, 19, 'Jenis Jaringan', 'VPC-OLVM', NULL),
	(1927, 79, 20, 'EOS Action', 'Upgrade Create New Server', NULL),
	(1928, 79, 21, 'EOS Action Target Date', '2027-05-21', NULL),
	(1929, 79, 22, 'EOS Remarks', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1930, 79, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1931, 79, 24, 'Timeline', '2027-06-30', NULL),
	(1932, 79, 25, 'Remark', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1933, 79, 26, 'Escalation Trigger', 'Budget Approval', NULL),
	(1934, 79, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1935, 79, 28, 'Summary Status', '1. In Progress', NULL),
	(1936, 79, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1937, 80, 1, 'Name', 'esxs024.corp.example.local', NULL),
	(1938, 80, 2, 'IP Address', '10.120.125.125', NULL),
	(1939, 80, 3, 'IP Address (Normalized)', '10.120.125.125', NULL),
	(1940, 80, 4, 'System Environment', 'Non Operational', NULL),
	(1941, 80, 5, 'Application', 'Virtualization Cluster', NULL),
	(1942, 80, 6, 'Critical', 'Critical', NULL),
	(1943, 80, 7, 'Support Group', 'INFRA', NULL),
	(1944, 80, 8, 'PIC', 'Joko Santoso', NULL),
	(1945, 80, 9, 'OS Normalized', 'VMware ESXi 8.0', NULL),
	(1946, 80, 10, 'EOS OS Date', '2027-10-11', NULL),
	(1947, 80, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1948, 80, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1949, 80, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1950, 80, 14, 'Serial Number', 'J3FE012', NULL),
	(1951, 80, 15, 'Environment', 'Physic', NULL),
	(1952, 80, 16, 'Hardware Vendor', 'IBM', NULL),
	(1953, 80, 17, 'Model', '9009-42A', NULL),
	(1954, 80, 18, 'Lokasi Server', 'DC South', NULL),
	(1955, 80, 19, 'Jenis Jaringan', 'Physic', NULL),
	(1956, 80, 20, 'EOS Action', 'Upgrade Create New Server', NULL),
	(1957, 80, 21, 'EOS Action Target Date', '2027-11-12', NULL),
	(1958, 80, 22, 'EOS Remarks', 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL),
	(1959, 80, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1960, 80, 24, 'Timeline', '2027-11-22', NULL),
	(1961, 80, 25, 'Remark', 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL),
	(1962, 80, 26, 'Escalation Trigger', 'Project Dependency', NULL),
	(1963, 80, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(1964, 80, 28, 'Summary Status', NULL, NULL),
	(1965, 81, 1, 'Name', 'plnoapi05.corp.example.local', NULL),
	(1966, 81, 2, 'IP Address', '10.130.126.132', NULL),
	(1967, 81, 3, 'IP Address (Normalized)', '10.130.126.132', NULL),
	(1968, 81, 4, 'System Environment', 'Production', NULL),
	(1969, 81, 5, 'Application', 'Loan Origination', NULL),
	(1970, 81, 6, 'Critical', 'Moderate', NULL),
	(1971, 81, 7, 'Support Group', 'APPS', NULL),
	(1972, 81, 8, 'PIC', 'Kartika Putri', NULL),
	(1973, 81, 9, 'OS Normalized', 'SUSE Linux Enterprise Server 15 SP5', NULL),
	(1974, 81, 10, 'EOS OS Date', '2027-12-31', NULL),
	(1975, 81, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1976, 81, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1977, 81, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1978, 81, 14, 'Serial Number', 'b99bde6e-9ab9-4097-a891-b273c2c46faa', NULL),
	(1979, 81, 15, 'Environment', 'Virtual', NULL),
	(1980, 81, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1981, 81, 17, 'Model', 'RHEL', NULL),
	(1982, 81, 18, 'Lokasi Server', 'DC South', NULL),
	(1983, 81, 19, 'Jenis Jaringan', 'VPC', NULL),
	(1984, 81, 20, 'EOS Action', NULL, NULL),
	(1985, 81, 21, 'EOS Action Target Date', NULL, NULL),
	(1986, 81, 22, 'EOS Remarks', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(1987, 81, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', NULL, NULL),
	(1988, 81, 24, 'Timeline', NULL, NULL),
	(1989, 81, 25, 'Remark', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(1990, 81, 26, 'Escalation Trigger', NULL, NULL),
	(1991, 81, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(1992, 81, 28, 'Summary Status', NULL, NULL),
	(1993, 82, 1, 'Name', 'pibkdb06.corp.example.local', NULL),
	(1994, 82, 2, 'IP Address', '10.110.127.139', NULL),
	(1995, 82, 3, 'IP Address (Normalized)', '10.110.127.139', NULL),
	(1996, 82, 4, 'Application', 'Internet Banking', NULL),
	(1997, 82, 5, 'Critical', 'Critical', NULL),
	(1998, 82, 6, 'Support Group', 'APPS', NULL),
	(1999, 82, 7, 'PIC', 'Fajar Ramadhan', NULL),
	(2000, 82, 8, 'DB Name', 'Oracle 21c', NULL),
	(2001, 82, 9, 'EOS DB Date', '2027-07-31', NULL),
	(2002, 82, 10, 'Tahun EOS', '3. EOES 2027', NULL),
	(2003, 82, 11, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2004, 82, 12, 'EOES/Nearly?', 'Mendekati', NULL),
	(2005, 82, 13, 'Lokasi Server', 'DC South', NULL),
	(2006, 82, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(2007, 82, 15, 'Timeline', '2027-08-05', NULL),
	(2008, 82, 16, 'Remark', 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL),
	(2009, 82, 17, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2010, 82, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2011, 82, 19, 'Summary Status', 'In Progress Completion', NULL),
	(2012, 82, 20, 'Backup Summary Status per 170626', 'In Progress Completion', NULL),
	(2013, 83, 1, 'Name', 'pvrtbatch08.corp.example.local', NULL),
	(2014, 83, 2, 'IP Address', '10.120.106.142', NULL),
	(2015, 83, 3, 'IP Address (Normalized)', '10.120.106.142', NULL),
	(2016, 83, 4, 'Application', 'Virtualization Cluster', NULL),
	(2017, 83, 5, 'Critical', 'Critical', NULL),
	(2018, 83, 6, 'Support Group', 'INFRA', NULL),
	(2019, 83, 7, 'PIC', 'Teguh Wibowo', NULL),
	(2020, 83, 8, 'DB Name', 'PostgreSQL 15.10', NULL),
	(2021, 83, 9, 'EOS DB Date', '2027-11-11', NULL),
	(2022, 83, 10, 'Tahun EOS', '3. EOES 2027', NULL),
	(2023, 83, 11, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2024, 83, 12, 'EOES/Nearly?', 'Mendekati', NULL),
	(2025, 83, 13, 'Lokasi Server', 'DC South', NULL),
	(2026, 83, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(2027, 83, 15, 'Timeline', '2027-07-25', NULL),
	(2028, 83, 16, 'Remark', 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL),
	(2029, 83, 17, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2030, 83, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2031, 83, 19, 'Summary Status', '2. Done', NULL),
	(2032, 83, 20, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2033, 84, 1, 'Name', 'plnodb21.corp.example.local', NULL),
	(2034, 84, 2, 'IP Address', '10.120.128.146', NULL),
	(2035, 84, 3, 'IP Address (Normalized)', '10.120.128.146', NULL),
	(2036, 84, 4, 'Application', 'Loan Origination', NULL),
	(2037, 84, 5, 'Critical', 'Moderate', NULL),
	(2038, 84, 6, 'Support Group', 'APPS', NULL),
	(2039, 84, 7, 'PIC', 'Kartika Putri', NULL),
	(2040, 84, 8, 'DB Name', 'PostgreSQL 15.10', NULL),
	(2041, 84, 9, 'EOS DB Date', '2027-11-11', NULL),
	(2042, 84, 10, 'Tahun EOS', '3. EOES 2027', NULL),
	(2043, 84, 11, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2044, 84, 12, 'EOES/Nearly?', 'Mendekati', NULL),
	(2045, 84, 13, 'Lokasi Server', 'DC North', NULL);
INSERT INTO public.eos_record_source_values VALUES
	(2046, 84, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Manage', NULL),
	(2047, 84, 15, 'Timeline', '2027-07-14', NULL),
	(2048, 84, 16, 'Remark', 'Akan dilakukan perpanjangan kontrak ATS', NULL),
	(2049, 84, 17, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2050, 84, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2051, 84, 19, 'Summary Status', '1. In Progress', NULL),
	(2052, 85, 1, 'Name', 'phrsdb01.corp.example.local', NULL),
	(2053, 85, 2, 'IP Address', '10.110.115.205', NULL),
	(2054, 85, 3, 'IP Address (Normalized)', '10.110.115.205', NULL),
	(2055, 85, 4, 'Application', 'HR Information System', NULL),
	(2056, 85, 5, 'Critical', 'Non Critical', NULL),
	(2057, 85, 6, 'Support Group', 'DATA', NULL),
	(2058, 85, 7, 'PIC', 'Wulan Sari', NULL),
	(2059, 85, 8, 'DB Name', 'IBM Db2 11.5', NULL),
	(2060, 85, 9, 'EOS DB Date', '2027-04-30', NULL),
	(2061, 85, 10, 'Tahun EOS', '3. EOES 2027', NULL),
	(2062, 85, 11, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2063, 85, 12, 'EOES/Nearly?', 'Mendekati', NULL),
	(2064, 85, 13, 'Lokasi Server', 'DC North', NULL),
	(2065, 85, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(2066, 85, 15, 'Timeline', '2026-12-24', NULL),
	(2067, 85, 16, 'Remark', 'Upgrade in-place dijadwalkan pada window maintenance Q1', NULL),
	(2068, 85, 17, 'Escalation Trigger', NULL, NULL),
	(2069, 85, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(2070, 85, 19, 'Summary Status', '1. In Progress', NULL),
	(2071, 86, 1, 'Name', 'pcbsdb29.corp.example.local', NULL),
	(2072, 86, 2, 'IP Address', '10.120.129.153', NULL),
	(2073, 86, 3, 'IP Address (Normalized)', '10.120.129.153', NULL),
	(2074, 86, 4, 'Application', 'Core Banking System', NULL),
	(2075, 86, 5, 'Critical', 'Critical', NULL),
	(2076, 86, 6, 'Support Group', 'DATA', NULL),
	(2077, 86, 7, 'PIC', 'Arif Hidayat', NULL),
	(2078, 86, 8, 'DB Name', 'PostgreSQL 15.10', NULL),
	(2079, 86, 9, 'EOS DB Date', '2027-11-11', NULL),
	(2080, 86, 10, 'Tahun EOS', '3. EOES 2027', NULL),
	(2081, 86, 11, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2082, 86, 12, 'EOES/Nearly?', 'Mendekati', NULL),
	(2083, 86, 13, 'Lokasi Server', 'DC South', NULL),
	(2084, 86, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2085, 86, 15, 'Timeline', '2027-07-15', NULL),
	(2086, 86, 16, 'Remark', 'Dependensi dengan project migrasi core system', NULL),
	(2087, 86, 17, 'Escalation Trigger', 'Vendor Dependency', NULL),
	(2088, 86, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2089, 86, 19, 'Summary Status', 'In Progress Completion', NULL),
	(2090, 86, 20, 'Backup Summary Status per 170626', 'In Progress Completion', NULL),
	(2091, 87, 1, 'Name', NULL, NULL),
	(2092, 87, 2, 'IP Address', '10,110,130,160', NULL),
	(2093, 87, 3, 'IP Address (Normalized)', '10.110.130.160', NULL),
	(2094, 87, 4, 'Application', 'Mobile Banking Gateway', NULL),
	(2095, 87, 5, 'Critical', 'Critical', NULL),
	(2096, 87, 6, 'Support Group', 'APPS', NULL),
	(2097, 87, 7, 'PIC', 'Fajar Ramadhan', NULL),
	(2098, 87, 8, 'DB Name', 'PostgreSQL 16.6', NULL),
	(2099, 87, 9, 'EOS DB Date', '2028-11-09', NULL),
	(2100, 87, 10, 'Tahun EOS', '4. EOES 2028', NULL),
	(2101, 87, 11, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(2102, 87, 12, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(2103, 87, 13, 'Lokasi Server', 'DC South', NULL),
	(2104, 87, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Manage', NULL),
	(2105, 87, 15, 'Timeline', '2028-07-08', NULL),
	(2106, 87, 16, 'Remark', 'Sedang menyusun dokumen eksepsi untuk persetujuan Direksi', NULL),
	(2107, 87, 17, 'Escalation Trigger', NULL, NULL),
	(2108, 87, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2109, 87, 19, 'Summary Status', '2. Done', NULL),
	(2110, 87, 20, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2111, 88, 1, 'Name', 'pnacbatch09.corp.example.local', NULL),
	(2112, 88, 2, 'IP Address', '10.120.104.128', NULL),
	(2113, 88, 3, 'IP Address (Normalized)', '10.120.104.128', NULL),
	(2114, 88, 4, 'Application', 'Network Access Control', NULL),
	(2115, 88, 5, 'Critical', 'Moderate', NULL),
	(2116, 88, 6, 'Support Group', 'SECOPS', NULL),
	(2117, 88, 7, 'PIC', 'Teguh Wibowo', NULL),
	(2118, 88, 8, 'DB Name', 'Microsoft SQL 2017', NULL),
	(2119, 88, 9, 'EOS DB Date', '2027-10-12', NULL),
	(2120, 88, 10, 'Tahun EOS', '3. EOES 2027', NULL),
	(2121, 88, 11, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2122, 88, 12, 'EOES/Nearly?', 'Mendekati', NULL),
	(2123, 88, 13, 'Lokasi Server', 'DC North', NULL),
	(2124, 88, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(2125, 88, 15, 'Timeline', '2027-10-01', NULL),
	(2126, 88, 16, 'Remark', 'Sudah masuk inisiatif project tahun 2026 dan akan create server baru', NULL),
	(2127, 88, 17, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2128, 88, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(2129, 88, 19, 'Summary Status', '1. In Progress', NULL),
	(2130, 89, 1, 'Name', 'pbdsdb10.corp.example.local', NULL),
	(2131, 89, 2, 'IP Address', '10.130.131.167', NULL),
	(2132, 89, 3, 'IP Address (Normalized)', '10.130.131.167', NULL),
	(2133, 89, 4, 'Application', 'Branch Delivery System', NULL),
	(2134, 89, 5, 'Critical', 'Moderate', NULL),
	(2135, 89, 6, 'Support Group', 'APPS', NULL),
	(2136, 89, 7, 'PIC', 'Indra Wijaya', NULL),
	(2137, 89, 8, 'DB Name', 'IBM Db2 11.5', NULL),
	(2138, 89, 9, 'EOS DB Date', '2027-04-30', NULL),
	(2139, 89, 10, 'Tahun EOS', '3. EOES 2027', NULL),
	(2140, 89, 11, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2141, 89, 12, 'EOES/Nearly?', 'Mendekati', NULL),
	(2142, 89, 13, 'Lokasi Server', 'DC North', NULL),
	(2143, 89, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(2144, 89, 15, 'Timeline', '2027-04-04', NULL),
	(2145, 89, 16, 'Remark', 'Upgrade in-place dijadwalkan pada window maintenance Q1', NULL),
	(2146, 89, 17, 'Escalation Trigger', 'Project Dependency', NULL),
	(2147, 89, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(2148, 89, 19, 'Summary Status', NULL, NULL),
	(2149, 90, 1, 'Name', NULL, NULL),
	(2150, 90, 2, 'IP Address', '10.110.132.174', NULL),
	(2151, 90, 3, 'IP Address (Normalized)', '10.110.132.174', NULL),
	(2152, 90, 4, 'Application', 'Backup Platform', NULL),
	(2153, 90, 5, 'Critical', 'Critical', NULL),
	(2154, 90, 6, 'Support Group', 'INFRA', NULL),
	(2155, 90, 7, 'PIC', 'Lukman Hakim', NULL),
	(2156, 90, 8, 'DB Name', 'MongoDB 7.0', NULL),
	(2157, 90, 9, 'EOS DB Date', '2027-08-31', NULL),
	(2158, 90, 10, 'Tahun EOS', '3. EOES 2027', NULL),
	(2159, 90, 11, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2160, 90, 12, 'EOES/Nearly?', 'Mendekati', NULL),
	(2161, 90, 13, 'Lokasi Server', 'DC North', NULL),
	(2162, 90, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', NULL, NULL),
	(2163, 90, 15, 'Timeline', NULL, NULL),
	(2164, 90, 16, 'Remark', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(2165, 90, 17, 'Escalation Trigger', NULL, NULL),
	(2166, 90, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2167, 90, 19, 'Summary Status', NULL, NULL),
	(2168, 90, 20, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2169, 91, 1, 'Name', 'hw-bkp-000.corp.example.local', NULL),
	(2170, 91, 2, 'IP Address', '10.110.133.181', NULL),
	(2171, 91, 3, 'IP Address (Normalized)', '10.110.133.181', NULL),
	(2172, 91, 4, 'Application', 'Backup Platform', NULL),
	(2173, 91, 5, 'Critical', 'Critical', NULL),
	(2174, 91, 6, 'Support Group', 'INFRA', NULL),
	(2175, 91, 7, 'PIC', 'Lukman Hakim', NULL),
	(2176, 91, 8, 'Serial Number', 'J38C725', NULL),
	(2177, 91, 9, 'Hardware Vendor', 'HPE', NULL),
	(2178, 91, 10, 'Model', 'ProLiant BL460c Gen10', NULL),
	(2179, 91, 11, 'Environment', 'Physic', NULL),
	(2180, 91, 12, 'EOS HW Date', '2027-06-30', NULL),
	(2181, 91, 13, 'Tahun EOS', '3. EOES 2027', NULL),
	(2182, 91, 14, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2183, 91, 15, 'EOES/Nearly?', 'Mendekati', NULL),
	(2184, 91, 16, 'Lokasi Server', 'DC North', NULL),
	(2185, 91, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2186, 91, 18, 'Timeline', '2026-12-23', NULL),
	(2187, 91, 19, 'Remark', 'Dependensi dengan project migrasi core system', NULL),
	(2188, 91, 20, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2189, 91, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2190, 91, 22, 'Summary Status', '1. In Progress', NULL),
	(2191, 91, 23, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2192, 92, 1, 'Name', 'hw-vrt-001.corp.example.local', NULL),
	(2193, 92, 2, 'IP Address', '10.120.134.188', NULL),
	(2194, 92, 3, 'IP Address (Normalized)', '10.120.134.188', NULL),
	(2195, 92, 4, 'Application', 'Virtualization Cluster', NULL),
	(2196, 92, 5, 'Critical', 'Critical', NULL),
	(2197, 92, 6, 'Support Group', 'INFRA', NULL),
	(2198, 92, 7, 'PIC', 'Teguh Wibowo', NULL),
	(2199, 92, 8, 'Serial Number', 'CZ98E2A', NULL),
	(2200, 92, 9, 'Hardware Vendor', 'HPE', NULL),
	(2201, 92, 10, 'Model', 'ProLiant BL460c Gen10', NULL),
	(2202, 92, 11, 'Environment', 'Physic', NULL),
	(2203, 92, 12, 'EOS HW Date', '2027-06-30', NULL),
	(2204, 92, 13, 'Tahun EOS', '3. EOES 2027', NULL),
	(2205, 92, 14, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2206, 92, 15, 'EOES/Nearly?', 'Mendekati', NULL),
	(2207, 92, 16, 'Lokasi Server', 'DC North', NULL),
	(2208, 92, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2209, 92, 18, 'Timeline', '2027-06-14', NULL),
	(2210, 92, 19, 'Remark', 'Dependensi dengan project migrasi core system', NULL),
	(2211, 92, 20, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2212, 92, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2213, 92, 22, 'Summary Status', '1. In Progress', NULL),
	(2214, 92, 23, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2215, 93, 1, 'Name', NULL, NULL),
	(2216, 93, 2, 'IP Address', '10.130.135.195', NULL),
	(2217, 93, 3, 'IP Address (Normalized)', '10.130.135.195', NULL),
	(2218, 93, 4, 'Application', 'Network Access Control', NULL),
	(2219, 93, 5, 'Critical', NULL, NULL),
	(2220, 93, 6, 'Support Group', 'SECOPS', NULL),
	(2221, 93, 7, 'PIC', 'Teguh Wibowo', NULL),
	(2222, 93, 8, 'Serial Number', '8CDCB7D', NULL),
	(2223, 93, 9, 'Hardware Vendor', 'Huawei', NULL),
	(2224, 93, 10, 'Model', 'FusionServer 2288H V5', NULL),
	(2225, 93, 11, 'Environment', 'Physic', NULL),
	(2226, 93, 12, 'EOS HW Date', '2027-08-31', NULL),
	(2227, 93, 13, 'Tahun EOS', '3. EOES 2027', NULL),
	(2228, 93, 14, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2229, 93, 15, 'EOES/Nearly?', 'Mendekati', NULL),
	(2230, 93, 16, 'Lokasi Server', 'DC South', NULL),
	(2231, 93, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2232, 93, 18, 'Timeline', '2027-06-13', NULL),
	(2233, 93, 19, 'Remark', 'Replace dengan perangkat baru, menunggu takeout CMDB', NULL),
	(2234, 93, 20, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2235, 93, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2236, 93, 22, 'Summary Status', '2. Done', NULL),
	(2237, 93, 23, 'Backup Summary Status per 170626', '2. Done', NULL),
	(2238, 94, 1, 'Name', NULL, NULL),
	(2239, 94, 2, 'IP Address', '10.120.136.202', NULL),
	(2240, 94, 3, 'IP Address (Normalized)', '10.120.136.202', NULL),
	(2241, 94, 4, 'Application', 'Security Event Monitoring', NULL),
	(2242, 94, 5, 'Critical', 'Critical', NULL),
	(2243, 94, 6, 'Support Group', 'SECOPS', NULL),
	(2244, 94, 7, 'PIC', 'Sinta Permata', NULL),
	(2245, 94, 8, 'Serial Number', '7N08312', NULL);
INSERT INTO public.eos_record_source_values VALUES
	(2246, 94, 9, 'Hardware Vendor', 'IBM', NULL),
	(2247, 94, 10, 'Model', '9009-42A', NULL),
	(2248, 94, 11, 'Environment', 'Physic', NULL),
	(2249, 94, 12, 'EOS HW Date', '2027-03-13', NULL),
	(2250, 94, 13, 'Tahun EOS', '3. EOES 2027', NULL),
	(2251, 94, 14, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2252, 94, 15, 'EOES/Nearly?', 'Mendekati', NULL),
	(2253, 94, 16, 'Lokasi Server', 'DC South', NULL),
	(2254, 94, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(2255, 94, 18, 'Timeline', '2027-05-23', NULL),
	(2256, 94, 19, 'Remark', 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL),
	(2257, 94, 20, 'Escalation Trigger', NULL, NULL),
	(2258, 94, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2259, 94, 22, 'Summary Status', '1. In Progress', NULL),
	(2260, 94, 23, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2261, 95, 1, 'Name', NULL, NULL),
	(2262, 95, 2, 'IP Address', '10.110.137.209', NULL),
	(2263, 95, 3, 'IP Address (Normalized)', '10.110.137.209', NULL),
	(2264, 95, 4, 'Application', 'Network Access Control', NULL),
	(2265, 95, 5, 'Critical', NULL, NULL),
	(2266, 95, 6, 'Support Group', 'SECOPS', NULL),
	(2267, 95, 7, 'PIC', 'Teguh Wibowo', NULL),
	(2268, 95, 8, 'Serial Number', 'CZE19BC', NULL),
	(2269, 95, 9, 'Hardware Vendor', 'Dell Inc.', NULL),
	(2270, 95, 10, 'Model', 'PowerEdge R740xd', NULL),
	(2271, 95, 11, 'Environment', 'Physic', NULL),
	(2272, 95, 12, 'EOS HW Date', '2027-03-04', NULL),
	(2273, 95, 13, 'Tahun EOS', '3. EOES 2027', NULL),
	(2274, 95, 14, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2275, 95, 15, 'EOES/Nearly?', 'Mendekati', NULL),
	(2276, 95, 16, 'Lokasi Server', 'DC South', NULL),
	(2277, 95, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2278, 95, 18, 'Timeline', '2027-03-19', NULL),
	(2279, 95, 19, 'Remark', 'Aplikasi akan dimatikan setelah migrasi data selesai', NULL),
	(2280, 95, 20, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2281, 95, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(2282, 95, 22, 'Summary Status', NULL, NULL),
	(2283, 95, 23, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2284, 96, 1, 'Name', 'hw-dir-005.corp.example.local', NULL),
	(2285, 96, 2, 'IP Address', '10.120.138.216', NULL),
	(2286, 96, 3, 'IP Address (Normalized)', '10.120.138.216', NULL),
	(2287, 96, 4, 'Application', 'Directory Services', NULL),
	(2288, 96, 5, 'Critical', NULL, NULL),
	(2289, 96, 6, 'Support Group', 'INFRA', NULL),
	(2290, 96, 7, 'PIC', 'Joko Santoso', NULL),
	(2291, 96, 8, 'Serial Number', '99750FC', NULL),
	(2292, 96, 9, 'Hardware Vendor', 'Dell Inc.', NULL),
	(2293, 96, 10, 'Model', 'PowerEdge R640', NULL),
	(2294, 96, 11, 'Environment', 'Physic', NULL),
	(2295, 96, 12, 'EOS HW Date', '2027-01-31', NULL),
	(2296, 96, 13, 'Tahun EOS', '3. EOES 2027', NULL),
	(2297, 96, 14, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2298, 96, 15, 'EOES/Nearly?', 'Mendekati', NULL),
	(2299, 96, 16, 'Lokasi Server', 'DC South', NULL),
	(2300, 96, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2301, 96, 18, 'Timeline', '2027-03-15', NULL),
	(2302, 96, 19, 'Remark', 'Aplikasi akan dimatikan setelah migrasi data selesai', NULL),
	(2303, 96, 20, 'Escalation Trigger', NULL, NULL),
	(2304, 96, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2305, 96, 22, 'Summary Status', '3. Pending', NULL),
	(2306, 96, 23, 'Backup Summary Status per 170626', '3. Pending', NULL),
	(2307, 97, 1, 'Name', NULL, NULL),
	(2308, 97, 2, 'IP Address', '10.110.139.223', NULL),
	(2309, 97, 3, 'IP Address (Normalized)', '10.110.139.223', NULL),
	(2310, 97, 4, 'Application', 'Email & Collaboration', NULL),
	(2311, 97, 5, 'Critical', 'Moderate', NULL),
	(2312, 97, 6, 'Support Group', 'EUC', NULL),
	(2313, 97, 7, 'PIC', 'Rizky Maulana', NULL),
	(2314, 97, 8, 'Serial Number', '99CD6E0', NULL),
	(2315, 97, 9, 'Hardware Vendor', 'HPE', NULL),
	(2316, 97, 10, 'Model', 'ProLiant DL380 Gen10', NULL),
	(2317, 97, 11, 'Environment', 'Physic', NULL),
	(2318, 97, 12, 'EOS HW Date', '2028-01-31', NULL),
	(2319, 97, 13, 'Tahun EOS', '4. EOES 2028', NULL),
	(2320, 97, 14, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(2321, 97, 15, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(2322, 97, 16, 'Lokasi Server', 'DC North', NULL),
	(2323, 97, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(2324, 97, 18, 'Timeline', '2027-09-24', NULL),
	(2325, 97, 19, 'Remark', 'Upgrade in-place dijadwalkan pada window maintenance Q1', NULL),
	(2326, 97, 20, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2327, 97, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(2328, 97, 22, 'Summary Status', 'In Progress Completion', NULL),
	(2329, 97, 23, 'Backup Summary Status per 170626', 'In Progress Completion', NULL),
	(2330, 98, 1, 'Name', NULL, NULL),
	(2331, 98, 2, 'IP Address', '10.130.140.230', NULL),
	(2332, 98, 3, 'IP Address (Normalized)', '10.130.140.230', NULL),
	(2333, 98, 4, 'Application', 'Loan Origination', NULL),
	(2334, 98, 5, 'Critical', 'Moderate', NULL),
	(2335, 98, 6, 'Support Group', 'INFRA', NULL),
	(2336, 98, 7, 'PIC', 'Kartika Putri', NULL),
	(2337, 98, 8, 'Serial Number', 'J3A6D26', NULL),
	(2338, 98, 9, 'Hardware Vendor', 'IBM', NULL),
	(2339, 98, 10, 'Model', '9009-42A', NULL),
	(2340, 98, 11, 'Environment', 'Physic', NULL),
	(2341, 98, 12, 'EOS HW Date', '2027-03-13', NULL),
	(2342, 98, 13, 'Tahun EOS', '3. EOES 2027', NULL),
	(2343, 98, 14, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2344, 98, 15, 'EOES/Nearly?', 'Mendekati', NULL),
	(2345, 98, 16, 'Lokasi Server', 'DC North', NULL),
	(2346, 98, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2347, 98, 18, 'Timeline', NULL, NULL),
	(2348, 98, 19, 'Remark', 'Aplikasi akan dimatikan setelah migrasi data selesai', NULL),
	(2349, 98, 20, 'Escalation Trigger', 'Project Dependency', NULL),
	(2350, 98, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2351, 98, 22, 'Summary Status', '2. Done', NULL),
	(2352, 98, 23, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2353, 99, 1, 'Name', 'hw-prc-008.corp.example.local', NULL),
	(2354, 99, 2, 'IP Address', '10.130.141.237', NULL),
	(2355, 99, 3, 'IP Address (Normalized)', '10.130.141.237', NULL),
	(2356, 99, 4, 'Application', 'Procurement Portal', NULL),
	(2357, 99, 5, 'Critical', 'Non Critical', NULL),
	(2358, 99, 6, 'Support Group', 'INFRA', NULL),
	(2359, 99, 7, 'PIC', 'Rizky Maulana', NULL),
	(2360, 99, 8, 'Serial Number', '8C6E2E6', NULL),
	(2361, 99, 9, 'Hardware Vendor', 'Dell Inc.', NULL),
	(2362, 99, 10, 'Model', 'PowerEdge R750', NULL),
	(2363, 99, 11, 'Environment', 'Physic', NULL),
	(2364, 99, 12, 'EOS HW Date', '2028-10-31', NULL),
	(2365, 99, 13, 'Tahun EOS', '4. EOES 2028', NULL),
	(2366, 99, 14, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(2367, 99, 15, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(2368, 99, 16, 'Lokasi Server', 'DC North', NULL),
	(2369, 99, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Manage', NULL),
	(2370, 99, 18, 'Timeline', '2028-05-13', NULL),
	(2371, 99, 19, 'Remark', 'Mempertimbangkan opsi extended support dari vendor', NULL),
	(2372, 99, 20, 'Escalation Trigger', 'Project Dependency', NULL),
	(2373, 99, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(2374, 99, 22, 'Summary Status', 'Waiting Vendor', NULL),
	(2375, 99, 23, 'Backup Summary Status per 170626', 'Waiting Vendor', NULL),
	(2376, 100, 1, 'Name', NULL, NULL),
	(2377, 100, 2, 'IP Address', '10.130.142.244', NULL),
	(2378, 100, 3, 'IP Address (Normalized)', '10.130.142.244', NULL),
	(2379, 100, 4, 'Application', 'Regulatory Reporting', NULL),
	(2380, 100, 5, 'Critical', 'Moderate', NULL),
	(2381, 100, 6, 'Support Group', 'DATA', NULL),
	(2382, 100, 7, 'PIC', 'Putri Ayu Lestari', NULL),
	(2383, 100, 8, 'Serial Number', '8CEB8FE', NULL),
	(2384, 100, 9, 'Hardware Vendor', 'Huawei', NULL),
	(2385, 100, 10, 'Model', 'FusionServer Pro CH121 V5', NULL),
	(2386, 100, 11, 'Environment', 'Physic', NULL),
	(2387, 100, 12, 'EOS HW Date', '2028-09-30', NULL),
	(2388, 100, 13, 'Tahun EOS', '4. EOES 2028', NULL),
	(2389, 100, 14, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(2390, 100, 15, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(2391, 100, 16, 'Lokasi Server', 'DC South', NULL),
	(2392, 100, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2393, 100, 18, 'Timeline', '2028-04-28', NULL),
	(2394, 100, 19, 'Remark', 'Replace dengan perangkat baru, menunggu takeout CMDB', NULL),
	(2395, 100, 20, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2396, 100, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(2397, 100, 22, 'Summary Status', 'In Progress Completion', NULL),
	(2398, 100, 23, 'Backup Summary Status per 170626', 'In Progress Completion', NULL),
	(2399, 101, 1, 'Name', 'hw-rgr-010.corp.example.local', NULL),
	(2400, 101, 2, 'IP Address', '10.130.143.101', NULL),
	(2401, 101, 3, 'IP Address (Normalized)', '10.130.143.101', NULL),
	(2402, 101, 4, 'Application', 'Regulatory Reporting', NULL),
	(2403, 101, 5, 'Critical', NULL, NULL),
	(2404, 101, 6, 'Support Group', 'DATA', NULL),
	(2405, 101, 7, 'PIC', 'Putri Ayu Lestari', NULL),
	(2406, 101, 8, 'Serial Number', 'CZ81D4C', NULL),
	(2407, 101, 9, 'Hardware Vendor', 'Huawei', NULL),
	(2408, 101, 10, 'Model', 'FusionServer Pro CH121 V5', NULL),
	(2409, 101, 11, 'Environment', 'Physic', NULL),
	(2410, 101, 12, 'EOS HW Date', '2028-09-30', NULL),
	(2411, 101, 13, 'Tahun EOS', '4. EOES 2028', NULL),
	(2412, 101, 14, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(2413, 101, 15, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(2414, 101, 16, 'Lokasi Server', 'DC North', NULL),
	(2415, 101, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2416, 101, 18, 'Timeline', '2028-07-22', NULL),
	(2417, 101, 19, 'Remark', 'Server sudah tidak digunakan, menunggu proses decommission', NULL),
	(2418, 101, 20, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2419, 101, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(2420, 101, 22, 'Summary Status', '1. In Progress', NULL),
	(2421, 101, 23, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2422, 102, 1, 'Name', 'ptrsapp07.corp.example.local', NULL),
	(2423, 102, 2, 'IP Address', '10.110.240.17', NULL),
	(2424, 102, 3, 'IP Address (Normalized)', '10.110.240.17', NULL),
	(2425, 102, 4, 'System Environment', 'Production', NULL),
	(2426, 102, 5, 'Application', 'Treasury Management', NULL),
	(2427, 102, 6, 'Critical', 'Critical', NULL),
	(2428, 102, 7, 'Support Group', 'APPS', NULL),
	(2429, 102, 8, 'PIC', 'Indra Wijaya', NULL),
	(2430, 102, 9, 'OS', 'Windows Server', NULL),
	(2431, 102, 10, 'OS Version', '2012 R2', NULL),
	(2432, 102, 11, 'EOS OS Date', '2023-10-10', NULL),
	(2433, 102, 12, 'Tahun EOS', '1. Sudah EOES', NULL),
	(2434, 102, 13, 'Kategori Nota tahun', 'EOES', NULL),
	(2435, 102, 14, 'EOES/Nearly?', 'EOES', NULL),
	(2436, 102, 15, 'Serial Number', '4a1c9e2b-7d35-4f0a-9b6e-2f8d1c3e5a70', NULL),
	(2437, 102, 16, 'Environment', 'Virtual', NULL),
	(2438, 102, 17, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(2439, 102, 18, 'Model', 'VMware Virtual Platform', NULL),
	(2440, 102, 19, 'Lokasi Server', 'DC North', NULL),
	(2441, 102, 20, 'Jenis Jaringan', 'Konven', NULL),
	(2442, 102, 21, 'EOS Action', 'Upgrade Create New Server', NULL),
	(2443, 102, 22, 'EOS Remarks', 'Aplikasi treasury belum kompatibel dengan Windows Server 2022', NULL),
	(2444, 102, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(2445, 102, 24, 'Timeline', '2026-10-18', NULL);
INSERT INTO public.eos_record_source_values VALUES
	(2446, 102, 25, 'Remark', 'Migrasi ke server baru tertunda, menunggu kesiapan vendor aplikasi', NULL),
	(2447, 102, 26, 'Escalation Trigger', 'Vendor Dependency', NULL),
	(2448, 102, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(2449, 102, 28, 'Summary Status', '1. In Progress', NULL),
	(2450, 103, 1, 'Name', 'pcdhdb31.corp.example.local', NULL),
	(2451, 103, 2, 'IP Address', '10.120.241.31', NULL),
	(2452, 103, 3, 'IP Address (Normalized)', '10.120.241.31', NULL),
	(2453, 103, 4, 'Application', 'Customer Data Hub', NULL),
	(2454, 103, 5, 'Critical', 'Moderate', NULL),
	(2455, 103, 6, 'Support Group', 'DATA', NULL),
	(2456, 103, 7, 'PIC', 'Nadia Rahmawati', NULL),
	(2457, 103, 8, 'DB Name', 'Microsoft SQL 2014', NULL),
	(2458, 103, 9, 'EOS DB Date', '2024-07-09', NULL),
	(2459, 103, 10, 'Tahun EOS', '1. Sudah EOES', NULL),
	(2460, 103, 11, 'Kategori Nota tahun', 'EOES', NULL),
	(2461, 103, 12, 'EOES/Nearly?', 'EOES', NULL),
	(2462, 103, 13, 'Lokasi Server', 'DC South', NULL),
	(2463, 103, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Manage', NULL),
	(2464, 103, 15, 'Timeline', '2027-01-31', NULL),
	(2465, 103, 16, 'Remark', 'ESU sudah dibeli sampai akhir tahun berjalan', NULL),
	(2466, 103, 17, 'Escalation Trigger', 'Budget Approval', NULL),
	(2467, 103, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(2468, 103, 19, 'Summary Status', '1. In Progress', NULL),
	(2469, 104, 1, 'Name', 'hw-bkp-901.corp.example.local', NULL),
	(2470, 104, 2, 'IP Address', '10.130.242.9', NULL),
	(2471, 104, 3, 'IP Address (Normalized)', '10.130.242.9', NULL),
	(2472, 104, 4, 'Application', 'Backup Platform', NULL),
	(2473, 104, 5, 'Critical', 'Critical', NULL),
	(2474, 104, 6, 'Support Group', 'INFRA', NULL),
	(2475, 104, 7, 'PIC', 'Lukman Hakim', NULL),
	(2476, 104, 8, 'Serial Number', 'CZ2DL9G9A1', NULL),
	(2477, 104, 9, 'Hardware Vendor', 'HPE', NULL),
	(2478, 104, 10, 'Model', 'ProLiant DL380 Gen9', NULL),
	(2479, 104, 11, 'Environment', 'Physic', NULL),
	(2480, 104, 12, 'EOS HW Date', '2025-07-31', NULL),
	(2481, 104, 13, 'Tahun EOS', '1. Sudah EOES', NULL),
	(2482, 104, 14, 'Kategori Nota tahun', 'EOES', NULL),
	(2483, 104, 15, 'EOES/Nearly?', 'EOES', NULL),
	(2484, 104, 16, 'Lokasi Server', 'DC North', NULL),
	(2485, 104, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', NULL, NULL),
	(2486, 104, 18, 'Timeline', NULL, NULL),
	(2487, 104, 19, 'Remark', 'Belum ada action plan dari SME', NULL),
	(2488, 104, 20, 'Escalation Trigger', 'No Action Plan', NULL),
	(2489, 104, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2490, 104, 22, 'Summary Status', NULL, NULL);


--
-- Data for Name: eos_status_snapshots; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.eos_status_snapshots VALUES
	(36, 57, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:18.889'),
	(37, 58, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:18.896'),
	(38, 60, '2026-06-17', 'Backup Summary Status per 170626', 'In Progress Completion', NULL, '2026-12-02 02:55:18.909'),
	(39, 61, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:18.916'),
	(40, 63, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:18.929'),
	(41, 64, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:18.936'),
	(42, 66, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:18.95'),
	(43, 68, '2026-06-17', 'Backup Summary Status per 170626', '#N/A', NULL, '2026-12-02 02:55:18.961'),
	(44, 69, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:18.968'),
	(45, 70, '2026-06-17', 'Backup Summary Status per 170626', 'In Progress Completion', NULL, '2026-12-02 02:55:18.974'),
	(46, 71, '2026-06-17', 'Backup Summary Status per 170626', '#N/A', NULL, '2026-12-02 02:55:18.981'),
	(47, 72, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:18.988'),
	(48, 73, '2026-06-17', 'Backup Summary Status per 170626', '4. On Hold', NULL, '2026-12-02 02:55:18.994'),
	(49, 74, '2026-06-17', 'Backup Summary Status per 170626', 'In Progress Completion', NULL, '2026-12-02 02:55:19'),
	(50, 75, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:19.005'),
	(51, 76, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:19.012'),
	(52, 77, '2026-06-17', 'Backup Summary Status per 170626', '#N/A', NULL, '2026-12-02 02:55:19.018'),
	(53, 78, '2026-06-17', 'Backup Summary Status per 170626', 'In Progress Completion', NULL, '2026-12-02 02:55:19.023'),
	(54, 79, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:19.029'),
	(55, 82, '2026-06-17', 'Backup Summary Status per 170626', 'In Progress Completion', NULL, '2026-12-02 02:55:19.046'),
	(56, 83, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:19.051'),
	(57, 86, '2026-06-17', 'Backup Summary Status per 170626', 'In Progress Completion', NULL, '2026-12-02 02:55:19.068'),
	(58, 87, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:19.072'),
	(59, 90, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:19.086'),
	(60, 91, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:19.093'),
	(61, 92, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:19.098'),
	(62, 93, '2026-06-17', 'Backup Summary Status per 170626', '2. Done', NULL, '2026-12-02 02:55:19.104'),
	(63, 94, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:19.108'),
	(64, 95, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:19.114'),
	(65, 96, '2026-06-17', 'Backup Summary Status per 170626', '3. Pending', NULL, '2026-12-02 02:55:19.121'),
	(66, 97, '2026-06-17', 'Backup Summary Status per 170626', 'In Progress Completion', NULL, '2026-12-02 02:55:19.126'),
	(67, 98, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:19.131'),
	(68, 99, '2026-06-17', 'Backup Summary Status per 170626', 'Waiting Vendor', NULL, '2026-12-02 02:55:19.136'),
	(69, 100, '2026-06-17', 'Backup Summary Status per 170626', 'In Progress Completion', NULL, '2026-12-02 02:55:19.142'),
	(70, 101, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 02:55:19.146');


--
-- Data for Name: hardware_model_eos; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.hardware_model_eos VALUES
	(31, 'Dell Inc.', 'PowerEdge R740xd', 'Rack Server', 'poweredge r740xd', '2027-03-04', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 02:55:18.824', '2026-12-02 02:55:18.824'),
	(32, 'Dell Inc.', 'PowerEdge R740', 'Rack Server', 'poweredge r740', '2027-03-04', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 02:55:18.824', '2026-12-02 02:55:18.824'),
	(33, 'Dell Inc.', 'PowerEdge R640', 'Rack Server', 'poweredge r640', '2027-01-31', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 02:55:18.824', '2026-12-02 02:55:18.824'),
	(34, 'Dell Inc.', 'PowerEdge MX740c', 'Blade Server', 'poweredge mx740c', '2028-06-30', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 02:55:18.824', '2026-12-02 02:55:18.824'),
	(35, 'HPE', 'ProLiant BL460c Gen10', 'Blade Server', 'proliant bl460c gen10', '2027-06-30', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 02:55:18.824', '2026-12-02 02:55:18.824'),
	(36, 'HPE', 'Synergy 480 Gen10', 'Blade Server', 'synergy 480 gen10', '2028-07-31', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 02:55:18.824', '2026-12-02 02:55:18.824'),
	(37, 'HPE', 'ProLiant DL360 Gen10', 'Rack Server', 'proliant dl360 gen10', '2026-12-31', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 02:55:18.824', '2026-12-02 02:55:18.824'),
	(38, 'IBM', '9009-42A', 'Rack Server', '9009-42a', '2027-03-13', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 02:55:18.824', '2026-12-02 02:55:18.824'),
	(39, 'Huawei', 'FusionServer Pro CH121 V5', 'Blade Server', 'fusionserver pro ch121 v5', '2028-09-30', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 02:55:18.824', '2026-12-02 02:55:18.824'),
	(40, 'Huawei', 'FusionServer 2288H V5', 'Rack Server', 'fusionserver 2288h v5', '2027-08-31', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 02:55:18.824', '2026-12-02 02:55:18.824'),
	(41, 'Check Point', 'Smart-1 5150', 'Security Appliance', 'smart-1 5150', '2027-09-30', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 02:55:18.824', '2026-12-02 02:55:18.824'),
	(42, 'Cisco', 'UCS B200 M5', 'Blade Server', 'ucs b200 m5', '2028-05-31', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 02:55:18.824', '2026-12-02 02:55:18.824');


--
-- Data for Name: import_column_mappings; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: import_logs; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: import_row_results; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: inventory_items; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.inventory_items VALUES
	(62, '10.130.101.107', '10.130.101.107', 'patmbatch20.corp.example.local', 'Application', 'Production', 'ATM Monitoring', 'Application', 'Moderate', 'SECOPS', 'Galih Pratama', 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', '2028-06-30', '2028-06-30', 4, 32, 3000, 'VMware Virtual Platform', 'VMware, Inc.', 'Linux', 'Virtual', 'DC South', 'Konven', NULL, NULL, 'ip:10.130.101.107|h:patmbatch20.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(63, '10.130.102.114', '10.130.102.114', 'pcdhdb24.corp.example.local', 'Application', 'Production', 'Customer Data Hub', 'Database', 'Moderate', 'DATA', 'Nadia Rahmawati', 'CentOS Stream 9', 'CentOS Stream', '9', '2027-05-31', '2027-05-31', 4, 64, 500, 'VMware Virtual Platform', 'VMware, Inc.', 'Linux', 'Virtual', 'DC North', 'Konven-OLVM', 'PostgreSQL', NULL, 'ip:10.130.102.114|h:pcdhdb24.corp.example.local|db:postgresql', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(64, '10.120.103.121', '10.120.103.121', 'uemlapp08', 'Application', 'Non Production', 'Email & Collaboration', 'Application', 'Moderate', 'EUC', 'Rizky Maulana', 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', '2028-06-30', '2028-06-30', 4, 8, 3000, 'VMware Virtual Platform', 'oVirt', 'Linux', 'Virtual', 'DC North', 'VPC-OLVM', NULL, NULL, 'ip:10.120.103.121|h:uemlapp08|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(65, '10.120.104.128', '10.120.104.128', 'pnacbatch09.corp.example.local', 'Application', 'Production', 'Network Access Control', 'Database', 'Moderate', 'SECOPS', 'Teguh Wibowo', 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', '2027-04-30', '2027-04-30', 4, 128, 2000, 'RHEL', 'oVirt', 'Linux', 'Virtual', 'DC North', 'VPC', 'Microsoft SQL Server', '2017', 'ip:10.120.104.128|h:pnacbatch09.corp.example.local|db:microsoft sql server', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(66, '10.130.105.135', '10.130.105.135', 'plnoapp23.corp.example.local', 'Application', 'Production', 'Loan Origination', 'Application', 'Moderate', 'APPS', 'Kartika Putri', 'Windows Server 2016', 'Windows Server', '2016', '2027-01-12', '2027-01-12', 4, 32, 1000, 'VMware Virtual Platform', 'VMware, Inc.', 'Windows', 'Virtual', 'DC North', 'Konven', NULL, NULL, 'ip:10.130.105.135|h:plnoapp23.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(67, '10.120.106.142', '10.120.106.142', 'pvrtbatch08.corp.example.local', 'Infrastructure', 'Production', 'Virtualization Cluster', 'Database', 'Critical', 'INFRA', 'Joko Santoso', 'AIX 7.3 TL2', 'AIX', '7.3 TL2', '2027-11-30', '2027-11-30', 4, 128, 2000, 'ProLiant BL460c Gen10', 'HPE', 'AIX', 'Physic', 'DC South', 'Physic', 'PostgreSQL', '15.10', 'ip:10.120.106.142|h:pvrtbatch08.corp.example.local|db:postgresql', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(68, '10.130.107.149', '10.130.107.149', 'psemapi14', 'Application', 'Production', 'Security Event Monitoring', 'Application', 'Critical', 'SECOPS', 'Sinta Permata', 'Windows Server 2016', 'Windows Server', '2016', '2027-01-12', '2027-01-12', 2, 32, 1000, 'RHEL', 'oVirt', 'Windows', 'Virtual', 'DC North', 'VPC-OLVM', NULL, NULL, 'ip:10.130.107.149|h:psemapi14|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(69, '10.110.108.156', '10.110.108.156', 'pmbgweb15', 'Application', 'Production', 'Mobile Banking Gateway', 'Web', 'Critical', 'APPS', 'Hana Safitri', 'Red Hat Enterprise Linux 9.6', 'Red Hat Enterprise Linux', '9.6', '2027-05-31', '2027-05-31', 2, 64, 3000, 'VMware Virtual Platform', 'oVirt', 'Linux', 'Virtual', 'DC South', 'Konven-OLVM', NULL, NULL, 'ip:10.110.108.156|h:pmbgweb15|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(70, '10.110.109.163', '10.110.109.163', 'pibkweb01.corp.example.local', 'Application', 'Production', 'Internet Banking', 'Web', 'Critical', 'APPS', 'Fajar Ramadhan', 'Red Hat Enterprise Linux 9.6', 'Red Hat Enterprise Linux', '9.6', '2027-05-31', '2027-05-31', 16, 32, 1000, 'VMware Virtual Platform', 'VMware, Inc.', 'Linux', 'Virtual', 'DC North', 'VPC-OLVM', NULL, NULL, 'ip:10.110.109.163|h:pibkweb01.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(71, '10.120.110.170', '10.120.110.170', 'bkpnode65s7616', 'Infrastructure', 'Non Production', 'Backup Platform', 'Application', 'Critical', 'INFRA', 'Lukman Hakim', 'Backup Appliance OS 9.4.2', 'Backup Appliance OS', '9.4.2', '2027-01-14', '2027-01-14', 32, 8, 500, NULL, 'Unknown', 'Appliance', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.120.110.170|h:bkpnode65s7616|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(72, '10.130.111.177', '10.130.111.177', 'dhrsdb05', 'Application', 'Non Production', 'HR Information System', 'Database', 'Non Critical', 'APPS', 'Wulan Sari', 'AIX 7.3 TL2', 'AIX', '7.3 TL2', '2027-11-30', '2027-11-30', 4, 64, 500, 'Synergy 480 Gen10', 'HPE', 'AIX', 'Physic', 'DC North', 'Physic', 'PostgreSQL', NULL, 'ip:10.130.111.177|h:dhrsdb05|db:postgresql', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(73, '10.120.112.184', '10.120.112.184', 'pbdadb15', 'Application', 'Production', 'Big Data Analytics', 'Database', 'Moderate', 'DATA', 'Oki Firmansyah', 'Oracle Linux 7.9', 'Oracle Linux', '7.9', '2028-06-30', '2028-06-30', 4, 32, 3000, 'RHEL', 'oVirt', 'Linux', 'Virtual', 'DC North', 'VPC-OLVM', 'PostgreSQL', NULL, 'ip:10.120.112.184|h:pbdadb15|db:postgresql', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(74, '10.110.113.191', '10.110.113.191', 'dprcbatch18', 'Application', 'Non Production', 'Procurement Portal', 'Application', 'Non Critical', 'APPS', 'Rizky Maulana', 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', '2028-06-30', '2028-06-30', 2, 8, 1000, 'RHEL', 'VMware, Inc.', 'Linux', 'Virtual', 'DC South', 'VPC', NULL, NULL, 'ip:10.110.113.191|h:dprcbatch18|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(75, '10.120.114.198', '10.120.114.198', 'peppbatch02.corp.example.local', 'Application', 'Production', 'Endpoint Protection', 'Application', 'Moderate', 'SECOPS', 'Sinta Permata', 'SUSE Linux Enterprise Server 15 SP4', 'SUSE Linux Enterprise Server', '15 SP4', '2026-12-31', '2026-12-31', 2, 16, 1000, 'RHEL', 'oVirt', 'Linux', 'Virtual', 'DC South', 'Konven', NULL, NULL, 'ip:10.120.114.198|h:peppbatch02.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(76, '10.110.115.205', '10.110.115.205', 'phrsdb01.corp.example.local', 'Application', 'Production', 'HR Information System', 'Database', 'Non Critical', 'APPS', 'Wulan Sari', 'Windows Server 2016', 'Windows Server', '2016', '2027-01-12', '2027-01-12', 32, 128, 1000, 'VMware Virtual Platform', 'oVirt', 'Windows', 'Virtual', 'DC North', 'Konven-OLVM', 'IBM Db2', '11.5', 'ip:10.110.115.205|h:phrsdb01.corp.example.local|db:ibm db2', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(77, '10.110.116.212', '10.110.116.212', 'upswdb18.corp.example.local', 'Application', 'Non Production', 'Payment Switching', 'Database', 'Critical', 'APPS', 'Galih Pratama', 'Oracle Linux 7.9', 'Oracle Linux', '7.9', '2028-06-30', '2028-06-30', 32, 64, 2000, 'VMware Virtual Platform', 'VMware, Inc.', 'Linux', 'Virtual', 'DC North', 'Konven', 'Oracle', NULL, 'ip:10.110.116.212|h:upswdb18.corp.example.local|db:oracle', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(78, '10.110.117.219', '10.110.117.219', 'esxn016.corp.example.local', 'Infrastructure', 'Production', 'Virtualization Cluster', 'Application', 'Critical', 'INFRA', 'Joko Santoso', 'VMware ESXi 8.0', 'VMware ESXi', '8.0', '2027-10-11', '2027-10-11', 32, 64, 250, 'ProLiant DL380 Gen10', 'HPE', 'VMware', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.110.117.219|h:esxn016.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(79, '10.120.118.226', '10.120.118.226', 'phrsweb01', 'Application', 'Production', 'HR Information System', 'Web', 'Non Critical', 'APPS', 'Wulan Sari', 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', '2027-04-30', '2027-04-30', 2, 64, 250, 'RHEL', 'VMware, Inc.', 'Linux', 'Virtual', 'DC North', 'Konven-OLVM', NULL, NULL, 'ip:10.120.118.226|h:phrsweb01|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(80, '10.120.119.233', '10.120.119.233', 'bkpnode47s4508', 'Infrastructure', 'Production', 'Backup Platform', 'Application', 'Critical', 'INFRA', 'Lukman Hakim', 'Backup Appliance OS 9.4.2', 'Backup Appliance OS', '9.4.2', '2027-01-14', '2027-01-14', 16, 128, 3000, NULL, 'Unknown', 'Appliance', 'Physic', 'DC South', 'Physic', NULL, NULL, 'ip:10.120.119.233|h:bkpnode47s4508|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(81, '10.110.120.240', '10.110.120.240', 'phrsapi12', 'Application', 'Production', 'HR Information System', 'Application', 'Non Critical', 'APPS', 'Wulan Sari', 'Windows Server 2016', 'Windows Server', '2016', '2027-01-12', '2027-01-12', 8, 16, 250, 'RHEL', 'VMware, Inc.', 'Windows', 'Virtual', 'DC North', 'Konven', NULL, NULL, 'ip:10.110.120.240|h:phrsapi12|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(82, '10.110.121.247', '10.110.121.247', 'ncrdapi18.corp.example.local', 'Application', 'To be Production', 'Card Management', 'Application', 'Critical', 'APPS', 'Hana Safitri', 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', '2028-06-30', '2028-06-30', 4, 16, 100, 'RHEL', 'oVirt', 'Linux', 'Virtual', 'DC South', 'VPC', NULL, NULL, 'ip:10.110.121.247|h:ncrdapi18.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(83, '10.130.122.104', '10.130.122.104', 'esxn021.corp.example.local', 'Infrastructure', 'Non Production', 'Virtualization Cluster', 'Application', 'Critical', 'INFRA', 'Joko Santoso', 'VMware ESXi 8.0', 'VMware ESXi', '8.0', '2027-10-11', '2027-10-11', 32, 64, 500, 'UCS B200 M5', 'Cisco', 'VMware', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.130.122.104|h:esxn021.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(84, '10.110.123.111', '10.110.123.111', 'pcdhdb03', 'Application', 'Production', 'Customer Data Hub', 'Database', 'Moderate', 'DATA', 'Nadia Rahmawati', 'Debian 12', 'Debian', '12', '2028-06-10', '2028-06-10', 8, 64, 500, 'ProLiant DL380 Gen10', 'HPE', 'Linux', 'Physic', 'DC South', 'Physic', 'Microsoft SQL', NULL, 'ip:10.110.123.111|h:pcdhdb03|db:microsoft sql', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(85, '10.130.124.118', '10.130.124.118', 'pvrtbatch13.corp.example.local', 'Infrastructure', 'Production', 'Virtualization Cluster', 'Application', 'Critical', 'INFRA', 'Teguh Wibowo', 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', '2027-04-30', '2027-04-30', 2, 8, 1000, 'VMware Virtual Platform', 'oVirt', 'Linux', 'Virtual', 'DC South', 'VPC-OLVM', NULL, NULL, 'ip:10.130.124.118|h:pvrtbatch13.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(86, '10.120.125.125', '10.120.125.125', 'esxs024.corp.example.local', 'Infrastructure', 'To be Production', 'Virtualization Cluster', 'Application', 'Critical', 'INFRA', 'Joko Santoso', 'VMware ESXi 8.0', 'VMware ESXi', '8.0', '2027-10-11', '2027-10-11', 16, 128, 100, '9009-42A', 'IBM', 'VMware', 'Physic', 'DC South', 'Physic', NULL, NULL, 'ip:10.120.125.125|h:esxs024.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(87, '10.130.126.132', '10.130.126.132', 'plnoapi05.corp.example.local', 'Application', 'Production', 'Loan Origination', 'Application', 'Moderate', 'APPS', 'Kartika Putri', 'SUSE Linux Enterprise Server 15 SP5', 'SUSE Linux Enterprise Server', '15 SP5', '2027-12-31', '2027-12-31', 4, 16, 2000, 'RHEL', 'VMware, Inc.', 'Linux', 'Virtual', 'DC South', 'VPC', NULL, NULL, 'ip:10.130.126.132|h:plnoapi05.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(88, '10.110.127.139', '10.110.127.139', 'pibkdb06', 'Application', 'Production', 'Internet Banking', 'Database', 'Critical', 'APPS', 'Fajar Ramadhan', 'SUSE Linux Enterprise Server 15 SP4', 'SUSE Linux Enterprise Server', '15 SP4', '2026-12-31', '2026-12-31', 32, 32, 1000, 'VMware Virtual Platform', 'VMware, Inc.', 'Linux', 'Virtual', 'DC South', 'Konven-OLVM', 'Oracle', '21c', 'ip:10.110.127.139|h:pibkdb06|db:oracle', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(89, '10.120.128.146', '10.120.128.146', 'plnodb21.corp.example.local', 'Application', 'Production', 'Loan Origination', 'Database', 'Moderate', 'APPS', 'Kartika Putri', 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', '2027-04-30', '2027-04-30', 32, 8, 2000, 'VMware Virtual Platform', 'oVirt', 'Linux', 'Virtual', 'DC North', 'Konven-OLVM', 'PostgreSQL', '15.10', 'ip:10.120.128.146|h:plnodb21.corp.example.local|db:postgresql', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(90, '10.120.129.153', '10.120.129.153', 'pcbsdb29.corp.example.local', 'Application', 'Production', 'Core Banking System', 'Database', 'Critical', 'DATA', 'Arif Hidayat', 'SUSE Linux Enterprise Server 15 SP5', 'SUSE Linux Enterprise Server', '15 SP5', '2027-12-31', '2027-12-31', 16, 128, 500, 'VMware Virtual Platform', 'VMware, Inc.', 'Linux', 'Virtual', 'DC South', 'VPC', 'PostgreSQL', '15.10', 'ip:10.120.129.153|h:pcbsdb29.corp.example.local|db:postgresql', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(91, '10.110.130.160', '10.110.130.160', NULL, 'Application', 'Production', 'Mobile Banking Gateway', 'Database', 'Critical', 'APPS', 'Fajar Ramadhan', 'SUSE Linux Enterprise Server 15 SP5', 'SUSE Linux Enterprise Server', '15 SP5', '2027-12-31', '2027-12-31', 32, 128, 1000, 'VMware Virtual Platform', 'oVirt', 'Linux', 'Virtual', 'DC South', 'VPC', 'PostgreSQL', '16.6', 'ip:10.110.130.160|h:|db:postgresql', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(92, '10.130.131.167', '10.130.131.167', 'pbdsdb10.corp.example.local', 'Application', 'Production', 'Branch Delivery System', 'Database', 'Moderate', 'APPS', 'Indra Wijaya', 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', '2027-04-30', '2027-04-30', 2, 64, 2000, 'VMware Virtual Platform', 'VMware, Inc.', 'Linux', 'Virtual', 'DC North', 'Konven-OLVM', 'IBM Db2', '11.5', 'ip:10.130.131.167|h:pbdsdb10.corp.example.local|db:ibm db2', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(93, '10.110.132.174', '10.110.132.174', NULL, 'Application', 'Production', 'Backup Platform', 'Database', 'Critical', 'INFRA', 'Lukman Hakim', 'SUSE Linux Enterprise Server 15 SP5', 'SUSE Linux Enterprise Server', '15 SP5', '2027-12-31', '2027-12-31', 8, 16, 250, 'RHEL', 'oVirt', 'Linux', 'Virtual', 'DC North', 'VPC', 'MongoDB', '7.0', 'ip:10.110.132.174|h:|db:mongodb', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(94, '10.110.133.181', '10.110.133.181', 'hw-bkp-000.corp.example.local', 'Infrastructure', 'Production', 'Backup Platform', 'Application', 'Critical', 'INFRA', 'Lukman Hakim', 'SUSE Linux Enterprise Server 15 SP5', 'SUSE Linux Enterprise Server', '15 SP5', '2027-12-31', '2027-12-31', 8, 32, 500, 'ProLiant BL460c Gen10', 'HPE', 'Linux', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.110.133.181|h:hw-bkp-000.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(95, '10.120.134.188', '10.120.134.188', 'hw-vrt-001.corp.example.local', 'Infrastructure', 'Production', 'Virtualization Cluster', 'Application', 'Critical', 'INFRA', 'Teguh Wibowo', 'Windows Server 2016', 'Windows Server', '2016', '2027-01-12', '2027-01-12', 4, 128, 250, 'ProLiant BL460c Gen10', 'HPE', 'Windows', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.120.134.188|h:hw-vrt-001.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(96, '10.130.135.195', '10.130.135.195', NULL, 'Infrastructure', 'Production', 'Network Access Control', 'Application', NULL, 'SECOPS', 'Teguh Wibowo', 'Red Hat Enterprise Linux 9.6', 'Red Hat Enterprise Linux', '9.6', '2027-05-31', '2027-05-31', 32, 16, 100, 'FusionServer 2288H V5', 'Huawei', 'Linux', 'Physic', 'DC South', 'Physic', NULL, NULL, 'ip:10.130.135.195|h:|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(97, '10.120.136.202', '10.120.136.202', NULL, 'Infrastructure', 'Production', 'Security Event Monitoring', 'Application', 'Critical', 'SECOPS', 'Sinta Permata', 'AIX 7.3 TL2', 'AIX', '7.3 TL2', '2027-11-30', '2027-11-30', 32, 8, 1000, '9009-42A', 'IBM', 'AIX', 'Physic', 'DC South', 'Physic', NULL, NULL, 'ip:10.120.136.202|h:|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(98, '10.110.137.209', '10.110.137.209', NULL, 'Infrastructure', 'Production', 'Network Access Control', 'Application', NULL, 'SECOPS', 'Teguh Wibowo', 'Oracle Linux 7.9', 'Oracle Linux', '7.9', '2028-06-30', '2028-06-30', 32, 16, 1000, 'PowerEdge R740xd', 'Dell Inc.', 'Linux', 'Physic', 'DC South', 'Physic', NULL, NULL, 'ip:10.110.137.209|h:|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(99, '10.120.138.216', '10.120.138.216', 'hw-dir-005', 'Infrastructure', 'Non Production', 'Directory Services', 'Application', NULL, 'INFRA', 'Joko Santoso', 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', '2028-06-30', '2028-06-30', 2, 128, 3000, 'PowerEdge R640', 'Dell Inc.', 'Linux', 'Physic', 'DC South', 'Physic', NULL, NULL, 'ip:10.120.138.216|h:hw-dir-005|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(100, '10.110.139.223', '10.110.139.223', NULL, 'Infrastructure', 'Production', 'Email & Collaboration', 'Application', 'Moderate', 'EUC', 'Rizky Maulana', 'Oracle Linux 7.9', 'Oracle Linux', '7.9', '2028-06-30', '2028-06-30', 4, 128, 500, 'ProLiant DL380 Gen10', 'HPE', 'Linux', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.110.139.223|h:|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(101, '10.130.140.230', '10.130.140.230', NULL, 'Infrastructure', 'Production', 'Loan Origination', 'Application', 'Moderate', 'INFRA', 'Kartika Putri', 'AIX 7.3 TL2', 'AIX', '7.3 TL2', '2027-11-30', '2027-11-30', 2, 128, 100, '9009-42A', 'IBM', 'AIX', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.130.140.230|h:|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(102, '10.130.141.237', '10.130.141.237', 'hw-prc-008.corp.example.local', 'Infrastructure', 'Production', 'Procurement Portal', 'Application', 'Non Critical', 'INFRA', 'Rizky Maulana', 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', '2028-06-30', '2028-06-30', 8, 8, 250, 'PowerEdge R750', 'Dell Inc.', 'Linux', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.130.141.237|h:hw-prc-008.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(103, '10.130.142.244', '10.130.142.244', NULL, 'Infrastructure', 'Production', 'Regulatory Reporting', 'Application', 'Moderate', 'DATA', 'Putri Ayu Lestari', 'Oracle Linux 7.9', 'Oracle Linux', '7.9', '2028-06-30', '2028-06-30', 4, 32, 500, 'FusionServer Pro CH121 V5', 'Huawei', 'Linux', 'Physic', 'DC South', 'Physic', NULL, NULL, 'ip:10.130.142.244|h:|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(104, '10.130.143.101', '10.130.143.101', 'hw-rgr-010.corp.example.local', 'Infrastructure', 'Production', 'Regulatory Reporting', 'Application', NULL, 'DATA', 'Putri Ayu Lestari', 'SUSE Linux Enterprise Server 15 SP4', 'SUSE Linux Enterprise Server', '15 SP4', '2026-12-31', '2026-12-31', 16, 8, 3000, 'FusionServer Pro CH121 V5', 'Huawei', 'Linux', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.130.143.101|h:hw-rgr-010.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(105, '10.110.240.17', '10.110.240.17', 'ptrsapp07.corp.example.local', 'Application', 'Production', 'Treasury Management', 'Application', 'Critical', 'APPS', 'Indra Wijaya', 'Windows Server 2012 R2', 'Windows Server', '2012 R2', '2023-10-10', '2023-10-10', 8, 32, 2000, 'VMware Virtual Platform', 'VMware, Inc.', 'Windows', 'Virtual', 'DC North', 'Konven', NULL, NULL, 'ip:10.110.240.17|h:ptrsapp07.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(106, '10.120.241.31', '10.120.241.31', 'pcdhdb31', 'Application', 'Production', 'Customer Data Hub', 'Database', 'Moderate', 'DATA', 'Nadia Rahmawati', 'Oracle Linux 7.9', 'Oracle Linux', '7.9', '2028-06-30', '2028-06-30', 2, 8, 1000, 'RHEL', 'oVirt', 'Linux', 'Virtual', 'DC South', 'Konven-OLVM', 'Microsoft SQL Server', '2014', 'ip:10.120.241.31|h:pcdhdb31|db:microsoft sql server', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(107, '10.130.242.9', '10.130.242.9', 'hw-bkp-901', 'Infrastructure', 'Production', 'Backup Platform', 'Application', 'Critical', 'INFRA', 'Lukman Hakim', 'Windows Server 2016', 'Windows Server', '2016', '2027-01-12', '2027-01-12', 8, 8, 100, 'ProLiant DL380 Gen9', 'HPE', 'Windows', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.130.242.9|h:hw-bkp-901|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(108, '10.140.101.151', '10.140.101.151', 'nbdsweb01', 'Application', 'Non Production', 'Branch Delivery System', 'Web', 'Non Critical', 'APPS', 'Indra Wijaya', 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', NULL, NULL, 32, 8, 1000, 'RHEL', 'oVirt', 'Linux', 'Virtual', 'DC South', 'VPC-OLVM', NULL, NULL, 'ip:10.140.101.151|h:nbdsweb01|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(109, '10.140.102.152', '10.140.102.152', 'nlnoweb02', 'Application', 'Non Production', 'Loan Origination', 'Web', 'Non Critical', 'APPS', 'Kartika Putri', 'SUSE Linux Enterprise Server 15 SP5', 'SUSE Linux Enterprise Server', '15 SP5', NULL, NULL, 4, 16, 500, 'RHEL', 'oVirt', 'Linux', 'Virtual', 'DC South', 'VPC-OLVM', NULL, NULL, 'ip:10.140.102.152|h:nlnoweb02|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4'),
	(110, '10.140.103.153', '10.140.103.153', 'ntrsweb03', 'Application', 'Non Production', 'Treasury Management', 'Web', 'Non Critical', 'APPS', 'Indra Wijaya', 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', NULL, NULL, 16, 16, 100, 'RHEL', 'oVirt', 'Linux', 'Virtual', 'DC North', 'VPC-OLVM', NULL, NULL, 'ip:10.140.103.153|h:ntrsweb03|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.4', '2026-12-02 02:55:19.4');


--
-- Data for Name: inventory_source_values; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: os_details; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.os_details VALUES
	(56, 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', 'Terminate', '2028-01-12 14:00:00', '2028-01-12 14:00:00', 'Server sudah tidak digunakan, menunggu proses decommission'),
	(57, 'CentOS Stream 9', 'CentOS Stream', '9', 'Terminate', '2027-02-13 14:00:00', '2027-02-13 14:00:00', NULL),
	(58, 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', 'Upgrade Create New Server', '2028-07-16 14:00:00', '2028-07-16 14:00:00', 'Migrasi ke platform baru bersamaan dengan refresh hardware'),
	(59, 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', 'Upgrade', '2027-03-05 14:00:00', '2027-03-05 14:00:00', NULL),
	(60, 'Windows Server 2016', 'Windows Server', '2016', 'Upgrade In Place', '2026-12-21 14:00:00', '2026-12-21 14:00:00', 'Dalam proses pengadaan lisensi versi terbaru'),
	(61, 'AIX 7.3 TL2', 'AIX', '7.3 TL2', 'Upgrade Create New Server', '2027-06-20 07:00:00', '2027-06-20 07:00:00', 'Akan dilakukan upgrade cluster pada awal Januari 2027'),
	(62, 'Windows Server 2016', 'Windows Server', '2016', 'Upgrade Create New Server', '2026-08-17 07:00:00', '2026-08-17 07:00:00', 'Menunggu kesiapan aplikasi untuk versi terbaru'),
	(63, 'Red Hat Enterprise Linux 9.6', 'Red Hat Enterprise Linux', '9.6', 'Upgrade Create New Server', '2026-10-31 14:00:00', '2026-10-31 14:00:00', 'Akan dilakukan upgrade cluster pada awal Januari 2027'),
	(64, 'Red Hat Enterprise Linux 9.6', 'Red Hat Enterprise Linux', '9.6', 'Terminate', '2027-07-14 07:00:00', '2027-07-14 07:00:00', 'Aplikasi akan dimatikan setelah migrasi data selesai'),
	(65, 'Backup Appliance OS 9.4.2', 'Backup Appliance OS', '9.4.2', NULL, '2026-12-24 07:00:00', '2026-12-24 07:00:00', 'ESU sudah dibeli sampai akhir tahun berjalan'),
	(66, 'AIX 7.3 TL2', 'AIX', '7.3 TL2', NULL, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait'),
	(67, 'Oracle Linux 7.9', 'Oracle Linux', '7.9', 'Upgrade', '2028-08-05 07:00:00', '2028-08-05 07:00:00', NULL),
	(68, 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', NULL, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait'),
	(69, 'SUSE Linux Enterprise Server 15 SP4', 'SUSE Linux Enterprise Server', '15 SP4', 'Upgrade', '2026-07-30 14:00:00', '2026-07-30 14:00:00', 'Migrasi ke platform baru bersamaan dengan refresh hardware'),
	(70, 'Windows Server 2016', 'Windows Server', '2016', 'Upgrade In Place', '2026-12-15 07:00:00', '2026-12-15 07:00:00', 'Dalam proses pengadaan lisensi versi terbaru'),
	(71, 'Oracle Linux 7.9', 'Oracle Linux', '7.9', 'Upgrade In Place', '2028-08-03 07:00:00', '2028-08-03 07:00:00', 'Sudah masuk inisiatif project tahun 2026 dan akan create server baru'),
	(72, 'VMware ESXi 8.0', 'VMware ESXi', '8.0', 'Upgrade In Place', NULL, NULL, 'Menunggu kesiapan aplikasi untuk versi terbaru'),
	(73, 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', NULL, '2027-01-21 07:00:00', '2027-01-21 07:00:00', 'Akan dilakukan perpanjangan kontrak ATS'),
	(74, 'Backup Appliance OS 9.4.2', 'Backup Appliance OS', '9.4.2', 'Upgrade', '2026-08-21 07:00:00', '2026-08-21 07:00:00', 'Dalam proses pengadaan lisensi versi terbaru'),
	(75, 'Windows Server 2016', 'Windows Server', '2016', 'Upgrade In Place', NULL, NULL, 'Akan dilakukan upgrade cluster pada awal Januari 2027'),
	(76, 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', 'Upgrade Create New Server', '2027-12-21 07:00:00', '2027-12-21 07:00:00', 'Dalam proses pengadaan lisensi versi terbaru'),
	(77, 'VMware ESXi 8.0', 'VMware ESXi', '8.0', NULL, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait'),
	(78, 'Debian 12', 'Debian', '12', 'Upgrade In Place', '2028-02-01 14:00:00', '2028-02-01 14:00:00', 'Menunggu kesiapan aplikasi untuk versi terbaru'),
	(79, 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', 'Upgrade Create New Server', '2027-05-21 14:00:00', '2027-05-21 14:00:00', 'Dalam proses pengadaan lisensi versi terbaru'),
	(80, 'VMware ESXi 8.0', 'VMware ESXi', '8.0', 'Upgrade Create New Server', '2027-11-12 07:00:00', '2027-11-12 07:00:00', 'Akan dilakukan upgrade cluster pada awal Januari 2027'),
	(81, 'SUSE Linux Enterprise Server 15 SP5', 'SUSE Linux Enterprise Server', '15 SP5', NULL, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait'),
	(102, 'Windows Server 2012 R2', 'Windows Server', '2012 R2', 'Upgrade Create New Server', NULL, NULL, 'Aplikasi treasury belum kompatibel dengan Windows Server 2022');


--
-- Data for Name: patching_items; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.patching_items VALUES
	(44, '10.160.10.20', '10.160.10.20', 'Core Banking System', 'OpenSSL 1.1.1 < 1.1.1w Vulnerability', 'Upgrade to OpenSSL version 1.1.1w or later.', '2026-09-24 08:50:57', NULL, 'arif.hidayat@example.local', 'APPS', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Patch', NULL, NULL, NULL, NULL, 'Patch offline dari site DR (perlu konfirmasi tim security)', NULL, 0, 'ip:10.160.10.20|p:openssl 1.1.1 < 1.1.1w vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(45, '10.160.10.20', '10.160.10.20', 'Core Banking System', 'RHEL 8 : kernel (RHSA-2024:1404)', 'Update the RHEL kernel package based on the guidance in RHSA-2024:1404.', '2026-10-23 08:58:01', NULL, 'arif.hidayat@example.local', 'APPS', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Patch', NULL, NULL, NULL, NULL, 'Akan dilakukan patching setelah backup selesai', NULL, 0, 'ip:10.160.10.20|p:rhel 8 : kernel (rhsa-2024:1404)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(46, '10.160.10.20', '10.160.10.20', 'Core Banking System', 'RHEL 8 : kernel (RHSA-2024:1607)', 'Update the affected packages.', '2026-11-25 01:54:21', NULL, 'arif.hidayat@example.local', 'APPS', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Patch', '2026-10-23', NULL, 'Not Done', NULL, 'Rencana patch pada window maintenance berikutnya', NULL, 20, 'ip:10.160.10.20|p:rhel 8 : kernel (rhsa-2024:1607)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(47, '10.160.11.57', '10.160.11.57', 'Card Management', 'OpenSSL 1.1.1 < 1.1.1w Vulnerability', 'Upgrade to OpenSSL version 1.1.1w or later.', '2026-08-28 02:33:30', NULL, 'hana.safitri@example.local', 'APPS', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', NULL, NULL, NULL, NULL, 'Akan dilakukan patching setelah backup selesai', NULL, 0, 'ip:10.160.11.57|p:openssl 1.1.1 < 1.1.1w vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(48, '10.160.12.94', '10.160.12.94', 'Customer Data Hub', 'RHEL 8 : kernel (RHSA-2024:1607)', 'Update the affected packages.', '2026-07-27 18:54:40', NULL, 'nadia.rahmawati@example.local', 'DATA', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Assessment', NULL, NULL, NULL, NULL, 'Versi yang tersedia belum mendukung patch ini, perlu assessment vendor', NULL, 0, 'ip:10.160.12.94|p:rhel 8 : kernel (rhsa-2024:1607)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(49, '10.160.12.94', '10.160.12.94', 'Customer Data Hub', 'RHEL 8 : kernel (RHSA-2024:1404)', 'Update the RHEL kernel package based on the guidance in RHSA-2024:1404.', '2026-08-26 21:56:19', NULL, 'nadia.rahmawati@example.local', 'DATA', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 'ip:10.160.12.94|p:rhel 8 : kernel (rhsa-2024:1404)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(50, '10.160.12.94', '10.160.12.94', 'Customer Data Hub', 'Apache Tomcat 9.0.0.M1 < 9.0.83 Multiple Vulnerabilities', 'Upgrade to Apache Tomcat version 9.0.83 or later.', '2026-09-13 23:31:18', NULL, 'nadia.rahmawati@example.local', 'DATA', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Patch', '2026-10-29', NULL, 'Not Done', 'Done', 'Rencana patch pada window maintenance berikutnya', NULL, 25, 'ip:10.160.12.94|p:apache tomcat 9.0.0.m1 < 9.0.83 multiple vulnerabilities', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(51, '10.160.12.94', '10.160.12.94', 'Customer Data Hub', 'OpenSSL 1.1.1 < 1.1.1w Vulnerability', 'Upgrade to OpenSSL version 1.1.1w or later.', '2026-11-12 20:23:04', NULL, 'nadia.rahmawati@example.local', 'DATA', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', NULL, NULL, NULL, NULL, 'Akan dilakukan patching setelah backup selesai', NULL, 0, 'ip:10.160.12.94|p:openssl 1.1.1 < 1.1.1w vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(52, '10.160.13.131', '10.160.13.131', 'Email & Collaboration', 'OpenSSL 1.1.1 < 1.1.1w Vulnerability', 'Upgrade to OpenSSL version 1.1.1w or later.', '2026-10-24 11:22:41', NULL, 'rizky.maulana@example.local', 'EUC', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Terminate', NULL, NULL, NULL, NULL, 'Tindak lanjut dengan pemenuhan dokumen security control', NULL, 0, 'ip:10.160.13.131|p:openssl 1.1.1 < 1.1.1w vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(53, '10.160.13.131', '10.160.13.131', 'Email & Collaboration', 'RHEL 8 : openssh (RHSA-2024:4312)', 'Update the RHEL openssh packages based on the guidance in RHSA-2024:4312.', '2026-08-15 14:38:57', NULL, 'rizky.maulana@example.local', 'EUC', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Assessment', NULL, NULL, NULL, NULL, 'Versi yang tersedia belum mendukung patch ini, perlu assessment vendor', NULL, 0, 'ip:10.160.13.131|p:rhel 8 : openssh (rhsa-2024:4312)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(54, '10.160.13.131', '10.160.13.131', 'Email & Collaboration', 'RHEL 8 : kernel (RHSA-2024:1607)', 'Update the affected packages.', '2026-11-17 18:20:59', NULL, 'rizky.maulana@example.local', 'EUC', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', '2026-12-07', NULL, 'Not Done', 'Done', 'Rencana patch pada window maintenance berikutnya', 'Jadwal patch diubah setelah approval kepala divisi', 35, 'ip:10.160.13.131|p:rhel 8 : kernel (rhsa-2024:1607)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(55, '10.160.13.131', '10.160.13.131', 'Email & Collaboration', 'Apache Tomcat 9.0.0.M1 < 9.0.83 Multiple Vulnerabilities', 'Upgrade to Apache Tomcat version 9.0.83 or later.', '2026-06-15 04:22:18', NULL, 'rizky.maulana@example.local', 'EUC', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Assessment', NULL, NULL, NULL, NULL, 'Versi yang tersedia belum mendukung patch ini, perlu assessment vendor', NULL, 0, 'ip:10.160.13.131|p:apache tomcat 9.0.0.m1 < 9.0.83 multiple vulnerabilities', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(56, '10.160.14.168', '10.160.14.168', 'Document Management', 'OpenSSL 1.1.1 < 1.1.1w Vulnerability', 'Upgrade to OpenSSL version 1.1.1w or later.', '2026-10-03 04:25:16', NULL, 'kartika.putri@example.local', 'APPS', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Terminate', NULL, NULL, NULL, NULL, 'Tindak lanjut dengan pemenuhan dokumen security control', NULL, 0, 'ip:10.160.14.168|p:openssl 1.1.1 < 1.1.1w vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(57, '10.160.14.168', '10.160.14.168', 'Document Management', 'RHEL 8 : openssh (RHSA-2024:4312)', 'Update the RHEL openssh packages based on the guidance in RHSA-2024:4312.', '2026-10-25 23:04:04', NULL, 'kartika.putri@example.local', 'APPS', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Patch', NULL, NULL, NULL, NULL, 'Menunggu approval CAB', NULL, 0, 'ip:10.160.14.168|p:rhel 8 : openssh (rhsa-2024:4312)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(58, '10.160.14.168', '10.160.14.168', 'Document Management', 'Apache Tomcat 9.0.0.M1 < 9.0.83 Multiple Vulnerabilities', 'Upgrade to Apache Tomcat version 9.0.83 or later.', '2026-06-18 02:47:20', NULL, 'kartika.putri@example.local', 'APPS', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', NULL, NULL, NULL, NULL, 'Menunggu approval CAB', NULL, 0, 'ip:10.160.14.168|p:apache tomcat 9.0.0.m1 < 9.0.83 multiple vulnerabilities', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(59, '10.160.14.168', '10.160.14.168', 'Document Management', 'RHEL 8 : kernel (RHSA-2024:1607)', 'Update the affected packages.', '2026-06-10 04:40:41', NULL, 'kartika.putri@example.local', 'APPS', 'On Track', 180, 'CLOSED', 'Priority 1 (High)', 'Patch', '2026-11-11', NULL, 'Done', NULL, 'Menunggu approval CAB', NULL, 100, 'ip:10.160.14.168|p:rhel 8 : kernel (rhsa-2024:1607)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(60, '10.160.15.205', '10.160.15.205', 'Internet Banking', 'RHEL 8 : kernel (RHSA-2024:1404)', 'Update the RHEL kernel package based on the guidance in RHSA-2024:1404.', '2026-09-19 14:46:21', NULL, 'fajar.ramadhan@example.local', 'APPS', 'On Track', 180, 'CLOSED', 'Priority 1 (High)', 'Patch', '2026-11-09', NULL, 'Done', NULL, 'Akan dilakukan patching setelah backup selesai', NULL, 100, 'ip:10.160.15.205|p:rhel 8 : kernel (rhsa-2024:1404)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(61, '10.160.16.42', '10.160.16.42', 'Directory Services', 'RHEL 8 : kernel (RHSA-2024:1404)', 'Update the RHEL kernel package based on the guidance in RHSA-2024:1404.', '2026-09-16 14:02:15', NULL, 'joko.santoso@example.local', 'INFRA', 'On Track', 180, 'OPEN', 'Priority 1 (High)', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 'ip:10.160.16.42|p:rhel 8 : kernel (rhsa-2024:1404)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(62, '10.160.17.79', '10.160.17.79', 'Enterprise Data Warehouse', 'OpenSSL 1.1.1 < 1.1.1w Vulnerability', 'Upgrade to OpenSSL version 1.1.1w or later.', '2026-08-05 04:59:30', NULL, 'oki.firmansyah@example.local', 'DATA', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Assessment', NULL, NULL, NULL, NULL, 'Versi yang tersedia belum mendukung patch ini, perlu assessment vendor', NULL, 0, 'ip:10.160.17.79|p:openssl 1.1.1 < 1.1.1w vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(63, '10.160.17.79', '10.160.17.79', 'Enterprise Data Warehouse', 'RHEL 8 : kernel (RHSA-2024:1607)', 'Update the affected packages.', '2026-06-05 09:04:30', NULL, 'oki.firmansyah@example.local', 'DATA', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 'ip:10.160.17.79|p:rhel 8 : kernel (rhsa-2024:1607)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(64, '10.160.18.116', '10.160.18.116', 'Endpoint Protection', 'KB5053603: Windows Server 2022 / Azure Stack HCI 22H2 Security Update (March 2025)', 'Apply Security Update 5053603', '2026-06-19 08:58:36', NULL, 'sinta.permata@example.local', 'SECOPS', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', NULL, NULL, NULL, NULL, 'Patch offline dari site DR (perlu konfirmasi tim security)', NULL, 0, 'ip:10.160.18.116|p:kb5053603: windows server 2022 / azure stack hci 22h2 security update (march 2025)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(65, '10.160.18.116', '10.160.18.116', 'Endpoint Protection', 'Microsoft Edge (Chromium) < 103.0.1264.49 Vulnerability', 'Upgrade to Microsoft Edge version 103.0.1264.49 or later.', '2026-10-23 08:22:25', NULL, 'sinta.permata@example.local', 'SECOPS', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Patch', '2026-12-08', NULL, 'Not Done', NULL, 'Menunggu approval CAB', NULL, 30, 'ip:10.160.18.116|p:microsoft edge (chromium) < 103.0.1264.49 vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(66, '10.160.18.116', '10.160.18.116', 'Endpoint Protection', 'KB5055526: Windows Server 2022 / Azure Stack HCI 22H2 Security Update (April 2025)', 'Apply Security Update 5055526', '2026-10-05 10:52:20', NULL, 'sinta.permata@example.local', 'SECOPS', 'On Track', 180, 'CLOSED', 'Priority 2 (Medium)', 'Patch', '2026-11-17', NULL, 'Done', NULL, 'Akan dilakukan patching setelah backup selesai', 'Jadwal patch diubah setelah approval kepala divisi', 100, 'ip:10.160.18.116|p:kb5055526: windows server 2022 / azure stack hci 22h2 security update (april 2025)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(67, '10.160.18.116', '10.160.18.116', 'Endpoint Protection', 'MS15-051: Vulnerabilities in Windows Kernel-Mode Drivers Could Allow Elevation of Privilege', 'Microsoft has released a set of patches for Windows Server 2008, 2008 R2, 2012 and 2012 R2.', '2026-08-11 14:38:55', NULL, 'sinta.permata@example.local', 'SECOPS', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', '2026-12-02', NULL, 'Not Done', 'Done', 'Patch offline dari site DR (perlu konfirmasi tim security)', NULL, 60, 'ip:10.160.18.116|p:ms15-051: vulnerabilities in windows kernel-mode drivers could allow elevation of privilege', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(68, '10.160.19.153', '10.160.19.153', 'ATM Monitoring', 'KB5055526: Windows Server 2022 / Azure Stack HCI 22H2 Security Update (April 2025)', 'Apply Security Update 5055526', '2026-06-11 17:10:25', NULL, 'galih.pratama@example.local', 'SECOPS', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Assessment', NULL, NULL, NULL, NULL, 'Versi yang tersedia belum mendukung patch ini, perlu assessment vendor', NULL, 0, 'ip:10.160.19.153|p:kb5055526: windows server 2022 / azure stack hci 22h2 security update (april 2025)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(69, '10.160.19.153', '10.160.19.153', 'ATM Monitoring', 'KB5053603: Windows Server 2022 / Azure Stack HCI 22H2 Security Update (March 2025)', 'Apply Security Update 5053603', '2026-09-01 05:51:34', NULL, 'galih.pratama@example.local', 'SECOPS', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', '2026-12-08', NULL, 'Not Done', 'Done', 'Akan dilakukan patching setelah backup selesai', NULL, 70, 'ip:10.160.19.153|p:kb5053603: windows server 2022 / azure stack hci 22h2 security update (march 2025)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(70, '10.160.20.190', '10.160.20.190', 'Mobile Banking Gateway', 'KB5053603: Windows Server 2022 / Azure Stack HCI 22H2 Security Update (March 2025)', 'Apply Security Update 5053603', '2026-07-15 02:43:54', NULL, 'fajar.ramadhan@example.local', 'APPS', 'On Track', 180, 'OPEN', 'Priority 1 (High)', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 'ip:10.160.20.190|p:kb5053603: windows server 2022 / azure stack hci 22h2 security update (march 2025)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(71, '10.160.21.27', '10.160.21.27', 'Backup Platform', 'OpenSSL 1.1.1 < 1.1.1w Vulnerability', 'Upgrade to OpenSSL version 1.1.1w or later.', '2026-07-01 19:29:29', NULL, 'lukman.hakim@example.local', 'INFRA', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', NULL, NULL, NULL, NULL, 'Rencana patch pada window maintenance berikutnya', NULL, 0, 'ip:10.160.21.27|p:openssl 1.1.1 < 1.1.1w vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(72, '10.160.21.27', '10.160.21.27', 'Backup Platform', 'RHEL 8 : openssh (RHSA-2024:4312)', 'Update the RHEL openssh packages based on the guidance in RHSA-2024:4312.', '2026-07-24 19:36:57', NULL, 'lukman.hakim@example.local', 'INFRA', 'On Track', 180, 'OPEN', 'Priority 1 (High)', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 'ip:10.160.21.27|p:rhel 8 : openssh (rhsa-2024:4312)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(73, '10.160.21.27', '10.160.21.27', 'Backup Platform', 'RHEL 8 : kernel (RHSA-2024:1607)', 'Update the affected packages.', '2026-11-24 11:27:25', NULL, 'lukman.hakim@example.local', 'INFRA', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Patch', '2026-11-06', NULL, 'Not Done', NULL, 'Rencana patch pada window maintenance berikutnya', NULL, 35, 'ip:10.160.21.27|p:rhel 8 : kernel (rhsa-2024:1607)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(74, '10.160.21.27', '10.160.21.27', 'Backup Platform', 'RHEL 8 : kernel (RHSA-2024:1404)', 'Update the RHEL kernel package based on the guidance in RHSA-2024:1404.', '2026-08-10 10:27:37', NULL, 'lukman.hakim@example.local', 'INFRA', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', '2026-11-16', NULL, 'Not Done', NULL, 'Menunggu approval CAB', NULL, 50, 'ip:10.160.21.27|p:rhel 8 : kernel (rhsa-2024:1404)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.425', '2026-12-02 02:55:19.425'),
	(75, '10.160.90.21', '10.160.90.21', 'Treasury Dealing', 'MS15-051: Vulnerabilities in Windows Kernel-Mode Drivers Could Allow Elevation of Privilege', 'Microsoft has released a set of patches for Windows Server 2008, 2008 R2, 2012 and 2012 R2.', '2026-05-24 06:14:10', NULL, 'dewi.anggraini@example.local', 'APPS', 'Overdue', 180, 'OPEN', 'Priority 1 (High)', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 'ip:10.160.90.21|p:ms15-051: vulnerabilities in windows kernel-mode drivers could allow elevation of privilege', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.432', '2026-12-02 02:55:19.432'),
	(76, '10.160.91.37', '10.160.91.37', 'Data Warehouse', 'RHEL 8 : kernel (RHSA-2024:1404)', 'Update the RHEL kernel package based on the guidance in RHSA-2024:1404.', '2026-05-06 06:14:10', NULL, 'bima.prasetyo@example.local', 'DATA', 'Overdue', 180, 'OPEN', 'Priority 1 (High)', 'Patch', '2026-11-12', NULL, 'Not Done', NULL, 'Patch tertunda karena menunggu jadwal downtime dari user', NULL, 40, 'ip:10.160.91.37|p:rhel 8 : kernel (rhsa-2024:1404)', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.432', '2026-12-02 02:55:19.432'),
	(77, '10.160.91.37', '10.160.91.37', 'Data Warehouse', 'OpenSSL 1.1.1 < 1.1.1w Vulnerability', 'Upgrade to OpenSSL version 1.1.1w or later.', '2026-04-11 06:14:10', NULL, 'bima.prasetyo@example.local', 'DATA', 'Overdue', 180, 'OPEN', 'Priority 2 (Medium)', 'Patch', '2026-12-16', NULL, 'Not Done', NULL, 'Dijadwalkan pada maintenance window berikutnya', NULL, 60, 'ip:10.160.91.37|p:openssl 1.1.1 < 1.1.1w vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 02:55:19.432', '2026-12-02 02:55:19.432');


--
-- Data for Name: patching_item_notes; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: patching_source_values; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: permissions; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.permissions VALUES
	('dashboard.view', 'View the EOS dashboard'),
	('records.view', 'View EOS OS, DB and Hardware records, the inventory, risks and follow-up progress'),
	('patching.view', 'View Patching findings and the Patching dashboard'),
	('recommendations.view', 'View the Recommendations page and the recommended mitigation on EOS records and Patching findings'),
	('records.edit', 'Create and edit EOS records and notes'),
	('actions.edit', 'Create and update follow-up actions, statuses, Timelines and remarks'),
	('import.run', 'Upload and import Excel/CSV data'),
	('import.view', 'View import history and validation results'),
	('reports.export', 'Generate and download reports and filtered exports'),
	('audit.view', 'View the audit trail'),
	('users.manage', 'Create users and change roles or access'),
	('settings.manage', 'Change recommendation thresholds, value mappings and column mappings');


--
-- Data for Name: recommendation_thresholds; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.recommendation_thresholds VALUES
	('OS', 6, 12, 24, 12, 3, 30, NULL, '2026-12-02 02:49:22.82'),
	('DB', 6, 12, 24, 12, 3, 30, NULL, '2026-12-02 02:49:22.824'),
	('HW', 6, 12, 24, 12, 3, 30, NULL, '2026-12-02 02:49:22.825');


--
-- Data for Name: role_permissions; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.role_permissions VALUES
	(1, 'dashboard.view'),
	(1, 'records.view'),
	(1, 'patching.view'),
	(1, 'recommendations.view'),
	(1, 'records.edit'),
	(1, 'actions.edit'),
	(1, 'import.run'),
	(1, 'import.view'),
	(1, 'reports.export'),
	(1, 'audit.view'),
	(1, 'users.manage'),
	(1, 'settings.manage'),
	(2, 'dashboard.view'),
	(2, 'records.view'),
	(2, 'patching.view'),
	(2, 'recommendations.view'),
	(2, 'records.edit'),
	(2, 'actions.edit'),
	(2, 'import.run'),
	(2, 'import.view'),
	(2, 'reports.export'),
	(2, 'audit.view'),
	(3, 'dashboard.view'),
	(3, 'records.view'),
	(3, 'reports.export'),
	(4, 'patching.view'),
	(4, 'reports.export'),
	(5, 'dashboard.view'),
	(5, 'records.view'),
	(5, 'patching.view'),
	(5, 'reports.export');


--
-- Data for Name: source_column_mappings; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: value_mappings; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.value_mappings VALUES
	(1, 'ACTION_STATUS', '1. In Progress', 'IN_PROGRESS', NULL, '2026-12-02 02:49:22.834'),
	(2, 'ACTION_STATUS', 'In Progress', 'IN_PROGRESS', NULL, '2026-12-02 02:49:22.838'),
	(3, 'ACTION_STATUS', 'In Progress Completion', 'IN_PROGRESS', NULL, '2026-12-02 02:49:22.839'),
	(4, 'ACTION_STATUS', '2. Done', 'COMPLETED', NULL, '2026-12-02 02:49:22.841'),
	(5, 'ACTION_STATUS', 'Done', 'COMPLETED', NULL, '2026-12-02 02:49:22.842'),
	(6, 'ACTION_STATUS', 'Done Terminate', 'COMPLETED', NULL, '2026-12-02 02:49:22.843'),
	(7, 'ACTION_STATUS', 'Completed', 'COMPLETED', NULL, '2026-12-02 02:49:22.844'),
	(8, 'ACTION_STATUS', '3. Pending', 'PENDING', NULL, '2026-12-02 02:49:22.845'),
	(9, 'ACTION_STATUS', 'Pending', 'PENDING', NULL, '2026-12-02 02:49:22.845'),
	(10, 'ACTION_STATUS', '4. On Hold', 'ON_HOLD', NULL, '2026-12-02 02:49:22.847'),
	(11, 'ACTION_STATUS', 'On Hold', 'ON_HOLD', NULL, '2026-12-02 02:49:22.848'),
	(12, 'ACTION_STATUS', 'Not Started', 'NOT_STARTED', NULL, '2026-12-02 02:49:22.849'),
	(13, 'MITIGATION_TYPE', 'Upgrade', 'UPGRADE', NULL, '2026-12-02 02:49:22.85'),
	(14, 'MITIGATION_TYPE', 'Upgrade Create New Server', 'UPGRADE', NULL, '2026-12-02 02:49:22.851'),
	(15, 'MITIGATION_TYPE', 'Upgrade In Place', 'UPGRADE', NULL, '2026-12-02 02:49:22.851'),
	(16, 'MITIGATION_TYPE', 'Manage', 'MANAGE', NULL, '2026-12-02 02:49:22.852'),
	(17, 'MITIGATION_TYPE', 'Extend', 'MANAGE', NULL, '2026-12-02 02:49:22.853'),
	(18, 'MITIGATION_TYPE', 'Terminate', 'TERMINATE', NULL, '2026-12-02 02:49:22.854'),
	(19, 'MITIGATION_TYPE', 'Decommission', 'TERMINATE', NULL, '2026-12-02 02:49:22.855'),
	(20, 'CRITICALITY', 'Critical', 'HIGH', NULL, '2026-12-02 02:49:22.856'),
	(21, 'CRITICALITY', 'Moderate', 'MEDIUM', NULL, '2026-12-02 02:49:22.857'),
	(22, 'CRITICALITY', 'Non Critical', 'LOW', NULL, '2026-12-02 02:49:22.858');


--
-- Name: applications_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.applications_id_seq', 42, true);


--
-- Name: audit_log_changes_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.audit_log_changes_id_seq', 435, true);


--
-- Name: audit_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.audit_logs_id_seq', 237, true);


--
-- Name: eos_action_history_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.eos_action_history_id_seq', 164, true);


--
-- Name: eos_actions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.eos_actions_id_seq', 110, true);


--
-- Name: eos_record_notes_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.eos_record_notes_id_seq', 27, true);


--
-- Name: eos_record_source_values_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.eos_record_source_values_id_seq', 2490, true);


--
-- Name: eos_records_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.eos_records_id_seq', 104, true);


--
-- Name: eos_status_snapshots_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.eos_status_snapshots_id_seq', 70, true);


--
-- Name: hardware_model_eos_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.hardware_model_eos_id_seq', 42, true);


--
-- Name: import_batches_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.import_batches_id_seq', 1, false);


--
-- Name: import_column_mappings_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.import_column_mappings_id_seq', 1, false);


--
-- Name: import_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.import_logs_id_seq', 1, false);


--
-- Name: import_row_results_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.import_row_results_id_seq', 1, false);


--
-- Name: infrastructure_assets_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.infrastructure_assets_id_seq', 98, true);


--
-- Name: inventory_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.inventory_items_id_seq', 110, true);


--
-- Name: inventory_source_values_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.inventory_source_values_id_seq', 126, true);


--
-- Name: patching_item_notes_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.patching_item_notes_id_seq', 6, true);


--
-- Name: patching_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.patching_items_id_seq', 77, true);


--
-- Name: patching_source_values_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.patching_source_values_id_seq', 102, true);


--
-- Name: report_history_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.report_history_id_seq', 35, true);


--
-- Name: roles_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.roles_id_seq', 10, true);


--
-- Name: source_column_mappings_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.source_column_mappings_id_seq', 1, false);


--
-- Name: teams_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.teams_id_seq', 8, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.users_id_seq', 14, true);


--
-- Name: value_mappings_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.value_mappings_id_seq', 22, true);


--
-- PostgreSQL database dump complete
--

\unrestrict dMxxzBYnTkrHhOnlw9VELOpM6t9OANQLfW3W8tw48l3W2j3EkMPnLijVjWVyo0v

