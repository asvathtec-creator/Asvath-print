-- Últimas impressões gravadas (PostgreSQL local, Neon, ou qualquer outro).
SELECT j."printedAt", c."hostname", p."name" AS impressora, j."documentName", j."windowsUser",
       j."pages", j."copies", j."sizeBytes"
FROM "PrintJob" j
JOIN "Computer" c ON c."id" = j."computerId"
JOIN "Printer"  p ON p."id" = j."printerId"
ORDER BY j."printedAt" DESC
LIMIT 20;

-- Totais e duplicados (esperado: 0 duplicados)
SELECT (SELECT COUNT(*) FROM "PrintJob") AS impressoes,
       (SELECT COUNT(*) FROM "Printer")  AS impressoras,
       (SELECT COUNT(*) FROM (SELECT "eventKey" FROM "PrintJob" GROUP BY "eventKey" HAVING COUNT(*) > 1) d) AS eventkeys_duplicados;
