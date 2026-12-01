const express = require("express");
const { pool } = require("../db");
const requireAuth = require("../middleware/require-auth");

const router = express.Router();

router.use(requireAuth);

router.use(function (req, res, next) {
    if (req.user.userRole !== "Client") {
        return res.status(403).json({
            message: "Access denied."
        });
    }

    next();
});

router.get("/", async function (req, res) {
    try {
        const search = req.query.search || "";
const skillID = req.query.skillID || "";
const serviceID = req.query.serviceID || "";

if (
    typeof search !== "string" ||
    typeof skillID !== "string" ||
    typeof serviceID !== "string" ||
    search.length > 200
) {
    return res.status(400).json({
        message: "Invalid search parameters."
    });
}

if (
    skillID !== "" &&
    (!/^\d+$/.test(skillID) ||
        Number(skillID) < 1 ||
        Number(skillID) > 2147483647)
) {
    return res.status(400).json({
        message: "Invalid skill."
    });
}

if (
    serviceID !== "" &&
    (!/^\d+$/.test(serviceID) ||
        Number(serviceID) < 1 ||
        Number(serviceID) > 2147483647)
) {
    return res.status(400).json({
        message: "Invalid service."
    });
}

const searchText = search.trim().toLowerCase();
        const result = await pool.request().query(`
            SELECT
                f.FreelancerID AS freelancerID,
                u.FullName AS fullName,
                f.ProfessionalTitle AS professionalTitle,
                f.Bio AS bio,
                f.HourlyRate AS hourlyRate,
                f.PortfolioURL AS portfolioURL
            FROM dbo.Freelancer AS f
            INNER JOIN dbo.UserAccount AS u
                ON f.FreelancerID = u.UserID
            WHERE u.IsActive = 1
                AND u.UserRole = 'Freelancer'
            ORDER BY u.FullName, f.FreelancerID;

            SELECT
                fs.FreelancerID AS freelancerID,
                s.SkillID AS skillID,
                s.SkillName AS skillName,
                fs.SkillLevel AS skillLevel
            FROM dbo.FreelancerSkill AS fs
            INNER JOIN dbo.Skill AS s
                ON fs.SkillID = s.SkillID
            INNER JOIN dbo.UserAccount AS u
                ON fs.FreelancerID = u.UserID
            WHERE u.IsActive = 1
                AND u.UserRole = 'Freelancer'
            ORDER BY s.SkillName;

            SELECT
                fs.FreelancerID AS freelancerID,
                s.ServiceID AS serviceID,
                s.ServiceName AS serviceName,
                fs.ServiceDescription AS serviceDescription,
                fs.StartingPrice AS startingPrice
            FROM dbo.FreelancerService AS fs
            INNER JOIN dbo.AIService AS s
                ON fs.ServiceID = s.ServiceID
            INNER JOIN dbo.UserAccount AS u
                ON fs.FreelancerID = u.UserID
            WHERE u.IsActive = 1
                AND u.UserRole = 'Freelancer'
                AND s.IsActive = 1
            ORDER BY s.ServiceName;
        `);

        const freelancers = result.recordsets[0];
        const skills = result.recordsets[1];
        const services = result.recordsets[2];

        const directory = freelancers.map(function (freelancer) {
            return {
                ...freelancer,
                skills: skills.filter(function (skill) {
                    return skill.freelancerID === freelancer.freelancerID;
                }),
                services: services.filter(function (service) {
                    return service.freelancerID === freelancer.freelancerID;
                })
            };
        });

        const filteredDirectory = directory.filter(function (freelancer) {
    const searchableText = [
        freelancer.fullName,
        freelancer.professionalTitle,
        freelancer.bio,
        ...freelancer.skills.map(function (skill) {
            return skill.skillName;
        }),
        ...freelancer.services.map(function (service) {
            return service.serviceName;
        })
    ].join(" ").toLowerCase();

    const matchesSearch =
        searchText === "" ||
        searchableText.includes(searchText);

    const matchesSkill =
        skillID === "" ||
        freelancer.skills.some(function (skill) {
            return skill.skillID === Number(skillID);
        });

    const matchesService =
        serviceID === "" ||
        freelancer.services.some(function (service) {
            return service.serviceID === Number(serviceID);
        });

    return matchesSearch && matchesSkill && matchesService;
});

return res.json(filteredDirectory);
    } catch (error) {
        console.error("Failed to load freelancer directory:", error.message);

        return res.status(500).json({
            message: "Unable to load freelancer directory."
        });
    }
});
module.exports = router;