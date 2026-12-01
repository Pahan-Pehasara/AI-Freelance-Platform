const express = require("express");
const { sql, pool } = require("../db");
const requireAuth = require("../middleware/require-auth");
const router = express.Router();
router.use(requireAuth);
router.use((req, res, next) => {
  if (!["Admin", "Manager"].includes(req.user.userRole)) return res.status(403).json({message:"Admin or Manager access required."});
  next();
});
router.get("/summary", async (req, res) => {
  try {
    const request = pool.request();
    const data = await request.query(`
      SELECT ProjectStatus AS projectStatus, COUNT(*) AS projectCount
      FROM dbo.vw_ProjectPaymentSummary GROUP BY ProjectStatus ORDER BY ProjectStatus;
      SELECT COUNT(*) AS totalProjects,
        COALESCE(SUM(CAST(TotalPaid AS DECIMAL(18,2))), 0) AS totalPaid,
        COALESCE(SUM(CAST(OutstandingAmount AS DECIMAL(18,2))), 0) AS totalOutstanding,
        COUNT(AssignmentID) AS assignedProjects
      FROM dbo.vw_ProjectPaymentSummary;
      SELECT ProjectID AS projectID, Title AS title, ClientName AS clientName,
        ProjectStatus AS projectStatus, Budget AS budget, AgreedAmount AS agreedAmount,
        TotalPaid AS totalPaid, OutstandingAmount AS outstandingAmount
      FROM dbo.vw_ProjectPaymentSummary ORDER BY ProjectID DESC;
      SELECT FreelancerID AS freelancerID, FullName AS fullName,
        AssignedProjects AS assignedProjects, CompletedProjects AS completedProjects,
        AverageRating AS averageRating
      FROM dbo.vw_FreelancerProjectSummary ORDER BY AssignedProjects DESC, FullName;
    `);
    const [statusCounts, totals, projects, freelancers] = data.recordsets;
    res.json({statusCounts, totals:totals[0], projects, freelancers});
  } catch (e) { console.error("Management report:", e); res.status(500).json({message:"Unable to load management reports."}); }
});
module.exports = router;
