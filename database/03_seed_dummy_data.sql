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
--
-- PostgreSQL database dump
--

\restrict fLchX47fY0Kiebtv4NxWsSMtLGOPb3I8sJWBNhFuWKaT2VK600HWrQotQIzxoye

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
	(22, 'ATM Monitoring', '2026-12-02 04:36:23.673', '2026-12-02 04:36:23.673'),
	(23, 'Customer Data Hub', '2026-12-02 04:36:23.686', '2026-12-02 04:36:23.686'),
	(24, 'Email & Collaboration', '2026-12-02 04:36:23.695', '2026-12-02 04:36:23.695'),
	(25, 'Network Access Control', '2026-12-02 04:36:23.701', '2026-12-02 04:36:23.701'),
	(26, 'Loan Origination', '2026-12-02 04:36:23.708', '2026-12-02 04:36:23.708'),
	(27, 'Virtualization Cluster', '2026-12-02 04:36:23.715', '2026-12-02 04:36:23.715'),
	(28, 'Security Event Monitoring', '2026-12-02 04:36:23.721', '2026-12-02 04:36:23.721'),
	(29, 'Mobile Banking Gateway', '2026-12-02 04:36:23.726', '2026-12-02 04:36:23.726'),
	(30, 'Internet Banking', '2026-12-02 04:36:23.733', '2026-12-02 04:36:23.733'),
	(31, 'Backup Platform', '2026-12-02 04:36:23.738', '2026-12-02 04:36:23.738'),
	(32, 'HR Information System', '2026-12-02 04:36:23.744', '2026-12-02 04:36:23.744'),
	(33, 'Big Data Analytics', '2026-12-02 04:36:23.75', '2026-12-02 04:36:23.75'),
	(34, 'Procurement Portal', '2026-12-02 04:36:23.755', '2026-12-02 04:36:23.755'),
	(35, 'Endpoint Protection', '2026-12-02 04:36:23.762', '2026-12-02 04:36:23.762'),
	(36, 'Payment Switching', '2026-12-02 04:36:23.772', '2026-12-02 04:36:23.772'),
	(37, 'Card Management', '2026-12-02 04:36:23.799', '2026-12-02 04:36:23.799'),
	(38, 'Core Banking System', '2026-12-02 04:36:23.854', '2026-12-02 04:36:23.854'),
	(39, 'Branch Delivery System', '2026-12-02 04:36:23.867', '2026-12-02 04:36:23.867'),
	(40, 'Directory Services', '2026-12-02 04:36:23.902', '2026-12-02 04:36:23.902'),
	(41, 'Regulatory Reporting', '2026-12-02 04:36:23.92', '2026-12-02 04:36:23.92');


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.roles VALUES
	(1, 'ADMIN', 'Administrator', 'Full access including users and settings', '2026-12-02 02:49:20.772', '2026-12-02 04:36:23.558'),
	(2, 'CAPACITY', 'Capacity Management', 'Full operational access: import, edit records, follow-up, reports, audit', '2026-12-02 02:49:20.785', '2026-12-02 04:36:23.565'),
	(3, 'VIEWER', 'Viewer · EOS', 'Read-only: EOS Operating System, DB and Hardware, the inventory and the EOS dashboard', '2026-12-02 02:49:20.787', '2026-12-02 04:36:23.566'),
	(4, 'VIEWER_PATCHING', 'Viewer · Patching', 'Read-only: Patching findings and the Patching dashboard', '2026-12-02 02:49:20.789', '2026-12-02 04:36:23.567'),
	(5, 'VIEWER_ALL', 'Viewer · EOS & Patching', 'Read-only: everything Viewer · EOS and Viewer · Patching can see', '2026-12-02 02:49:20.791', '2026-12-02 04:36:23.568');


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
	(1, 'admin', 'System Administrator', 'admin@example.local', 'scrypt$131072$8$1$/D0n0qEqKqXAcMgWpJmYeA==$ZX7HBeBcNI2HofBaFqW69Jixq0dMZtUWiE8GuCStIqakdX1QGo/WZ79IDQkX8ARUJn0CJCxq1XXYZcCfWfKBog==', 1, 1, true, 0, NULL, '2026-12-02 04:36:40.079', NULL, '2026-12-02 02:49:21.06', '2026-12-02 04:36:40.081'),
	(2, 'cm.rina', 'Rina Kusumawardani', 'rina.k@example.local', 'scrypt$131072$8$1$GNH+sgXMyVeg7lx9paFScg==$s3Um16tgche6OnKy0PYWeeA4S2R4OjT6mG77Q6j/RD9+K7SVUGXK9fKLQ2tqLy1WEXDGOyFQo6Q+eNejThc5uQ==', 2, 1, true, 0, NULL, '2026-12-02 04:36:40.353', NULL, '2026-12-02 02:49:21.307', '2026-12-02 04:36:40.354'),
	(4, 'viewer.ops', 'Andi Saputra', 'andi.s@example.local', 'scrypt$131072$8$1$k3YmpdAnx16CIj6pZbqkHw==$ojeV5By17i7TdaCKImg+d5sJ8C5QGCo5hYIfrjMuXcMlh8frh06XHp7bPs1GWb/61knu/NGSJrIiPvVMUik2SA==', 3, 2, true, 0, NULL, '2026-12-02 04:36:40.617', NULL, '2026-12-02 02:49:21.818', '2026-12-02 04:36:40.618'),
	(3, 'cm.bayu', 'Bayu Nugroho', 'bayu.n@example.local', 'scrypt$131072$8$1$yDlvSbd2L/Y6z/Yz0Dv5pA==$hW9cYy6kj/dlRHM3EUYkNS2yb4IFg4U7+Qo5fSxlTlfO44mWoXu0EkwyCzqTaJK5OIMkXyHoNAeS010jKvvC8Q==', 2, 1, true, 0, NULL, '2026-12-02 04:36:48.008', '2026-12-02 04:36:47.482', '2026-12-02 02:49:21.565', '2026-12-02 04:36:48.023'),
	(5, 'viewer.audit', 'Maya Lestari', 'maya.l@example.local', 'scrypt$131072$8$1$mLZasjWEtbAVdQ2mTONkTg==$9raTSRMa3x8kuQIBCHWhDrve6YFfTuRIUt3kKqUnQNltTjdYjTDxDmLuQQgU6GgTBL6H+9SX3LTAUxHKXkrAeQ==', 3, 5, true, 0, NULL, '2026-12-02 04:36:48.322', NULL, '2026-12-02 02:49:22.062', '2026-12-02 04:36:48.337');


--
-- Data for Name: import_batches; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: infrastructure_assets; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.infrastructure_assets VALUES
	(55, 'patmbatch20.corp.example.local', '10.130.101.107', '10.130.101.107', 'n:patmbatch20.corp.example.local|ip:10.130.101.107', '2026-12-02 04:36:23.672', '2026-12-02 04:36:23.672'),
	(56, 'pcdhdb24.corp.example.local', '10.130.102.114', '10.130.102.114', 'n:pcdhdb24.corp.example.local|ip:10.130.102.114', '2026-12-02 04:36:23.685', '2026-12-02 04:36:23.685'),
	(57, 'uemlapp08.corp.example.local', '10.120.103.121', '10.120.103.121', 'n:uemlapp08.corp.example.local|ip:10.120.103.121', '2026-12-02 04:36:23.694', '2026-12-02 04:36:23.694'),
	(58, 'pnacbatch09.corp.example.local', '10.120.104.128', '10.120.104.128', 'n:pnacbatch09.corp.example.local|ip:10.120.104.128', '2026-12-02 04:36:23.701', '2026-12-02 04:36:23.701'),
	(59, 'plnoapp23.corp.example.local', '10.130.105.135', '10.130.105.135', 'n:plnoapp23.corp.example.local|ip:10.130.105.135', '2026-12-02 04:36:23.707', '2026-12-02 04:36:23.707'),
	(60, 'pvrtbatch08.corp.example.local', '10.120.106.142', '10.120.106.142', 'n:pvrtbatch08.corp.example.local|ip:10.120.106.142', '2026-12-02 04:36:23.714', '2026-12-02 04:36:23.714'),
	(61, 'psemapi14.corp.example.local', '10.130.107.149', '10.130.107.149', 'n:psemapi14.corp.example.local|ip:10.130.107.149', '2026-12-02 04:36:23.72', '2026-12-02 04:36:23.72'),
	(62, 'pmbgweb15.corp.example.local', '10.110.108.156', '10.110.108.156', 'n:pmbgweb15.corp.example.local|ip:10.110.108.156', '2026-12-02 04:36:23.726', '2026-12-02 04:36:23.726'),
	(63, 'pibkweb01.corp.example.local', '10.110.109.163', '10.110.109.163', 'n:pibkweb01.corp.example.local|ip:10.110.109.163', '2026-12-02 04:36:23.732', '2026-12-02 04:36:23.732'),
	(64, 'bkpnode65s7616', '10,120,110,170', '10.120.110.170', 'n:bkpnode65s7616|ip:10.120.110.170', '2026-12-02 04:36:23.738', '2026-12-02 04:36:23.738'),
	(65, 'dhrsdb05.corp.example.local', '10.130.111.177', '10.130.111.177', 'n:dhrsdb05.corp.example.local|ip:10.130.111.177', '2026-12-02 04:36:23.743', '2026-12-02 04:36:23.743'),
	(66, 'pbdadb15.corp.example.local', '10.120.112.184', '10.120.112.184', 'n:pbdadb15.corp.example.local|ip:10.120.112.184', '2026-12-02 04:36:23.749', '2026-12-02 04:36:23.749'),
	(67, 'dprcbatch18.corp.example.local', '10.110.113.191', '10.110.113.191', 'n:dprcbatch18.corp.example.local|ip:10.110.113.191', '2026-12-02 04:36:23.755', '2026-12-02 04:36:23.755'),
	(68, 'peppbatch02.corp.example.local', '10,120,114,198', '10.120.114.198', 'n:peppbatch02.corp.example.local|ip:10.120.114.198', '2026-12-02 04:36:23.761', '2026-12-02 04:36:23.761'),
	(69, 'phrsdb01.corp.example.local', '10.110.115.205', '10.110.115.205', 'n:phrsdb01.corp.example.local|ip:10.110.115.205', '2026-12-02 04:36:23.767', '2026-12-02 04:36:23.767'),
	(70, 'upswdb18.corp.example.local', '10.110.116.212', '10.110.116.212', 'n:upswdb18.corp.example.local|ip:10.110.116.212', '2026-12-02 04:36:23.772', '2026-12-02 04:36:23.772'),
	(71, 'esxn016.corp.example.local', '10.110.117.219', '10.110.117.219', 'n:esxn016.corp.example.local|ip:10.110.117.219', '2026-12-02 04:36:23.777', '2026-12-02 04:36:23.777'),
	(72, 'phrsweb01.corp.example.local', '10.120.118.226', '10.120.118.226', 'n:phrsweb01.corp.example.local|ip:10.120.118.226', '2026-12-02 04:36:23.782', '2026-12-02 04:36:23.782'),
	(73, 'bkpnode47s4508', '10.120.119.233', '10.120.119.233', 'n:bkpnode47s4508|ip:10.120.119.233', '2026-12-02 04:36:23.788', '2026-12-02 04:36:23.788'),
	(74, 'phrsapi12.corp.example.local', '10.110.120.240', '10.110.120.240', 'n:phrsapi12.corp.example.local|ip:10.110.120.240', '2026-12-02 04:36:23.793', '2026-12-02 04:36:23.793'),
	(75, 'ncrdapi18.corp.example.local', '10.110.121.247', '10.110.121.247', 'n:ncrdapi18.corp.example.local|ip:10.110.121.247', '2026-12-02 04:36:23.798', '2026-12-02 04:36:23.798'),
	(76, 'esxn021.corp.example.local', '10.130.122.104', '10.130.122.104', 'n:esxn021.corp.example.local|ip:10.130.122.104', '2026-12-02 04:36:23.804', '2026-12-02 04:36:23.804'),
	(77, 'pcdhdb03.corp.example.local', '10.110.123.111', '10.110.123.111', 'n:pcdhdb03.corp.example.local|ip:10.110.123.111', '2026-12-02 04:36:23.81', '2026-12-02 04:36:23.81'),
	(78, 'pvrtbatch13.corp.example.local', '10.130.124.118', '10.130.124.118', 'n:pvrtbatch13.corp.example.local|ip:10.130.124.118', '2026-12-02 04:36:23.815', '2026-12-02 04:36:23.815'),
	(79, 'esxs024.corp.example.local', '10.120.125.125', '10.120.125.125', 'n:esxs024.corp.example.local|ip:10.120.125.125', '2026-12-02 04:36:23.821', '2026-12-02 04:36:23.821'),
	(80, 'plnoapi05.corp.example.local', '10.130.126.132', '10.130.126.132', 'n:plnoapi05.corp.example.local|ip:10.130.126.132', '2026-12-02 04:36:23.827', '2026-12-02 04:36:23.827'),
	(81, 'pibkdb06.corp.example.local', '10.110.127.139', '10.110.127.139', 'n:pibkdb06.corp.example.local|ip:10.110.127.139', '2026-12-02 04:36:23.832', '2026-12-02 04:36:23.832'),
	(82, 'plnodb21.corp.example.local', '10.120.128.146', '10.120.128.146', 'n:plnodb21.corp.example.local|ip:10.120.128.146', '2026-12-02 04:36:23.844', '2026-12-02 04:36:23.844'),
	(83, 'pcbsdb29.corp.example.local', '10.120.129.153', '10.120.129.153', 'n:pcbsdb29.corp.example.local|ip:10.120.129.153', '2026-12-02 04:36:23.853', '2026-12-02 04:36:23.853'),
	(84, NULL, '10,110,130,160', '10.110.130.160', 'rec:9586beeb-62c5-469e-8439-f127e43b91c2', '2026-12-02 04:36:23.859', '2026-12-02 04:36:23.859'),
	(85, 'pbdsdb10.corp.example.local', '10.130.131.167', '10.130.131.167', 'n:pbdsdb10.corp.example.local|ip:10.130.131.167', '2026-12-02 04:36:23.867', '2026-12-02 04:36:23.867'),
	(86, NULL, '10.110.132.174', '10.110.132.174', 'rec:21634cc1-f9a4-48c8-93c8-8543afe7d33b', '2026-12-02 04:36:23.871', '2026-12-02 04:36:23.871'),
	(87, 'hw-bkp-000.corp.example.local', '10.110.133.181', '10.110.133.181', 'n:hw-bkp-000.corp.example.local|ip:10.110.133.181', '2026-12-02 04:36:23.877', '2026-12-02 04:36:23.877'),
	(88, 'hw-vrt-001.corp.example.local', '10.120.134.188', '10.120.134.188', 'n:hw-vrt-001.corp.example.local|ip:10.120.134.188', '2026-12-02 04:36:23.881', '2026-12-02 04:36:23.881'),
	(89, NULL, '10.130.135.195', '10.130.135.195', 's:8c563b9|ip:10.130.135.195', '2026-12-02 04:36:23.886', '2026-12-02 04:36:23.886'),
	(90, NULL, '10.120.136.202', '10.120.136.202', 's:7nc70ef|ip:10.120.136.202', '2026-12-02 04:36:23.89', '2026-12-02 04:36:23.89'),
	(91, NULL, '10.110.137.209', '10.110.137.209', 's:cz2790a|ip:10.110.137.209', '2026-12-02 04:36:23.895', '2026-12-02 04:36:23.895'),
	(92, 'hw-dir-005.corp.example.local', '10.120.138.216', '10.120.138.216', 'n:hw-dir-005.corp.example.local|ip:10.120.138.216', '2026-12-02 04:36:23.901', '2026-12-02 04:36:23.901'),
	(93, NULL, '10.110.139.223', '10.110.139.223', 's:9976b82|ip:10.110.139.223', '2026-12-02 04:36:23.907', '2026-12-02 04:36:23.907'),
	(94, NULL, '10.130.140.230', '10.130.140.230', 's:j3662ed|ip:10.130.140.230', '2026-12-02 04:36:23.911', '2026-12-02 04:36:23.911'),
	(95, 'hw-prc-008.corp.example.local', '10.130.141.237', '10.130.141.237', 'n:hw-prc-008.corp.example.local|ip:10.130.141.237', '2026-12-02 04:36:23.915', '2026-12-02 04:36:23.915'),
	(96, NULL, '10.130.142.244', '10.130.142.244', 's:8c854bc|ip:10.130.142.244', '2026-12-02 04:36:23.92', '2026-12-02 04:36:23.92'),
	(97, 'hw-rgr-010.corp.example.local', '10.130.143.101', '10.130.143.101', 'n:hw-rgr-010.corp.example.local|ip:10.130.143.101', '2026-12-02 04:36:23.925', '2026-12-02 04:36:23.925');


