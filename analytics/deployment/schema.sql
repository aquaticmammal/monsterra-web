-- Aggregate-only counter schema. No event or per-visitor table exists.
CREATE TABLE IF NOT EXISTS traffic_day(day TEXT PRIMARY KEY, n INTEGER NOT NULL CHECK(n>=0)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS arrival_day(day TEXT NOT NULL, family TEXT NOT NULL CHECK(family IN ('referral','campaign')), key TEXT NOT NULL, n INTEGER NOT NULL CHECK(n>=0), PRIMARY KEY(day,family,key)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS region_week(week TEXT NOT NULL, region TEXT NOT NULL CHECK(region IN ('NA','SA','EU','AF','AS','OC','unknown')), n INTEGER NOT NULL CHECK(n>=0), PRIMARY KEY(week,region)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS metric_week(week TEXT NOT NULL, family TEXT NOT NULL CHECK(family IN ('device','browser','desk','source','action','game','engagement')), key TEXT NOT NULL, n INTEGER NOT NULL CHECK(n>=0), PRIMARY KEY(week,family,key)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS public_snapshot(day TEXT PRIMARY KEY, slot INTEGER NOT NULL, n INTEGER NOT NULL CHECK(n>=0 AND n%10=0)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS budget_day(day TEXT PRIMARY KEY, units INTEGER NOT NULL CHECK(units>=0)) WITHOUT ROWID;
