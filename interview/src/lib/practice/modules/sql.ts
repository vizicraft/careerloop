import { PracticeQuestion, TRACK_SCORECARD_CRITERIA } from "@/lib/practice/questionTypes";

export const SQL_QUESTIONS: PracticeQuestion[] = [
  {
    id: "sql-top-customers",
    title: "Top 3 customers by total order value",
    track: "sql",
    difficulty: "beginner",
    durationMin: 20,
    supportedModes: ["ai", "peer"],
    skills: ["SQL Joins", "GROUP BY", "Window Functions"],
    companyStyle: "Data & backend-style",
    nonSpoilerPreview:
      "Write a SQL query joining customers and orders to rank the top 3 spenders, handling ties and NULLs.",
    prompt:
      "Given `customers` and `orders` tables, write a SQL query to find the **top 3 customers** by total `completed` order value (`amount_cents`).\n\nReturn `customer_id`, `name`, and `total_spent_cents`, ordered from highest to lowest spend.\n\n**Tie-breaking & Edge-Case Rules:**\n- Only include orders where `status = 'completed'`.\n- If two customers have the same total spend, break ties deterministically (e.g., by `customer_id ASC`, or explain how `DENSE_RANK()` handles ties if returning all tied 3rd-place customers).\n- Guard against `NULL` amounts (e.g., `COALESCE(SUM(o.amount_cents), 0)` if using `LEFT JOIN`).",
    interviewerPrompt:
      "Verify that the candidate filters `status = 'completed'` properly (if using a `LEFT JOIN`, placing the status filter in `WHERE` turns it into an `INNER JOIN`). Probe on tie-breaking behavior (`LIMIT 3` with `ORDER BY total DESC, customer_id ASC` vs `DENSE_RANK() <= 3`) and indexing on `(status, customer_id)`.",
    reportPrompt:
      "Evaluate query correctness on completed-order filtering, aggregation with `SUM` + `GROUP BY`, deterministic tie-breaking or window ranking, and awareness of composite indexing.",
    followUpProbes: [
      "What happens if two customers tie for 3rd place? Does your query return 3 rows or all tied customers?",
      "If we used a `LEFT JOIN` to keep customers with zero completed orders, where should `status = 'completed'` go?",
      "What index would you add to `orders` to speed up this query on a 50M-row table?",
    ],
    hintsAvailable: true,
    hints: [
      "Filter orders by `status = 'completed'` before aggregating.",
      "Group by `c.id, c.name` and sum `o.amount_cents`.",
      "Compare `ORDER BY total_spent_cents DESC, c.id ASC LIMIT 3` vs `DENSE_RANK() OVER (ORDER BY SUM(o.amount_cents) DESC)` for tie handling.",
    ],
    reportCovers: [
      "Join & filter correctness",
      "Aggregation & tie-breaking rules",
      "Index & query plan awareness",
    ],
    rubric: [
      "Correctly joins customers and orders and filters completed orders",
      "Uses SUM + GROUP BY + deterministic ORDER BY or window ranking",
      "Explains tie-breaking and NULL handling clearly",
      "Identifies useful indexing such as (status, customer_id)",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.sql,
    sqlSchema: `Table: customers
+------------+-----------+-------------------------+
| Column     | Type      | Notes                   |
+------------+-----------+-------------------------+
| id         | INT (PK)  | Unique customer ID      |
| name       | VARCHAR   | Customer display name   |
| signup_at  | TIMESTAMP | Account creation time   |
+------------+-----------+-------------------------+

Sample rows (customers):
(1, 'Asha Rao',    '2025-01-05 10:00:00')
(2, 'Liam Chen',   '2025-01-08 14:20:00')
(3, 'Maya Patel',  '2025-01-12 09:15:00')
(4, 'Noah Kim',    '2025-01-15 16:45:00')

Table: orders
+--------------+-----------+------------------------------------------+
| Column       | Type      | Notes                                    |
+--------------+-----------+------------------------------------------+
| id           | INT (PK)  | Unique order ID                          |
| customer_id  | INT (FK)  | References customers.id                  |
| amount_cents | INT       | Order value in cents                     |
| status       | VARCHAR   | 'completed', 'pending', or 'cancelled'   |
| created_at   | TIMESTAMP | Order placement time                     |
+--------------+-----------+------------------------------------------+

Sample rows (orders):
(101, 1, 5000,  'completed', '2025-02-01 11:00:00')
(102, 1, 3000,  'completed', '2025-02-03 12:00:00')
(103, 2, 12000, 'cancelled', '2025-02-04 15:00:00')
(104, 2, 4500,  'completed', '2025-02-05 16:00:00')
(105, 3, 8000,  'completed', '2025-02-06 09:30:00')
(106, 4, 9500,  'completed', '2025-02-07 18:10:00')`,
  },
  {
    id: "sql-second-highest-salary",
    title: "Second-highest salary per department",
    track: "sql",
    difficulty: "intermediate",
    durationMin: 20,
    supportedModes: ["ai", "peer"],
    skills: ["Window Functions", "DENSE_RANK", "Edge Cases"],
    companyStyle: "Backend & analytics-style",
    nonSpoilerPreview:
      "Find the second-highest distinct salary in each department, returning NULL when fewer than two distinct salaries exist.",
    prompt:
      "Given `employees` and `departments` tables, write a SQL query to return every department's `department_name` and its **second-highest distinct salary** (`second_highest_salary`).\n\n**Edge-Case Rules:**\n- Duplicate top salaries must not push the same salary into 2nd place (e.g., `[120000, 120000, 95000]` -> second-highest is `95000`).\n- If a department has **fewer than 2 distinct salaries** (or zero employees), it must still appear in the output with `second_highest_salary = NULL`.",
    interviewerPrompt:
      "Check whether the candidate uses `DENSE_RANK()` (not `ROW_NUMBER()` or `RANK()`) over `PARTITION BY department_id ORDER BY salary DESC`, and whether they `LEFT JOIN` from `departments` so departments with fewer than 2 distinct salaries still appear with `NULL` rather than being dropped by `WHERE rnk = 2`.",
    reportPrompt:
      "Evaluate whether the candidate distinguished `DENSE_RANK()` from `ROW_NUMBER()`/`RANK()`, preserved departments with <2 distinct salaries as `NULL` using a `LEFT JOIN` or conditional aggregation, and discussed indexing on `(department_id, salary)`.",
    followUpProbes: [
      "Why does `ROW_NUMBER()` fail if two employees share the highest salary in a department?",
      "If you put `WHERE salary_rank = 2` on the outer query, what happens to a department with only one employee?",
      "How could you write this without window functions (e.g., correlated subquery or `MAX(salary)` < max)?",
    ],
    hintsAvailable: true,
    hints: [
      "`DENSE_RANK() OVER (PARTITION BY department_id ORDER BY salary DESC)` assigns rank 1 to all tied top salaries and rank 2 to the next distinct salary.",
      "Do not filter `WHERE rnk = 2` after joining `departments` unless the filter is inside a CTE/subquery *before* a `LEFT JOIN` from `departments`.",
      "Alternatively, `MAX(CASE WHEN rnk = 2 THEN salary END)` grouped by department naturally returns `NULL` when no rank 2 exists.",
    ],
    reportCovers: [
      "Window function selection (DENSE_RANK vs ROW_NUMBER)",
      "NULL handling for departments with <2 distinct salaries",
      "Duplicate salary handling & query performance",
    ],
    rubric: [
      "Uses DENSE_RANK() rather than ROW_NUMBER() for distinct salaries",
      "Preserves departments with < 2 distinct salaries and returns NULL",
      "Explains index support on (department_id, salary)",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.sql,
    sqlSchema: `Table: departments
+-------+----------+------------------------+
| Column| Type     | Notes                  |
+-------+----------+------------------------+
| id    | INT (PK) | Unique department ID   |
| name  | VARCHAR  | Department name        |
+-------+----------+------------------------+

Sample rows (departments):
(1, 'Engineering')
(2, 'Design')
(3, 'Legal')

Table: employees
+---------------+----------+----------------------------------+
| Column        | Type     | Notes                            |
+---------------+----------+----------------------------------+
| id            | INT (PK) | Unique employee ID               |
| name          | VARCHAR  | Employee name                    |
| department_id | INT (FK) | References departments.id        |
| salary        | INT      | Annual salary in USD             |
+---------------+----------+----------------------------------+

Sample rows (employees):
(1, 'Alice',  1, 150000)
(2, 'Bob',    1, 150000)
(3, 'Carol',  1, 120000)
(4, 'Dave',   2, 110000)
(5, 'Eve',    2, 110000)
-- Expected: Engineering -> 120000, Design -> NULL, Legal -> NULL`,
  },
  {
    id: "sql-user-retention-cohort",
    title: "7-day user retention cohort",
    track: "sql",
    difficulty: "advanced",
    durationMin: 25,
    supportedModes: ["ai", "peer"],
    skills: ["Self-Joins", "Date Arithmetic", "Cohort Analysis"],
    companyStyle: "Product analytics & data engineering-style",
    nonSpoilerPreview:
      "Compute 7-day retention rate by signup cohort using user activity events and date-difference joins.",
    prompt:
      "Given `users` and `user_events` tables, write a SQL query to compute the **Day-7 retention rate** for each `signup_date` cohort.\n\nA user is considered **retained on Day 7** if they have at least one event in `user_events` whose event date is **exactly 7 days after** their `signup_date` (`DATE(event_at) = signup_date + INTERVAL '7 days'`).\n\nReturn `signup_date`, `cohort_size`, `retained_users`, and `day_7_retention_pct` (rounded to 2 decimal places), ordered by `signup_date ASC`.\n\n**Edge-Case Rules:**\n- A user with multiple events on Day 7 must only be counted **once** (`COUNT(DISTINCT ...)`).\n- Cohorts with 0 retained users must still appear with `0.00` retention (use `LEFT JOIN`).",
    interviewerPrompt:
      "Watch for two classic cohort SQL bugs: (1) double-counting users who fire multiple events on Day 7 (`COUNT(DISTINCT e.user_id)` is required), and (2) using an `INNER JOIN` which silently drops cohorts with 0% retention. Also probe on timezone/timestamp truncation (`DATE(event_at)` vs raw timestamp subtraction) and integer division pitfalls.",
    reportPrompt:
      "Assess whether the candidate deduplicated multiple Day-7 events per user with `COUNT(DISTINCT ...)`, used `LEFT JOIN` to preserve zero-retention cohorts, handled date truncation cleanly without integer-division truncation, and discussed partitioning/indexing on `(user_id, event_at)`.",
    followUpProbes: [
      "What happens if a user triggers 12 events on Day 7? How do you prevent retention from exceeding 100%?",
      "Why is `DATE(e.event_at) - u.signup_date = 7` safer than `e.event_at - u.signup_date = INTERVAL '7 days'`?",
      "How would you adapt this query to compute a rolling 7-day window (any activity between Day 1 and Day 7)?",
    ],
    hintsAvailable: true,
    hints: [
      "Start from `users` with a `LEFT JOIN` to `user_events` so every signup cohort is preserved.",
      "Match `e.user_id = u.id` and `DATE(e.event_at) = u.signup_date + INTERVAL '7 days'` (or `DATEDIFF(DATE(e.event_at), u.signup_date) = 7`).",
      "Use `COUNT(DISTINCT e.user_id)` for retained users and multiply by `100.0` before dividing by `COUNT(DISTINCT u.id)` to avoid integer division.",
    ],
    reportCovers: [
      "Cohort join & date arithmetic accuracy",
      "User deduplication on Day 7",
      "Zero-retention cohort & integer division edge cases",
      "Indexing & partitioning on large event logs",
    ],
    rubric: [
      "Uses LEFT JOIN from users to user_events to preserve 0% retention cohorts",
      "Deduplicates multiple events per user on Day 7 with COUNT(DISTINCT ...)",
      "Uses date-level comparison rather than exact timestamp equality",
      "Avoids integer division when computing retention percentage",
    ],
    scorecardCriteria: TRACK_SCORECARD_CRITERIA.sql,
    sqlSchema: `Table: users
+-------------+----------+-------------------------------+
| Column      | Type     | Notes                         |
+-------------+----------+-------------------------------+
| id          | INT (PK) | Unique user ID                |
| signup_date | DATE     | UTC calendar date of signup   |
+-------------+----------+-------------------------------+

Sample rows (users):
(1, '2025-03-01')
(2, '2025-03-01')
(3, '2025-03-02')

Table: user_events
+------------+-----------+----------------------------------+
| Column     | Type      | Notes                            |
+------------+-----------+----------------------------------+
| id         | INT (PK)  | Unique event ID                  |
| user_id    | INT (FK)  | References users.id              |
| event_name | VARCHAR   | e.g., 'page_view', 'session_open'|
| event_at   | TIMESTAMP | UTC event timestamp              |
+------------+-----------+----------------------------------+

Sample rows (user_events):
(10, 1, 'session_open', '2025-03-08 09:12:00')
(11, 1, 'page_view',    '2025-03-08 14:45:00')
(12, 2, 'session_open', '2025-03-03 11:00:00')
(13, 3, 'session_open', '2025-03-09 08:00:00')
-- Expected: 2025-03-01 -> cohort 2, retained 1, 50.00%; 2025-03-02 -> cohort 1, retained 1, 100.00%`,
  },
];