--
-- Data for Name: eos_records; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.eos_records VALUES
	(58, 'OS', 55, 'OS|n:patmbatch20.corp.example.local|ip:10.130.101.107', 22, 'Moderate', 'SECOPS', 'Galih Pratama', '4854ef83-5bdd-4b7b-bd90-8caf4e61ed34', 'Production', 'Virtual', 'VMware, Inc.', 'VMware Virtual Platform', 'DC South', 'Konven', '2028-06-30', '2028-06-30', 2028, 2, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 2, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.675', '2026-12-02 04:36:23.675'),
	(59, 'OS', 56, 'OS|n:pcdhdb24.corp.example.local|ip:10.130.102.114', 23, 'Moderate', 'DATA', 'Nadia Rahmawati', 'e3e291e2-6794-404f-9f66-b4766878d3dd', 'Production', 'Virtual', 'VMware, Inc.', 'VMware Virtual Platform', 'DC North', 'Konven-OLVM', '2027-05-31', '2027-05-31', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 3, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.686', '2026-12-02 04:36:23.686'),
	(60, 'OS', 57, 'OS|n:uemlapp08.corp.example.local|ip:10.120.103.121', 24, 'Moderate', 'EUC', 'Rizky Maulana', 'f2479321-c248-40d0-9cb2-62fe7bf2340e', 'UAT', 'Virtual', 'oVirt', 'VMware Virtual Platform', 'DC North', 'VPC-OLVM', '2028-06-30', '2028-06-30', 2028, 2, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 4, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.696', '2026-12-02 04:36:23.696'),
	(61, 'OS', 58, 'OS|n:pnacbatch09.corp.example.local|ip:10.120.104.128', 25, 'Moderate', 'SECOPS', 'Teguh Wibowo', '3b90a326-311e-4fb9-be23-7c48858b23e3', 'Production', 'Virtual', 'oVirt', 'RHEL', 'DC North', 'VPC', '2027-04-30', '2027-04-30', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 5, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.702', '2026-12-02 04:36:23.702'),
	(62, 'OS', 59, 'OS|n:plnoapp23.corp.example.local|ip:10.130.105.135', 26, 'Moderate', 'APPS', 'Kartika Putri', 'c13361b6-b536-4ce5-a3e7-abea067805a1', 'Production', 'Virtual', 'VMware, Inc.', 'VMware Virtual Platform', 'DC North', 'Konven', '2027-01-12', '2027-01-12', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 6, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.709', '2026-12-02 04:36:23.709'),
	(63, 'OS', 60, 'OS|n:pvrtbatch08.corp.example.local|ip:10.120.106.142', 27, 'Critical', 'INFRA', 'Joko Santoso', '8CECCB0', 'Production', 'Physic', 'HPE', 'ProLiant BL460c Gen10', 'DC South', 'Physic', '2027-11-30', '2027-11-30', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 7, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.715', '2026-12-02 04:36:23.715'),
	(64, 'OS', 61, 'OS|n:psemapi14.corp.example.local|ip:10.130.107.149', 28, 'Critical', 'SECOPS', 'Sinta Permata', '7476bb2a-4073-41b4-bdde-edfd02aa7f9b', 'Production', 'Virtual', 'oVirt', 'RHEL', 'DC North', 'VPC-OLVM', '2027-01-12', '2027-01-12', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 8, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.721', '2026-12-02 04:36:23.721'),
	(65, 'OS', 62, 'OS|n:pmbgweb15.corp.example.local|ip:10.110.108.156', 29, 'Critical', 'APPS', 'Hana Safitri', 'c2f1d5ec-1433-4756-87ef-b7130e14b97a', 'Production', 'Virtual', 'oVirt', 'VMware Virtual Platform', 'DC South', 'Konven-OLVM', '2027-05-31', '2027-05-31', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 9, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.727', '2026-12-02 04:36:23.727'),
	(66, 'OS', 63, 'OS|n:pibkweb01.corp.example.local|ip:10.110.109.163', 30, 'Critical', 'APPS', 'Fajar Ramadhan', '2beee08c-dee8-4354-94d2-105fcba3d111', 'Production', 'Virtual', 'VMware, Inc.', 'VMware Virtual Platform', 'DC North', 'VPC-OLVM', '2027-05-31', '2027-05-31', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 10, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.733', '2026-12-02 04:36:23.733'),
	(67, 'OS', 64, 'OS|n:bkpnode65s7616|ip:10.120.110.170', 31, 'Critical', 'INFRA', 'Lukman Hakim', '7NEAF6B', 'Development', 'Physic', 'Unknown', NULL, 'DC North', 'Physic', '2027-01-14', '2027-01-14', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 11, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.739', '2026-12-02 04:36:23.739'),
	(68, 'OS', 65, 'OS|n:dhrsdb05.corp.example.local|ip:10.130.111.177', 32, 'Non Critical', 'APPS', 'Wulan Sari', 'J317C1B', 'Development', 'Physic', 'HPE', 'Synergy 480 Gen10', 'DC North', 'Physic', '2027-11-30', '2027-11-30', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 12, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.745', '2026-12-02 04:36:23.745'),
	(69, 'OS', 66, 'OS|n:pbdadb15.corp.example.local|ip:10.120.112.184', 33, 'Moderate', 'DATA', 'Oki Firmansyah', '8501b023-cfbc-4543-82b2-d35e3f99c1f4', 'Production', 'Virtual', 'oVirt', 'RHEL', 'DC North', 'VPC-OLVM', '2028-06-30', '2028-06-30', 2028, 2, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 13, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.75', '2026-12-02 04:36:23.75'),
	(70, 'OS', 67, 'OS|n:dprcbatch18.corp.example.local|ip:10.110.113.191', 34, 'Non Critical', 'APPS', 'Rizky Maulana', '89c003dd-bd2a-4746-b4ef-3ed95837e4e7', 'Development', 'Virtual', 'VMware, Inc.', 'RHEL', 'DC South', 'VPC', '2028-06-30', '2028-06-30', 2028, 2, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 14, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.756', '2026-12-02 04:36:23.756'),
	(71, 'OS', 68, 'OS|n:peppbatch02.corp.example.local|ip:10.120.114.198', 35, 'Moderate', 'SECOPS', 'Sinta Permata', '5156cbaf-f57f-42d6-9b90-bedaa8476c83', 'Production', 'Virtual', 'oVirt', 'RHEL', 'DC South', 'Konven', '2026-12-31', '2026-12-31', 2026, 4, '2. EOES 2026', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 15, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.762', '2026-12-02 04:36:23.762'),
	(72, 'OS', 69, 'OS|n:phrsdb01.corp.example.local|ip:10.110.115.205', 32, 'Non Critical', 'APPS', 'Wulan Sari', 'ebc3278b-cb8e-4576-9b65-3e2b4d240265', 'Production', 'Virtual', 'oVirt', 'VMware Virtual Platform', 'DC North', 'Konven-OLVM', '2027-01-12', '2027-01-12', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 16, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.767', '2026-12-02 04:36:23.767'),
	(73, 'OS', 70, 'OS|n:upswdb18.corp.example.local|ip:10.110.116.212', 36, 'Critical', 'APPS', 'Galih Pratama', '1e16f96c-c682-4d9b-9953-e82ae76b0077', 'UAT', 'Virtual', 'VMware, Inc.', 'VMware Virtual Platform', 'DC North', 'Konven', '2028-06-30', '2028-06-30', 2028, 2, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 17, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.773', '2026-12-02 04:36:23.773'),
	(74, 'OS', 71, 'OS|n:esxn016.corp.example.local|ip:10.110.117.219', 27, 'Critical', 'INFRA', 'Joko Santoso', '7N00027', 'Production', 'Physic', 'HPE', 'ProLiant DL380 Gen10', 'DC North', 'Physic', '2027-10-11', '2027-10-11', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 18, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.778', '2026-12-02 04:36:23.778'),
	(75, 'OS', 72, 'OS|n:phrsweb01.corp.example.local|ip:10.120.118.226', 32, 'Non Critical', 'APPS', 'Wulan Sari', 'b93ca77a-66d5-44b4-8429-4038720fced6', 'Production', 'Virtual', 'VMware, Inc.', 'RHEL', 'DC North', 'Konven-OLVM', '2027-04-30', '2027-04-30', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 19, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.783', '2026-12-02 04:36:23.783'),
	(76, 'OS', 73, 'OS|n:bkpnode47s4508|ip:10.120.119.233', 31, 'Critical', 'INFRA', 'Lukman Hakim', 'J35029D', 'Production', 'Physic', 'Unknown', NULL, 'DC South', 'Physic', '2027-01-14', '2027-01-14', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 20, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.789', '2026-12-02 04:36:23.789'),
	(77, 'OS', 74, 'OS|n:phrsapi12.corp.example.local|ip:10.110.120.240', 32, 'Non Critical', 'APPS', 'Wulan Sari', '198c957b-9dbc-4550-90c9-b9d2f01c4a28', 'Production', 'Virtual', 'VMware, Inc.', 'RHEL', 'DC North', 'Konven', '2027-01-12', '2027-01-12', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 21, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.794', '2026-12-02 04:36:23.794'),
	(78, 'OS', 75, 'OS|n:ncrdapi18.corp.example.local|ip:10.110.121.247', 37, 'Critical', 'APPS', 'Hana Safitri', 'e72b114c-959d-480c-aef8-4fee9517cce7', 'Non Operational', 'Virtual', 'oVirt', 'RHEL', 'DC South', 'VPC', '2028-06-30', '2028-06-30', 2028, 2, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 22, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.8', '2026-12-02 04:36:23.8'),
	(79, 'OS', 76, 'OS|n:esxn021.corp.example.local|ip:10.130.122.104', 27, 'Critical', 'INFRA', 'Joko Santoso', 'MXD4893', 'UAT', 'Physic', 'Cisco', 'UCS B200 M5', 'DC North', 'Physic', '2027-10-11', '2027-10-11', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 23, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.804', '2026-12-02 04:36:23.804'),
	(80, 'OS', 77, 'OS|n:pcdhdb03.corp.example.local|ip:10.110.123.111', 23, 'Moderate', 'DATA', 'Nadia Rahmawati', 'J3C7772', 'Production', 'Physic', 'HPE', 'ProLiant DL380 Gen10', 'DC South', 'Physic', '2028-06-10', '2028-06-10', 2028, 2, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 24, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.811', '2026-12-02 04:36:23.811'),
	(81, 'OS', 78, 'OS|n:pvrtbatch13.corp.example.local|ip:10.130.124.118', 27, 'Critical', 'INFRA', 'Teguh Wibowo', '7d3f1344-5663-458b-89f0-0af8d4c06107', 'Production', 'Virtual', 'oVirt', 'VMware Virtual Platform', 'DC South', 'VPC-OLVM', '2027-04-30', '2027-04-30', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 25, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.816', '2026-12-02 04:36:23.816'),
	(82, 'OS', 79, 'OS|n:esxs024.corp.example.local|ip:10.120.125.125', 27, 'Critical', 'INFRA', 'Joko Santoso', 'J37C58E', 'Non Operational', 'Physic', 'IBM', '9009-42A', 'DC South', 'Physic', '2027-10-11', '2027-10-11', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 26, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.822', '2026-12-02 04:36:23.822'),
	(83, 'OS', 80, 'OS|n:plnoapi05.corp.example.local|ip:10.130.126.132', 26, 'Moderate', 'APPS', 'Kartika Putri', 'f1dcb53f-e757-4c4b-b9f5-ce36d177ffbb', 'Production', 'Virtual', 'VMware, Inc.', 'RHEL', 'DC South', 'VPC', '2027-12-31', '2027-12-31', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'OS-Isi Disini (dummy)', 27, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.827', '2026-12-02 04:36:23.827'),
	(84, 'DB', 81, 'DB|n:pibkdb06.corp.example.local|ip:10.110.127.139|db:oracle 21c', 30, 'Critical', 'APPS', 'Fajar Ramadhan', NULL, NULL, NULL, NULL, NULL, 'DC South', NULL, '2027-07-31', '2027-07-31', 2027, 3, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 2, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.833', '2026-12-02 04:36:23.833'),
	(85, 'DB', 60, 'DB|n:pvrtbatch08.corp.example.local|ip:10.120.106.142|db:postgresql 15.10', 27, 'Critical', 'INFRA', 'Teguh Wibowo', NULL, NULL, NULL, NULL, NULL, 'DC South', NULL, '2027-11-11', '2027-11-11', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 3, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.84', '2026-12-02 04:36:23.84'),
	(86, 'DB', 82, 'DB|n:plnodb21.corp.example.local|ip:10.120.128.146|db:postgresql 15.10', 26, 'Moderate', 'APPS', 'Kartika Putri', NULL, NULL, NULL, NULL, NULL, 'DC North', NULL, '2027-11-11', '2027-11-11', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 4, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.845', '2026-12-02 04:36:23.845'),
	(87, 'DB', 69, 'DB|n:phrsdb01.corp.example.local|ip:10.110.115.205|db:ibm db2 11.5', 32, 'Non Critical', 'DATA', 'Wulan Sari', NULL, NULL, NULL, NULL, NULL, 'DC North', NULL, '2027-04-30', '2027-04-30', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 5, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.849', '2026-12-02 04:36:23.849'),
	(88, 'DB', 83, 'DB|n:pcbsdb29.corp.example.local|ip:10.120.129.153|db:postgresql 15.10', 38, 'Critical', 'DATA', 'Arif Hidayat', NULL, NULL, NULL, NULL, NULL, 'DC South', NULL, '2027-11-11', '2027-11-11', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 6, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.854', '2026-12-02 04:36:23.854'),
	(89, 'DB', 84, 'DB|n:|ip:10.110.130.160|db:postgresql 16.6', 29, 'Critical', 'APPS', 'Fajar Ramadhan', NULL, NULL, NULL, NULL, NULL, 'DC South', NULL, '2028-11-09', '2028-11-09', 2028, 4, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 7, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.859', '2026-12-02 04:36:23.859'),
	(90, 'DB', 58, 'DB|n:pnacbatch09.corp.example.local|ip:10.120.104.128|db:microsoft sql 2017', 25, 'Moderate', 'SECOPS', 'Teguh Wibowo', NULL, NULL, NULL, NULL, NULL, 'DC North', NULL, '2027-10-12', '2027-10-12', 2027, 4, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 8, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.863', '2026-12-02 04:36:23.863'),
	(91, 'DB', 85, 'DB|n:pbdsdb10.corp.example.local|ip:10.130.131.167|db:ibm db2 11.5', 39, 'Moderate', 'APPS', 'Indra Wijaya', NULL, NULL, NULL, NULL, NULL, 'DC North', NULL, '2027-04-30', '2027-04-30', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 9, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.868', '2026-12-02 04:36:23.868'),
	(92, 'DB', 86, 'DB|n:|ip:10.110.132.174|db:mongodb 7.0', 31, 'Critical', 'INFRA', 'Lukman Hakim', NULL, NULL, NULL, NULL, NULL, 'DC North', NULL, '2027-08-31', '2027-08-31', 2027, 3, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'DB-Isi Disini (dummy)', 10, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.872', '2026-12-02 04:36:23.872'),
	(93, 'HW', 87, 'HW|s:j363eca|n:hw-bkp-000.corp.example.local|ip:10.110.133.181', 31, 'Critical', 'INFRA', 'Lukman Hakim', 'J363ECA', NULL, 'Physic', 'HPE', 'ProLiant BL460c Gen10', 'DC North', NULL, '2027-06-30', '2027-06-30', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 2, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.877', '2026-12-02 04:36:23.877'),
	(94, 'HW', 88, 'HW|s:cz8fe9d|n:hw-vrt-001.corp.example.local|ip:10.120.134.188', 27, 'Critical', 'INFRA', 'Teguh Wibowo', 'CZ8FE9D', NULL, 'Physic', 'HPE', 'ProLiant BL460c Gen10', 'DC North', NULL, '2027-06-30', '2027-06-30', 2027, 2, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 3, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.882', '2026-12-02 04:36:23.882'),
	(95, 'HW', 89, 'HW|s:8c563b9|n:|ip:10.130.135.195', 25, NULL, 'SECOPS', 'Teguh Wibowo', '8C563B9', NULL, 'Physic', 'Huawei', 'FusionServer 2288H V5', 'DC South', NULL, '2027-08-31', '2027-08-31', 2027, 3, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 4, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.886', '2026-12-02 04:36:23.886'),
	(96, 'HW', 90, 'HW|s:7nc70ef|n:|ip:10.120.136.202', 28, 'Critical', 'SECOPS', 'Sinta Permata', '7NC70EF', NULL, 'Physic', 'IBM', '9009-42A', 'DC South', NULL, '2027-03-13', '2027-03-13', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 5, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.891', '2026-12-02 04:36:23.891'),
	(97, 'HW', 91, 'HW|s:cz2790a|n:|ip:10.110.137.209', 25, NULL, 'SECOPS', 'Teguh Wibowo', 'CZ2790A', NULL, 'Physic', 'Dell Inc.', 'PowerEdge R740xd', 'DC South', NULL, '2027-03-04', '2027-03-04', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 6, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.895', '2026-12-02 04:36:23.895'),
	(98, 'HW', 92, 'HW|s:99b3aaa|n:hw-dir-005.corp.example.local|ip:10.120.138.216', 40, NULL, 'INFRA', 'Joko Santoso', '99B3AAA', NULL, 'Physic', 'Dell Inc.', 'PowerEdge R640', 'DC South', NULL, '2027-01-31', '2027-01-31', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 7, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.902', '2026-12-02 04:36:23.902'),
	(99, 'HW', 93, 'HW|s:9976b82|n:|ip:10.110.139.223', 24, 'Moderate', 'EUC', 'Rizky Maulana', '9976B82', NULL, 'Physic', 'HPE', 'ProLiant DL380 Gen10', 'DC North', NULL, '2028-01-31', '2028-01-31', 2028, 1, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 8, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.907', '2026-12-02 04:36:23.907'),
	(100, 'HW', 94, 'HW|s:j3662ed|n:|ip:10.130.140.230', 26, 'Moderate', 'INFRA', 'Kartika Putri', 'J3662ED', NULL, 'Physic', 'IBM', '9009-42A', 'DC North', NULL, '2027-03-13', '2027-03-13', 2027, 1, '3. EOES 2027', 'Mendekati', 'Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 9, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.911', '2026-12-02 04:36:23.911'),
	(101, 'HW', 95, 'HW|s:8c05133|n:hw-prc-008.corp.example.local|ip:10.130.141.237', 34, 'Non Critical', 'INFRA', 'Rizky Maulana', '8C05133', NULL, 'Physic', 'Dell Inc.', 'PowerEdge R750', 'DC North', NULL, '2028-10-31', '2028-10-31', 2028, 4, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 10, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.915', '2026-12-02 04:36:23.915'),
	(102, 'HW', 96, 'HW|s:8c854bc|n:|ip:10.130.142.244', 41, 'Moderate', 'DATA', 'Putri Ayu Lestari', '8C854BC', NULL, 'Physic', 'Huawei', 'FusionServer Pro CH121 V5', 'DC South', NULL, '2028-09-30', '2028-09-30', 2028, 3, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 11, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.921', '2026-12-02 04:36:23.921'),
	(103, 'HW', 97, 'HW|s:cz63463|n:hw-rgr-010.corp.example.local|ip:10.130.143.101', 41, NULL, 'DATA', 'Putri Ayu Lestari', 'CZ63463', NULL, 'Physic', 'Huawei', 'FusionServer Pro CH121 V5', 'DC North', NULL, '2028-09-30', '2028-09-30', 2028, 3, '4. EOES 2028', 'Belum Mendekati', 'Belum Mendekati', 'SEED', 'HW-Isi Disini (dummy)', 12, NULL, NULL, NULL, NULL, '2026-12-02 04:36:23.925', '2026-12-02 04:36:23.925');


--
-- Data for Name: database_details; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.database_details VALUES
	(84, 'Oracle 21c', 'Oracle', '21c'),
	(85, 'PostgreSQL 15.10', 'PostgreSQL', '15.10'),
	(86, 'PostgreSQL 15.10', 'PostgreSQL', '15.10'),
	(87, 'IBM Db2 11.5', 'IBM Db2', '11.5'),
	(88, 'PostgreSQL 15.10', 'PostgreSQL', '15.10'),
	(89, 'PostgreSQL 16.6', 'PostgreSQL', '16.6'),
	(90, 'Microsoft SQL 2017', 'Microsoft SQL Server', '2017'),
	(91, 'IBM Db2 11.5', 'IBM Db2', '11.5'),
	(92, 'MongoDB 7.0', 'MongoDB', '7.0');


--
-- Data for Name: eos_actions; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.eos_actions VALUES
	(83, 75, true, 'EOS follow-up', 'MANAGE', 'Manage', '2027-02-02', '2027-02-02', 'ON_HOLD', 'SEED', '4. On Hold', 0, NULL, NULL, 'Akan dilakukan perpanjangan kontrak ATS', 'In Progress Completion', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.785', '2026-12-02 04:36:23.785', NULL),
	(67, 59, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2027-02-26', '2027-02-26', 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, NULL, 'In Progress Completion', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.689', '2026-12-02 04:36:23.689', NULL),
	(68, 60, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2028-07-21', '2028-07-21', 'COMPLETED', 'SEED', '2. Done', 100, NULL, NULL, 'Migrasi ke platform baru bersamaan dengan refresh hardware', 'Project Dependency', 'Laporan Jun 2026', '2026-12-02 04:36:23.696', NULL, NULL, '2026-12-02 04:36:23.697', '2026-12-02 04:36:23.697', NULL),
	(69, 61, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-04-12', '2027-04-12', 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, NULL, 'Project Dependency', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.703', '2026-12-02 04:36:23.703', NULL),
	(75, 67, true, 'EOS follow-up', 'MANAGE', 'Manage', '2027-01-13', '2027-01-13', 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, 'ESU sudah dibeli sampai akhir tahun berjalan', 'In Progress Completion', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.74', '2026-12-02 04:36:23.74', NULL),
	(78, 70, true, 'EOS follow-up', 'UNDECIDED', NULL, NULL, NULL, 'UNMAPPED', 'SEED', '#N/A', 0, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait', NULL, 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.757', '2026-12-02 04:36:23.757', NULL),
	(79, 71, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2026-08-28', '2026-08-28', 'COMPLETED', 'SEED', '2. Done', 100, NULL, NULL, 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL, 'Laporan Awal tahun 2026', '2026-12-02 04:36:23.762', NULL, NULL, '2026-12-02 04:36:23.763', '2026-12-02 04:36:23.763', NULL),
	(81, 73, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2028-08-12', '2028-08-12', 'UNMAPPED', 'SEED', '#N/A', 0, NULL, NULL, 'Sudah masuk inisiatif project tahun 2026 dan akan create server baru', 'Project Dependency', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.774', '2026-12-02 04:36:23.774', NULL),
	(86, 78, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2028-01-29', '2028-01-29', 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, 'Dalam proses pengadaan lisensi versi terbaru', 'In Progress Completion', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.801', '2026-12-02 04:36:23.801', NULL),
	(87, 79, true, 'EOS follow-up', 'UNDECIDED', NULL, NULL, NULL, 'UNMAPPED', 'SEED', '#N/A', 0, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait', 'No Action Plan', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.806', '2026-12-02 04:36:23.806', NULL),
	(88, 80, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2028-03-01', '2028-03-01', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 0, NULL, NULL, 'Menunggu kesiapan aplikasi untuk versi terbaru', 'In Progress Completion', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.812', '2026-12-02 04:36:23.812', NULL),
	(89, 81, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-06-30', '2027-06-30', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Dalam proses pengadaan lisensi versi terbaru', 'Budget Approval', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.818', '2026-12-02 04:36:23.818', NULL),
	(90, 82, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-11-22', '2027-11-22', 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, 'Akan dilakukan upgrade cluster pada awal Januari 2027', 'Project Dependency', 'Laporan Akhir tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.823', '2026-12-02 04:36:23.823', NULL),
	(91, 83, true, 'EOS follow-up', 'UNDECIDED', NULL, NULL, NULL, 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait', NULL, 'Laporan Akhir tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.829', '2026-12-02 04:36:23.829', NULL),
	(92, 84, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-08-05', '2027-08-05', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 0, NULL, NULL, 'Migrasi ke platform baru bersamaan dengan refresh hardware', 'In Progress Completion', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.836', '2026-12-02 04:36:23.836', NULL),
	(93, 85, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-07-25', '2027-07-25', 'COMPLETED', 'SEED', '2. Done', 100, NULL, NULL, 'Migrasi ke platform baru bersamaan dengan refresh hardware', 'In Progress Completion', 'Laporan Awal tahun 2026', '2026-12-02 04:36:23.84', NULL, NULL, '2026-12-02 04:36:23.841', '2026-12-02 04:36:23.841', NULL),
	(94, 86, true, 'EOS follow-up', 'MANAGE', 'Manage', '2027-07-14', '2027-07-14', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Akan dilakukan perpanjangan kontrak ATS', 'In Progress Completion', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.846', '2026-12-02 04:36:23.846', NULL),
	(95, 87, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2026-12-24', '2026-12-24', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Upgrade in-place dijadwalkan pada window maintenance Q1', NULL, 'Laporan Akhir tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.851', '2026-12-02 04:36:23.851', NULL),
	(96, 88, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2027-07-15', '2027-07-15', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 0, NULL, NULL, 'Dependensi dengan project migrasi core system', 'Vendor Dependency', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.856', '2026-12-02 04:36:23.856', NULL),
	(97, 89, true, 'EOS follow-up', 'MANAGE', 'Manage', '2028-07-08', '2028-07-08', 'COMPLETED', 'SEED', '2. Done', 100, NULL, NULL, 'Sedang menyusun dokumen eksepsi untuk persetujuan Direksi', NULL, 'Laporan Awal tahun 2026', '2026-12-02 04:36:23.859', NULL, NULL, '2026-12-02 04:36:23.86', '2026-12-02 04:36:23.86', NULL),
	(98, 90, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-10-01', '2027-10-01', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Sudah masuk inisiatif project tahun 2026 dan akan create server baru', 'In Progress Completion', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.864', '2026-12-02 04:36:23.864', NULL),
	(99, 91, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-04-04', '2027-04-04', 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, 'Upgrade in-place dijadwalkan pada window maintenance Q1', 'Project Dependency', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.869', '2026-12-02 04:36:23.869', NULL),
	(100, 92, true, 'EOS follow-up', 'UNDECIDED', NULL, NULL, NULL, 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait', NULL, 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.873', '2026-12-02 04:36:23.873', NULL),
	(101, 93, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2026-12-23', '2026-12-23', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Dependensi dengan project migrasi core system', 'In Progress Completion', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.878', '2026-12-02 04:36:23.878', NULL),
	(102, 94, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2027-06-14', '2027-06-14', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Dependensi dengan project migrasi core system', 'In Progress Completion', 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.883', '2026-12-02 04:36:23.883', NULL),
	(103, 95, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2027-06-13', '2027-06-13', 'COMPLETED', 'SEED', '2. Done', 100, NULL, NULL, 'Replace dengan perangkat baru, menunggu takeout CMDB', 'In Progress Completion', 'Laporan Awal tahun 2026', '2026-12-02 04:36:23.886', NULL, NULL, '2026-12-02 04:36:23.887', '2026-12-02 04:36:23.887', NULL),
	(70, 62, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2026-12-31', '2026-12-31', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 30, NULL, NULL, 'Dalam proses pengadaan lisensi versi terbaru', 'Budget Approval', 'Laporan Jun 2026', NULL, NULL, 2, '2026-12-02 04:36:23.71', '2026-12-02 04:36:23.935', NULL),
	(71, 63, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-07-07', '2027-07-07', 'IN_PROGRESS', 'SEED', '1. In Progress', 47, NULL, NULL, 'Akan dilakukan upgrade cluster pada awal Januari 2027', 'Vendor Dependency', 'Laporan Awal tahun 2026', NULL, NULL, 2, '2026-12-02 04:36:23.717', '2026-12-02 04:36:23.938', NULL),
	(72, 64, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2026-09-26', '2026-09-26', 'IN_PROGRESS', 'SEED', '1. In Progress', 30, NULL, NULL, 'Menunggu kesiapan aplikasi untuk versi terbaru', 'In Progress Completion', 'Laporan Jun 2026', NULL, NULL, 2, '2026-12-02 04:36:23.723', '2026-12-02 04:36:23.941', NULL),
	(73, 65, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2026-12-03', '2026-12-03', 'IN_PROGRESS', 'SEED', '1. In Progress', 45, NULL, NULL, 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL, 'Laporan Akhir tahun 2026', NULL, NULL, 2, '2026-12-02 04:36:23.728', '2026-12-02 04:36:23.943', NULL),
	(76, 68, true, 'EOS follow-up', 'UNDECIDED', NULL, NULL, NULL, 'IN_PROGRESS', 'SEED', '1. In Progress', 67, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait', 'No Action Plan', 'Laporan Awal tahun 2026', NULL, NULL, 2, '2026-12-02 04:36:23.746', '2026-12-02 04:36:23.948', NULL),
	(77, 69, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2028-08-14', '2028-08-14', 'IN_PROGRESS', 'SEED', '1. In Progress', 68, NULL, NULL, NULL, 'Project Dependency', 'Laporan Jun 2026', NULL, NULL, 2, '2026-12-02 04:36:23.752', '2026-12-02 04:36:23.95', NULL),
	(80, 72, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-01-22', '2027-01-22', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 44, NULL, NULL, 'Dalam proses pengadaan lisensi versi terbaru', 'Project Dependency', 'Laporan Akhir tahun 2026', NULL, NULL, 2, '2026-12-02 04:36:23.769', '2026-12-02 04:36:23.953', NULL),
	(82, 74, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', NULL, NULL, 'IN_PROGRESS', 'SEED', '1. In Progress', 80, NULL, NULL, 'Menunggu kesiapan aplikasi untuk versi terbaru', 'In Progress Completion', 'Laporan Awal tahun 2026', NULL, NULL, 2, '2026-12-02 04:36:23.779', '2026-12-02 04:36:23.955', NULL),
	(84, 76, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2026-09-16', '2026-09-16', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 70, NULL, NULL, 'Dalam proses pengadaan lisensi versi terbaru', 'In Progress Completion', 'Laporan Awal tahun 2026', NULL, NULL, 2, '2026-12-02 04:36:23.79', '2026-12-02 04:36:23.957', NULL),
	(85, 77, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', NULL, NULL, 'IN_PROGRESS', 'SEED', '1. In Progress', 54, NULL, NULL, 'Akan dilakukan upgrade cluster pada awal Januari 2027', 'Project Dependency', 'Laporan Awal tahun 2026', NULL, NULL, 2, '2026-12-02 04:36:23.795', '2026-12-02 04:36:23.958', NULL),
	(104, 96, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-05-23', '2027-05-23', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL, 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.892', '2026-12-02 04:36:23.892', NULL),
	(105, 97, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2027-03-19', '2027-03-19', 'NOT_STARTED', 'SEED', NULL, 0, NULL, NULL, 'Aplikasi akan dimatikan setelah migrasi data selesai', 'In Progress Completion', 'Laporan Akhir tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.896', '2026-12-02 04:36:23.896', NULL),
	(106, 98, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2027-03-15', '2027-03-15', 'PENDING', 'SEED', '3. Pending', 0, NULL, NULL, 'Aplikasi akan dimatikan setelah migrasi data selesai', NULL, 'Laporan Awal tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.903', '2026-12-02 04:36:23.903', NULL),
	(107, 99, true, 'EOS follow-up', 'UPGRADE', 'Upgrade', '2027-09-24', '2027-09-24', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 0, NULL, NULL, 'Upgrade in-place dijadwalkan pada window maintenance Q1', 'In Progress Completion', 'Laporan Akhir tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.908', '2026-12-02 04:36:23.908', NULL),
	(108, 100, true, 'EOS follow-up', 'TERMINATE', 'Terminate', NULL, NULL, 'COMPLETED', 'SEED', '2. Done', 100, NULL, NULL, 'Aplikasi akan dimatikan setelah migrasi data selesai', 'Project Dependency', 'Laporan Awal tahun 2026', '2026-12-02 04:36:23.911', NULL, NULL, '2026-12-02 04:36:23.912', '2026-12-02 04:36:23.912', NULL),
	(109, 101, true, 'EOS follow-up', 'MANAGE', 'Manage', '2028-05-13', '2028-05-13', 'UNMAPPED', 'SEED', 'Waiting Vendor', 0, NULL, NULL, 'Mempertimbangkan opsi extended support dari vendor', 'Project Dependency', 'Laporan Jun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.916', '2026-12-02 04:36:23.916', NULL),
	(110, 102, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2028-04-28', '2028-04-28', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 0, NULL, NULL, 'Replace dengan perangkat baru, menunggu takeout CMDB', 'In Progress Completion', 'Laporan Akhir tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.922', '2026-12-02 04:36:23.922', NULL),
	(111, 103, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2028-07-22', '2028-07-22', 'IN_PROGRESS', 'SEED', '1. In Progress', 0, NULL, NULL, 'Server sudah tidak digunakan, menunggu proses decommission', 'In Progress Completion', 'Laporan Akhir tahun 2026', NULL, NULL, NULL, '2026-12-02 04:36:23.926', '2026-12-02 04:36:23.926', NULL),
	(66, 58, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2028-01-18', '2028-01-18', 'IN_PROGRESS', 'SEED', 'In Progress Completion', 49, NULL, NULL, 'Server sudah tidak digunakan, menunggu proses decommission', 'In Progress Completion', 'Laporan Akhir tahun 2026', NULL, NULL, 2, '2026-12-02 04:36:23.678', '2026-12-02 04:36:23.931', NULL),
	(74, 66, true, 'EOS follow-up', 'TERMINATE', 'Terminate', '2027-08-05', '2027-08-05', 'IN_PROGRESS', 'SEED', '1. In Progress', 32, NULL, NULL, 'Aplikasi akan dimatikan setelah migrasi data selesai', 'In Progress Completion', 'Laporan Jun 2026', NULL, NULL, 2, '2026-12-02 04:36:23.734', '2026-12-02 04:36:23.946', NULL),
	(113, 58, false, 'zz-test-typed-1796186204504', 'UNDECIDED', NULL, NULL, NULL, 'NOT_STARTED', 'MANUAL', NULL, 0, NULL, NULL, NULL, NULL, NULL, NULL, 2, 2, '2026-12-02 04:36:44.515', '2026-12-02 04:36:44.639', '2026-12-02 04:36:44.638');


--
-- Data for Name: eos_action_history; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.eos_action_history VALUES
	(118, 66, '68233021-49b8-4976-a88c-0eb27f1d4089', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.679'),
	(119, 67, '3955e033-99e1-481e-9050-aa74162505b8', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.689'),
	(120, 68, 'b94e1a93-4c9d-4944-87a1-3be3dbaeccfc', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.698'),
	(121, 69, '4fe0abe0-16f5-4e8b-b56f-39842d544b14', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.704'),
	(122, 70, '4e0698de-ce77-4ca6-9af7-c5cee2aec705', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.711'),
	(123, 71, 'bb41bfc4-09eb-4162-bfb6-7efb678ed5c7', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.718'),
	(124, 72, 'f728e397-0026-42b4-9c40-60ceb747b443', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.724'),
	(125, 73, '42f9a6c1-2152-4025-9eed-b6142a562be1', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.729'),
	(126, 74, '82c50052-99ab-4b35-9919-f1d7884d2f6a', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.735'),
	(127, 75, '7951096d-5b25-4823-9862-5ea6bfc167b5', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.741'),
	(128, 76, 'fa3be595-44d1-48de-98c1-25acad855c4b', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.747'),
	(129, 77, '48508dba-51c9-44b9-8f43-c8da76e00268', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.752'),
	(130, 78, '94c31442-0787-4235-8fc8-8545386a4840', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.758'),
	(131, 79, '5bec09c7-9484-4b36-949d-0972d51ace3f', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.764'),
	(132, 80, '6ac681f7-7dd2-4df7-b717-5e963755f861', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.769'),
	(133, 81, '103e5345-d49a-487c-b43d-48efd1ac592e', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.775'),
	(134, 82, '6e983167-2f0d-4a18-9c5d-1d25b8f47304', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.78'),
	(135, 83, 'd3b5352c-4cb4-4c24-9453-4389361a1ffb', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.785'),
	(136, 84, '439fbe85-9a84-4795-a5a8-897d8d6563b3', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.791'),
	(137, 85, 'e8a1a67b-e89a-4afc-b52f-3f97852ce0f7', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.796'),
	(138, 86, 'e11ece0a-9aad-4769-a051-3d657c2d4f31', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.802'),
	(139, 87, '148e900d-4af4-444b-9b6e-c4c123729dc0', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.806'),
	(140, 88, '02ec979b-7ad3-4a9f-beb2-2d1feea3db49', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.813'),
	(141, 89, '7ddb79d8-850b-499f-91ff-39cae6fa6710', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.819'),
	(142, 90, 'e2a71062-bfec-47fd-9ac1-02fdff191a78', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.824'),
	(143, 91, '279cd570-2298-485d-8e1f-e40ad7dea74e', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.829'),
	(144, 92, 'd3f6b0a4-0b72-420d-8318-1bd636e66550', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.837'),
	(145, 93, '16d3a283-f6c5-47fa-8786-5df435574625', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.842'),
	(146, 94, 'b7fbaec2-5816-4b4d-908e-74a6b3f248ae', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.847'),
	(147, 95, '5933e911-8f48-4648-9373-af84b7c33102', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.851'),
	(148, 96, '8f8c20f5-5db8-4814-bb82-1e3c20b27a70', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.857'),
	(149, 97, '1e3309a8-a4ae-477b-8063-ecb5b2e12a70', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.861'),
	(150, 98, 'ee812d3e-7cb3-4ef7-ba70-2086925d238e', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.865'),
	(151, 99, '32280d77-542b-41ed-b95a-6c7370e8ccfe', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.87'),
	(152, 100, '86e87ae8-051f-4639-9b0a-d482c808731b', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.874'),
	(153, 101, '265d00a1-4355-42b9-9456-8c25c0b155af', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.879'),
	(154, 102, '2839d2f7-2ddc-4d76-a0b9-54f3c5e9d6d0', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.884'),
	(155, 103, 'b142d0f0-37f1-41bf-bf0b-3bac4fb529b8', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.888'),
	(156, 104, 'fba0dfc0-ab5a-48e8-bfc0-1af2a23761d9', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.893'),
	(157, 105, 'ef82a809-b22b-4612-ae2b-dc6d69a5cfbb', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.897'),
	(158, 106, 'f2ba36b0-fd1f-4047-b4e4-e20c911cbf7e', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.904'),
	(159, 107, '2d704088-eb94-4898-bb5d-168036a4d69d', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.909'),
	(160, 108, '750ac9b4-a172-435a-83e8-36bf88b7b3e4', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.913'),
	(161, 109, 'c930dfde-0066-4a65-9fc8-d116e9ec0fe1', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.917'),
	(162, 110, 'ffe2de53-441b-4f39-a96f-a293898e34d9', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.922'),
	(163, 111, 'f6a594f1-c4d8-48b8-a18e-d8ac0fc2ca57', 'CREATED', NULL, NULL, NULL, 'Record created', NULL, NULL, '2026-12-02 04:36:23.927'),
	(164, 66, '6a140aac-0ef0-435d-90b1-092350e73d53', 'UPDATED', 'progressPercent', '0', '42', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 04:36:23.933'),
	(165, 70, '764fa65a-7142-4353-8c63-19a8bfdfc2cf', 'UPDATED', 'progressPercent', '0', '68', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 04:36:23.937'),
	(166, 71, '40ec5058-7d3a-41a5-b841-81cb59fcdf31', 'UPDATED', 'progressPercent', '0', '31', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 04:36:23.939'),
	(167, 72, 'c8a908a1-c9fe-4e35-94c5-03bba7d3c7f1', 'UPDATED', 'progressPercent', '0', '45', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 04:36:23.942'),
	(168, 73, '9f024fe0-b352-4cd7-a2dd-1dec88be5a7f', 'UPDATED', 'progressPercent', '0', '53', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 04:36:23.944'),
	(169, 74, '95df9188-173b-4d98-a033-baa1e3cbb340', 'UPDATED', 'progressPercent', '0', '59', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 04:36:23.947'),
	(170, 76, '65bfba8e-fc1a-4c6b-951b-495cd432322a', 'UPDATED', 'progressPercent', '0', '77', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 04:36:23.949'),
	(171, 77, 'a70f21bc-88b2-47ec-a9cc-95539d37635e', 'UPDATED', 'progressPercent', '0', '76', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 04:36:23.951'),
	(172, 80, 'e5f4443c-fc7a-40d6-9a69-94c88bbf96b8', 'UPDATED', 'progressPercent', '0', '43', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 04:36:23.954'),
	(173, 82, '1f095daa-6200-46b0-a5b2-4126ee37553d', 'UPDATED', 'progressPercent', '0', '52', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 04:36:23.956'),
	(174, 84, '24022202-a4be-4e47-ae17-f5b963510d28', 'UPDATED', 'progressPercent', '0', '62', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 04:36:23.957'),
	(175, 85, 'e7569f99-d880-45ca-9b30-7f583ea4c523', 'UPDATED', 'progressPercent', '0', '26', 'Progress updated after weekly follow-up meeting', NULL, 2, '2026-12-02 04:36:23.959'),
	(177, 113, '5bfb151b-4fc1-4141-854c-dada54ca4314', 'CREATED', NULL, NULL, NULL, 'Action "zz-test-typed-1796186204504" created', NULL, 2, '2026-12-02 04:36:44.517'),
	(178, 113, '2154d2d6-9b5b-4618-848c-701417312b4d', 'UPDATED', 'mitigationType', 'TERMINATE', 'UPGRADE', NULL, NULL, 2, '2026-12-02 04:36:44.547'),
	(179, 113, '2154d2d6-9b5b-4618-848c-701417312b4d', 'UPDATED', 'tindakLanjutRaw', 'Decommission', 'Upgrade In Place', NULL, NULL, 2, '2026-12-02 04:36:44.547'),
	(180, 113, '2154d2d6-9b5b-4618-848c-701417312b4d', 'UPDATED', 'status', 'COMPLETED', 'UNMAPPED', NULL, NULL, 2, '2026-12-02 04:36:44.547'),
	(181, 113, '2154d2d6-9b5b-4618-848c-701417312b4d', 'UPDATED', 'sourceStatus', 'Done', 'zz lagi dikerjakan', NULL, NULL, 2, '2026-12-02 04:36:44.547'),
	(182, 113, 'f8df9ec1-a5ff-45b2-85c3-f414dac8143a', 'UPDATED', 'mitigationType', 'UPGRADE', 'UNDECIDED', NULL, NULL, 2, '2026-12-02 04:36:44.579'),
	(183, 113, 'f8df9ec1-a5ff-45b2-85c3-f414dac8143a', 'UPDATED', 'tindakLanjutRaw', 'Upgrade In Place', NULL, NULL, NULL, 2, '2026-12-02 04:36:44.579'),
	(184, 113, 'f8df9ec1-a5ff-45b2-85c3-f414dac8143a', 'UPDATED', 'status', 'UNMAPPED', 'NOT_STARTED', NULL, NULL, 2, '2026-12-02 04:36:44.579'),
	(185, 113, 'f8df9ec1-a5ff-45b2-85c3-f414dac8143a', 'UPDATED', 'sourceStatus', 'zz lagi dikerjakan', NULL, NULL, NULL, 2, '2026-12-02 04:36:44.579'),
	(186, 113, '279dc220-f0f9-4549-a8ba-5d77e14e6207', 'DELETED', NULL, NULL, NULL, NULL, NULL, 2, '2026-12-02 04:36:44.64');


--
-- Data for Name: eos_recommendations; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.eos_recommendations VALUES
	(75, 'MEDIUM', 40, 'IMMEDIATE', 'MANAGE', 'Confirm the vendor extended-support / ESU option or an approved exception: eligibility, cost, coverage and validity period.', '2026-04-30', '2027-02-02', 149, false, true, 'EOS in 149 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Non Critical"
System environment "Production" (+5)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(76, 'CRITICAL', 75, 'IMMEDIATE', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2025-10-14', '2026-09-16', 43, true, true, 'EOS in 43 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Critical" (+20)
System environment "Production" (+5)
Timeline 16 Sep 2026 overdue by 77 days (+15)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(77, 'HIGH', 45, 'IMMEDIATE', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-01-12', '2026-12-13', 41, false, false, 'EOS in 41 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Non Critical"
System environment "Production" (+5)
No Timeline recorded (+5)
Escalation trigger: "Project Dependency"', 1, '2026-12-02 04:36:24.039'),
	(78, 'MEDIUM', 30, 'LONG_TERM', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2027-03-30', '2028-01-29', 576, false, true, 'EOS in 576 days — inside the 24-month long-term window (+10)
Criticality "Critical" (+20)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(79, 'CRITICAL', 70, 'MEDIUM_TERM', 'UNDECIDED', 'No mitigation decision recorded. Agree with the SME whether to upgrade, extend/manage or terminate.', '2026-07-11', '2027-09-11', 313, false, false, 'EOS in 313 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
No mitigation decision (Tindak Lanjut) recorded (+15)
Start overdue: recommended start date 11 Jul 2026, work not started (+10)
Status "#N/A" is not mapped to a standard status (+5)
Escalation trigger: "No Action Plan"', 1, '2026-12-02 04:36:24.039'),
	(80, 'MEDIUM', 25, 'LONG_TERM', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2027-06-10', '2028-03-01', 556, false, true, 'EOS in 556 days — inside the 24-month long-term window (+10)
Criticality "Moderate" (+10)
System environment "Production" (+5)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(81, 'CRITICAL', 70, 'IMMEDIATE', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-01-30', '2027-03-31', 149, false, true, 'EOS in 149 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Critical" (+20)
System environment "Production" (+5)
Timeline 30 Jun 2027 is after the EOS date (+10)
Escalation trigger: "Budget Approval"', 1, '2026-12-02 04:36:24.039'),
	(82, 'HIGH', 60, 'MEDIUM_TERM', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-07-11', '2027-09-11', 313, false, true, 'EOS in 313 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
Timeline 22 Nov 2027 is after the EOS date (+10)
Start overdue: recommended start date 11 Jul 2026, work not started (+10)
Escalation trigger: "Project Dependency"', 1, '2026-12-02 04:36:24.039'),
	(83, 'MEDIUM', 30, 'LONG_TERM', 'UNDECIDED', 'No mitigation decision recorded. Agree with the SME whether to upgrade, extend/manage or terminate.', '2026-12-31', '2027-12-01', 394, false, false, 'EOS in 394 days — inside the 24-month long-term window (+10)
Criticality "Moderate" (+10)
System environment "Production" (+5)
No mitigation decision (Tindak Lanjut) recorded (+5)', 1, '2026-12-02 04:36:24.039'),
	(84, 'HIGH', 50, 'MEDIUM_TERM', 'UPGRADE', 'Plan the database version upgrade, including application compatibility, data migration and rollback testing.', '2026-04-30', '2027-07-01', 241, false, true, 'EOS in 241 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
Timeline 5 Aug 2027 is after the EOS date (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(85, 'LOW', 0, 'MEDIUM_TERM', 'UPGRADE', 'Verify completion evidence and confirm the asset is now supported, replaced or decommissioned.', '2026-08-11', NULL, 344, false, true, 'Mitigation recorded as completed (source status "2. Done"); no further priority applied.', 1, '2026-12-02 04:36:24.039'),
	(59, 'HIGH', 60, 'IMMEDIATE', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2026-05-31', '2027-02-26', 180, false, true, 'EOS in 180 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Moderate" (+10)
System environment "Production" (+5)
Start overdue: recommended start date 31 May 2026, work not started (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(60, 'LOW', 0, 'LONG_TERM', 'UPGRADE', 'Verify completion evidence and confirm the asset is now supported, replaced or decommissioned.', '2027-06-30', NULL, 576, false, true, 'Mitigation recorded as completed (source status "2. Done"); no further priority applied.', 1, '2026-12-02 04:36:24.039'),
	(61, 'HIGH', 60, 'IMMEDIATE', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-04-30', '2027-03-31', 149, false, true, 'EOS in 149 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Moderate" (+10)
System environment "Production" (+5)
Start overdue: recommended start date 30 Apr 2026, work not started (+10)
Escalation trigger: "Project Dependency"', 1, '2026-12-02 04:36:24.039'),
	(62, 'HIGH', 50, 'IMMEDIATE', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-01-12', '2026-12-13', 41, false, true, 'EOS in 41 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Moderate" (+10)
System environment "Production" (+5)
Escalation trigger: "Budget Approval"', 1, '2026-12-02 04:36:24.039'),
	(63, 'HIGH', 45, 'MEDIUM_TERM', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-08-30', '2027-07-07', 363, false, true, 'EOS in 363 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
System environment "Production" (+5)
Escalation trigger: "Vendor Dependency"', 1, '2026-12-02 04:36:24.039'),
	(64, 'CRITICAL', 75, 'IMMEDIATE', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2025-10-12', '2026-09-26', 41, true, true, 'EOS in 41 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Critical" (+20)
System environment "Production" (+5)
Timeline 26 Sep 2026 overdue by 67 days (+15)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(65, 'HIGH', 60, 'IMMEDIATE', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-02-28', '2026-12-03', 180, false, true, 'EOS in 180 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Critical" (+20)
System environment "Production" (+5)', 1, '2026-12-02 04:36:24.039'),
	(66, 'CRITICAL', 70, 'IMMEDIATE', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2026-02-28', '2027-05-01', 180, false, true, 'EOS in 180 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Critical" (+20)
System environment "Production" (+5)
Timeline 5 Aug 2027 is after the EOS date (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(67, 'HIGH', 65, 'IMMEDIATE', 'MANAGE', 'Confirm the vendor extended-support / ESU option or an approved exception: eligibility, cost, coverage and validity period.', '2025-10-14', '2026-12-15', 43, false, true, 'EOS in 43 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Critical" (+20)
Start overdue: recommended start date 14 Oct 2025, work not started (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(68, 'MEDIUM', 35, 'MEDIUM_TERM', 'UNDECIDED', 'No mitigation decision recorded. Agree with the SME whether to upgrade, extend/manage or terminate.', '2026-11-30', '2027-10-31', 363, false, false, 'EOS in 363 days — inside the 12-month medium-term window (+20)
Criticality "Non Critical"
No mitigation decision (Tindak Lanjut) recorded (+15)
Escalation trigger: "No Action Plan"', 1, '2026-12-02 04:36:24.039'),
	(69, 'MEDIUM', 35, 'LONG_TERM', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2027-06-30', '2028-05-31', 576, false, true, 'EOS in 576 days — inside the 24-month long-term window (+10)
Criticality "Moderate" (+10)
System environment "Production" (+5)
Timeline 14 Aug 2028 is after the EOS date (+10)
Escalation trigger: "Project Dependency"', 1, '2026-12-02 04:36:24.039'),
	(70, 'LOW', 20, 'LONG_TERM', 'UNDECIDED', 'No mitigation decision recorded. Agree with the SME whether to upgrade, extend/manage or terminate.', '2027-06-30', '2028-05-31', 576, false, false, 'EOS in 576 days — inside the 24-month long-term window (+10)
Criticality "Non Critical"
No mitigation decision (Tindak Lanjut) recorded (+5)
Status "#N/A" is not mapped to a standard status (+5)', 1, '2026-12-02 04:36:24.039'),
	(71, 'LOW', 0, 'IMMEDIATE', 'UPGRADE', 'Verify completion evidence and confirm the asset is now supported, replaced or decommissioned.', '2025-12-31', NULL, 29, false, true, 'Mitigation recorded as completed (source status "2. Done"); no further priority applied.', 1, '2026-12-02 04:36:24.039'),
	(72, 'HIGH', 50, 'IMMEDIATE', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-01-12', '2026-12-13', 41, false, true, 'EOS in 41 days — inside the 6-month immediate window for Operating System (+35)
Criticality "Non Critical"
System environment "Production" (+5)
Timeline 22 Jan 2027 is after the EOS date (+10)
Escalation trigger: "Project Dependency"', 1, '2026-12-02 04:36:24.039'),
	(73, 'HIGH', 45, 'LONG_TERM', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2027-03-30', '2028-05-31', 576, false, true, 'EOS in 576 days — inside the 24-month long-term window (+10)
Criticality "Critical" (+20)
Timeline 12 Aug 2028 is after the EOS date (+10)
Status "#N/A" is not mapped to a standard status (+5)
Escalation trigger: "Project Dependency"', 1, '2026-12-02 04:36:24.039'),
	(74, 'HIGH', 50, 'MEDIUM_TERM', 'UPGRADE', 'Plan and execute the OS upgrade or migration to a new server, including application compatibility testing with the SME.', '2026-07-11', '2027-09-11', 313, false, false, 'EOS in 313 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
System environment "Production" (+5)
No Timeline recorded (+5)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(86, 'MEDIUM', 30, 'MEDIUM_TERM', 'MANAGE', 'Confirm the vendor extended-support / ESU option or an approved exception: eligibility, cost, coverage and validity period.', '2026-11-11', '2027-07-14', 344, false, true, 'EOS in 344 days — inside the 12-month medium-term window (+20)
Criticality "Moderate" (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(87, 'MEDIUM', 35, 'IMMEDIATE', 'UPGRADE', 'Plan the database version upgrade, including application compatibility, data migration and rollback testing.', '2026-04-30', '2026-12-24', 149, false, true, 'EOS in 149 days — inside the 6-month immediate window for Database (+35)
Criticality "Non Critical"', 1, '2026-12-02 04:36:24.039'),
	(88, 'MEDIUM', 40, 'MEDIUM_TERM', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2026-08-11', '2027-07-15', 344, false, true, 'EOS in 344 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
Escalation trigger: "Vendor Dependency"', 1, '2026-12-02 04:36:24.039'),
	(89, 'LOW', 0, 'LONG_TERM', 'MANAGE', 'Verify completion evidence and confirm the asset is now supported, replaced or decommissioned.', '2027-08-09', NULL, 708, false, true, 'Mitigation recorded as completed (source status "2. Done"); no further priority applied.', 1, '2026-12-02 04:36:24.039'),
	(90, 'MEDIUM', 30, 'MEDIUM_TERM', 'UPGRADE', 'Plan the database version upgrade, including application compatibility, data migration and rollback testing.', '2026-10-12', '2027-09-12', 314, false, true, 'EOS in 314 days — inside the 12-month medium-term window (+20)
Criticality "Moderate" (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(91, 'HIGH', 55, 'IMMEDIATE', 'UPGRADE', 'Plan the database version upgrade, including application compatibility, data migration and rollback testing.', '2026-04-30', '2027-03-31', 149, false, true, 'EOS in 149 days — inside the 6-month immediate window for Database (+35)
Criticality "Moderate" (+10)
Start overdue: recommended start date 30 Apr 2026, work not started (+10)
Escalation trigger: "Project Dependency"', 1, '2026-12-02 04:36:24.039'),
	(92, 'HIGH', 65, 'MEDIUM_TERM', 'UNDECIDED', 'No mitigation decision recorded. Agree with the SME whether to upgrade, extend/manage or terminate.', '2026-05-31', '2027-08-01', 272, false, false, 'EOS in 272 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
No mitigation decision (Tindak Lanjut) recorded (+15)
Start overdue: recommended start date 31 May 2026, work not started (+10)', 1, '2026-12-02 04:36:24.039'),
	(93, 'MEDIUM', 40, 'MEDIUM_TERM', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2026-03-30', '2026-12-23', 210, false, true, 'EOS in 210 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(94, 'MEDIUM', 40, 'MEDIUM_TERM', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2026-03-30', '2027-05-31', 210, false, true, 'EOS in 210 days — inside the 12-month medium-term window (+20)
Criticality "Critical" (+20)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(95, 'LOW', 0, 'MEDIUM_TERM', 'TERMINATE', 'Verify completion evidence and confirm the asset is now supported, replaced or decommissioned.', '2026-08-31', NULL, 272, false, true, 'Mitigation recorded as completed (source status "2. Done"); no further priority applied.', 1, '2026-12-02 04:36:24.039'),
	(96, 'HIGH', 65, 'IMMEDIATE', 'UPGRADE', 'Plan the hardware refresh or replacement (procurement, capacity, workload migration) to finish before EOS.', '2025-12-13', '2027-02-11', 101, false, true, 'EOS in 101 days — inside the 6-month immediate window for Hardware (+35)
Criticality "Critical" (+20)
Timeline 23 May 2027 is after the EOS date (+10)', 1, '2026-12-02 04:36:24.039'),
	(97, 'HIGH', 60, 'IMMEDIATE', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2026-03-04', '2027-02-02', 92, false, true, 'EOS in 92 days — inside the 6-month immediate window for Hardware (+35)
Criticality not recorded (+5)
Timeline 19 Mar 2027 is after the EOS date (+10)
Start overdue: recommended start date 4 Mar 2026, work not started (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(98, 'HIGH', 50, 'IMMEDIATE', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2026-01-31', '2027-01-01', 60, false, true, 'EOS in 60 days — inside the 6-month immediate window for Hardware (+35)
Criticality not recorded (+5)
Timeline 15 Mar 2027 is after the EOS date (+10)', 1, '2026-12-02 04:36:24.039'),
	(99, 'LOW', 20, 'LONG_TERM', 'UPGRADE', 'Plan the hardware refresh or replacement (procurement, capacity, workload migration) to finish before EOS.', '2027-01-31', '2027-09-24', 425, false, true, 'EOS in 425 days — inside the 24-month long-term window (+10)
Criticality "Moderate" (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(100, 'LOW', 0, 'IMMEDIATE', 'TERMINATE', 'Verify completion evidence and confirm the asset is now supported, replaced or decommissioned.', '2026-03-13', NULL, 101, false, false, 'Mitigation recorded as completed (source status "2. Done"); no further priority applied.', 1, '2026-12-02 04:36:24.039'),
	(101, 'LOW', 15, 'LONG_TERM', 'MANAGE', 'Confirm the vendor extended-support / ESU option or an approved exception: eligibility, cost, coverage and validity period.', '2027-10-31', '2028-05-13', 699, false, true, 'EOS in 699 days — inside the 24-month long-term window (+10)
Criticality "Non Critical"
Status "Waiting Vendor" is not mapped to a standard status (+5)
Escalation trigger: "Project Dependency"', 1, '2026-12-02 04:36:24.039'),
	(102, 'LOW', 20, 'LONG_TERM', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2027-09-30', '2028-04-28', 668, false, true, 'EOS in 668 days — inside the 24-month long-term window (+10)
Criticality "Moderate" (+10)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(103, 'LOW', 15, 'LONG_TERM', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2027-09-30', '2028-07-22', 668, false, true, 'EOS in 668 days — inside the 24-month long-term window (+10)
Criticality not recorded (+5)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:24.039'),
	(58, 'MEDIUM', 25, 'LONG_TERM', 'TERMINATE', 'Confirm the asset is no longer required, resolve dependencies, complete data migration or retention, then decommission.', '2027-06-30', '2028-01-18', 576, false, true, 'EOS in 576 days — inside the 24-month long-term window (+10)
Criticality "Moderate" (+10)
System environment "Production" (+5)
Escalation trigger: "In Progress Completion"', 1, '2026-12-02 04:36:44.721');


--
-- Data for Name: eos_record_notes; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.eos_record_notes VALUES
	(17, 58, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 04:36:23.934'),
	(18, 62, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 04:36:23.937'),
	(19, 63, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 04:36:23.94'),
	(20, 64, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 04:36:23.943'),
	(21, 65, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 04:36:23.945'),
	(22, 66, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 04:36:23.947'),
	(23, 68, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 04:36:23.949'),
	(24, 69, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 04:36:23.952'),
	(25, 72, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 04:36:23.954'),
	(26, 74, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 04:36:23.956'),
	(27, 76, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 04:36:23.958'),
	(28, 77, 2, 'Follow-up discussed in weekly capacity meeting; SME confirmed the plan.', NULL, NULL, '2026-12-02 04:36:23.96');


--
-- Data for Name: eos_record_source_values; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.eos_record_source_values VALUES
	(1246, 58, 1, 'Name', 'patmbatch20.corp.example.local', NULL),
	(1247, 58, 2, 'IP Address', '10.130.101.107', NULL),
	(1248, 58, 3, 'IP Address (Normalized)', '10.130.101.107', NULL),
	(1249, 58, 4, 'System Environment', 'Production', NULL),
	(1250, 58, 5, 'Application', 'ATM Monitoring', NULL),
	(1251, 58, 6, 'Critical', 'Moderate', NULL),
	(1252, 58, 7, 'Support Group', 'SECOPS', NULL),
	(1253, 58, 8, 'PIC', 'Galih Pratama', NULL),
	(1254, 58, 9, 'OS Normalized', 'Red Hat Enterprise Linux 7.9', NULL),
	(1255, 58, 10, 'EOS OS Date', '2028-06-30', NULL),
	(1256, 58, 11, 'Tahun EOS', '4. EOES 2028', NULL),
	(1257, 58, 12, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(1258, 58, 13, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(1259, 58, 14, 'Serial Number', '4854ef83-5bdd-4b7b-bd90-8caf4e61ed34', NULL),
	(1260, 58, 15, 'Environment', 'Virtual', NULL),
	(1261, 58, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1262, 58, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1263, 58, 18, 'Lokasi Server', 'DC South', NULL),
	(1264, 58, 19, 'Jenis Jaringan', 'Konven', NULL),
	(1265, 58, 20, 'EOS Action', 'Terminate', NULL),
	(1266, 58, 21, 'EOS Action Target Date', '2028-01-12', NULL),
	(1267, 58, 22, 'EOS Remarks', 'Server sudah tidak digunakan, menunggu proses decommission', NULL),
	(1268, 58, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(1269, 58, 24, 'Timeline', '2028-01-18', NULL),
	(1270, 58, 25, 'Remark', 'Server sudah tidak digunakan, menunggu proses decommission', NULL),
	(1271, 58, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1272, 58, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(1273, 58, 28, 'Summary Status', 'In Progress Completion', NULL),
	(1274, 59, 1, 'Name', 'pcdhdb24.corp.example.local', NULL),
	(1275, 59, 2, 'IP Address', '10.130.102.114', NULL),
	(1276, 59, 3, 'IP Address (Normalized)', '10.130.102.114', NULL),
	(1277, 59, 4, 'System Environment', 'Production', NULL),
	(1278, 59, 5, 'Application', 'Customer Data Hub', NULL),
	(1279, 59, 6, 'Critical', 'Moderate', NULL),
	(1280, 59, 7, 'Support Group', 'DATA', NULL),
	(1281, 59, 8, 'PIC', 'Nadia Rahmawati', NULL),
	(1282, 59, 9, 'OS Normalized', 'CentOS Stream 9', NULL),
	(1283, 59, 10, 'EOS OS Date', '2027-05-31', NULL),
	(1284, 59, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1285, 59, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1286, 59, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1287, 59, 14, 'Serial Number', 'e3e291e2-6794-404f-9f66-b4766878d3dd', NULL),
	(1288, 59, 15, 'Environment', 'Virtual', NULL),
	(1289, 59, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1290, 59, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1291, 59, 18, 'Lokasi Server', 'DC North', NULL),
	(1292, 59, 19, 'Jenis Jaringan', 'Konven-OLVM', NULL),
	(1293, 59, 20, 'EOS Action', 'Terminate', NULL),
	(1294, 59, 21, 'EOS Action Target Date', '2027-02-13', NULL),
	(1295, 59, 22, 'EOS Remarks', NULL, NULL),
	(1296, 59, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(1297, 59, 24, 'Timeline', '2027-02-26', NULL),
	(1298, 59, 25, 'Remark', NULL, NULL),
	(1299, 59, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1300, 59, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1301, 59, 28, 'Summary Status', NULL, NULL),
	(1302, 59, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1303, 60, 1, 'Name', 'uemlapp08.corp.example.local', NULL),
	(1304, 60, 2, 'IP Address', '10.120.103.121', NULL),
	(1305, 60, 3, 'IP Address (Normalized)', '10.120.103.121', NULL),
	(1306, 60, 4, 'System Environment', 'UAT', NULL),
	(1307, 60, 5, 'Application', 'Email & Collaboration', NULL),
	(1308, 60, 6, 'Critical', 'Moderate', NULL),
	(1309, 60, 7, 'Support Group', 'EUC', NULL),
	(1310, 60, 8, 'PIC', 'Rizky Maulana', NULL),
	(1311, 60, 9, 'OS Normalized', 'Red Hat Enterprise Linux 7.9', NULL),
	(1312, 60, 10, 'EOS OS Date', '2028-06-30', NULL),
	(1313, 60, 11, 'Tahun EOS', '4. EOES 2028', NULL),
	(1314, 60, 12, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(1315, 60, 13, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(1316, 60, 14, 'Serial Number', 'f2479321-c248-40d0-9cb2-62fe7bf2340e', NULL),
	(1317, 60, 15, 'Environment', 'Virtual', NULL),
	(1318, 60, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1319, 60, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1320, 60, 18, 'Lokasi Server', 'DC North', NULL),
	(1321, 60, 19, 'Jenis Jaringan', 'VPC-OLVM', NULL),
	(1322, 60, 20, 'EOS Action', 'Upgrade Create New Server', NULL),
	(1323, 60, 21, 'EOS Action Target Date', '2028-07-16', NULL),
	(1324, 60, 22, 'EOS Remarks', 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL),
	(1325, 60, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1326, 60, 24, 'Timeline', '2028-07-21', NULL),
	(1327, 60, 25, 'Remark', 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL),
	(1328, 60, 26, 'Escalation Trigger', 'Project Dependency', NULL),
	(1329, 60, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1330, 60, 28, 'Summary Status', '2. Done', NULL),
	(1331, 60, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1332, 61, 1, 'Name', 'pnacbatch09.corp.example.local', NULL),
	(1333, 61, 2, 'IP Address', '10.120.104.128', NULL),
	(1334, 61, 3, 'IP Address (Normalized)', '10.120.104.128', NULL),
	(1335, 61, 4, 'System Environment', 'Production', NULL),
	(1336, 61, 5, 'Application', 'Network Access Control', NULL),
	(1337, 61, 6, 'Critical', 'Moderate', NULL),
	(1338, 61, 7, 'Support Group', 'SECOPS', NULL),
	(1339, 61, 8, 'PIC', 'Teguh Wibowo', NULL),
	(1340, 61, 9, 'OS Normalized', 'Ubuntu 22.04 LTS', NULL),
	(1341, 61, 10, 'EOS OS Date', '2027-04-30', NULL),
	(1342, 61, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1343, 61, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1344, 61, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1345, 61, 14, 'Serial Number', '3b90a326-311e-4fb9-be23-7c48858b23e3', NULL),
	(1346, 61, 15, 'Environment', 'Virtual', NULL),
	(1347, 61, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1348, 61, 17, 'Model', 'RHEL', NULL),
	(1349, 61, 18, 'Lokasi Server', 'DC North', NULL),
	(1350, 61, 19, 'Jenis Jaringan', 'VPC', NULL),
	(1351, 61, 20, 'EOS Action', 'Upgrade', NULL),
	(1352, 61, 21, 'EOS Action Target Date', '2027-03-05', NULL),
	(1353, 61, 22, 'EOS Remarks', NULL, NULL),
	(1354, 61, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1355, 61, 24, 'Timeline', '2027-04-12', NULL),
	(1356, 61, 25, 'Remark', NULL, NULL),
	(1357, 61, 26, 'Escalation Trigger', 'Project Dependency', NULL),
	(1358, 61, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1359, 61, 28, 'Summary Status', NULL, NULL),
	(1360, 62, 1, 'Name', 'plnoapp23.corp.example.local', NULL),
	(1361, 62, 2, 'IP Address', '10.130.105.135', NULL),
	(1362, 62, 3, 'IP Address (Normalized)', '10.130.105.135', NULL),
	(1363, 62, 4, 'System Environment', 'Production', NULL),
	(1364, 62, 5, 'Application', 'Loan Origination', NULL),
	(1365, 62, 6, 'Critical', 'Moderate', NULL),
	(1366, 62, 7, 'Support Group', 'APPS', NULL),
	(1367, 62, 8, 'PIC', 'Kartika Putri', NULL),
	(1368, 62, 9, 'OS Normalized', 'Windows Server 2016', NULL),
	(1369, 62, 10, 'EOS OS Date', '2027-01-12', NULL),
	(1370, 62, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1371, 62, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1372, 62, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1373, 62, 14, 'Serial Number', 'c13361b6-b536-4ce5-a3e7-abea067805a1', NULL),
	(1374, 62, 15, 'Environment', 'Virtual', NULL),
	(1375, 62, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1376, 62, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1377, 62, 18, 'Lokasi Server', 'DC North', NULL),
	(1378, 62, 19, 'Jenis Jaringan', 'Konven', NULL),
	(1379, 62, 20, 'EOS Action', 'Upgrade In Place', NULL),
	(1380, 62, 21, 'EOS Action Target Date', '2026-12-21', NULL),
	(1381, 62, 22, 'EOS Remarks', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1382, 62, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1383, 62, 24, 'Timeline', '2026-12-31', NULL),
	(1384, 62, 25, 'Remark', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1385, 62, 26, 'Escalation Trigger', 'Budget Approval', NULL),
	(1386, 62, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1387, 62, 28, 'Summary Status', 'In Progress Completion', NULL),
	(1388, 62, 29, 'Backup Summary Status per 170626', 'In Progress Completion', NULL),
	(1389, 63, 1, 'Name', 'pvrtbatch08.corp.example.local', NULL),
	(1390, 63, 2, 'IP Address', '10.120.106.142', NULL),
	(1391, 63, 3, 'IP Address (Normalized)', '10.120.106.142', NULL),
	(1392, 63, 4, 'System Environment', 'Production', NULL),
	(1393, 63, 5, 'Application', 'Virtualization Cluster', NULL),
	(1394, 63, 6, 'Critical', 'Critical', NULL),
	(1395, 63, 7, 'Support Group', 'INFRA', NULL),
	(1396, 63, 8, 'PIC', 'Joko Santoso', NULL),
	(1397, 63, 9, 'OS Normalized', 'AIX 7.3 TL2', NULL),
	(1398, 63, 10, 'EOS OS Date', '2027-11-30', NULL),
	(1399, 63, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1400, 63, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1401, 63, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1402, 63, 14, 'Serial Number', '8CECCB0', NULL),
	(1403, 63, 15, 'Environment', 'Physic', NULL),
	(1404, 63, 16, 'Hardware Vendor', 'HPE', NULL),
	(1405, 63, 17, 'Model', 'ProLiant BL460c Gen10', NULL),
	(1406, 63, 18, 'Lokasi Server', 'DC South', NULL),
	(1407, 63, 19, 'Jenis Jaringan', 'Physic', NULL),
	(1408, 63, 20, 'EOS Action', 'Upgrade Create New Server', NULL),
	(1409, 63, 21, 'EOS Action Target Date', '2027-06-20', NULL),
	(1410, 63, 22, 'EOS Remarks', 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL),
	(1411, 63, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1412, 63, 24, 'Timeline', '2027-07-07', NULL),
	(1413, 63, 25, 'Remark', 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL),
	(1414, 63, 26, 'Escalation Trigger', 'Vendor Dependency', NULL),
	(1415, 63, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1416, 63, 28, 'Summary Status', '1. In Progress', NULL),
	(1417, 63, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1418, 64, 1, 'Name', 'psemapi14.corp.example.local', NULL),
	(1419, 64, 2, 'IP Address', '10.130.107.149', NULL),
	(1420, 64, 3, 'IP Address (Normalized)', '10.130.107.149', NULL),
	(1421, 64, 4, 'System Environment', 'Production', NULL),
	(1422, 64, 5, 'Application', 'Security Event Monitoring', NULL),
	(1423, 64, 6, 'Critical', 'Critical', NULL),
	(1424, 64, 7, 'Support Group', 'SECOPS', NULL),
	(1425, 64, 8, 'PIC', 'Sinta Permata', NULL),
	(1426, 64, 9, 'OS Normalized', 'Windows Server 2016', NULL),
	(1427, 64, 10, 'EOS OS Date', '2027-01-12', NULL),
	(1428, 64, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1429, 64, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1430, 64, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1431, 64, 14, 'Serial Number', '7476bb2a-4073-41b4-bdde-edfd02aa7f9b', NULL),
	(1432, 64, 15, 'Environment', 'Virtual', NULL),
	(1433, 64, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1434, 64, 17, 'Model', 'RHEL', NULL),
	(1435, 64, 18, 'Lokasi Server', 'DC North', NULL),
	(1436, 64, 19, 'Jenis Jaringan', 'VPC-OLVM', NULL),
	(1437, 64, 20, 'EOS Action', 'Upgrade Create New Server', NULL),
	(1438, 64, 21, 'EOS Action Target Date', '2026-08-17', NULL),
	(1439, 64, 22, 'EOS Remarks', 'Menunggu kesiapan aplikasi untuk versi terbaru', NULL),
	(1440, 64, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1441, 64, 24, 'Timeline', '2026-09-26', NULL),
	(1442, 64, 25, 'Remark', 'Menunggu kesiapan aplikasi untuk versi terbaru', NULL),
	(1443, 64, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1444, 64, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1445, 64, 28, 'Summary Status', '1. In Progress', NULL);
INSERT INTO public.eos_record_source_values VALUES
	(1446, 65, 1, 'Name', 'pmbgweb15.corp.example.local', NULL),
	(1447, 65, 2, 'IP Address', '10.110.108.156', NULL),
	(1448, 65, 3, 'IP Address (Normalized)', '10.110.108.156', NULL),
	(1449, 65, 4, 'System Environment', 'Production', NULL),
	(1450, 65, 5, 'Application', 'Mobile Banking Gateway', NULL),
	(1451, 65, 6, 'Critical', 'Critical', NULL),
	(1452, 65, 7, 'Support Group', 'APPS', NULL),
	(1453, 65, 8, 'PIC', 'Hana Safitri', NULL),
	(1454, 65, 9, 'OS Normalized', 'Red Hat Enterprise Linux 9.6', NULL),
	(1455, 65, 10, 'EOS OS Date', '2027-05-31', NULL),
	(1456, 65, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1457, 65, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1458, 65, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1459, 65, 14, 'Serial Number', 'c2f1d5ec-1433-4756-87ef-b7130e14b97a', NULL),
	(1460, 65, 15, 'Environment', 'Virtual', NULL),
	(1461, 65, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1462, 65, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1463, 65, 18, 'Lokasi Server', 'DC South', NULL),
	(1464, 65, 19, 'Jenis Jaringan', 'Konven-OLVM', NULL),
	(1465, 65, 20, 'EOS Action', 'Upgrade Create New Server', NULL),
	(1466, 65, 21, 'EOS Action Target Date', '2026-10-31', NULL),
	(1467, 65, 22, 'EOS Remarks', 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL),
	(1468, 65, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1469, 65, 24, 'Timeline', '2026-12-03', NULL),
	(1470, 65, 25, 'Remark', 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL),
	(1471, 65, 26, 'Escalation Trigger', NULL, NULL),
	(1472, 65, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(1473, 65, 28, 'Summary Status', '1. In Progress', NULL),
	(1474, 65, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1475, 66, 1, 'Name', 'pibkweb01.corp.example.local', NULL),
	(1476, 66, 2, 'IP Address', '10.110.109.163', NULL),
	(1477, 66, 3, 'IP Address (Normalized)', '10.110.109.163', NULL),
	(1478, 66, 4, 'System Environment', 'Production', NULL),
	(1479, 66, 5, 'Application', 'Internet Banking', NULL),
	(1480, 66, 6, 'Critical', 'Critical', NULL),
	(1481, 66, 7, 'Support Group', 'APPS', NULL),
	(1482, 66, 8, 'PIC', 'Fajar Ramadhan', NULL),
	(1483, 66, 9, 'OS Normalized', 'Red Hat Enterprise Linux 9.6', NULL),
	(1484, 66, 10, 'EOS OS Date', '2027-05-31', NULL),
	(1485, 66, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1486, 66, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1487, 66, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1488, 66, 14, 'Serial Number', '2beee08c-dee8-4354-94d2-105fcba3d111', NULL),
	(1489, 66, 15, 'Environment', 'Virtual', NULL),
	(1490, 66, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1491, 66, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1492, 66, 18, 'Lokasi Server', 'DC North', NULL),
	(1493, 66, 19, 'Jenis Jaringan', 'VPC-OLVM', NULL),
	(1494, 66, 20, 'EOS Action', 'Terminate', NULL),
	(1495, 66, 21, 'EOS Action Target Date', '2027-07-14', NULL),
	(1496, 66, 22, 'EOS Remarks', 'Aplikasi akan dimatikan setelah migrasi data selesai', NULL),
	(1497, 66, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(1498, 66, 24, 'Timeline', '2027-08-05', NULL),
	(1499, 66, 25, 'Remark', 'Aplikasi akan dimatikan setelah migrasi data selesai', NULL),
	(1500, 66, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1501, 66, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1502, 66, 28, 'Summary Status', '1. In Progress', NULL),
	(1503, 66, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1504, 67, 1, 'Name', 'bkpnode65s7616', NULL),
	(1505, 67, 2, 'IP Address', '10,120,110,170', NULL),
	(1506, 67, 3, 'IP Address (Normalized)', '10.120.110.170', NULL),
	(1507, 67, 4, 'System Environment', 'Development', NULL),
	(1508, 67, 5, 'Application', 'Backup Platform', NULL),
	(1509, 67, 6, 'Critical', 'Critical', NULL),
	(1510, 67, 7, 'Support Group', 'INFRA', NULL),
	(1511, 67, 8, 'PIC', 'Lukman Hakim', NULL),
	(1512, 67, 9, 'OS Normalized', 'Backup Appliance OS 9.4.2', NULL),
	(1513, 67, 10, 'EOS OS Date', '2027-01-14', NULL),
	(1514, 67, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1515, 67, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1516, 67, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1517, 67, 14, 'Serial Number', '7NEAF6B', NULL),
	(1518, 67, 15, 'Environment', 'Physic', NULL),
	(1519, 67, 16, 'Hardware Vendor', 'Unknown', NULL),
	(1520, 67, 17, 'Model', NULL, NULL),
	(1521, 67, 18, 'Lokasi Server', 'DC North', NULL),
	(1522, 67, 19, 'Jenis Jaringan', 'Physic', NULL),
	(1523, 67, 20, 'EOS Action', NULL, NULL),
	(1524, 67, 21, 'EOS Action Target Date', '2026-12-24', NULL),
	(1525, 67, 22, 'EOS Remarks', 'ESU sudah dibeli sampai akhir tahun berjalan', NULL),
	(1526, 67, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Manage', NULL),
	(1527, 67, 24, 'Timeline', '2027-01-13', NULL),
	(1528, 67, 25, 'Remark', 'ESU sudah dibeli sampai akhir tahun berjalan', NULL),
	(1529, 67, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1530, 67, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1531, 67, 28, 'Summary Status', NULL, NULL),
	(1532, 68, 1, 'Name', 'dhrsdb05.corp.example.local', NULL),
	(1533, 68, 2, 'IP Address', '10.130.111.177', NULL),
	(1534, 68, 3, 'IP Address (Normalized)', '10.130.111.177', NULL),
	(1535, 68, 4, 'System Environment', 'Development', NULL),
	(1536, 68, 5, 'Application', 'HR Information System', NULL),
	(1537, 68, 6, 'Critical', 'Non Critical', NULL),
	(1538, 68, 7, 'Support Group', 'APPS', NULL),
	(1539, 68, 8, 'PIC', 'Wulan Sari', NULL),
	(1540, 68, 9, 'OS Normalized', 'AIX 7.3 TL2', NULL),
	(1541, 68, 10, 'EOS OS Date', '2027-11-30', NULL),
	(1542, 68, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1543, 68, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1544, 68, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1545, 68, 14, 'Serial Number', 'J317C1B', NULL),
	(1546, 68, 15, 'Environment', 'Physic', NULL),
	(1547, 68, 16, 'Hardware Vendor', 'HPE', NULL),
	(1548, 68, 17, 'Model', 'Synergy 480 Gen10', NULL),
	(1549, 68, 18, 'Lokasi Server', 'DC North', NULL),
	(1550, 68, 19, 'Jenis Jaringan', 'Physic', NULL),
	(1551, 68, 20, 'EOS Action', NULL, NULL),
	(1552, 68, 21, 'EOS Action Target Date', NULL, NULL),
	(1553, 68, 22, 'EOS Remarks', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(1554, 68, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', NULL, NULL),
	(1555, 68, 24, 'Timeline', NULL, NULL),
	(1556, 68, 25, 'Remark', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(1557, 68, 26, 'Escalation Trigger', 'No Action Plan', NULL),
	(1558, 68, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1559, 68, 28, 'Summary Status', '1. In Progress', NULL),
	(1560, 68, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1561, 69, 1, 'Name', 'pbdadb15.corp.example.local', NULL),
	(1562, 69, 2, 'IP Address', '10.120.112.184', NULL),
	(1563, 69, 3, 'IP Address (Normalized)', '10.120.112.184', NULL),
	(1564, 69, 4, 'System Environment', 'Production', NULL),
	(1565, 69, 5, 'Application', 'Big Data Analytics', NULL),
	(1566, 69, 6, 'Critical', 'Moderate', NULL),
	(1567, 69, 7, 'Support Group', 'DATA', NULL),
	(1568, 69, 8, 'PIC', 'Oki Firmansyah', NULL),
	(1569, 69, 9, 'OS Normalized', 'Oracle Linux 7.9', NULL),
	(1570, 69, 10, 'EOS OS Date', '2028-06-30', NULL),
	(1571, 69, 11, 'Tahun EOS', '4. EOES 2028', NULL),
	(1572, 69, 12, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(1573, 69, 13, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(1574, 69, 14, 'Serial Number', '8501b023-cfbc-4543-82b2-d35e3f99c1f4', NULL),
	(1575, 69, 15, 'Environment', 'Virtual', NULL),
	(1576, 69, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1577, 69, 17, 'Model', 'RHEL', NULL),
	(1578, 69, 18, 'Lokasi Server', 'DC North', NULL),
	(1579, 69, 19, 'Jenis Jaringan', 'VPC-OLVM', NULL),
	(1580, 69, 20, 'EOS Action', 'Upgrade', NULL),
	(1581, 69, 21, 'EOS Action Target Date', '2028-08-05', NULL),
	(1582, 69, 22, 'EOS Remarks', NULL, NULL),
	(1583, 69, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1584, 69, 24, 'Timeline', '2028-08-14', NULL),
	(1585, 69, 25, 'Remark', NULL, NULL),
	(1586, 69, 26, 'Escalation Trigger', 'Project Dependency', NULL),
	(1587, 69, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1588, 69, 28, 'Summary Status', '1. In Progress', NULL),
	(1589, 70, 1, 'Name', 'dprcbatch18.corp.example.local', NULL),
	(1590, 70, 2, 'IP Address', '10.110.113.191', NULL),
	(1591, 70, 3, 'IP Address (Normalized)', '10.110.113.191', NULL),
	(1592, 70, 4, 'System Environment', 'Development', NULL),
	(1593, 70, 5, 'Application', 'Procurement Portal', NULL),
	(1594, 70, 6, 'Critical', 'Non Critical', NULL),
	(1595, 70, 7, 'Support Group', 'APPS', NULL),
	(1596, 70, 8, 'PIC', 'Rizky Maulana', NULL),
	(1597, 70, 9, 'OS Normalized', 'Red Hat Enterprise Linux 7.9', NULL),
	(1598, 70, 10, 'EOS OS Date', '2028-06-30', NULL),
	(1599, 70, 11, 'Tahun EOS', '4. EOES 2028', NULL),
	(1600, 70, 12, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(1601, 70, 13, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(1602, 70, 14, 'Serial Number', '89c003dd-bd2a-4746-b4ef-3ed95837e4e7', NULL),
	(1603, 70, 15, 'Environment', 'Virtual', NULL),
	(1604, 70, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1605, 70, 17, 'Model', 'RHEL', NULL),
	(1606, 70, 18, 'Lokasi Server', 'DC South', NULL),
	(1607, 70, 19, 'Jenis Jaringan', 'VPC', NULL),
	(1608, 70, 20, 'EOS Action', NULL, NULL),
	(1609, 70, 21, 'EOS Action Target Date', NULL, NULL),
	(1610, 70, 22, 'EOS Remarks', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(1611, 70, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', NULL, NULL),
	(1612, 70, 24, 'Timeline', NULL, NULL),
	(1613, 70, 25, 'Remark', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(1614, 70, 26, 'Escalation Trigger', NULL, NULL),
	(1615, 70, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1616, 70, 28, 'Summary Status', '#N/A', NULL),
	(1617, 70, 29, 'Backup Summary Status per 170626', '#N/A', NULL),
	(1618, 71, 1, 'Name', 'peppbatch02.corp.example.local', NULL),
	(1619, 71, 2, 'IP Address', '10,120,114,198', NULL),
	(1620, 71, 3, 'IP Address (Normalized)', '10.120.114.198', NULL),
	(1621, 71, 4, 'System Environment', 'Production', NULL),
	(1622, 71, 5, 'Application', 'Endpoint Protection', NULL),
	(1623, 71, 6, 'Critical', 'Moderate', NULL),
	(1624, 71, 7, 'Support Group', 'SECOPS', NULL),
	(1625, 71, 8, 'PIC', 'Sinta Permata', NULL),
	(1626, 71, 9, 'OS Normalized', 'SUSE Linux Enterprise Server 15 SP4', NULL),
	(1627, 71, 10, 'EOS OS Date', '2026-12-31', NULL),
	(1628, 71, 11, 'Tahun EOS', '2. EOES 2026', NULL),
	(1629, 71, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1630, 71, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1631, 71, 14, 'Serial Number', '5156cbaf-f57f-42d6-9b90-bedaa8476c83', NULL),
	(1632, 71, 15, 'Environment', 'Virtual', NULL),
	(1633, 71, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1634, 71, 17, 'Model', 'RHEL', NULL),
	(1635, 71, 18, 'Lokasi Server', 'DC South', NULL),
	(1636, 71, 19, 'Jenis Jaringan', 'Konven', NULL),
	(1637, 71, 20, 'EOS Action', 'Upgrade', NULL),
	(1638, 71, 21, 'EOS Action Target Date', '2026-07-30', NULL),
	(1639, 71, 22, 'EOS Remarks', 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL),
	(1640, 71, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1641, 71, 24, 'Timeline', '2026-08-28', NULL),
	(1642, 71, 25, 'Remark', 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL),
	(1643, 71, 26, 'Escalation Trigger', NULL, NULL),
	(1644, 71, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1645, 71, 28, 'Summary Status', '2. Done', NULL);
INSERT INTO public.eos_record_source_values VALUES
	(1646, 71, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1647, 72, 1, 'Name', 'phrsdb01.corp.example.local', NULL),
	(1648, 72, 2, 'IP Address', '10.110.115.205', NULL),
	(1649, 72, 3, 'IP Address (Normalized)', '10.110.115.205', NULL),
	(1650, 72, 4, 'System Environment', 'Production', NULL),
	(1651, 72, 5, 'Application', 'HR Information System', NULL),
	(1652, 72, 6, 'Critical', 'Non Critical', NULL),
	(1653, 72, 7, 'Support Group', 'APPS', NULL),
	(1654, 72, 8, 'PIC', 'Wulan Sari', NULL),
	(1655, 72, 9, 'OS Normalized', 'Windows Server 2016', NULL),
	(1656, 72, 10, 'EOS OS Date', '2027-01-12', NULL),
	(1657, 72, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1658, 72, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1659, 72, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1660, 72, 14, 'Serial Number', 'ebc3278b-cb8e-4576-9b65-3e2b4d240265', NULL),
	(1661, 72, 15, 'Environment', 'Virtual', NULL),
	(1662, 72, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1663, 72, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1664, 72, 18, 'Lokasi Server', 'DC North', NULL),
	(1665, 72, 19, 'Jenis Jaringan', 'Konven-OLVM', NULL),
	(1666, 72, 20, 'EOS Action', 'Upgrade In Place', NULL),
	(1667, 72, 21, 'EOS Action Target Date', '2026-12-15', NULL),
	(1668, 72, 22, 'EOS Remarks', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1669, 72, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1670, 72, 24, 'Timeline', '2027-01-22', NULL),
	(1671, 72, 25, 'Remark', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1672, 72, 26, 'Escalation Trigger', 'Project Dependency', NULL),
	(1673, 72, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(1674, 72, 28, 'Summary Status', 'In Progress Completion', NULL),
	(1675, 72, 29, 'Backup Summary Status per 170626', 'In Progress Completion', NULL),
	(1676, 73, 1, 'Name', 'upswdb18.corp.example.local', NULL),
	(1677, 73, 2, 'IP Address', '10.110.116.212', NULL),
	(1678, 73, 3, 'IP Address (Normalized)', '10.110.116.212', NULL),
	(1679, 73, 4, 'System Environment', 'UAT', NULL),
	(1680, 73, 5, 'Application', 'Payment Switching', NULL),
	(1681, 73, 6, 'Critical', 'Critical', NULL),
	(1682, 73, 7, 'Support Group', 'APPS', NULL),
	(1683, 73, 8, 'PIC', 'Galih Pratama', NULL),
	(1684, 73, 9, 'OS Normalized', 'Oracle Linux 7.9', NULL),
	(1685, 73, 10, 'EOS OS Date', '2028-06-30', NULL),
	(1686, 73, 11, 'Tahun EOS', '4. EOES 2028', NULL),
	(1687, 73, 12, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(1688, 73, 13, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(1689, 73, 14, 'Serial Number', '1e16f96c-c682-4d9b-9953-e82ae76b0077', NULL),
	(1690, 73, 15, 'Environment', 'Virtual', NULL),
	(1691, 73, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1692, 73, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1693, 73, 18, 'Lokasi Server', 'DC North', NULL),
	(1694, 73, 19, 'Jenis Jaringan', 'Konven', NULL),
	(1695, 73, 20, 'EOS Action', 'Upgrade In Place', NULL),
	(1696, 73, 21, 'EOS Action Target Date', '2028-08-03', NULL),
	(1697, 73, 22, 'EOS Remarks', 'Sudah masuk inisiatif project tahun 2026 dan akan create server baru', NULL),
	(1698, 73, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1699, 73, 24, 'Timeline', '2028-08-12', NULL),
	(1700, 73, 25, 'Remark', 'Sudah masuk inisiatif project tahun 2026 dan akan create server baru', NULL),
	(1701, 73, 26, 'Escalation Trigger', 'Project Dependency', NULL),
	(1702, 73, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1703, 73, 28, 'Summary Status', '#N/A', NULL),
	(1704, 73, 29, 'Backup Summary Status per 170626', '#N/A', NULL),
	(1705, 74, 1, 'Name', 'esxn016.corp.example.local', NULL),
	(1706, 74, 2, 'IP Address', '10.110.117.219', NULL),
	(1707, 74, 3, 'IP Address (Normalized)', '10.110.117.219', NULL),
	(1708, 74, 4, 'System Environment', 'Production', NULL),
	(1709, 74, 5, 'Application', 'Virtualization Cluster', NULL),
	(1710, 74, 6, 'Critical', 'Critical', NULL),
	(1711, 74, 7, 'Support Group', 'INFRA', NULL),
	(1712, 74, 8, 'PIC', 'Joko Santoso', NULL),
	(1713, 74, 9, 'OS Normalized', 'VMware ESXi 8.0', NULL),
	(1714, 74, 10, 'EOS OS Date', '2027-10-11', NULL),
	(1715, 74, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1716, 74, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1717, 74, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1718, 74, 14, 'Serial Number', '7N00027', NULL),
	(1719, 74, 15, 'Environment', 'Physic', NULL),
	(1720, 74, 16, 'Hardware Vendor', 'HPE', NULL),
	(1721, 74, 17, 'Model', 'ProLiant DL380 Gen10', NULL),
	(1722, 74, 18, 'Lokasi Server', 'DC North', NULL),
	(1723, 74, 19, 'Jenis Jaringan', 'Physic', NULL),
	(1724, 74, 20, 'EOS Action', 'Upgrade In Place', NULL),
	(1725, 74, 21, 'EOS Action Target Date', NULL, NULL),
	(1726, 74, 22, 'EOS Remarks', 'Menunggu kesiapan aplikasi untuk versi terbaru', NULL),
	(1727, 74, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1728, 74, 24, 'Timeline', NULL, NULL),
	(1729, 74, 25, 'Remark', 'Menunggu kesiapan aplikasi untuk versi terbaru', NULL),
	(1730, 74, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1731, 74, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1732, 74, 28, 'Summary Status', '1. In Progress', NULL),
	(1733, 74, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1734, 75, 1, 'Name', 'phrsweb01.corp.example.local', NULL),
	(1735, 75, 2, 'IP Address', '10.120.118.226', NULL),
	(1736, 75, 3, 'IP Address (Normalized)', '10.120.118.226', NULL),
	(1737, 75, 4, 'System Environment', 'Production', NULL),
	(1738, 75, 5, 'Application', 'HR Information System', NULL),
	(1739, 75, 6, 'Critical', 'Non Critical', NULL),
	(1740, 75, 7, 'Support Group', 'APPS', NULL),
	(1741, 75, 8, 'PIC', 'Wulan Sari', NULL),
	(1742, 75, 9, 'OS Normalized', 'Ubuntu 22.04 LTS', NULL),
	(1743, 75, 10, 'EOS OS Date', '2027-04-30', NULL),
	(1744, 75, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1745, 75, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1746, 75, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1747, 75, 14, 'Serial Number', 'b93ca77a-66d5-44b4-8429-4038720fced6', NULL),
	(1748, 75, 15, 'Environment', 'Virtual', NULL),
	(1749, 75, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1750, 75, 17, 'Model', 'RHEL', NULL),
	(1751, 75, 18, 'Lokasi Server', 'DC North', NULL),
	(1752, 75, 19, 'Jenis Jaringan', 'Konven-OLVM', NULL),
	(1753, 75, 20, 'EOS Action', NULL, NULL),
	(1754, 75, 21, 'EOS Action Target Date', '2027-01-21', NULL),
	(1755, 75, 22, 'EOS Remarks', 'Akan dilakukan perpanjangan kontrak ATS', NULL),
	(1756, 75, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Manage', NULL),
	(1757, 75, 24, 'Timeline', '2027-02-02', NULL),
	(1758, 75, 25, 'Remark', 'Akan dilakukan perpanjangan kontrak ATS', NULL),
	(1759, 75, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1760, 75, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1761, 75, 28, 'Summary Status', '4. On Hold', NULL),
	(1762, 75, 29, 'Backup Summary Status per 170626', '4. On Hold', NULL),
	(1763, 76, 1, 'Name', 'bkpnode47s4508', NULL),
	(1764, 76, 2, 'IP Address', '10.120.119.233', NULL),
	(1765, 76, 3, 'IP Address (Normalized)', '10.120.119.233', NULL),
	(1766, 76, 4, 'System Environment', 'Production', NULL),
	(1767, 76, 5, 'Application', 'Backup Platform', NULL),
	(1768, 76, 6, 'Critical', 'Critical', NULL),
	(1769, 76, 7, 'Support Group', 'INFRA', NULL),
	(1770, 76, 8, 'PIC', 'Lukman Hakim', NULL),
	(1771, 76, 9, 'OS Normalized', 'Backup Appliance OS 9.4.2', NULL),
	(1772, 76, 10, 'EOS OS Date', '2027-01-14', NULL),
	(1773, 76, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1774, 76, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1775, 76, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1776, 76, 14, 'Serial Number', 'J35029D', NULL),
	(1777, 76, 15, 'Environment', 'Physic', NULL),
	(1778, 76, 16, 'Hardware Vendor', 'Unknown', NULL),
	(1779, 76, 17, 'Model', NULL, NULL),
	(1780, 76, 18, 'Lokasi Server', 'DC South', NULL),
	(1781, 76, 19, 'Jenis Jaringan', 'Physic', NULL),
	(1782, 76, 20, 'EOS Action', 'Upgrade', NULL),
	(1783, 76, 21, 'EOS Action Target Date', '2026-08-21', NULL),
	(1784, 76, 22, 'EOS Remarks', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1785, 76, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1786, 76, 24, 'Timeline', '2026-09-16', NULL),
	(1787, 76, 25, 'Remark', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1788, 76, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1789, 76, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1790, 76, 28, 'Summary Status', 'In Progress Completion', NULL),
	(1791, 76, 29, 'Backup Summary Status per 170626', 'In Progress Completion', NULL),
	(1792, 77, 1, 'Name', 'phrsapi12.corp.example.local', NULL),
	(1793, 77, 2, 'IP Address', '10.110.120.240', NULL),
	(1794, 77, 3, 'IP Address (Normalized)', '10.110.120.240', NULL),
	(1795, 77, 4, 'System Environment', 'Production', NULL),
	(1796, 77, 5, 'Application', 'HR Information System', NULL),
	(1797, 77, 6, 'Critical', 'Non Critical', NULL),
	(1798, 77, 7, 'Support Group', 'APPS', NULL),
	(1799, 77, 8, 'PIC', 'Wulan Sari', NULL),
	(1800, 77, 9, 'OS Normalized', 'Windows Server 2016', NULL),
	(1801, 77, 10, 'EOS OS Date', '2027-01-12', NULL),
	(1802, 77, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1803, 77, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1804, 77, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1805, 77, 14, 'Serial Number', '198c957b-9dbc-4550-90c9-b9d2f01c4a28', NULL),
	(1806, 77, 15, 'Environment', 'Virtual', NULL),
	(1807, 77, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1808, 77, 17, 'Model', 'RHEL', NULL),
	(1809, 77, 18, 'Lokasi Server', 'DC North', NULL),
	(1810, 77, 19, 'Jenis Jaringan', 'Konven', NULL),
	(1811, 77, 20, 'EOS Action', 'Upgrade In Place', NULL),
	(1812, 77, 21, 'EOS Action Target Date', NULL, NULL),
	(1813, 77, 22, 'EOS Remarks', 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL),
	(1814, 77, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1815, 77, 24, 'Timeline', NULL, NULL),
	(1816, 77, 25, 'Remark', 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL),
	(1817, 77, 26, 'Escalation Trigger', 'Project Dependency', NULL),
	(1818, 77, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1819, 77, 28, 'Summary Status', '1. In Progress', NULL),
	(1820, 77, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1821, 78, 1, 'Name', 'ncrdapi18.corp.example.local', NULL),
	(1822, 78, 2, 'IP Address', '10.110.121.247', NULL),
	(1823, 78, 3, 'IP Address (Normalized)', '10.110.121.247', NULL),
	(1824, 78, 4, 'System Environment', 'Non Operational', NULL),
	(1825, 78, 5, 'Application', 'Card Management', NULL),
	(1826, 78, 6, 'Critical', 'Critical', NULL),
	(1827, 78, 7, 'Support Group', 'APPS', NULL),
	(1828, 78, 8, 'PIC', 'Hana Safitri', NULL),
	(1829, 78, 9, 'OS Normalized', 'Red Hat Enterprise Linux 7.9', NULL),
	(1830, 78, 10, 'EOS OS Date', '2028-06-30', NULL),
	(1831, 78, 11, 'Tahun EOS', '4. EOES 2028', NULL),
	(1832, 78, 12, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(1833, 78, 13, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(1834, 78, 14, 'Serial Number', 'e72b114c-959d-480c-aef8-4fee9517cce7', NULL),
	(1835, 78, 15, 'Environment', 'Virtual', NULL),
	(1836, 78, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1837, 78, 17, 'Model', 'RHEL', NULL),
	(1838, 78, 18, 'Lokasi Server', 'DC South', NULL),
	(1839, 78, 19, 'Jenis Jaringan', 'VPC', NULL),
	(1840, 78, 20, 'EOS Action', 'Upgrade Create New Server', NULL),
	(1841, 78, 21, 'EOS Action Target Date', '2027-12-21', NULL),
	(1842, 78, 22, 'EOS Remarks', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1843, 78, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1844, 78, 24, 'Timeline', '2028-01-29', NULL),
	(1845, 78, 25, 'Remark', 'Dalam proses pengadaan lisensi versi terbaru', NULL);
INSERT INTO public.eos_record_source_values VALUES
	(1846, 78, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1847, 78, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1848, 78, 28, 'Summary Status', NULL, NULL),
	(1849, 78, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1850, 79, 1, 'Name', 'esxn021.corp.example.local', NULL),
	(1851, 79, 2, 'IP Address', '10.130.122.104', NULL),
	(1852, 79, 3, 'IP Address (Normalized)', '10.130.122.104', NULL),
	(1853, 79, 4, 'System Environment', 'UAT', NULL),
	(1854, 79, 5, 'Application', 'Virtualization Cluster', NULL),
	(1855, 79, 6, 'Critical', 'Critical', NULL),
	(1856, 79, 7, 'Support Group', 'INFRA', NULL),
	(1857, 79, 8, 'PIC', 'Joko Santoso', NULL),
	(1858, 79, 9, 'OS Normalized', 'VMware ESXi 8.0', NULL),
	(1859, 79, 10, 'EOS OS Date', '2027-10-11', NULL),
	(1860, 79, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1861, 79, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1862, 79, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1863, 79, 14, 'Serial Number', 'MXD4893', NULL),
	(1864, 79, 15, 'Environment', 'Physic', NULL),
	(1865, 79, 16, 'Hardware Vendor', 'Cisco', NULL),
	(1866, 79, 17, 'Model', 'UCS B200 M5', NULL),
	(1867, 79, 18, 'Lokasi Server', 'DC North', NULL),
	(1868, 79, 19, 'Jenis Jaringan', 'Physic', NULL),
	(1869, 79, 20, 'EOS Action', NULL, NULL),
	(1870, 79, 21, 'EOS Action Target Date', NULL, NULL),
	(1871, 79, 22, 'EOS Remarks', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(1872, 79, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', NULL, NULL),
	(1873, 79, 24, 'Timeline', NULL, NULL),
	(1874, 79, 25, 'Remark', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(1875, 79, 26, 'Escalation Trigger', 'No Action Plan', NULL),
	(1876, 79, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(1877, 79, 28, 'Summary Status', '#N/A', NULL),
	(1878, 79, 29, 'Backup Summary Status per 170626', '#N/A', NULL),
	(1879, 80, 1, 'Name', 'pcdhdb03.corp.example.local', NULL),
	(1880, 80, 2, 'IP Address', '10.110.123.111', NULL),
	(1881, 80, 3, 'IP Address (Normalized)', '10.110.123.111', NULL),
	(1882, 80, 4, 'System Environment', 'Production', NULL),
	(1883, 80, 5, 'Application', 'Customer Data Hub', NULL),
	(1884, 80, 6, 'Critical', 'Moderate', NULL),
	(1885, 80, 7, 'Support Group', 'DATA', NULL),
	(1886, 80, 8, 'PIC', 'Nadia Rahmawati', NULL),
	(1887, 80, 9, 'OS Normalized', 'Debian 12', NULL),
	(1888, 80, 10, 'EOS OS Date', '2028-06-10', NULL),
	(1889, 80, 11, 'Tahun EOS', '4. EOES 2028', NULL),
	(1890, 80, 12, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(1891, 80, 13, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(1892, 80, 14, 'Serial Number', 'J3C7772', NULL),
	(1893, 80, 15, 'Environment', 'Physic', NULL),
	(1894, 80, 16, 'Hardware Vendor', 'HPE', NULL),
	(1895, 80, 17, 'Model', 'ProLiant DL380 Gen10', NULL),
	(1896, 80, 18, 'Lokasi Server', 'DC South', NULL),
	(1897, 80, 19, 'Jenis Jaringan', 'Physic', NULL),
	(1898, 80, 20, 'EOS Action', 'Upgrade In Place', NULL),
	(1899, 80, 21, 'EOS Action Target Date', '2028-02-01', NULL),
	(1900, 80, 22, 'EOS Remarks', 'Menunggu kesiapan aplikasi untuk versi terbaru', NULL),
	(1901, 80, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1902, 80, 24, 'Timeline', '2028-03-01', NULL),
	(1903, 80, 25, 'Remark', 'Menunggu kesiapan aplikasi untuk versi terbaru', NULL),
	(1904, 80, 26, 'Escalation Trigger', 'In Progress Completion', NULL),
	(1905, 80, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1906, 80, 28, 'Summary Status', 'In Progress Completion', NULL),
	(1907, 80, 29, 'Backup Summary Status per 170626', 'In Progress Completion', NULL),
	(1908, 81, 1, 'Name', 'pvrtbatch13.corp.example.local', NULL),
	(1909, 81, 2, 'IP Address', '10.130.124.118', NULL),
	(1910, 81, 3, 'IP Address (Normalized)', '10.130.124.118', NULL),
	(1911, 81, 4, 'System Environment', 'Production', NULL),
	(1912, 81, 5, 'Application', 'Virtualization Cluster', NULL),
	(1913, 81, 6, 'Critical', 'Critical', NULL),
	(1914, 81, 7, 'Support Group', 'INFRA', NULL),
	(1915, 81, 8, 'PIC', 'Teguh Wibowo', NULL),
	(1916, 81, 9, 'OS Normalized', 'Ubuntu 22.04 LTS', NULL),
	(1917, 81, 10, 'EOS OS Date', '2027-04-30', NULL),
	(1918, 81, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1919, 81, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1920, 81, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1921, 81, 14, 'Serial Number', '7d3f1344-5663-458b-89f0-0af8d4c06107', NULL),
	(1922, 81, 15, 'Environment', 'Virtual', NULL),
	(1923, 81, 16, 'Hardware Vendor', 'oVirt', NULL),
	(1924, 81, 17, 'Model', 'VMware Virtual Platform', NULL),
	(1925, 81, 18, 'Lokasi Server', 'DC South', NULL),
	(1926, 81, 19, 'Jenis Jaringan', 'VPC-OLVM', NULL),
	(1927, 81, 20, 'EOS Action', 'Upgrade Create New Server', NULL),
	(1928, 81, 21, 'EOS Action Target Date', '2027-05-21', NULL),
	(1929, 81, 22, 'EOS Remarks', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1930, 81, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1931, 81, 24, 'Timeline', '2027-06-30', NULL),
	(1932, 81, 25, 'Remark', 'Dalam proses pengadaan lisensi versi terbaru', NULL),
	(1933, 81, 26, 'Escalation Trigger', 'Budget Approval', NULL),
	(1934, 81, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(1935, 81, 28, 'Summary Status', '1. In Progress', NULL),
	(1936, 81, 29, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(1937, 82, 1, 'Name', 'esxs024.corp.example.local', NULL),
	(1938, 82, 2, 'IP Address', '10.120.125.125', NULL),
	(1939, 82, 3, 'IP Address (Normalized)', '10.120.125.125', NULL),
	(1940, 82, 4, 'System Environment', 'Non Operational', NULL),
	(1941, 82, 5, 'Application', 'Virtualization Cluster', NULL),
	(1942, 82, 6, 'Critical', 'Critical', NULL),
	(1943, 82, 7, 'Support Group', 'INFRA', NULL),
	(1944, 82, 8, 'PIC', 'Joko Santoso', NULL),
	(1945, 82, 9, 'OS Normalized', 'VMware ESXi 8.0', NULL),
	(1946, 82, 10, 'EOS OS Date', '2027-10-11', NULL),
	(1947, 82, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1948, 82, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1949, 82, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1950, 82, 14, 'Serial Number', 'J37C58E', NULL),
	(1951, 82, 15, 'Environment', 'Physic', NULL),
	(1952, 82, 16, 'Hardware Vendor', 'IBM', NULL),
	(1953, 82, 17, 'Model', '9009-42A', NULL),
	(1954, 82, 18, 'Lokasi Server', 'DC South', NULL),
	(1955, 82, 19, 'Jenis Jaringan', 'Physic', NULL),
	(1956, 82, 20, 'EOS Action', 'Upgrade Create New Server', NULL),
	(1957, 82, 21, 'EOS Action Target Date', '2027-11-12', NULL),
	(1958, 82, 22, 'EOS Remarks', 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL),
	(1959, 82, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(1960, 82, 24, 'Timeline', '2027-11-22', NULL),
	(1961, 82, 25, 'Remark', 'Akan dilakukan upgrade cluster pada awal Januari 2027', NULL),
	(1962, 82, 26, 'Escalation Trigger', 'Project Dependency', NULL),
	(1963, 82, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(1964, 82, 28, 'Summary Status', NULL, NULL),
	(1965, 83, 1, 'Name', 'plnoapi05.corp.example.local', NULL),
	(1966, 83, 2, 'IP Address', '10.130.126.132', NULL),
	(1967, 83, 3, 'IP Address (Normalized)', '10.130.126.132', NULL),
	(1968, 83, 4, 'System Environment', 'Production', NULL),
	(1969, 83, 5, 'Application', 'Loan Origination', NULL),
	(1970, 83, 6, 'Critical', 'Moderate', NULL),
	(1971, 83, 7, 'Support Group', 'APPS', NULL),
	(1972, 83, 8, 'PIC', 'Kartika Putri', NULL),
	(1973, 83, 9, 'OS Normalized', 'SUSE Linux Enterprise Server 15 SP5', NULL),
	(1974, 83, 10, 'EOS OS Date', '2027-12-31', NULL),
	(1975, 83, 11, 'Tahun EOS', '3. EOES 2027', NULL),
	(1976, 83, 12, 'Kategori Nota tahun', 'Mendekati', NULL),
	(1977, 83, 13, 'EOES/Nearly?', 'Mendekati', NULL),
	(1978, 83, 14, 'Serial Number', 'f1dcb53f-e757-4c4b-b9f5-ce36d177ffbb', NULL),
	(1979, 83, 15, 'Environment', 'Virtual', NULL),
	(1980, 83, 16, 'Hardware Vendor', 'VMware, Inc.', NULL),
	(1981, 83, 17, 'Model', 'RHEL', NULL),
	(1982, 83, 18, 'Lokasi Server', 'DC South', NULL),
	(1983, 83, 19, 'Jenis Jaringan', 'VPC', NULL),
	(1984, 83, 20, 'EOS Action', NULL, NULL),
	(1985, 83, 21, 'EOS Action Target Date', NULL, NULL),
	(1986, 83, 22, 'EOS Remarks', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(1987, 83, 23, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', NULL, NULL),
	(1988, 83, 24, 'Timeline', NULL, NULL),
	(1989, 83, 25, 'Remark', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(1990, 83, 26, 'Escalation Trigger', NULL, NULL),
	(1991, 83, 27, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(1992, 83, 28, 'Summary Status', NULL, NULL),
	(1993, 84, 1, 'Name', 'pibkdb06.corp.example.local', NULL),
	(1994, 84, 2, 'IP Address', '10.110.127.139', NULL),
	(1995, 84, 3, 'IP Address (Normalized)', '10.110.127.139', NULL),
	(1996, 84, 4, 'Application', 'Internet Banking', NULL),
	(1997, 84, 5, 'Critical', 'Critical', NULL),
	(1998, 84, 6, 'Support Group', 'APPS', NULL),
	(1999, 84, 7, 'PIC', 'Fajar Ramadhan', NULL),
	(2000, 84, 8, 'DB Name', 'Oracle 21c', NULL),
	(2001, 84, 9, 'EOS DB Date', '2027-07-31', NULL),
	(2002, 84, 10, 'Tahun EOS', '3. EOES 2027', NULL),
	(2003, 84, 11, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2004, 84, 12, 'EOES/Nearly?', 'Mendekati', NULL),
	(2005, 84, 13, 'Lokasi Server', 'DC South', NULL),
	(2006, 84, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(2007, 84, 15, 'Timeline', '2027-08-05', NULL),
	(2008, 84, 16, 'Remark', 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL),
	(2009, 84, 17, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2010, 84, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2011, 84, 19, 'Summary Status', 'In Progress Completion', NULL),
	(2012, 84, 20, 'Backup Summary Status per 170626', 'In Progress Completion', NULL),
	(2013, 85, 1, 'Name', 'pvrtbatch08.corp.example.local', NULL),
	(2014, 85, 2, 'IP Address', '10.120.106.142', NULL),
	(2015, 85, 3, 'IP Address (Normalized)', '10.120.106.142', NULL),
	(2016, 85, 4, 'Application', 'Virtualization Cluster', NULL),
	(2017, 85, 5, 'Critical', 'Critical', NULL),
	(2018, 85, 6, 'Support Group', 'INFRA', NULL),
	(2019, 85, 7, 'PIC', 'Teguh Wibowo', NULL),
	(2020, 85, 8, 'DB Name', 'PostgreSQL 15.10', NULL),
	(2021, 85, 9, 'EOS DB Date', '2027-11-11', NULL),
	(2022, 85, 10, 'Tahun EOS', '3. EOES 2027', NULL),
	(2023, 85, 11, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2024, 85, 12, 'EOES/Nearly?', 'Mendekati', NULL),
	(2025, 85, 13, 'Lokasi Server', 'DC South', NULL),
	(2026, 85, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(2027, 85, 15, 'Timeline', '2027-07-25', NULL),
	(2028, 85, 16, 'Remark', 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL),
	(2029, 85, 17, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2030, 85, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2031, 85, 19, 'Summary Status', '2. Done', NULL),
	(2032, 85, 20, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2033, 86, 1, 'Name', 'plnodb21.corp.example.local', NULL),
	(2034, 86, 2, 'IP Address', '10.120.128.146', NULL),
	(2035, 86, 3, 'IP Address (Normalized)', '10.120.128.146', NULL),
	(2036, 86, 4, 'Application', 'Loan Origination', NULL),
	(2037, 86, 5, 'Critical', 'Moderate', NULL),
	(2038, 86, 6, 'Support Group', 'APPS', NULL),
	(2039, 86, 7, 'PIC', 'Kartika Putri', NULL),
	(2040, 86, 8, 'DB Name', 'PostgreSQL 15.10', NULL),
	(2041, 86, 9, 'EOS DB Date', '2027-11-11', NULL),
	(2042, 86, 10, 'Tahun EOS', '3. EOES 2027', NULL),
	(2043, 86, 11, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2044, 86, 12, 'EOES/Nearly?', 'Mendekati', NULL),
	(2045, 86, 13, 'Lokasi Server', 'DC North', NULL);
INSERT INTO public.eos_record_source_values VALUES
	(2046, 86, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Manage', NULL),
	(2047, 86, 15, 'Timeline', '2027-07-14', NULL),
	(2048, 86, 16, 'Remark', 'Akan dilakukan perpanjangan kontrak ATS', NULL),
	(2049, 86, 17, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2050, 86, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2051, 86, 19, 'Summary Status', '1. In Progress', NULL),
	(2052, 87, 1, 'Name', 'phrsdb01.corp.example.local', NULL),
	(2053, 87, 2, 'IP Address', '10.110.115.205', NULL),
	(2054, 87, 3, 'IP Address (Normalized)', '10.110.115.205', NULL),
	(2055, 87, 4, 'Application', 'HR Information System', NULL),
	(2056, 87, 5, 'Critical', 'Non Critical', NULL),
	(2057, 87, 6, 'Support Group', 'DATA', NULL),
	(2058, 87, 7, 'PIC', 'Wulan Sari', NULL),
	(2059, 87, 8, 'DB Name', 'IBM Db2 11.5', NULL),
	(2060, 87, 9, 'EOS DB Date', '2027-04-30', NULL),
	(2061, 87, 10, 'Tahun EOS', '3. EOES 2027', NULL),
	(2062, 87, 11, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2063, 87, 12, 'EOES/Nearly?', 'Mendekati', NULL),
	(2064, 87, 13, 'Lokasi Server', 'DC North', NULL),
	(2065, 87, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(2066, 87, 15, 'Timeline', '2026-12-24', NULL),
	(2067, 87, 16, 'Remark', 'Upgrade in-place dijadwalkan pada window maintenance Q1', NULL),
	(2068, 87, 17, 'Escalation Trigger', NULL, NULL),
	(2069, 87, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(2070, 87, 19, 'Summary Status', '1. In Progress', NULL),
	(2071, 88, 1, 'Name', 'pcbsdb29.corp.example.local', NULL),
	(2072, 88, 2, 'IP Address', '10.120.129.153', NULL),
	(2073, 88, 3, 'IP Address (Normalized)', '10.120.129.153', NULL),
	(2074, 88, 4, 'Application', 'Core Banking System', NULL),
	(2075, 88, 5, 'Critical', 'Critical', NULL),
	(2076, 88, 6, 'Support Group', 'DATA', NULL),
	(2077, 88, 7, 'PIC', 'Arif Hidayat', NULL),
	(2078, 88, 8, 'DB Name', 'PostgreSQL 15.10', NULL),
	(2079, 88, 9, 'EOS DB Date', '2027-11-11', NULL),
	(2080, 88, 10, 'Tahun EOS', '3. EOES 2027', NULL),
	(2081, 88, 11, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2082, 88, 12, 'EOES/Nearly?', 'Mendekati', NULL),
	(2083, 88, 13, 'Lokasi Server', 'DC South', NULL),
	(2084, 88, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2085, 88, 15, 'Timeline', '2027-07-15', NULL),
	(2086, 88, 16, 'Remark', 'Dependensi dengan project migrasi core system', NULL),
	(2087, 88, 17, 'Escalation Trigger', 'Vendor Dependency', NULL),
	(2088, 88, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2089, 88, 19, 'Summary Status', 'In Progress Completion', NULL),
	(2090, 88, 20, 'Backup Summary Status per 170626', 'In Progress Completion', NULL),
	(2091, 89, 1, 'Name', NULL, NULL),
	(2092, 89, 2, 'IP Address', '10,110,130,160', NULL),
	(2093, 89, 3, 'IP Address (Normalized)', '10.110.130.160', NULL),
	(2094, 89, 4, 'Application', 'Mobile Banking Gateway', NULL),
	(2095, 89, 5, 'Critical', 'Critical', NULL),
	(2096, 89, 6, 'Support Group', 'APPS', NULL),
	(2097, 89, 7, 'PIC', 'Fajar Ramadhan', NULL),
	(2098, 89, 8, 'DB Name', 'PostgreSQL 16.6', NULL),
	(2099, 89, 9, 'EOS DB Date', '2028-11-09', NULL),
	(2100, 89, 10, 'Tahun EOS', '4. EOES 2028', NULL),
	(2101, 89, 11, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(2102, 89, 12, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(2103, 89, 13, 'Lokasi Server', 'DC South', NULL),
	(2104, 89, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Manage', NULL),
	(2105, 89, 15, 'Timeline', '2028-07-08', NULL),
	(2106, 89, 16, 'Remark', 'Sedang menyusun dokumen eksepsi untuk persetujuan Direksi', NULL),
	(2107, 89, 17, 'Escalation Trigger', NULL, NULL),
	(2108, 89, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2109, 89, 19, 'Summary Status', '2. Done', NULL),
	(2110, 89, 20, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2111, 90, 1, 'Name', 'pnacbatch09.corp.example.local', NULL),
	(2112, 90, 2, 'IP Address', '10.120.104.128', NULL),
	(2113, 90, 3, 'IP Address (Normalized)', '10.120.104.128', NULL),
	(2114, 90, 4, 'Application', 'Network Access Control', NULL),
	(2115, 90, 5, 'Critical', 'Moderate', NULL),
	(2116, 90, 6, 'Support Group', 'SECOPS', NULL),
	(2117, 90, 7, 'PIC', 'Teguh Wibowo', NULL),
	(2118, 90, 8, 'DB Name', 'Microsoft SQL 2017', NULL),
	(2119, 90, 9, 'EOS DB Date', '2027-10-12', NULL),
	(2120, 90, 10, 'Tahun EOS', '3. EOES 2027', NULL),
	(2121, 90, 11, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2122, 90, 12, 'EOES/Nearly?', 'Mendekati', NULL),
	(2123, 90, 13, 'Lokasi Server', 'DC North', NULL),
	(2124, 90, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(2125, 90, 15, 'Timeline', '2027-10-01', NULL),
	(2126, 90, 16, 'Remark', 'Sudah masuk inisiatif project tahun 2026 dan akan create server baru', NULL),
	(2127, 90, 17, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2128, 90, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(2129, 90, 19, 'Summary Status', '1. In Progress', NULL),
	(2130, 91, 1, 'Name', 'pbdsdb10.corp.example.local', NULL),
	(2131, 91, 2, 'IP Address', '10.130.131.167', NULL),
	(2132, 91, 3, 'IP Address (Normalized)', '10.130.131.167', NULL),
	(2133, 91, 4, 'Application', 'Branch Delivery System', NULL),
	(2134, 91, 5, 'Critical', 'Moderate', NULL),
	(2135, 91, 6, 'Support Group', 'APPS', NULL),
	(2136, 91, 7, 'PIC', 'Indra Wijaya', NULL),
	(2137, 91, 8, 'DB Name', 'IBM Db2 11.5', NULL),
	(2138, 91, 9, 'EOS DB Date', '2027-04-30', NULL),
	(2139, 91, 10, 'Tahun EOS', '3. EOES 2027', NULL),
	(2140, 91, 11, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2141, 91, 12, 'EOES/Nearly?', 'Mendekati', NULL),
	(2142, 91, 13, 'Lokasi Server', 'DC North', NULL),
	(2143, 91, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(2144, 91, 15, 'Timeline', '2027-04-04', NULL),
	(2145, 91, 16, 'Remark', 'Upgrade in-place dijadwalkan pada window maintenance Q1', NULL),
	(2146, 91, 17, 'Escalation Trigger', 'Project Dependency', NULL),
	(2147, 91, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(2148, 91, 19, 'Summary Status', NULL, NULL),
	(2149, 92, 1, 'Name', NULL, NULL),
	(2150, 92, 2, 'IP Address', '10.110.132.174', NULL),
	(2151, 92, 3, 'IP Address (Normalized)', '10.110.132.174', NULL),
	(2152, 92, 4, 'Application', 'Backup Platform', NULL),
	(2153, 92, 5, 'Critical', 'Critical', NULL),
	(2154, 92, 6, 'Support Group', 'INFRA', NULL),
	(2155, 92, 7, 'PIC', 'Lukman Hakim', NULL),
	(2156, 92, 8, 'DB Name', 'MongoDB 7.0', NULL),
	(2157, 92, 9, 'EOS DB Date', '2027-08-31', NULL),
	(2158, 92, 10, 'Tahun EOS', '3. EOES 2027', NULL),
	(2159, 92, 11, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2160, 92, 12, 'EOES/Nearly?', 'Mendekati', NULL),
	(2161, 92, 13, 'Lokasi Server', 'DC North', NULL),
	(2162, 92, 14, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', NULL, NULL),
	(2163, 92, 15, 'Timeline', NULL, NULL),
	(2164, 92, 16, 'Remark', 'Dalam proses konfirmasi dengan SME terkait', NULL),
	(2165, 92, 17, 'Escalation Trigger', NULL, NULL),
	(2166, 92, 18, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2167, 92, 19, 'Summary Status', NULL, NULL),
	(2168, 92, 20, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2169, 93, 1, 'Name', 'hw-bkp-000.corp.example.local', NULL),
	(2170, 93, 2, 'IP Address', '10.110.133.181', NULL),
	(2171, 93, 3, 'IP Address (Normalized)', '10.110.133.181', NULL),
	(2172, 93, 4, 'Application', 'Backup Platform', NULL),
	(2173, 93, 5, 'Critical', 'Critical', NULL),
	(2174, 93, 6, 'Support Group', 'INFRA', NULL),
	(2175, 93, 7, 'PIC', 'Lukman Hakim', NULL),
	(2176, 93, 8, 'Serial Number', 'J363ECA', NULL),
	(2177, 93, 9, 'Hardware Vendor', 'HPE', NULL),
	(2178, 93, 10, 'Model', 'ProLiant BL460c Gen10', NULL),
	(2179, 93, 11, 'Environment', 'Physic', NULL),
	(2180, 93, 12, 'EOS HW Date', '2027-06-30', NULL),
	(2181, 93, 13, 'Tahun EOS', '3. EOES 2027', NULL),
	(2182, 93, 14, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2183, 93, 15, 'EOES/Nearly?', 'Mendekati', NULL),
	(2184, 93, 16, 'Lokasi Server', 'DC North', NULL),
	(2185, 93, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2186, 93, 18, 'Timeline', '2026-12-23', NULL),
	(2187, 93, 19, 'Remark', 'Dependensi dengan project migrasi core system', NULL),
	(2188, 93, 20, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2189, 93, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2190, 93, 22, 'Summary Status', '1. In Progress', NULL),
	(2191, 93, 23, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2192, 94, 1, 'Name', 'hw-vrt-001.corp.example.local', NULL),
	(2193, 94, 2, 'IP Address', '10.120.134.188', NULL),
	(2194, 94, 3, 'IP Address (Normalized)', '10.120.134.188', NULL),
	(2195, 94, 4, 'Application', 'Virtualization Cluster', NULL),
	(2196, 94, 5, 'Critical', 'Critical', NULL),
	(2197, 94, 6, 'Support Group', 'INFRA', NULL),
	(2198, 94, 7, 'PIC', 'Teguh Wibowo', NULL),
	(2199, 94, 8, 'Serial Number', 'CZ8FE9D', NULL),
	(2200, 94, 9, 'Hardware Vendor', 'HPE', NULL),
	(2201, 94, 10, 'Model', 'ProLiant BL460c Gen10', NULL),
	(2202, 94, 11, 'Environment', 'Physic', NULL),
	(2203, 94, 12, 'EOS HW Date', '2027-06-30', NULL),
	(2204, 94, 13, 'Tahun EOS', '3. EOES 2027', NULL),
	(2205, 94, 14, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2206, 94, 15, 'EOES/Nearly?', 'Mendekati', NULL),
	(2207, 94, 16, 'Lokasi Server', 'DC North', NULL),
	(2208, 94, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2209, 94, 18, 'Timeline', '2027-06-14', NULL),
	(2210, 94, 19, 'Remark', 'Dependensi dengan project migrasi core system', NULL),
	(2211, 94, 20, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2212, 94, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2213, 94, 22, 'Summary Status', '1. In Progress', NULL),
	(2214, 94, 23, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2215, 95, 1, 'Name', NULL, NULL),
	(2216, 95, 2, 'IP Address', '10.130.135.195', NULL),
	(2217, 95, 3, 'IP Address (Normalized)', '10.130.135.195', NULL),
	(2218, 95, 4, 'Application', 'Network Access Control', NULL),
	(2219, 95, 5, 'Critical', NULL, NULL),
	(2220, 95, 6, 'Support Group', 'SECOPS', NULL),
	(2221, 95, 7, 'PIC', 'Teguh Wibowo', NULL),
	(2222, 95, 8, 'Serial Number', '8C563B9', NULL),
	(2223, 95, 9, 'Hardware Vendor', 'Huawei', NULL),
	(2224, 95, 10, 'Model', 'FusionServer 2288H V5', NULL),
	(2225, 95, 11, 'Environment', 'Physic', NULL),
	(2226, 95, 12, 'EOS HW Date', '2027-08-31', NULL),
	(2227, 95, 13, 'Tahun EOS', '3. EOES 2027', NULL),
	(2228, 95, 14, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2229, 95, 15, 'EOES/Nearly?', 'Mendekati', NULL),
	(2230, 95, 16, 'Lokasi Server', 'DC South', NULL),
	(2231, 95, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2232, 95, 18, 'Timeline', '2027-06-13', NULL),
	(2233, 95, 19, 'Remark', 'Replace dengan perangkat baru, menunggu takeout CMDB', NULL),
	(2234, 95, 20, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2235, 95, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2236, 95, 22, 'Summary Status', '2. Done', NULL),
	(2237, 95, 23, 'Backup Summary Status per 170626', '2. Done', NULL),
	(2238, 96, 1, 'Name', NULL, NULL),
	(2239, 96, 2, 'IP Address', '10.120.136.202', NULL),
	(2240, 96, 3, 'IP Address (Normalized)', '10.120.136.202', NULL),
	(2241, 96, 4, 'Application', 'Security Event Monitoring', NULL),
	(2242, 96, 5, 'Critical', 'Critical', NULL),
	(2243, 96, 6, 'Support Group', 'SECOPS', NULL),
	(2244, 96, 7, 'PIC', 'Sinta Permata', NULL),
	(2245, 96, 8, 'Serial Number', '7NC70EF', NULL);
INSERT INTO public.eos_record_source_values VALUES
	(2246, 96, 9, 'Hardware Vendor', 'IBM', NULL),
	(2247, 96, 10, 'Model', '9009-42A', NULL),
	(2248, 96, 11, 'Environment', 'Physic', NULL),
	(2249, 96, 12, 'EOS HW Date', '2027-03-13', NULL),
	(2250, 96, 13, 'Tahun EOS', '3. EOES 2027', NULL),
	(2251, 96, 14, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2252, 96, 15, 'EOES/Nearly?', 'Mendekati', NULL),
	(2253, 96, 16, 'Lokasi Server', 'DC South', NULL),
	(2254, 96, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(2255, 96, 18, 'Timeline', '2027-05-23', NULL),
	(2370, 101, 18, 'Timeline', '2028-05-13', NULL),
	(2256, 96, 19, 'Remark', 'Migrasi ke platform baru bersamaan dengan refresh hardware', NULL),
	(2257, 96, 20, 'Escalation Trigger', NULL, NULL),
	(2258, 96, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2259, 96, 22, 'Summary Status', '1. In Progress', NULL),
	(2260, 96, 23, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2261, 97, 1, 'Name', NULL, NULL),
	(2262, 97, 2, 'IP Address', '10.110.137.209', NULL),
	(2263, 97, 3, 'IP Address (Normalized)', '10.110.137.209', NULL),
	(2264, 97, 4, 'Application', 'Network Access Control', NULL),
	(2265, 97, 5, 'Critical', NULL, NULL),
	(2266, 97, 6, 'Support Group', 'SECOPS', NULL),
	(2267, 97, 7, 'PIC', 'Teguh Wibowo', NULL),
	(2268, 97, 8, 'Serial Number', 'CZ2790A', NULL),
	(2269, 97, 9, 'Hardware Vendor', 'Dell Inc.', NULL),
	(2270, 97, 10, 'Model', 'PowerEdge R740xd', NULL),
	(2271, 97, 11, 'Environment', 'Physic', NULL),
	(2272, 97, 12, 'EOS HW Date', '2027-03-04', NULL),
	(2273, 97, 13, 'Tahun EOS', '3. EOES 2027', NULL),
	(2274, 97, 14, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2275, 97, 15, 'EOES/Nearly?', 'Mendekati', NULL),
	(2276, 97, 16, 'Lokasi Server', 'DC South', NULL),
	(2277, 97, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2278, 97, 18, 'Timeline', '2027-03-19', NULL),
	(2279, 97, 19, 'Remark', 'Aplikasi akan dimatikan setelah migrasi data selesai', NULL),
	(2280, 97, 20, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2281, 97, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(2282, 97, 22, 'Summary Status', NULL, NULL),
	(2283, 97, 23, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2284, 98, 1, 'Name', 'hw-dir-005.corp.example.local', NULL),
	(2285, 98, 2, 'IP Address', '10.120.138.216', NULL),
	(2286, 98, 3, 'IP Address (Normalized)', '10.120.138.216', NULL),
	(2287, 98, 4, 'Application', 'Directory Services', NULL),
	(2288, 98, 5, 'Critical', NULL, NULL),
	(2289, 98, 6, 'Support Group', 'INFRA', NULL),
	(2290, 98, 7, 'PIC', 'Joko Santoso', NULL),
	(2291, 98, 8, 'Serial Number', '99B3AAA', NULL),
	(2292, 98, 9, 'Hardware Vendor', 'Dell Inc.', NULL),
	(2293, 98, 10, 'Model', 'PowerEdge R640', NULL),
	(2294, 98, 11, 'Environment', 'Physic', NULL),
	(2295, 98, 12, 'EOS HW Date', '2027-01-31', NULL),
	(2296, 98, 13, 'Tahun EOS', '3. EOES 2027', NULL),
	(2297, 98, 14, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2298, 98, 15, 'EOES/Nearly?', 'Mendekati', NULL),
	(2299, 98, 16, 'Lokasi Server', 'DC South', NULL),
	(2300, 98, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2301, 98, 18, 'Timeline', '2027-03-15', NULL),
	(2302, 98, 19, 'Remark', 'Aplikasi akan dimatikan setelah migrasi data selesai', NULL),
	(2303, 98, 20, 'Escalation Trigger', NULL, NULL),
	(2304, 98, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2305, 98, 22, 'Summary Status', '3. Pending', NULL),
	(2306, 98, 23, 'Backup Summary Status per 170626', '3. Pending', NULL),
	(2307, 99, 1, 'Name', NULL, NULL),
	(2308, 99, 2, 'IP Address', '10.110.139.223', NULL),
	(2309, 99, 3, 'IP Address (Normalized)', '10.110.139.223', NULL),
	(2310, 99, 4, 'Application', 'Email & Collaboration', NULL),
	(2311, 99, 5, 'Critical', 'Moderate', NULL),
	(2312, 99, 6, 'Support Group', 'EUC', NULL),
	(2313, 99, 7, 'PIC', 'Rizky Maulana', NULL),
	(2314, 99, 8, 'Serial Number', '9976B82', NULL),
	(2315, 99, 9, 'Hardware Vendor', 'HPE', NULL),
	(2316, 99, 10, 'Model', 'ProLiant DL380 Gen10', NULL),
	(2317, 99, 11, 'Environment', 'Physic', NULL),
	(2318, 99, 12, 'EOS HW Date', '2028-01-31', NULL),
	(2319, 99, 13, 'Tahun EOS', '4. EOES 2028', NULL),
	(2320, 99, 14, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(2321, 99, 15, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(2322, 99, 16, 'Lokasi Server', 'DC North', NULL),
	(2323, 99, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Upgrade', NULL),
	(2324, 99, 18, 'Timeline', '2027-09-24', NULL),
	(2325, 99, 19, 'Remark', 'Upgrade in-place dijadwalkan pada window maintenance Q1', NULL),
	(2326, 99, 20, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2327, 99, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(2328, 99, 22, 'Summary Status', 'In Progress Completion', NULL),
	(2329, 99, 23, 'Backup Summary Status per 170626', 'In Progress Completion', NULL),
	(2330, 100, 1, 'Name', NULL, NULL),
	(2331, 100, 2, 'IP Address', '10.130.140.230', NULL),
	(2332, 100, 3, 'IP Address (Normalized)', '10.130.140.230', NULL),
	(2333, 100, 4, 'Application', 'Loan Origination', NULL),
	(2334, 100, 5, 'Critical', 'Moderate', NULL),
	(2335, 100, 6, 'Support Group', 'INFRA', NULL),
	(2336, 100, 7, 'PIC', 'Kartika Putri', NULL),
	(2337, 100, 8, 'Serial Number', 'J3662ED', NULL),
	(2338, 100, 9, 'Hardware Vendor', 'IBM', NULL),
	(2339, 100, 10, 'Model', '9009-42A', NULL),
	(2340, 100, 11, 'Environment', 'Physic', NULL),
	(2341, 100, 12, 'EOS HW Date', '2027-03-13', NULL),
	(2342, 100, 13, 'Tahun EOS', '3. EOES 2027', NULL),
	(2343, 100, 14, 'Kategori Nota tahun', 'Mendekati', NULL),
	(2344, 100, 15, 'EOES/Nearly?', 'Mendekati', NULL),
	(2345, 100, 16, 'Lokasi Server', 'DC North', NULL),
	(2346, 100, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2347, 100, 18, 'Timeline', NULL, NULL),
	(2348, 100, 19, 'Remark', 'Aplikasi akan dimatikan setelah migrasi data selesai', NULL),
	(2349, 100, 20, 'Escalation Trigger', 'Project Dependency', NULL),
	(2350, 100, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Awal tahun 2026', NULL),
	(2351, 100, 22, 'Summary Status', '2. Done', NULL),
	(2352, 100, 23, 'Backup Summary Status per 170626', '1. In Progress', NULL),
	(2353, 101, 1, 'Name', 'hw-prc-008.corp.example.local', NULL),
	(2354, 101, 2, 'IP Address', '10.130.141.237', NULL),
	(2355, 101, 3, 'IP Address (Normalized)', '10.130.141.237', NULL),
	(2356, 101, 4, 'Application', 'Procurement Portal', NULL),
	(2357, 101, 5, 'Critical', 'Non Critical', NULL),
	(2358, 101, 6, 'Support Group', 'INFRA', NULL),
	(2359, 101, 7, 'PIC', 'Rizky Maulana', NULL),
	(2360, 101, 8, 'Serial Number', '8C05133', NULL),
	(2361, 101, 9, 'Hardware Vendor', 'Dell Inc.', NULL),
	(2362, 101, 10, 'Model', 'PowerEdge R750', NULL),
	(2363, 101, 11, 'Environment', 'Physic', NULL),
	(2364, 101, 12, 'EOS HW Date', '2028-10-31', NULL),
	(2365, 101, 13, 'Tahun EOS', '4. EOES 2028', NULL),
	(2366, 101, 14, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(2367, 101, 15, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(2368, 101, 16, 'Lokasi Server', 'DC North', NULL),
	(2369, 101, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Manage', NULL),
	(2371, 101, 19, 'Remark', 'Mempertimbangkan opsi extended support dari vendor', NULL),
	(2372, 101, 20, 'Escalation Trigger', 'Project Dependency', NULL),
	(2373, 101, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Jun 2026', NULL),
	(2374, 101, 22, 'Summary Status', 'Waiting Vendor', NULL),
	(2375, 101, 23, 'Backup Summary Status per 170626', 'Waiting Vendor', NULL),
	(2376, 102, 1, 'Name', NULL, NULL),
	(2377, 102, 2, 'IP Address', '10.130.142.244', NULL),
	(2378, 102, 3, 'IP Address (Normalized)', '10.130.142.244', NULL),
	(2379, 102, 4, 'Application', 'Regulatory Reporting', NULL),
	(2380, 102, 5, 'Critical', 'Moderate', NULL),
	(2381, 102, 6, 'Support Group', 'DATA', NULL),
	(2382, 102, 7, 'PIC', 'Putri Ayu Lestari', NULL),
	(2383, 102, 8, 'Serial Number', '8C854BC', NULL),
	(2384, 102, 9, 'Hardware Vendor', 'Huawei', NULL),
	(2385, 102, 10, 'Model', 'FusionServer Pro CH121 V5', NULL),
	(2386, 102, 11, 'Environment', 'Physic', NULL),
	(2387, 102, 12, 'EOS HW Date', '2028-09-30', NULL),
	(2388, 102, 13, 'Tahun EOS', '4. EOES 2028', NULL),
	(2389, 102, 14, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(2390, 102, 15, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(2391, 102, 16, 'Lokasi Server', 'DC South', NULL),
	(2392, 102, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2393, 102, 18, 'Timeline', '2028-04-28', NULL),
	(2394, 102, 19, 'Remark', 'Replace dengan perangkat baru, menunggu takeout CMDB', NULL),
	(2395, 102, 20, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2396, 102, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(2397, 102, 22, 'Summary Status', 'In Progress Completion', NULL),
	(2398, 102, 23, 'Backup Summary Status per 170626', 'In Progress Completion', NULL),
	(2399, 103, 1, 'Name', 'hw-rgr-010.corp.example.local', NULL),
	(2400, 103, 2, 'IP Address', '10.130.143.101', NULL),
	(2401, 103, 3, 'IP Address (Normalized)', '10.130.143.101', NULL),
	(2402, 103, 4, 'Application', 'Regulatory Reporting', NULL),
	(2403, 103, 5, 'Critical', NULL, NULL),
	(2404, 103, 6, 'Support Group', 'DATA', NULL),
	(2405, 103, 7, 'PIC', 'Putri Ayu Lestari', NULL),
	(2406, 103, 8, 'Serial Number', 'CZ63463', NULL),
	(2407, 103, 9, 'Hardware Vendor', 'Huawei', NULL),
	(2408, 103, 10, 'Model', 'FusionServer Pro CH121 V5', NULL),
	(2409, 103, 11, 'Environment', 'Physic', NULL),
	(2410, 103, 12, 'EOS HW Date', '2028-09-30', NULL),
	(2411, 103, 13, 'Tahun EOS', '4. EOES 2028', NULL),
	(2412, 103, 14, 'Kategori Nota tahun', 'Belum Mendekati', NULL),
	(2413, 103, 15, 'EOES/Nearly?', 'Belum Mendekati', NULL),
	(2414, 103, 16, 'Lokasi Server', 'DC North', NULL),
	(2415, 103, 17, 'Tindak Lanjut (Upgrade, Terminate atau Manage)', 'Terminate', NULL),
	(2416, 103, 18, 'Timeline', '2028-07-22', NULL),
	(2417, 103, 19, 'Remark', 'Server sudah tidak digunakan, menunggu proses decommission', NULL),
	(2418, 103, 20, 'Escalation Trigger', 'In Progress Completion', NULL),
	(2419, 103, 21, 'Waktu Pelaporan Tindak Lanjut', 'Laporan Akhir tahun 2026', NULL),
	(2420, 103, 22, 'Summary Status', '1. In Progress', NULL),
	(2421, 103, 23, 'Backup Summary Status per 170626', '1. In Progress', NULL);


--
-- Data for Name: eos_status_snapshots; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.eos_status_snapshots VALUES
	(36, 59, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.69'),
	(37, 60, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.699'),
	(38, 62, '2026-06-17', 'Backup Summary Status per 170626', 'In Progress Completion', NULL, '2026-12-02 04:36:23.711'),
	(39, 63, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.718'),
	(40, 65, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.729'),
	(41, 66, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.735'),
	(42, 68, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.747'),
	(43, 70, '2026-06-17', 'Backup Summary Status per 170626', '#N/A', NULL, '2026-12-02 04:36:23.759'),
	(44, 71, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.765'),
	(45, 72, '2026-06-17', 'Backup Summary Status per 170626', 'In Progress Completion', NULL, '2026-12-02 04:36:23.77'),
	(46, 73, '2026-06-17', 'Backup Summary Status per 170626', '#N/A', NULL, '2026-12-02 04:36:23.775'),
	(47, 74, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.78'),
	(48, 75, '2026-06-17', 'Backup Summary Status per 170626', '4. On Hold', NULL, '2026-12-02 04:36:23.786'),
	(49, 76, '2026-06-17', 'Backup Summary Status per 170626', 'In Progress Completion', NULL, '2026-12-02 04:36:23.791'),
	(50, 77, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.796'),
	(51, 78, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.802'),
	(52, 79, '2026-06-17', 'Backup Summary Status per 170626', '#N/A', NULL, '2026-12-02 04:36:23.808'),
	(53, 80, '2026-06-17', 'Backup Summary Status per 170626', 'In Progress Completion', NULL, '2026-12-02 04:36:23.813'),
	(54, 81, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.819'),
	(55, 84, '2026-06-17', 'Backup Summary Status per 170626', 'In Progress Completion', NULL, '2026-12-02 04:36:23.837'),
	(56, 85, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.843'),
	(57, 88, '2026-06-17', 'Backup Summary Status per 170626', 'In Progress Completion', NULL, '2026-12-02 04:36:23.857'),
	(58, 89, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.861'),
	(59, 92, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.874'),
	(60, 93, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.879'),
	(61, 94, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.884'),
	(62, 95, '2026-06-17', 'Backup Summary Status per 170626', '2. Done', NULL, '2026-12-02 04:36:23.889'),
	(63, 96, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.893'),
	(64, 97, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.898'),
	(65, 98, '2026-06-17', 'Backup Summary Status per 170626', '3. Pending', NULL, '2026-12-02 04:36:23.905'),
	(66, 99, '2026-06-17', 'Backup Summary Status per 170626', 'In Progress Completion', NULL, '2026-12-02 04:36:23.909'),
	(67, 100, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.913'),
	(68, 101, '2026-06-17', 'Backup Summary Status per 170626', 'Waiting Vendor', NULL, '2026-12-02 04:36:23.917'),
	(69, 102, '2026-06-17', 'Backup Summary Status per 170626', 'In Progress Completion', NULL, '2026-12-02 04:36:23.923'),
	(70, 103, '2026-06-17', 'Backup Summary Status per 170626', '1. In Progress', NULL, '2026-12-02 04:36:23.927');


--
-- Data for Name: hardware_model_eos; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.hardware_model_eos VALUES
	(37, 'Dell Inc.', 'PowerEdge R740xd', 'Rack Server', 'poweredge r740xd', '2027-03-04', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 04:36:23.625', '2026-12-02 04:36:23.625'),
	(38, 'Dell Inc.', 'PowerEdge R740', 'Rack Server', 'poweredge r740', '2027-03-04', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 04:36:23.625', '2026-12-02 04:36:23.625'),
	(39, 'Dell Inc.', 'PowerEdge R640', 'Rack Server', 'poweredge r640', '2027-01-31', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 04:36:23.625', '2026-12-02 04:36:23.625'),
	(40, 'Dell Inc.', 'PowerEdge MX740c', 'Blade Server', 'poweredge mx740c', '2028-06-30', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 04:36:23.625', '2026-12-02 04:36:23.625'),
	(41, 'HPE', 'ProLiant BL460c Gen10', 'Blade Server', 'proliant bl460c gen10', '2027-06-30', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 04:36:23.625', '2026-12-02 04:36:23.625'),
	(42, 'HPE', 'Synergy 480 Gen10', 'Blade Server', 'synergy 480 gen10', '2028-07-31', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 04:36:23.625', '2026-12-02 04:36:23.625'),
	(43, 'HPE', 'ProLiant DL360 Gen10', 'Rack Server', 'proliant dl360 gen10', '2026-12-31', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 04:36:23.625', '2026-12-02 04:36:23.625'),
	(44, 'IBM', '9009-42A', 'Rack Server', '9009-42a', '2027-03-13', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 04:36:23.625', '2026-12-02 04:36:23.625'),
	(45, 'Huawei', 'FusionServer Pro CH121 V5', 'Blade Server', 'fusionserver pro ch121 v5', '2028-09-30', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 04:36:23.625', '2026-12-02 04:36:23.625'),
	(46, 'Huawei', 'FusionServer 2288H V5', 'Rack Server', 'fusionserver 2288h v5', '2027-08-31', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 04:36:23.625', '2026-12-02 04:36:23.625'),
	(47, 'Check Point', 'Smart-1 5150', 'Security Appliance', 'smart-1 5150', '2027-09-30', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 04:36:23.625', '2026-12-02 04:36:23.625'),
	(48, 'Cisco', 'UCS B200 M5', 'Blade Server', 'ucs b200 m5', '2028-05-31', 'Demo entry (public lifecycle date, approximate)', 'SEED', NULL, NULL, '2026-12-02 04:36:23.625', '2026-12-02 04:36:23.625');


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
	(66, '10.130.101.107', '10.130.101.107', 'patmbatch20.corp.example.local', 'Application', 'Production', 'ATM Monitoring', 'Application', 'Moderate', 'SECOPS', 'Galih Pratama', 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', '2028-06-30', '2028-06-30', 4, 32, 3000, 'VMware Virtual Platform', 'VMware, Inc.', 'Linux', 'Virtual', 'DC South', 'Konven', NULL, NULL, 'ip:10.130.101.107|h:patmbatch20.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(67, '10.130.102.114', '10.130.102.114', 'pcdhdb24.corp.example.local', 'Application', 'Production', 'Customer Data Hub', 'Database', 'Moderate', 'DATA', 'Nadia Rahmawati', 'CentOS Stream 9', 'CentOS Stream', '9', '2027-05-31', '2027-05-31', 4, 64, 500, 'VMware Virtual Platform', 'VMware, Inc.', 'Linux', 'Virtual', 'DC North', 'Konven-OLVM', 'PostgreSQL', NULL, 'ip:10.130.102.114|h:pcdhdb24.corp.example.local|db:postgresql', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(68, '10.120.103.121', '10.120.103.121', 'uemlapp08', 'Application', 'Non Production', 'Email & Collaboration', 'Application', 'Moderate', 'EUC', 'Rizky Maulana', 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', '2028-06-30', '2028-06-30', 4, 8, 3000, 'VMware Virtual Platform', 'oVirt', 'Linux', 'Virtual', 'DC North', 'VPC-OLVM', NULL, NULL, 'ip:10.120.103.121|h:uemlapp08|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(69, '10.120.104.128', '10.120.104.128', 'pnacbatch09.corp.example.local', 'Application', 'Production', 'Network Access Control', 'Database', 'Moderate', 'SECOPS', 'Teguh Wibowo', 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', '2027-04-30', '2027-04-30', 4, 128, 2000, 'RHEL', 'oVirt', 'Linux', 'Virtual', 'DC North', 'VPC', 'Microsoft SQL Server', '2017', 'ip:10.120.104.128|h:pnacbatch09.corp.example.local|db:microsoft sql server', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(70, '10.130.105.135', '10.130.105.135', 'plnoapp23.corp.example.local', 'Application', 'Production', 'Loan Origination', 'Application', 'Moderate', 'APPS', 'Kartika Putri', 'Windows Server 2016', 'Windows Server', '2016', '2027-01-12', '2027-01-12', 4, 32, 1000, 'VMware Virtual Platform', 'VMware, Inc.', 'Windows', 'Virtual', 'DC North', 'Konven', NULL, NULL, 'ip:10.130.105.135|h:plnoapp23.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(71, '10.120.106.142', '10.120.106.142', 'pvrtbatch08.corp.example.local', 'Infrastructure', 'Production', 'Virtualization Cluster', 'Database', 'Critical', 'INFRA', 'Joko Santoso', 'AIX 7.3 TL2', 'AIX', '7.3 TL2', '2027-11-30', '2027-11-30', 4, 128, 2000, 'ProLiant BL460c Gen10', 'HPE', 'AIX', 'Physic', 'DC South', 'Physic', 'PostgreSQL', '15.10', 'ip:10.120.106.142|h:pvrtbatch08.corp.example.local|db:postgresql', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(72, '10.130.107.149', '10.130.107.149', 'psemapi14', 'Application', 'Production', 'Security Event Monitoring', 'Application', 'Critical', 'SECOPS', 'Sinta Permata', 'Windows Server 2016', 'Windows Server', '2016', '2027-01-12', '2027-01-12', 2, 32, 1000, 'RHEL', 'oVirt', 'Windows', 'Virtual', 'DC North', 'VPC-OLVM', NULL, NULL, 'ip:10.130.107.149|h:psemapi14|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(73, '10.110.108.156', '10.110.108.156', 'pmbgweb15', 'Application', 'Production', 'Mobile Banking Gateway', 'Web', 'Critical', 'APPS', 'Hana Safitri', 'Red Hat Enterprise Linux 9.6', 'Red Hat Enterprise Linux', '9.6', '2027-05-31', '2027-05-31', 2, 64, 3000, 'VMware Virtual Platform', 'oVirt', 'Linux', 'Virtual', 'DC South', 'Konven-OLVM', NULL, NULL, 'ip:10.110.108.156|h:pmbgweb15|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(74, '10.110.109.163', '10.110.109.163', 'pibkweb01.corp.example.local', 'Application', 'Production', 'Internet Banking', 'Web', 'Critical', 'APPS', 'Fajar Ramadhan', 'Red Hat Enterprise Linux 9.6', 'Red Hat Enterprise Linux', '9.6', '2027-05-31', '2027-05-31', 16, 32, 1000, 'VMware Virtual Platform', 'VMware, Inc.', 'Linux', 'Virtual', 'DC North', 'VPC-OLVM', NULL, NULL, 'ip:10.110.109.163|h:pibkweb01.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(75, '10.120.110.170', '10.120.110.170', 'bkpnode65s7616', 'Infrastructure', 'Non Production', 'Backup Platform', 'Application', 'Critical', 'INFRA', 'Lukman Hakim', 'Backup Appliance OS 9.4.2', 'Backup Appliance OS', '9.4.2', '2027-01-14', '2027-01-14', 32, 8, 500, NULL, 'Unknown', 'Appliance', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.120.110.170|h:bkpnode65s7616|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(76, '10.130.111.177', '10.130.111.177', 'dhrsdb05', 'Application', 'Non Production', 'HR Information System', 'Database', 'Non Critical', 'APPS', 'Wulan Sari', 'AIX 7.3 TL2', 'AIX', '7.3 TL2', '2027-11-30', '2027-11-30', 4, 64, 500, 'Synergy 480 Gen10', 'HPE', 'AIX', 'Physic', 'DC North', 'Physic', 'PostgreSQL', NULL, 'ip:10.130.111.177|h:dhrsdb05|db:postgresql', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(77, '10.120.112.184', '10.120.112.184', 'pbdadb15', 'Application', 'Production', 'Big Data Analytics', 'Database', 'Moderate', 'DATA', 'Oki Firmansyah', 'Oracle Linux 7.9', 'Oracle Linux', '7.9', '2028-06-30', '2028-06-30', 4, 32, 3000, 'RHEL', 'oVirt', 'Linux', 'Virtual', 'DC North', 'VPC-OLVM', 'PostgreSQL', NULL, 'ip:10.120.112.184|h:pbdadb15|db:postgresql', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(78, '10.110.113.191', '10.110.113.191', 'dprcbatch18', 'Application', 'Non Production', 'Procurement Portal', 'Application', 'Non Critical', 'APPS', 'Rizky Maulana', 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', '2028-06-30', '2028-06-30', 2, 8, 1000, 'RHEL', 'VMware, Inc.', 'Linux', 'Virtual', 'DC South', 'VPC', NULL, NULL, 'ip:10.110.113.191|h:dprcbatch18|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(79, '10.120.114.198', '10.120.114.198', 'peppbatch02.corp.example.local', 'Application', 'Production', 'Endpoint Protection', 'Application', 'Moderate', 'SECOPS', 'Sinta Permata', 'SUSE Linux Enterprise Server 15 SP4', 'SUSE Linux Enterprise Server', '15 SP4', '2026-12-31', '2026-12-31', 2, 16, 1000, 'RHEL', 'oVirt', 'Linux', 'Virtual', 'DC South', 'Konven', NULL, NULL, 'ip:10.120.114.198|h:peppbatch02.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(80, '10.110.115.205', '10.110.115.205', 'phrsdb01.corp.example.local', 'Application', 'Production', 'HR Information System', 'Database', 'Non Critical', 'APPS', 'Wulan Sari', 'Windows Server 2016', 'Windows Server', '2016', '2027-01-12', '2027-01-12', 32, 128, 1000, 'VMware Virtual Platform', 'oVirt', 'Windows', 'Virtual', 'DC North', 'Konven-OLVM', 'IBM Db2', '11.5', 'ip:10.110.115.205|h:phrsdb01.corp.example.local|db:ibm db2', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(81, '10.110.116.212', '10.110.116.212', 'upswdb18.corp.example.local', 'Application', 'Non Production', 'Payment Switching', 'Database', 'Critical', 'APPS', 'Galih Pratama', 'Oracle Linux 7.9', 'Oracle Linux', '7.9', '2028-06-30', '2028-06-30', 32, 64, 2000, 'VMware Virtual Platform', 'VMware, Inc.', 'Linux', 'Virtual', 'DC North', 'Konven', 'Oracle', NULL, 'ip:10.110.116.212|h:upswdb18.corp.example.local|db:oracle', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(82, '10.110.117.219', '10.110.117.219', 'esxn016.corp.example.local', 'Infrastructure', 'Production', 'Virtualization Cluster', 'Application', 'Critical', 'INFRA', 'Joko Santoso', 'VMware ESXi 8.0', 'VMware ESXi', '8.0', '2027-10-11', '2027-10-11', 32, 64, 250, 'ProLiant DL380 Gen10', 'HPE', 'VMware', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.110.117.219|h:esxn016.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(83, '10.120.118.226', '10.120.118.226', 'phrsweb01', 'Application', 'Production', 'HR Information System', 'Web', 'Non Critical', 'APPS', 'Wulan Sari', 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', '2027-04-30', '2027-04-30', 2, 64, 250, 'RHEL', 'VMware, Inc.', 'Linux', 'Virtual', 'DC North', 'Konven-OLVM', NULL, NULL, 'ip:10.120.118.226|h:phrsweb01|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(84, '10.120.119.233', '10.120.119.233', 'bkpnode47s4508', 'Infrastructure', 'Production', 'Backup Platform', 'Application', 'Critical', 'INFRA', 'Lukman Hakim', 'Backup Appliance OS 9.4.2', 'Backup Appliance OS', '9.4.2', '2027-01-14', '2027-01-14', 16, 128, 3000, NULL, 'Unknown', 'Appliance', 'Physic', 'DC South', 'Physic', NULL, NULL, 'ip:10.120.119.233|h:bkpnode47s4508|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(85, '10.110.120.240', '10.110.120.240', 'phrsapi12', 'Application', 'Production', 'HR Information System', 'Application', 'Non Critical', 'APPS', 'Wulan Sari', 'Windows Server 2016', 'Windows Server', '2016', '2027-01-12', '2027-01-12', 8, 16, 250, 'RHEL', 'VMware, Inc.', 'Windows', 'Virtual', 'DC North', 'Konven', NULL, NULL, 'ip:10.110.120.240|h:phrsapi12|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(86, '10.110.121.247', '10.110.121.247', 'ncrdapi18.corp.example.local', 'Application', 'To be Production', 'Card Management', 'Application', 'Critical', 'APPS', 'Hana Safitri', 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', '2028-06-30', '2028-06-30', 4, 16, 100, 'RHEL', 'oVirt', 'Linux', 'Virtual', 'DC South', 'VPC', NULL, NULL, 'ip:10.110.121.247|h:ncrdapi18.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(87, '10.130.122.104', '10.130.122.104', 'esxn021.corp.example.local', 'Infrastructure', 'Non Production', 'Virtualization Cluster', 'Application', 'Critical', 'INFRA', 'Joko Santoso', 'VMware ESXi 8.0', 'VMware ESXi', '8.0', '2027-10-11', '2027-10-11', 32, 64, 500, 'UCS B200 M5', 'Cisco', 'VMware', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.130.122.104|h:esxn021.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(88, '10.110.123.111', '10.110.123.111', 'pcdhdb03', 'Application', 'Production', 'Customer Data Hub', 'Database', 'Moderate', 'DATA', 'Nadia Rahmawati', 'Debian 12', 'Debian', '12', '2028-06-10', '2028-06-10', 8, 64, 500, 'ProLiant DL380 Gen10', 'HPE', 'Linux', 'Physic', 'DC South', 'Physic', 'Microsoft SQL', NULL, 'ip:10.110.123.111|h:pcdhdb03|db:microsoft sql', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(89, '10.130.124.118', '10.130.124.118', 'pvrtbatch13.corp.example.local', 'Infrastructure', 'Production', 'Virtualization Cluster', 'Application', 'Critical', 'INFRA', 'Teguh Wibowo', 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', '2027-04-30', '2027-04-30', 2, 8, 1000, 'VMware Virtual Platform', 'oVirt', 'Linux', 'Virtual', 'DC South', 'VPC-OLVM', NULL, NULL, 'ip:10.130.124.118|h:pvrtbatch13.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(90, '10.120.125.125', '10.120.125.125', 'esxs024.corp.example.local', 'Infrastructure', 'To be Production', 'Virtualization Cluster', 'Application', 'Critical', 'INFRA', 'Joko Santoso', 'VMware ESXi 8.0', 'VMware ESXi', '8.0', '2027-10-11', '2027-10-11', 16, 128, 100, '9009-42A', 'IBM', 'VMware', 'Physic', 'DC South', 'Physic', NULL, NULL, 'ip:10.120.125.125|h:esxs024.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(91, '10.130.126.132', '10.130.126.132', 'plnoapi05.corp.example.local', 'Application', 'Production', 'Loan Origination', 'Application', 'Moderate', 'APPS', 'Kartika Putri', 'SUSE Linux Enterprise Server 15 SP5', 'SUSE Linux Enterprise Server', '15 SP5', '2027-12-31', '2027-12-31', 4, 16, 2000, 'RHEL', 'VMware, Inc.', 'Linux', 'Virtual', 'DC South', 'VPC', NULL, NULL, 'ip:10.130.126.132|h:plnoapi05.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(92, '10.110.127.139', '10.110.127.139', 'pibkdb06', 'Application', 'Production', 'Internet Banking', 'Database', 'Critical', 'APPS', 'Fajar Ramadhan', 'SUSE Linux Enterprise Server 15 SP4', 'SUSE Linux Enterprise Server', '15 SP4', '2026-12-31', '2026-12-31', 32, 32, 1000, 'VMware Virtual Platform', 'VMware, Inc.', 'Linux', 'Virtual', 'DC South', 'Konven-OLVM', 'Oracle', '21c', 'ip:10.110.127.139|h:pibkdb06|db:oracle', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(93, '10.120.128.146', '10.120.128.146', 'plnodb21.corp.example.local', 'Application', 'Production', 'Loan Origination', 'Database', 'Moderate', 'APPS', 'Kartika Putri', 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', '2027-04-30', '2027-04-30', 32, 8, 2000, 'VMware Virtual Platform', 'oVirt', 'Linux', 'Virtual', 'DC North', 'Konven-OLVM', 'PostgreSQL', '15.10', 'ip:10.120.128.146|h:plnodb21.corp.example.local|db:postgresql', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(94, '10.120.129.153', '10.120.129.153', 'pcbsdb29.corp.example.local', 'Application', 'Production', 'Core Banking System', 'Database', 'Critical', 'DATA', 'Arif Hidayat', 'SUSE Linux Enterprise Server 15 SP5', 'SUSE Linux Enterprise Server', '15 SP5', '2027-12-31', '2027-12-31', 16, 128, 500, 'VMware Virtual Platform', 'VMware, Inc.', 'Linux', 'Virtual', 'DC South', 'VPC', 'PostgreSQL', '15.10', 'ip:10.120.129.153|h:pcbsdb29.corp.example.local|db:postgresql', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(95, '10.110.130.160', '10.110.130.160', NULL, 'Application', 'Production', 'Mobile Banking Gateway', 'Database', 'Critical', 'APPS', 'Fajar Ramadhan', 'SUSE Linux Enterprise Server 15 SP5', 'SUSE Linux Enterprise Server', '15 SP5', '2027-12-31', '2027-12-31', 32, 128, 1000, 'VMware Virtual Platform', 'oVirt', 'Linux', 'Virtual', 'DC South', 'VPC', 'PostgreSQL', '16.6', 'ip:10.110.130.160|h:|db:postgresql', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(96, '10.130.131.167', '10.130.131.167', 'pbdsdb10.corp.example.local', 'Application', 'Production', 'Branch Delivery System', 'Database', 'Moderate', 'APPS', 'Indra Wijaya', 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', '2027-04-30', '2027-04-30', 2, 64, 2000, 'VMware Virtual Platform', 'VMware, Inc.', 'Linux', 'Virtual', 'DC North', 'Konven-OLVM', 'IBM Db2', '11.5', 'ip:10.130.131.167|h:pbdsdb10.corp.example.local|db:ibm db2', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(97, '10.110.132.174', '10.110.132.174', NULL, 'Application', 'Production', 'Backup Platform', 'Database', 'Critical', 'INFRA', 'Lukman Hakim', 'SUSE Linux Enterprise Server 15 SP5', 'SUSE Linux Enterprise Server', '15 SP5', '2027-12-31', '2027-12-31', 8, 16, 250, 'RHEL', 'oVirt', 'Linux', 'Virtual', 'DC North', 'VPC', 'MongoDB', '7.0', 'ip:10.110.132.174|h:|db:mongodb', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(98, '10.110.133.181', '10.110.133.181', 'hw-bkp-000.corp.example.local', 'Infrastructure', 'Production', 'Backup Platform', 'Application', 'Critical', 'INFRA', 'Lukman Hakim', 'SUSE Linux Enterprise Server 15 SP5', 'SUSE Linux Enterprise Server', '15 SP5', '2027-12-31', '2027-12-31', 8, 32, 500, 'ProLiant BL460c Gen10', 'HPE', 'Linux', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.110.133.181|h:hw-bkp-000.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(99, '10.120.134.188', '10.120.134.188', 'hw-vrt-001.corp.example.local', 'Infrastructure', 'Production', 'Virtualization Cluster', 'Application', 'Critical', 'INFRA', 'Teguh Wibowo', 'Windows Server 2016', 'Windows Server', '2016', '2027-01-12', '2027-01-12', 4, 128, 250, 'ProLiant BL460c Gen10', 'HPE', 'Windows', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.120.134.188|h:hw-vrt-001.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(100, '10.130.135.195', '10.130.135.195', NULL, 'Infrastructure', 'Production', 'Network Access Control', 'Application', NULL, 'SECOPS', 'Teguh Wibowo', 'Red Hat Enterprise Linux 9.6', 'Red Hat Enterprise Linux', '9.6', '2027-05-31', '2027-05-31', 32, 16, 100, 'FusionServer 2288H V5', 'Huawei', 'Linux', 'Physic', 'DC South', 'Physic', NULL, NULL, 'ip:10.130.135.195|h:|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(101, '10.120.136.202', '10.120.136.202', NULL, 'Infrastructure', 'Production', 'Security Event Monitoring', 'Application', 'Critical', 'SECOPS', 'Sinta Permata', 'AIX 7.3 TL2', 'AIX', '7.3 TL2', '2027-11-30', '2027-11-30', 32, 8, 1000, '9009-42A', 'IBM', 'AIX', 'Physic', 'DC South', 'Physic', NULL, NULL, 'ip:10.120.136.202|h:|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(102, '10.110.137.209', '10.110.137.209', NULL, 'Infrastructure', 'Production', 'Network Access Control', 'Application', NULL, 'SECOPS', 'Teguh Wibowo', 'Oracle Linux 7.9', 'Oracle Linux', '7.9', '2028-06-30', '2028-06-30', 32, 16, 1000, 'PowerEdge R740xd', 'Dell Inc.', 'Linux', 'Physic', 'DC South', 'Physic', NULL, NULL, 'ip:10.110.137.209|h:|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(103, '10.120.138.216', '10.120.138.216', 'hw-dir-005', 'Infrastructure', 'Non Production', 'Directory Services', 'Application', NULL, 'INFRA', 'Joko Santoso', 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', '2028-06-30', '2028-06-30', 2, 128, 3000, 'PowerEdge R640', 'Dell Inc.', 'Linux', 'Physic', 'DC South', 'Physic', NULL, NULL, 'ip:10.120.138.216|h:hw-dir-005|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(104, '10.110.139.223', '10.110.139.223', NULL, 'Infrastructure', 'Production', 'Email & Collaboration', 'Application', 'Moderate', 'EUC', 'Rizky Maulana', 'Oracle Linux 7.9', 'Oracle Linux', '7.9', '2028-06-30', '2028-06-30', 4, 128, 500, 'ProLiant DL380 Gen10', 'HPE', 'Linux', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.110.139.223|h:|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(105, '10.130.140.230', '10.130.140.230', NULL, 'Infrastructure', 'Production', 'Loan Origination', 'Application', 'Moderate', 'INFRA', 'Kartika Putri', 'AIX 7.3 TL2', 'AIX', '7.3 TL2', '2027-11-30', '2027-11-30', 2, 128, 100, '9009-42A', 'IBM', 'AIX', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.130.140.230|h:|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(106, '10.130.141.237', '10.130.141.237', 'hw-prc-008.corp.example.local', 'Infrastructure', 'Production', 'Procurement Portal', 'Application', 'Non Critical', 'INFRA', 'Rizky Maulana', 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', '2028-06-30', '2028-06-30', 8, 8, 250, 'PowerEdge R750', 'Dell Inc.', 'Linux', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.130.141.237|h:hw-prc-008.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(107, '10.130.142.244', '10.130.142.244', NULL, 'Infrastructure', 'Production', 'Regulatory Reporting', 'Application', 'Moderate', 'DATA', 'Putri Ayu Lestari', 'Oracle Linux 7.9', 'Oracle Linux', '7.9', '2028-06-30', '2028-06-30', 4, 32, 500, 'FusionServer Pro CH121 V5', 'Huawei', 'Linux', 'Physic', 'DC South', 'Physic', NULL, NULL, 'ip:10.130.142.244|h:|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(108, '10.130.143.101', '10.130.143.101', 'hw-rgr-010.corp.example.local', 'Infrastructure', 'Production', 'Regulatory Reporting', 'Application', NULL, 'DATA', 'Putri Ayu Lestari', 'SUSE Linux Enterprise Server 15 SP4', 'SUSE Linux Enterprise Server', '15 SP4', '2026-12-31', '2026-12-31', 16, 8, 3000, 'FusionServer Pro CH121 V5', 'Huawei', 'Linux', 'Physic', 'DC North', 'Physic', NULL, NULL, 'ip:10.130.143.101|h:hw-rgr-010.corp.example.local|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(109, '10.140.101.151', '10.140.101.151', 'nedwweb01', 'Application', 'Non Production', 'Enterprise Data Warehouse', 'Web', 'Non Critical', 'DATA', 'Oki Firmansyah', 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', '2028-06-30', '2028-06-30', 32, 16, 100, 'RHEL', 'oVirt', 'Linux', 'Virtual', 'DC North', 'VPC-OLVM', NULL, NULL, 'ip:10.140.101.151|h:nedwweb01|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(110, '10.140.102.152', '10.140.102.152', 'ntrsweb02', 'Application', 'Non Production', 'Treasury Management', 'Web', 'Non Critical', 'APPS', 'Indra Wijaya', 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', '2028-06-30', '2028-06-30', 2, 16, 100, 'RHEL', 'oVirt', 'Linux', 'Virtual', 'DC South', 'VPC-OLVM', NULL, NULL, 'ip:10.140.102.152|h:ntrsweb02|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982'),
	(111, '10.140.103.153', '10.140.103.153', 'nmbgweb03', 'Application', 'Non Production', 'Mobile Banking Gateway', 'Web', 'Non Critical', 'APPS', 'Hana Safitri', 'Windows Server 2016', 'Windows Server', '2016', NULL, NULL, 32, 8, 2000, 'RHEL', 'oVirt', 'Windows', 'Virtual', 'DC North', 'VPC-OLVM', NULL, NULL, 'ip:10.140.103.153|h:nmbgweb03|db:', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:23.982', '2026-12-02 04:36:23.982');


--
-- Data for Name: inventory_source_values; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: os_details; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.os_details VALUES
	(58, 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', 'Terminate', '2028-01-12 14:00:00', '2028-01-12 14:00:00', 'Server sudah tidak digunakan, menunggu proses decommission'),
	(59, 'CentOS Stream 9', 'CentOS Stream', '9', 'Terminate', '2027-02-13 14:00:00', '2027-02-13 14:00:00', NULL),
	(60, 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', 'Upgrade Create New Server', '2028-07-16 14:00:00', '2028-07-16 14:00:00', 'Migrasi ke platform baru bersamaan dengan refresh hardware'),
	(61, 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', 'Upgrade', '2027-03-05 14:00:00', '2027-03-05 14:00:00', NULL),
	(62, 'Windows Server 2016', 'Windows Server', '2016', 'Upgrade In Place', '2026-12-21 14:00:00', '2026-12-21 14:00:00', 'Dalam proses pengadaan lisensi versi terbaru'),
	(63, 'AIX 7.3 TL2', 'AIX', '7.3 TL2', 'Upgrade Create New Server', '2027-06-20 07:00:00', '2027-06-20 07:00:00', 'Akan dilakukan upgrade cluster pada awal Januari 2027'),
	(64, 'Windows Server 2016', 'Windows Server', '2016', 'Upgrade Create New Server', '2026-08-17 07:00:00', '2026-08-17 07:00:00', 'Menunggu kesiapan aplikasi untuk versi terbaru'),
	(65, 'Red Hat Enterprise Linux 9.6', 'Red Hat Enterprise Linux', '9.6', 'Upgrade Create New Server', '2026-10-31 14:00:00', '2026-10-31 14:00:00', 'Akan dilakukan upgrade cluster pada awal Januari 2027'),
	(66, 'Red Hat Enterprise Linux 9.6', 'Red Hat Enterprise Linux', '9.6', 'Terminate', '2027-07-14 07:00:00', '2027-07-14 07:00:00', 'Aplikasi akan dimatikan setelah migrasi data selesai'),
	(67, 'Backup Appliance OS 9.4.2', 'Backup Appliance OS', '9.4.2', NULL, '2026-12-24 07:00:00', '2026-12-24 07:00:00', 'ESU sudah dibeli sampai akhir tahun berjalan'),
	(68, 'AIX 7.3 TL2', 'AIX', '7.3 TL2', NULL, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait'),
	(69, 'Oracle Linux 7.9', 'Oracle Linux', '7.9', 'Upgrade', '2028-08-05 07:00:00', '2028-08-05 07:00:00', NULL),
	(70, 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', NULL, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait'),
	(71, 'SUSE Linux Enterprise Server 15 SP4', 'SUSE Linux Enterprise Server', '15 SP4', 'Upgrade', '2026-07-30 14:00:00', '2026-07-30 14:00:00', 'Migrasi ke platform baru bersamaan dengan refresh hardware'),
	(72, 'Windows Server 2016', 'Windows Server', '2016', 'Upgrade In Place', '2026-12-15 07:00:00', '2026-12-15 07:00:00', 'Dalam proses pengadaan lisensi versi terbaru'),
	(73, 'Oracle Linux 7.9', 'Oracle Linux', '7.9', 'Upgrade In Place', '2028-08-03 07:00:00', '2028-08-03 07:00:00', 'Sudah masuk inisiatif project tahun 2026 dan akan create server baru'),
	(74, 'VMware ESXi 8.0', 'VMware ESXi', '8.0', 'Upgrade In Place', NULL, NULL, 'Menunggu kesiapan aplikasi untuk versi terbaru'),
	(75, 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', NULL, '2027-01-21 07:00:00', '2027-01-21 07:00:00', 'Akan dilakukan perpanjangan kontrak ATS'),
	(76, 'Backup Appliance OS 9.4.2', 'Backup Appliance OS', '9.4.2', 'Upgrade', '2026-08-21 07:00:00', '2026-08-21 07:00:00', 'Dalam proses pengadaan lisensi versi terbaru'),
	(77, 'Windows Server 2016', 'Windows Server', '2016', 'Upgrade In Place', NULL, NULL, 'Akan dilakukan upgrade cluster pada awal Januari 2027'),
	(78, 'Red Hat Enterprise Linux 7.9', 'Red Hat Enterprise Linux', '7.9', 'Upgrade Create New Server', '2027-12-21 07:00:00', '2027-12-21 07:00:00', 'Dalam proses pengadaan lisensi versi terbaru'),
	(79, 'VMware ESXi 8.0', 'VMware ESXi', '8.0', NULL, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait'),
	(80, 'Debian 12', 'Debian', '12', 'Upgrade In Place', '2028-02-01 14:00:00', '2028-02-01 14:00:00', 'Menunggu kesiapan aplikasi untuk versi terbaru'),
	(81, 'Ubuntu 22.04 LTS', 'Ubuntu', '22.04 LTS', 'Upgrade Create New Server', '2027-05-21 14:00:00', '2027-05-21 14:00:00', 'Dalam proses pengadaan lisensi versi terbaru'),
	(82, 'VMware ESXi 8.0', 'VMware ESXi', '8.0', 'Upgrade Create New Server', '2027-11-12 07:00:00', '2027-11-12 07:00:00', 'Akan dilakukan upgrade cluster pada awal Januari 2027'),
	(83, 'SUSE Linux Enterprise Server 15 SP5', 'SUSE Linux Enterprise Server', '15 SP5', NULL, NULL, NULL, 'Dalam proses konfirmasi dengan SME terkait');


--
-- Data for Name: patching_items; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.patching_items VALUES
	(47, '10.160.10.20', '10.160.10.20', 'Core Banking System', 'OpenSSL 1.1.1 < 1.1.1w Vulnerability', 'Upgrade to OpenSSL version 1.1.1w or later.', '2026-09-24 08:50:57', NULL, 'arif.hidayat@example.local', 'APPS', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Patch', NULL, NULL, NULL, NULL, 'Patch offline dari site DR (perlu konfirmasi tim security)', NULL, 0, 'ip:10.160.10.20|p:openssl 1.1.1 < 1.1.1w vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(48, '10.160.10.20', '10.160.10.20', 'Core Banking System', 'RHEL 8 : kernel (RHSA-2024:1404)', 'Update the RHEL kernel package based on the guidance in RHSA-2024:1404.', '2026-10-23 08:58:01', NULL, 'arif.hidayat@example.local', 'APPS', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Patch', NULL, NULL, NULL, NULL, 'Akan dilakukan patching setelah backup selesai', NULL, 0, 'ip:10.160.10.20|p:rhel 8 : kernel (rhsa-2024:1404)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(49, '10.160.10.20', '10.160.10.20', 'Core Banking System', 'RHEL 8 : kernel (RHSA-2024:1607)', 'Update the affected packages.', '2026-11-25 01:54:21', NULL, 'arif.hidayat@example.local', 'APPS', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Patch', '2026-10-23', NULL, 'Not Done', NULL, 'Rencana patch pada window maintenance berikutnya', NULL, 20, 'ip:10.160.10.20|p:rhel 8 : kernel (rhsa-2024:1607)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(50, '10.160.11.57', '10.160.11.57', 'Card Management', 'OpenSSL 1.1.1 < 1.1.1w Vulnerability', 'Upgrade to OpenSSL version 1.1.1w or later.', '2026-08-28 02:33:30', NULL, 'hana.safitri@example.local', 'APPS', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', NULL, NULL, NULL, NULL, 'Akan dilakukan patching setelah backup selesai', NULL, 0, 'ip:10.160.11.57|p:openssl 1.1.1 < 1.1.1w vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(51, '10.160.12.94', '10.160.12.94', 'Customer Data Hub', 'RHEL 8 : kernel (RHSA-2024:1607)', 'Update the affected packages.', '2026-07-27 18:54:40', NULL, 'nadia.rahmawati@example.local', 'DATA', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Assessment', NULL, NULL, NULL, NULL, 'Versi yang tersedia belum mendukung patch ini, perlu assessment vendor', NULL, 0, 'ip:10.160.12.94|p:rhel 8 : kernel (rhsa-2024:1607)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(52, '10.160.12.94', '10.160.12.94', 'Customer Data Hub', 'RHEL 8 : kernel (RHSA-2024:1404)', 'Update the RHEL kernel package based on the guidance in RHSA-2024:1404.', '2026-08-26 21:56:19', NULL, 'nadia.rahmawati@example.local', 'DATA', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 'ip:10.160.12.94|p:rhel 8 : kernel (rhsa-2024:1404)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(53, '10.160.12.94', '10.160.12.94', 'Customer Data Hub', 'Apache Tomcat 9.0.0.M1 < 9.0.83 Multiple Vulnerabilities', 'Upgrade to Apache Tomcat version 9.0.83 or later.', '2026-09-13 23:31:18', NULL, 'nadia.rahmawati@example.local', 'DATA', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Patch', '2026-10-29', NULL, 'Not Done', 'Done', 'Rencana patch pada window maintenance berikutnya', NULL, 25, 'ip:10.160.12.94|p:apache tomcat 9.0.0.m1 < 9.0.83 multiple vulnerabilities', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(54, '10.160.12.94', '10.160.12.94', 'Customer Data Hub', 'OpenSSL 1.1.1 < 1.1.1w Vulnerability', 'Upgrade to OpenSSL version 1.1.1w or later.', '2026-11-12 20:23:04', NULL, 'nadia.rahmawati@example.local', 'DATA', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', NULL, NULL, NULL, NULL, 'Akan dilakukan patching setelah backup selesai', NULL, 0, 'ip:10.160.12.94|p:openssl 1.1.1 < 1.1.1w vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(55, '10.160.13.131', '10.160.13.131', 'Email & Collaboration', 'OpenSSL 1.1.1 < 1.1.1w Vulnerability', 'Upgrade to OpenSSL version 1.1.1w or later.', '2026-10-24 11:22:41', NULL, 'rizky.maulana@example.local', 'EUC', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Terminate', NULL, NULL, NULL, NULL, 'Tindak lanjut dengan pemenuhan dokumen security control', NULL, 0, 'ip:10.160.13.131|p:openssl 1.1.1 < 1.1.1w vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(56, '10.160.13.131', '10.160.13.131', 'Email & Collaboration', 'RHEL 8 : openssh (RHSA-2024:4312)', 'Update the RHEL openssh packages based on the guidance in RHSA-2024:4312.', '2026-08-15 14:38:57', NULL, 'rizky.maulana@example.local', 'EUC', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Assessment', NULL, NULL, NULL, NULL, 'Versi yang tersedia belum mendukung patch ini, perlu assessment vendor', NULL, 0, 'ip:10.160.13.131|p:rhel 8 : openssh (rhsa-2024:4312)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(57, '10.160.13.131', '10.160.13.131', 'Email & Collaboration', 'RHEL 8 : kernel (RHSA-2024:1607)', 'Update the affected packages.', '2026-11-17 18:20:59', NULL, 'rizky.maulana@example.local', 'EUC', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', '2026-12-07', NULL, 'Not Done', 'Done', 'Rencana patch pada window maintenance berikutnya', 'Jadwal patch diubah setelah approval kepala divisi', 35, 'ip:10.160.13.131|p:rhel 8 : kernel (rhsa-2024:1607)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(58, '10.160.13.131', '10.160.13.131', 'Email & Collaboration', 'Apache Tomcat 9.0.0.M1 < 9.0.83 Multiple Vulnerabilities', 'Upgrade to Apache Tomcat version 9.0.83 or later.', '2026-06-15 04:22:18', NULL, 'rizky.maulana@example.local', 'EUC', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Assessment', NULL, NULL, NULL, NULL, 'Versi yang tersedia belum mendukung patch ini, perlu assessment vendor', NULL, 0, 'ip:10.160.13.131|p:apache tomcat 9.0.0.m1 < 9.0.83 multiple vulnerabilities', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(59, '10.160.14.168', '10.160.14.168', 'Document Management', 'OpenSSL 1.1.1 < 1.1.1w Vulnerability', 'Upgrade to OpenSSL version 1.1.1w or later.', '2026-10-03 04:25:16', NULL, 'kartika.putri@example.local', 'APPS', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Terminate', NULL, NULL, NULL, NULL, 'Tindak lanjut dengan pemenuhan dokumen security control', NULL, 0, 'ip:10.160.14.168|p:openssl 1.1.1 < 1.1.1w vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(60, '10.160.14.168', '10.160.14.168', 'Document Management', 'RHEL 8 : openssh (RHSA-2024:4312)', 'Update the RHEL openssh packages based on the guidance in RHSA-2024:4312.', '2026-10-25 23:04:04', NULL, 'kartika.putri@example.local', 'APPS', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Patch', NULL, NULL, NULL, NULL, 'Menunggu approval CAB', NULL, 0, 'ip:10.160.14.168|p:rhel 8 : openssh (rhsa-2024:4312)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(61, '10.160.14.168', '10.160.14.168', 'Document Management', 'Apache Tomcat 9.0.0.M1 < 9.0.83 Multiple Vulnerabilities', 'Upgrade to Apache Tomcat version 9.0.83 or later.', '2026-06-18 02:47:20', NULL, 'kartika.putri@example.local', 'APPS', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', NULL, NULL, NULL, NULL, 'Menunggu approval CAB', NULL, 0, 'ip:10.160.14.168|p:apache tomcat 9.0.0.m1 < 9.0.83 multiple vulnerabilities', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(62, '10.160.14.168', '10.160.14.168', 'Document Management', 'RHEL 8 : kernel (RHSA-2024:1607)', 'Update the affected packages.', '2026-06-10 04:40:41', NULL, 'kartika.putri@example.local', 'APPS', 'On Track', 180, 'CLOSED', 'Priority 1 (High)', 'Patch', '2026-11-11', NULL, 'Done', NULL, 'Menunggu approval CAB', NULL, 100, 'ip:10.160.14.168|p:rhel 8 : kernel (rhsa-2024:1607)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(63, '10.160.15.205', '10.160.15.205', 'Internet Banking', 'RHEL 8 : kernel (RHSA-2024:1404)', 'Update the RHEL kernel package based on the guidance in RHSA-2024:1404.', '2026-09-19 14:46:21', NULL, 'fajar.ramadhan@example.local', 'APPS', 'On Track', 180, 'CLOSED', 'Priority 1 (High)', 'Patch', '2026-11-09', NULL, 'Done', NULL, 'Akan dilakukan patching setelah backup selesai', NULL, 100, 'ip:10.160.15.205|p:rhel 8 : kernel (rhsa-2024:1404)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(64, '10.160.16.42', '10.160.16.42', 'Directory Services', 'RHEL 8 : kernel (RHSA-2024:1404)', 'Update the RHEL kernel package based on the guidance in RHSA-2024:1404.', '2026-09-16 14:02:15', NULL, 'joko.santoso@example.local', 'INFRA', 'On Track', 180, 'OPEN', 'Priority 1 (High)', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 'ip:10.160.16.42|p:rhel 8 : kernel (rhsa-2024:1404)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(65, '10.160.17.79', '10.160.17.79', 'Enterprise Data Warehouse', 'OpenSSL 1.1.1 < 1.1.1w Vulnerability', 'Upgrade to OpenSSL version 1.1.1w or later.', '2026-08-05 04:59:30', NULL, 'oki.firmansyah@example.local', 'DATA', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Assessment', NULL, NULL, NULL, NULL, 'Versi yang tersedia belum mendukung patch ini, perlu assessment vendor', NULL, 0, 'ip:10.160.17.79|p:openssl 1.1.1 < 1.1.1w vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(66, '10.160.17.79', '10.160.17.79', 'Enterprise Data Warehouse', 'RHEL 8 : kernel (RHSA-2024:1607)', 'Update the affected packages.', '2026-06-05 09:04:30', NULL, 'oki.firmansyah@example.local', 'DATA', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 'ip:10.160.17.79|p:rhel 8 : kernel (rhsa-2024:1607)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(67, '10.160.18.116', '10.160.18.116', 'Endpoint Protection', 'KB5053603: Windows Server 2022 / Azure Stack HCI 22H2 Security Update (March 2025)', 'Apply Security Update 5053603', '2026-06-19 08:58:36', NULL, 'sinta.permata@example.local', 'SECOPS', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', NULL, NULL, NULL, NULL, 'Patch offline dari site DR (perlu konfirmasi tim security)', NULL, 0, 'ip:10.160.18.116|p:kb5053603: windows server 2022 / azure stack hci 22h2 security update (march 2025)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(68, '10.160.18.116', '10.160.18.116', 'Endpoint Protection', 'Microsoft Edge (Chromium) < 103.0.1264.49 Vulnerability', 'Upgrade to Microsoft Edge version 103.0.1264.49 or later.', '2026-10-23 08:22:25', NULL, 'sinta.permata@example.local', 'SECOPS', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Patch', '2026-12-08', NULL, 'Not Done', NULL, 'Menunggu approval CAB', NULL, 30, 'ip:10.160.18.116|p:microsoft edge (chromium) < 103.0.1264.49 vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(69, '10.160.18.116', '10.160.18.116', 'Endpoint Protection', 'KB5055526: Windows Server 2022 / Azure Stack HCI 22H2 Security Update (April 2025)', 'Apply Security Update 5055526', '2026-10-05 10:52:20', NULL, 'sinta.permata@example.local', 'SECOPS', 'On Track', 180, 'CLOSED', 'Priority 2 (Medium)', 'Patch', '2026-11-17', NULL, 'Done', NULL, 'Akan dilakukan patching setelah backup selesai', 'Jadwal patch diubah setelah approval kepala divisi', 100, 'ip:10.160.18.116|p:kb5055526: windows server 2022 / azure stack hci 22h2 security update (april 2025)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(70, '10.160.18.116', '10.160.18.116', 'Endpoint Protection', 'MS15-051: Vulnerabilities in Windows Kernel-Mode Drivers Could Allow Elevation of Privilege', 'Microsoft has released a set of patches for Windows Server 2008, 2008 R2, 2012 and 2012 R2.', '2026-08-11 14:38:55', NULL, 'sinta.permata@example.local', 'SECOPS', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', '2026-12-02', NULL, 'Not Done', 'Done', 'Patch offline dari site DR (perlu konfirmasi tim security)', NULL, 60, 'ip:10.160.18.116|p:ms15-051: vulnerabilities in windows kernel-mode drivers could allow elevation of privilege', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(71, '10.160.19.153', '10.160.19.153', 'ATM Monitoring', 'KB5055526: Windows Server 2022 / Azure Stack HCI 22H2 Security Update (April 2025)', 'Apply Security Update 5055526', '2026-06-11 17:10:25', NULL, 'galih.pratama@example.local', 'SECOPS', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Assessment', NULL, NULL, NULL, NULL, 'Versi yang tersedia belum mendukung patch ini, perlu assessment vendor', NULL, 0, 'ip:10.160.19.153|p:kb5055526: windows server 2022 / azure stack hci 22h2 security update (april 2025)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(72, '10.160.19.153', '10.160.19.153', 'ATM Monitoring', 'KB5053603: Windows Server 2022 / Azure Stack HCI 22H2 Security Update (March 2025)', 'Apply Security Update 5053603', '2026-09-01 05:51:34', NULL, 'galih.pratama@example.local', 'SECOPS', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', '2026-12-08', NULL, 'Not Done', 'Done', 'Akan dilakukan patching setelah backup selesai', NULL, 70, 'ip:10.160.19.153|p:kb5053603: windows server 2022 / azure stack hci 22h2 security update (march 2025)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(73, '10.160.20.190', '10.160.20.190', 'Mobile Banking Gateway', 'KB5053603: Windows Server 2022 / Azure Stack HCI 22H2 Security Update (March 2025)', 'Apply Security Update 5053603', '2026-07-15 02:43:54', NULL, 'fajar.ramadhan@example.local', 'APPS', 'On Track', 180, 'OPEN', 'Priority 1 (High)', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 'ip:10.160.20.190|p:kb5053603: windows server 2022 / azure stack hci 22h2 security update (march 2025)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(74, '10.160.21.27', '10.160.21.27', 'Backup Platform', 'OpenSSL 1.1.1 < 1.1.1w Vulnerability', 'Upgrade to OpenSSL version 1.1.1w or later.', '2026-07-01 19:29:29', NULL, 'lukman.hakim@example.local', 'INFRA', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', NULL, NULL, NULL, NULL, 'Rencana patch pada window maintenance berikutnya', NULL, 0, 'ip:10.160.21.27|p:openssl 1.1.1 < 1.1.1w vulnerability', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(75, '10.160.21.27', '10.160.21.27', 'Backup Platform', 'RHEL 8 : openssh (RHSA-2024:4312)', 'Update the RHEL openssh packages based on the guidance in RHSA-2024:4312.', '2026-07-24 19:36:57', NULL, 'lukman.hakim@example.local', 'INFRA', 'On Track', 180, 'OPEN', 'Priority 1 (High)', NULL, NULL, NULL, NULL, NULL, NULL, NULL, 0, 'ip:10.160.21.27|p:rhel 8 : openssh (rhsa-2024:4312)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(76, '10.160.21.27', '10.160.21.27', 'Backup Platform', 'RHEL 8 : kernel (RHSA-2024:1607)', 'Update the affected packages.', '2026-11-24 11:27:25', NULL, 'lukman.hakim@example.local', 'INFRA', 'On Track', 180, 'OPEN', 'Priority 2 (Medium)', 'Patch', '2026-11-06', NULL, 'Not Done', NULL, 'Rencana patch pada window maintenance berikutnya', NULL, 35, 'ip:10.160.21.27|p:rhel 8 : kernel (rhsa-2024:1607)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004'),
	(77, '10.160.21.27', '10.160.21.27', 'Backup Platform', 'RHEL 8 : kernel (RHSA-2024:1404)', 'Update the RHEL kernel package based on the guidance in RHSA-2024:1404.', '2026-08-10 10:27:37', NULL, 'lukman.hakim@example.local', 'INFRA', 'On Track', 180, 'OPEN', 'Priority 1 (High)', 'Patch', '2026-11-16', NULL, 'Not Done', NULL, 'Menunggu approval CAB', NULL, 50, 'ip:10.160.21.27|p:rhel 8 : kernel (rhsa-2024:1404)', 'SEED', NULL, NULL, NULL, '2026-12-02 04:36:24.004', '2026-12-02 04:36:24.004');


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

SELECT pg_catalog.setval('public.applications_id_seq', 41, true);


--
-- Name: audit_log_changes_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.audit_log_changes_id_seq', 724, true);


--
-- Name: audit_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.audit_logs_id_seq', 369, true);


--
-- Name: eos_action_history_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.eos_action_history_id_seq', 189, true);


--
-- Name: eos_actions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.eos_actions_id_seq', 115, true);


--
-- Name: eos_record_notes_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.eos_record_notes_id_seq', 29, true);


--
-- Name: eos_record_source_values_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.eos_record_source_values_id_seq', 2421, true);


--
-- Name: eos_records_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.eos_records_id_seq', 105, true);


--
-- Name: eos_status_snapshots_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.eos_status_snapshots_id_seq', 70, true);


--
-- Name: hardware_model_eos_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.hardware_model_eos_id_seq', 53, true);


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

SELECT pg_catalog.setval('public.infrastructure_assets_id_seq', 99, true);


--
-- Name: inventory_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.inventory_items_id_seq', 115, true);


--
-- Name: inventory_source_values_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.inventory_source_values_id_seq', 210, true);


--
-- Name: patching_item_notes_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.patching_item_notes_id_seq', 10, true);


--
-- Name: patching_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.patching_items_id_seq', 80, true);


--
-- Name: patching_source_values_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.patching_source_values_id_seq', 170, true);


--
-- Name: report_history_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.report_history_id_seq', 45, true);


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

SELECT pg_catalog.setval('public.teams_id_seq', 10, true);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.users_id_seq', 18, true);


--
-- Name: value_mappings_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.value_mappings_id_seq', 22, true);


--
-- PostgreSQL database dump complete
--

\unrestrict fLchX47fY0Kiebtv4NxWsSMtLGOPb3I8sJWBNhFuWKaT2VK600HWrQotQIzxoye

