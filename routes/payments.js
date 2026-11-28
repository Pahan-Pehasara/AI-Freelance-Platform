const express = require("express");
const { sql, pool } = require("../db");
const requireAuth = require("../middleware/require-auth");

const router = express.Router();
const paymentMethods = ["BankTransfer", "Card", "Cash", "Other"];

router.use(requireAuth);

router.use(function (req, res, next) {
  if (!["Client", "Freelancer"].includes(req.user.userRole)) {
    return res.status(403).json({
      message: "Payments are available to Client and Freelancer accounts.",
    });
  }

  next();
});

function parseID(text) {
  const id = Number(text);
  return /^\d+$/.test(text) && id >= 1 && id <= 2147483647 ? id : null;
}

// A Client sees assignments for their own projects.
// A Freelancer sees assignments created from their own proposals.
const assignmentQuery = `
  SELECT
    a.AssignmentID AS assignmentID,
    p.Title AS projectTitle,
    p.ProjectStatus AS projectStatus,
    client.FullName AS clientName,
    worker.FullName AS freelancerName,
    a.AgreedAmount AS agreedAmount,
    ISNULL(paid.TotalPaid, 0) AS totalPaid,
    a.AgreedAmount - ISNULL(paid.TotalPaid, 0) AS outstandingAmount
  FROM dbo.Assignment AS a
  INNER JOIN dbo.Project AS p
    ON a.ProjectID = p.ProjectID
  INNER JOIN dbo.Proposal AS pr
    ON a.ProposalID = pr.ProposalID
  INNER JOIN dbo.UserAccount AS client
    ON p.ClientID = client.UserID
  INNER JOIN dbo.UserAccount AS worker
    ON pr.FreelancerID = worker.UserID
  OUTER APPLY (
    SELECT SUM(Amount) AS TotalPaid
    FROM dbo.Payment
    WHERE AssignmentID = a.AssignmentID
      AND PaymentStatus = 'Completed'
  ) AS paid
  WHERE (
    (@UserRole = 'Client' AND p.ClientID = @UserID)
    OR (@UserRole = 'Freelancer' AND pr.FreelancerID = @UserID)
  )
`;

function userRequest(user) {
  return pool
    .request()
    .input("UserID", sql.Int, user.userID)
    .input("UserRole", sql.VarChar(20), user.userRole);
}

router.get("/", async function (req, res) {
  try {
    const result = await userRequest(req.user).query(
      assignmentQuery + " ORDER BY a.AssignedAt DESC, a.AssignmentID DESC;",
    );

    return res.json({
      userRole: req.user.userRole,
      assignments: result.recordset,
    });
  } catch (error) {
    console.error("Payment assignment lookup failed:", error.message);

    return res.status(500).json({
      message: "Unable to load your assignments.",
    });
  }
});

router.get("/:assignmentID", async function (req, res) {
  const assignmentID = parseID(req.params.assignmentID);

  if (!assignmentID) {
    return res.status(400).json({ message: "Invalid assignment ID." });
  }

  try {
    const summary = await userRequest(req.user)
      .input("AssignmentID", sql.Int, assignmentID)
      .query(assignmentQuery + " AND a.AssignmentID = @AssignmentID;");

    const assignment = summary.recordset[0];

    // The same response for "missing" and "not yours" hides other users' IDs.
    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found." });
    }

    const history = await pool
      .request()
      .input("AssignmentID", sql.Int, assignmentID).query(`
        SELECT
          PaymentID AS paymentID,
          Amount AS amount,
          PaymentMethod AS paymentMethod,
          PaymentStatus AS paymentStatus,
          TransactionReference AS transactionReference,
          CONVERT(VARCHAR(19), COALESCE(PaidAt, CreatedAt), 126) + 'Z'
            AS recordedAt
        FROM dbo.Payment
        WHERE AssignmentID = @AssignmentID
        ORDER BY CreatedAt DESC, PaymentID DESC;
      `);

    return res.json({
      assignment: assignment,
      payments: history.recordset,
    });
  } catch (error) {
    console.error("Payment history lookup failed:", error.message);

    return res.status(500).json({
      message: "Unable to load payment details.",
    });
  }
});

// Error numbers thrown by dbo.usp_RecordPayment and its amount trigger.
const databaseErrors = {
  50002: [409, "Completed payments cannot exceed the agreed amount."],
  51005: [400, "Payment amount must be greater than zero."],
  51006: [400, "Invalid payment method."],
  51007: [404, "Assignment not found or access denied."],
  51008: [409, "Payments require an in-progress or completed project."],
  51009: [409, "Payment exceeds the outstanding amount."],
};

router.post("/:assignmentID", async function (req, res) {
  if (req.user.userRole !== "Client") {
    return res.status(403).json({
      message: "Only the owning Client can record a payment.",
    });
  }

  if (!req.is("application/json")) {
    return res.status(415).json({
      message: "Please send payment details as JSON.",
    });
  }

  const assignmentID = parseID(req.params.assignmentID);

  if (!assignmentID) {
    return res.status(400).json({ message: "Invalid assignment ID." });
  }

  const body = req.body || {};
  const amountText =
    typeof body.amount === "string" || typeof body.amount === "number"
      ? String(body.amount).trim()
      : "";

  if (
    !/^\d{1,10}(?:\.\d{1,2})?$/.test(amountText) ||
    Number(amountText) <= 0
  ) {
    return res.status(400).json({
      message:
        "Amount must be greater than zero, with up to two decimal places. Maximum: 9999999999.99.",
    });
  }

  if (!paymentMethods.includes(body.paymentMethod)) {
    return res.status(400).json({ message: "Invalid payment method." });
  }

  const rawReference = body.transactionReference ?? "";

  if (typeof rawReference !== "string") {
    return res.status(400).json({
      message: "Transaction reference must be text.",
    });
  }

  const reference = rawReference.trim();

  if (reference.length > 100 || /[\u0000-\u001f\u007f]/.test(reference)) {
    return res.status(400).json({
      message:
        "Transaction reference must be a single line of up to 100 characters.",
    });
  }

  try {
    const result = await pool
      .request()
      .input("ClientID", sql.Int, req.user.userID)
      .input("AssignmentID", sql.Int, assignmentID)
      .input("Amount", sql.Decimal(12, 2), Number(amountText))
      .input("PaymentMethod", sql.VarChar(20), body.paymentMethod)
      .input("TransactionReference", sql.NVarChar(100), reference || null)
      .execute("dbo.usp_RecordPayment");

    return res.status(201).json({
      message: "Payment recorded successfully.",
      payment: result.recordset[0],
    });
  } catch (error) {
    const known = [
      error,
      error.originalError,
      error.originalError?.info,
      ...(error.precedingErrors || []),
    ]
      .map(function (item) {
        return item && databaseErrors[item.number ?? item.code];
      })
      .find(Boolean);

    if (known) {
      return res.status(known[0]).json({ message: known[1] });
    }

    console.error("Payment recording failed:", error.message);

    return res.status(500).json({
      message:
        "Unable to confirm the payment. Check the payment history before trying again.",
    });
  }
});

module.exports = router;
