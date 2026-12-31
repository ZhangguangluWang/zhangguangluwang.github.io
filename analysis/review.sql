-- Synthetic labels: 1 marks a true match. A score equal to the cutoff is accepted.
WITH pairs(score, same) AS (
    VALUES (99, 1), (97, 1), (95, 1), (94, 1),
           (92, 1), (90, 1), (89, 0), (86, 1),
           (83, 1), (80, 0), (79, 1), (76, 0),
           (71, 0), (68, 1), (63, 0), (56, 0)
),
thresholds(cutoff) AS (
    VALUES (85), (90), (100)
),
counts AS (
    SELECT cutoff,
           COUNT(*) AS pairs_seen,
           SUM(CASE WHEN score >= cutoff THEN 1 ELSE 0 END) AS accepted,
           SUM(CASE WHEN score >= cutoff THEN same ELSE 0 END) AS correct
    FROM thresholds CROSS JOIN pairs
    GROUP BY cutoff
)
SELECT cutoff, accepted, pairs_seen - accepted AS review,
       accepted - correct AS errors, correct,
       1.0 * correct / NULLIF(accepted, 0) AS precision
FROM counts
ORDER BY cutoff;
