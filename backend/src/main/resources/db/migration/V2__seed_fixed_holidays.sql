-- V2: national holidays that fall on the same calendar date every year.
-- Festival dates change every year, so an admin adds those in the portal (Leave Planner > Holidays).
INSERT INTO holidays (holiday_date, name) VALUES
 ('2026-12-25', 'Christmas Day'),
 ('2027-01-26', 'Republic Day'),
 ('2027-08-15', 'Independence Day'),
 ('2027-10-02', 'Gandhi Jayanti'),
 ('2027-12-25', 'Christmas Day')
ON CONFLICT (holiday_date) DO NOTHING;
