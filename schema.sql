CREATE TABLE IF NOT EXISTS library(id int PRIMARY KEY CHECK(id=1),payload jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS edits(id int PRIMARY KEY CHECK(id BETWEEN 0 AND 8),rev int NOT NULL,body jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(id text PRIMARY KEY,expires timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS attempts(ip text PRIMARY KEY,slot bigint NOT NULL,n int NOT NULL);
