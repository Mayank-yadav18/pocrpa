-- Event posters (one image per event) and birthdays (day + month only, no year, so ages are never stored).
ALTER TABLE events ADD COLUMN poster_file VARCHAR(255);

ALTER TABLE users ADD COLUMN birth_month SMALLINT CHECK (birth_month BETWEEN 1 AND 12);
ALTER TABLE users ADD COLUMN birth_day   SMALLINT CHECK (birth_day BETWEEN 1 AND 31);
