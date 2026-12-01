const express = require("express");
const { sql, pool } = require("../db");
const requireAuth = require("../middleware/require-auth");
const router = express.Router();
router.use(requireAuth);
const validID = x => Number.isInteger(x) && x > 0 && x <= 2147483647;

router.get("/mine", async (req, res) => {
  try {
    const data = await pool.request().input("UserID", sql.Int, req.user.userID).query(`
      SELECT r.ReviewID AS reviewID, r.AssignmentID AS assignmentID,
        r.ReviewerID AS reviewerID, u1.FullName AS reviewerName,
        r.RevieweeID AS revieweeID, u2.FullName AS revieweeName,
        r.Rating AS rating, r.ReviewText AS reviewText, r.CreatedAt AS createdAt,
        p.Title AS projectTitle
      FROM dbo.Review r
      JOIN dbo.Assignment a ON a.AssignmentID = r.AssignmentID
      JOIN dbo.Project p ON p.ProjectID = a.ProjectID
      JOIN dbo.UserAccount u1 ON u1.UserID = r.ReviewerID
      JOIN dbo.UserAccount u2 ON u2.UserID = r.RevieweeID
      WHERE r.ReviewerID = @UserID OR r.RevieweeID = @UserID
      ORDER BY r.CreatedAt DESC, r.ReviewID DESC;
    `);
    res.json({ reviews: data.recordset });
  } catch (e) { console.error("Review history:", e); res.status(500).json({message:"Unable to load reviews."}); }
});

router.get("/eligible", async (req, res) => {
  if (!["Client", "Freelancer"].includes(req.user.userRole)) return res.status(403).json({message:"Client or Freelancer required."});
  try {
    const data = await pool.request().input("UserID", sql.Int, req.user.userID).query(`
      SELECT a.AssignmentID AS assignmentID, p.Title AS projectTitle,
        CASE WHEN p.ClientID = @UserID THEN pr.FreelancerID ELSE p.ClientID END AS revieweeID,
        CASE WHEN p.ClientID = @UserID THEN fu.FullName ELSE cu.FullName END AS revieweeName
      FROM dbo.Assignment a
      JOIN dbo.Project p ON p.ProjectID = a.ProjectID
      JOIN dbo.Proposal pr ON pr.ProposalID = a.ProposalID
      JOIN dbo.UserAccount cu ON cu.UserID = p.ClientID
      JOIN dbo.UserAccount fu ON fu.UserID = pr.FreelancerID
      WHERE p.ProjectStatus = 'Completed' AND a.CompletedAt IS NOT NULL
        AND (p.ClientID = @UserID OR pr.FreelancerID = @UserID)
        AND NOT EXISTS (SELECT 1 FROM dbo.Review r WHERE r.AssignmentID = a.AssignmentID AND r.ReviewerID = @UserID)
      ORDER BY a.CompletedAt DESC;
    `);
    res.json({ assignments: data.recordset });
  } catch (e) { console.error("Eligible reviews:", e); res.status(500).json({message:"Unable to load eligible assignments."}); }
});

router.get("/freelancer/:freelancerID", async (req, res) => {
  const id = Number(req.params.freelancerID);
  if (!validID(id)) return res.status(400).json({message:"Invalid freelancer ID."});
  try {
    const info = await pool.request().input("ID", sql.Int, id).query(`
      SELECT f.FreelancerID AS freelancerID, u.FullName AS fullName,
        dbo.fn_FreelancerAverageRating(f.FreelancerID) AS averageRating
      FROM dbo.Freelancer f JOIN dbo.UserAccount u ON u.UserID = f.FreelancerID
      WHERE f.FreelancerID = @ID AND u.IsActive = 1;
    `);
    if (!info.recordset.length) return res.status(404).json({message:"Freelancer not found."});
    const data = await pool.request().input("ID", sql.Int, id).query(`
      SELECT r.ReviewID AS reviewID, r.Rating AS rating, r.ReviewText AS reviewText,
        r.CreatedAt AS createdAt, u.FullName AS reviewerName, p.Title AS projectTitle
      FROM dbo.Review r
      JOIN dbo.UserAccount u ON u.UserID = r.ReviewerID
      JOIN dbo.Assignment a ON a.AssignmentID = r.AssignmentID
      JOIN dbo.Project p ON p.ProjectID = a.ProjectID
      JOIN dbo.Proposal pr ON pr.ProposalID = a.ProposalID
      WHERE r.RevieweeID = @ID AND pr.FreelancerID = @ID
      ORDER BY r.CreatedAt DESC;
    `);
    res.json({freelancer:info.recordset[0], reviews:data.recordset});
  } catch (e) { console.error("Freelancer reviews:", e); res.status(500).json({message:"Unable to load freelancer reviews."}); }
});

