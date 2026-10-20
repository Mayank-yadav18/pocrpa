-- Three small sample assessments so the Assessments screen is not empty on day one.
-- Leaders can add their own in the portal (Skill Matrix > Assessments > New assessment); admins can remove these.
-- The helper function exists only while this script runs.

CREATE FUNCTION pg_temp.add_question(p_assessment BIGINT, p_order INT, p_text TEXT, p_correct TEXT, p_wrong1 TEXT, p_wrong2 TEXT, p_wrong3 TEXT)
RETURNS VOID AS $$
DECLARE q BIGINT;
BEGIN
    INSERT INTO assessment_questions (assessment_id, question_text, sort_order) VALUES (p_assessment, p_text, p_order) RETURNING id INTO q;
    INSERT INTO assessment_options (question_id, option_text, is_correct) VALUES
        (q, p_correct, TRUE), (q, p_wrong1, FALSE), (q, p_wrong2, FALSE), (q, p_wrong3, FALSE);
END; $$ LANGUAGE plpgsql;

DO $$
DECLARE a BIGINT;
BEGIN
    -- SQL basics
    INSERT INTO assessments (skill_id, title, description, pass_percent, duration_minutes)
    SELECT id, 'SQL fundamentals', 'Joins, filtering and aggregation basics.', 60, 10 FROM skills WHERE name = 'SQL' RETURNING id INTO a;
    PERFORM pg_temp.add_question(a, 1, 'Which clause filters rows AFTER grouping?', 'HAVING', 'WHERE', 'ORDER BY', 'LIMIT');
    PERFORM pg_temp.add_question(a, 2, 'Which join returns only rows that match in both tables?', 'INNER JOIN', 'LEFT JOIN', 'FULL OUTER JOIN', 'CROSS JOIN');
    PERFORM pg_temp.add_question(a, 3, 'Which function counts the rows in a group?', 'COUNT(*)', 'SUM(*)', 'TOTAL()', 'ROWS()');
    PERFORM pg_temp.add_question(a, 4, 'What does DISTINCT do?', 'Removes duplicate rows from the result', 'Sorts the result', 'Deletes duplicate rows from the table', 'Limits the result to one row');

    -- Python basics
    INSERT INTO assessments (skill_id, title, description, pass_percent, duration_minutes)
    SELECT id, 'Python basics', 'Core language knowledge for automation scripts.', 60, 10 FROM skills WHERE name = 'Python' RETURNING id INTO a;
    PERFORM pg_temp.add_question(a, 1, 'Which data type is immutable?', 'tuple', 'list', 'dict', 'set');
    PERFORM pg_temp.add_question(a, 2, 'What does len([1, 2, 3]) return?', '3', '2', '4', 'It raises an error');
    PERFORM pg_temp.add_question(a, 3, 'Which keyword handles exceptions?', 'except', 'catch', 'rescue', 'handle');
    PERFORM pg_temp.add_question(a, 4, 'How do you read a file safely so it is always closed?', 'with open(path) as f:', 'f = open(path) and never close it', 'read(path)', 'import file');

    -- RPA basics (UiPath)
    INSERT INTO assessments (skill_id, title, description, pass_percent, duration_minutes)
    SELECT id, 'UiPath essentials', 'Framework and stability basics.', 60, 10 FROM skills WHERE name = 'UiPath' RETURNING id INTO a;
    PERFORM pg_temp.add_question(a, 1, 'Which framework is recommended for transactional processes in UiPath?', 'REFramework (Robotic Enterprise Framework)', 'A single long sequence', 'Flowchart with no error handling', 'Attended recorder only');
    PERFORM pg_temp.add_question(a, 2, 'Where should credentials be stored?', 'Orchestrator assets / credential store', 'Hard-coded in the workflow', 'In an Excel file next to the project', 'In the process name');
    PERFORM pg_temp.add_question(a, 3, 'What is the purpose of a Try Catch activity?', 'Handle exceptions without stopping the whole process', 'Speed up the robot', 'Open applications', 'Create a queue');
    PERFORM pg_temp.add_question(a, 4, 'Which is the most reliable way to target a UI element?', 'Stable selectors with anchors or attributes', 'Fixed screen coordinates', 'Image matching only', 'Random delays');
END $$;
