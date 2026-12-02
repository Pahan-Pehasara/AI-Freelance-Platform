AI Freelance Platform — Reviews & Reports

1. In VS Code terminal, confirm branch: git branch --show-current (expected feature/reviews-reports).
2. Back up your current server.js and routes/reviews.js, or use git diff to inspect existing changes.
3. Extract this ZIP and copy routes/, public/, server.js into the project root, merging folders. Do NOT replace other project files.
4. In the project root, run: node --check server.js && node --check routes/reviews.js && node --check routes/reports.js (PowerShell: run each command separately).
5. Run: npm.cmd start (or use the existing project start script).
6. Open http://localhost:3000/reviews.html and http://localhost:3000/reports.html. Login required.
7. Verify Client/Freelancer cannot access GET /api/reports/summary (403), Admin/Manager can (200).
8. Verify completed assignments permit exactly one review per reviewer; unfinished/unrelated assignments rejected; rating 1..5 only.
9. Verify reports totals against dbo.vw_ProjectPaymentSummary and dbo.vw_FreelancerProjectSummary in SQL Server.
10. git status; git add server.js routes/reviews.js routes/reports.js public/reviews.html public/reports.html; git commit -m "Add reviews and management reports"; git push -u origin feature/reviews-reports.

NOTES: Requires the database SQL objects already deployed, working SQL Server and authenticated test accounts. No live DB tests were performed here. Report outstanding totals exclude unassigned projects (view has NULL outstanding for them).