router.post("/", async (req, res) => {
  if (!["Client", "Freelancer"].includes(req.user.userRole)) return res.status(403).json({message:"Client or Freelancer required."});
  if (!req.is("application/json")) return res.status(415).json({message:"JSON required."});
  const b = req.body;
  if (!b || typeof b !== "object" || Array.isArray(b) || !validID(b.assignmentID) || !Number.isInteger(b.rating) || b.rating < 1 || b.rating > 5)
    return res.status(400).json({message:"Valid assignmentID and rating (1–5) required."});
  if (b.reviewText != null && typeof b.reviewText !== "string") return res.status(400).json({message:"Review text must be a string."});
  const reviewText = (b.reviewText || "").trim();
  if (reviewText.length > 2000) return res.status(400).json({message:"Review text must be at most 2000 characters."});
  try {
    // OUTPUT INTO is required because dbo.Review has an enabled AFTER INSERT trigger.
    const result = await pool.request()
      .input("AssignmentID", sql.Int, b.assignmentID)
      .input("ReviewerID", sql.Int, req.user.userID)
      .input("Rating", sql.TinyInt, b.rating)
      .input("ReviewText", sql.NVarChar(2000), reviewText || null).query(`
        DECLARE @Inserted TABLE (ReviewID INT);
        INSERT INTO dbo.Review (AssignmentID, ReviewerID, RevieweeID, Rating, ReviewText)
        OUTPUT INSERTED.ReviewID INTO @Inserted(ReviewID)
        SELECT a.AssignmentID, @ReviewerID,
          CASE WHEN p.ClientID = @ReviewerID THEN pr.FreelancerID ELSE p.ClientID END,
          @Rating, @ReviewText
        FROM dbo.Assignment a
        JOIN dbo.Project p ON p.ProjectID = a.ProjectID
        JOIN dbo.Proposal pr ON pr.ProposalID = a.ProposalID
        WHERE a.AssignmentID = @AssignmentID
          AND p.ProjectStatus = 'Completed' AND a.CompletedAt IS NOT NULL
          AND (p.ClientID = @ReviewerID OR pr.FreelancerID = @ReviewerID)
          AND NOT EXISTS (
            SELECT 1 FROM dbo.Review r WITH (UPDLOCK, HOLDLOCK)
            WHERE r.AssignmentID = a.AssignmentID AND r.ReviewerID = @ReviewerID
          );
        SELECT ReviewID AS reviewID FROM @Inserted;
      `);
    if (!result.recordset.length) return res.status(409).json({message:"Assignment unfinished, unrelated, or already reviewed."});
    res.status(201).json({message:"Review submitted.", reviewID:result.recordset[0].reviewID});
  } catch (e) {
    const code = e.number || e.originalError?.info?.number;
    if (code === 2601 || code === 2627) return res.status(409).json({message:"Already reviewed this assignment."});
    if (code === 50001) return res.status(403).json({message:"Only participants may review completed assignments."});
    console.error("Review submission:", e);
    res.status(500).json({message:"Unable to submit review."});
  }
});
module.exports = router;
