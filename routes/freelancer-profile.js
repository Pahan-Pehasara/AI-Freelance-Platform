const express = require("express");
const { sql, pool } = require("../db");
const requireAuth = require("../middleware/require-auth");

const router = express.Router();

router.use(requireAuth);

router.use(function (req, res, next) {
  if (req.user.userRole !== "Freelancer") {
    return res.status(403).json({
      message: "Access denied."
    });
  }

  next();
});

router.get("/skills", async function (req, res) {
  try {
    const result = await pool
      .request()
      .input("FreelancerID", sql.Int, req.user.userID)
      .query(`
        SELECT
          s.SkillID AS skillID,
          s.SkillName AS skillName,
          s.Description AS description,
          fs.SkillLevel AS skillLevel
        FROM dbo.FreelancerSkill AS fs
        INNER JOIN dbo.Skill AS s
          ON fs.SkillID = s.SkillID
        WHERE fs.FreelancerID = @FreelancerID
        ORDER BY s.SkillName;
      `);

    return res.json(result.recordset);
  } catch (error) {
    console.error("Failed to load skills:", error.message);

    return res.status(500).json({
      message: "Unable to load skills."
    });
  }
});
router.post("/skills", async function (req, res) {
  const { skillID, skillLevel } = req.body || {};

  const validLevels = [
    "Beginner",
    "Intermediate",
    "Advanced",
    "Expert"
  ];

  if (!Number.isInteger(skillID) || skillID <= 0 || skillID > 2147483647) {
    return res.status(400).json({
      message: "Please select a valid skill."
    });
  }

  if (!validLevels.includes(skillLevel)) {
    return res.status(400).json({
      message: "Please select a valid skill level."
    });
  }

  try {
    await pool
      .request()
      .input("FreelancerID", sql.Int, req.user.userID)
      .input("SkillID", sql.Int, skillID)
      .input("SkillLevel", sql.VarChar(20), skillLevel)
      .query(`
        INSERT INTO dbo.FreelancerSkill
          (FreelancerID, SkillID, SkillLevel)
        VALUES
          (@FreelancerID, @SkillID, @SkillLevel);
      `);

    return res.status(201).json({
      message: "Skill added successfully."
    });
  } catch (error) {
    if (error.number === 2627 || error.number === 2601) {
      return res.status(409).json({
        message: "You have already added this skill."
      });
    }

    if (error.number === 547) {
      return res.status(400).json({
        message: "Invalid skill or freelancer profile."
      });
    }

    console.error("Failed to add skill:", error.message);

    return res.status(500).json({
      message: "Unable to add skill."
    });
  }
});
router.put("/skills/:skillID", async function (req, res) {
  const skillID = Number(req.params.skillID);
  const { skillLevel } = req.body || {};

  const validLevels = [
    "Beginner",
    "Intermediate",
    "Advanced",
    "Expert"
  ];

  if (!/^[0-9]+$/.test(req.params.skillID) ||
      !Number.isInteger(skillID) ||
      skillID <= 0 ||
      skillID > 2147483647) {
    return res.status(400).json({
      message: "Invalid skill ID."
    });
  }

  if (!validLevels.includes(skillLevel)) {
    return res.status(400).json({
      message: "Please select a valid skill level."
    });
  }

  try {
    const result = await pool
      .request()
      .input("FreelancerID", sql.Int, req.user.userID)
      .input("SkillID", sql.Int, skillID)
      .input("SkillLevel", sql.VarChar(20), skillLevel)
      .query(`
        UPDATE dbo.FreelancerSkill
        SET SkillLevel = @SkillLevel
        WHERE FreelancerID = @FreelancerID
          AND SkillID = @SkillID;
      `);

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({
        message: "Skill not found."
      });
    }

    return res.json({
      message: "Skill updated successfully."
    });
  } catch (error) {
    console.error("Failed to update skill:", error.message);

    return res.status(500).json({
      message: "Unable to update skill."
    });
  }
});
router.delete("/skills/:skillID", async function (req, res) {
  const skillID = Number(req.params.skillID);

  if (!/^[0-9]+$/.test(req.params.skillID) ||
      !Number.isInteger(skillID) ||
      skillID <= 0 ||
      skillID > 2147483647) {
    return res.status(400).json({
      message: "Invalid skill ID."
    });
  }

  try {
    const result = await pool
      .request()
      .input("FreelancerID", sql.Int, req.user.userID)
      .input("SkillID", sql.Int, skillID)
      .query(`
        DELETE FROM dbo.FreelancerSkill
        WHERE FreelancerID = @FreelancerID
          AND SkillID = @SkillID;
      `);

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({
        message: "Skill not found."
      });
    }

    return res.json({
      message: "Skill removed successfully."
    });
  } catch (error) {
    console.error("Failed to remove skill:", error.message);

    return res.status(500).json({
      message: "Unable to remove skill."
    });
  }
});
router.get("/services", async function (req, res) {
  try {
    const result = await pool
      .request()
      .input("FreelancerID", sql.Int, req.user.userID)
      .query(`
        SELECT
          s.ServiceID AS serviceID,
          s.ServiceName AS serviceName,
          s.Description AS description,
          fs.ServiceDescription AS serviceDescription,
          fs.StartingPrice AS startingPrice,
          s.IsActive AS isActive
        FROM dbo.FreelancerService AS fs
        INNER JOIN dbo.AIService AS s
          ON fs.ServiceID = s.ServiceID
        WHERE fs.FreelancerID = @FreelancerID
        ORDER BY s.ServiceName;
      `);

    return res.json(result.recordset);
  } catch (error) {
    console.error("Failed to load services:", error.message);

    return res.status(500).json({
      message: "Unable to load services."
    });
  }
});
router.post("/services", async function (req, res) {
  const { serviceID, serviceDescription, startingPrice } = req.body || {};

  if (!Number.isInteger(serviceID) ||
      serviceID <= 0 ||
      serviceID > 2147483647) {
    return res.status(400).json({
      message: "Please select a valid service."
    });
  }

  if (typeof serviceDescription !== "string" ||
      serviceDescription.trim().length === 0 ||
      serviceDescription.trim().length > 1000) {
    return res.status(400).json({
      message: "Please enter a service description of 1 to 1000 characters."
    });
  }

  if (typeof startingPrice !== "number" ||
      !Number.isFinite(startingPrice) ||
      startingPrice <= 0 ||
      startingPrice > 9999999999.99 ||
      !/^\d+(\.\d{1,2})?$/.test(String(startingPrice))) {
    return res.status(400).json({
      message: "Please enter a valid positive starting price."
    });
  }

  try {
    const result = await pool
      .request()
      .input("FreelancerID", sql.Int, req.user.userID)
      .input("ServiceID", sql.Int, serviceID)
      .input("ServiceDescription", sql.NVarChar(1000), serviceDescription.trim())
      .input("StartingPrice", sql.Decimal(12, 2), startingPrice)
      .query(`
        INSERT INTO dbo.FreelancerService
          (FreelancerID, ServiceID, ServiceDescription, StartingPrice)
        SELECT
          @FreelancerID,
          ServiceID,
          @ServiceDescription,
          @StartingPrice
        FROM dbo.AIService
        WHERE ServiceID = @ServiceID
          AND IsActive = 1;
      `);

    if (result.rowsAffected[0] === 0) {
      return res.status(400).json({
        message: "Selected service is unavailable."
      });
    }

    return res.status(201).json({
      message: "Service added successfully."
    });
  } catch (error) {
    if (error.number === 2627 || error.number === 2601) {
      return res.status(409).json({
        message: "You have already added this service."
      });
    }

    if (error.number === 547) {
      return res.status(400).json({
        message: "Invalid service or freelancer profile."
      });
    }

    console.error("Failed to add service:", error.message);

    return res.status(500).json({
      message: "Unable to add service."
    });
  }
});
router.put("/services/:serviceID", async function (req, res) {
  const serviceID = Number(req.params.serviceID);
  const { serviceDescription, startingPrice } = req.body || {};

  if (!/^[0-9]+$/.test(req.params.serviceID) ||
      !Number.isInteger(serviceID) ||
      serviceID <= 0 ||
      serviceID > 2147483647) {
    return res.status(400).json({
      message: "Invalid service ID."
    });
  }

  if (typeof serviceDescription !== "string" ||
      serviceDescription.trim().length === 0 ||
      serviceDescription.trim().length > 1000) {
    return res.status(400).json({
      message: "Please enter a service description of 1 to 1000 characters."
    });
  }

  if (typeof startingPrice !== "number" ||
      !Number.isFinite(startingPrice) ||
      startingPrice <= 0 ||
      startingPrice > 9999999999.99 ||
      !/^\d+(\.\d{1,2})?$/.test(String(startingPrice))) {
    return res.status(400).json({
      message: "Please enter a valid positive starting price."
    });
  }

  try {
    const result = await pool
      .request()
      .input("FreelancerID", sql.Int, req.user.userID)
      .input("ServiceID", sql.Int, serviceID)
      .input("ServiceDescription", sql.NVarChar(1000), serviceDescription.trim())
      .input("StartingPrice", sql.Decimal(12, 2), startingPrice)
      .query(`
        UPDATE dbo.FreelancerService
        SET ServiceDescription = @ServiceDescription,
            StartingPrice = @StartingPrice
        WHERE FreelancerID = @FreelancerID
          AND ServiceID = @ServiceID;
      `);

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({
        message: "Service not found."
      });
    }

    return res.json({
      message: "Service updated successfully."
    });
  } catch (error) {
    console.error("Failed to update service:", error.message);

    return res.status(500).json({
      message: "Unable to update service."
    });
  }
});
router.delete("/services/:serviceID", async function (req, res) {
  const serviceID = Number(req.params.serviceID);

  if (!/^[0-9]+$/.test(req.params.serviceID) ||
      !Number.isInteger(serviceID) ||
      serviceID <= 0 ||
      serviceID > 2147483647) {
    return res.status(400).json({
      message: "Invalid service ID."
    });
  }

  try {
    const result = await pool
      .request()
      .input("FreelancerID", sql.Int, req.user.userID)
      .input("ServiceID", sql.Int, serviceID)
      .query(`
        DELETE FROM dbo.FreelancerService
        WHERE FreelancerID = @FreelancerID
          AND ServiceID = @ServiceID;
      `);

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({
        message: "Service not found."
      });
    }

    return res.json({
      message: "Service removed successfully."
    });
  } catch (error) {
    console.error("Failed to remove service:", error.message);

    return res.status(500).json({
      message: "Unable to remove service."
    });
  }
});
module.exports = router;