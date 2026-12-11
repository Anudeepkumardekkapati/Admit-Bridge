const User = require("../models/User");
const University = require("../models/University");
const StudentProfile = require("../models/StudentProfile");
const ConsultantProfile = require("../models/ConsultantProfile");
const Application = require("../models/Application");
const { clone, attachOne } = require("../utils/serialize");

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Private (Admin)
exports.getUsers = async (req, res) => {
  try {
    return res.json(User.all().map((u) => clone(User.sanitize(u))));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

// @desc    Get all universities
// @route   GET /api/admin/universities
// @access  Private (Admin)
exports.getUniversities = async (req, res) => {
  try {
    return res.json(University.all().map(clone));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

// @desc    Platform analytics for the admin dashboard (all real DB data)
// @route   GET /api/admin/analytics
// @access  Private (Admin)
exports.getAnalytics = async (req, res) => {
  try {
    const users = User.all();
    const universities = University.all();
    const studentProfiles = StudentProfile.all();
    const consultantProfiles = ConsultantProfile.all();

    const students = users.filter((u) => u.role === "student");
    const consultants = users.filter((u) => u.role === "consultant");
    const admins = users.filter((u) => u.role === "admin");

    // Applications with student + university attached (populated clones).
    const applications = Application.all().map((row) => {
      const doc = clone(row);
      attachOne(doc, "student", User.findById, "name email");
      attachOne(doc, "university", University.findById);
      return doc;
    });

    // Active users = logged in within the last 30 days.
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const activeUsers = users.filter(
      (u) => u.lastLoginAt && new Date(u.lastLoginAt).getTime() >= thirtyDaysAgo
    ).length;

    // ---- Application status statistics ----
    const statusCounts = {};
    applications.forEach((a) => {
      const s = a.status || "Unknown";
      statusCounts[s] = (statusCounts[s] || 0) + 1;
    });
    const applicationsByStatus = Object.entries(statusCounts)
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count);

    // ---- Applications by country ----
    const countryCounts = {};
    applications.forEach((a) => {
      const c = a.country || a.university?.country || "Unknown";
      countryCounts[c] = (countryCounts[c] || 0) + 1;
    });
    const applicationsByCountry = Object.entries(countryCounts)
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count);

    // ---- Most applied colleges ----
    const collegeCounts = {};
    applications.forEach((a) => {
      const id = a.university?._id || a.universityName || "Unknown";
      if (!collegeCounts[id]) {
        collegeCounts[id] = {
          university:
            a.university || { name: a.universityName || "Unknown", country: a.country },
          count: 0,
        };
      }
      collegeCounts[id].count += 1;
    });
    const mostAppliedColleges = Object.values(collegeCounts).sort(
      (a, b) => b.count - a.count
    );

    // ---- Popular courses ----
    const courseCounts = {};
    applications.forEach((a) => {
      const c = a.course || "Unknown";
      courseCounts[c] = (courseCounts[c] || 0) + 1;
    });
    const popularCourses = Object.entries(courseCounts)
      .map(([course, count]) => ({ course, count }))
      .sort((a, b) => b.count - a.count);

    // ---- Student activity / performance ----
    const profileByUser = {};
    studentProfiles.forEach((p) => {
      if (p.user) profileByUser[String(p.user)] = p;
    });

    const studentsData = students
      .map((s) => {
        const apps = applications.filter(
          (a) => String(a.student?._id) === String(s._id)
        );
        return {
          user: {
            _id: s._id,
            name: s.name,
            email: s.email,
            createdAt: s.createdAt,
            lastLoginAt: s.lastLoginAt,
          },
          profile: profileByUser[String(s._id)] || null,
          applicationCount: apps.length,
          applications: apps.map((a) => ({
            _id: a._id,
            universityName: a.universityName || a.university?.name,
            country: a.country || a.university?.country,
            course: a.course,
            status: a.status,
            submittedDate: a.submittedDate,
          })),
        };
      })
      .sort((a, b) => b.applicationCount - a.applicationCount);

    // ---- Consultant activity / performance ----
    const userById = {};
    users.forEach((u) => {
      userById[String(u._id)] = u;
    });

    const consultantsData = consultants
      .map((c) => {
        const cp = consultantProfiles.find(
          (p) => String(p.user) === String(c._id)
        );
        const assignedIds = new Set(
          (cp?.assignedStudents || []).map((id) => String(id))
        );
        const assignedApps = applications.filter(
          (a) => a.student && assignedIds.has(String(a.student._id))
        );
        const latest = assignedApps.reduce(
          (mx, a) =>
            !mx || new Date(a.submittedDate) > new Date(mx)
              ? a.submittedDate
              : mx,
          null
        );

        return {
          user: {
            _id: c._id,
            name: c.name,
            email: c.email,
            createdAt: c.createdAt,
            lastLoginAt: c.lastLoginAt,
          },
          profile: cp
            ? { bio: cp.bio, expertise: cp.expertise || [] }
            : null,
          assignedStudents: (cp?.assignedStudents || [])
            .map((id) => {
              const u = userById[String(id)];
              return u ? { _id: u._id, name: u.name, email: u.email } : null;
            })
            .filter(Boolean),
          assignedStudentCount: cp?.assignedStudents?.length || 0,
          applicationCount: assignedApps.length,
          lastApplicationDate: latest,
        };
      })
      .sort((a, b) => b.applicationCount - a.applicationCount);

    // Student academic profile attached to each application (for the detail modal).
    const applicationsWithProfile = applications.map((a) => {
      const doc = { ...a };
      doc.studentProfile =
        (a.student && profileByUser[String(a.student._id)]) || null;
      return doc;
    });

    return res.json({
      totals: {
        users: users.length,
        students: students.length,
        consultants: consultants.length,
        admins: admins.length,
        universities: universities.length,
        applications: applications.length,
        profiles: studentProfiles.length,
        activeUsers,
      },
      applicationsByStatus,
      applicationsByCountry,
      mostAppliedColleges,
      popularCourses,
      recentUsers: users
        .slice()
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 8)
        .map((u) => ({
          _id: u._id,
          name: u.name,
          email: u.email,
          role: u.role,
          createdAt: u.createdAt,
        })),
      recentApplications: applications
        .slice()
        .sort((a, b) => new Date(b.submittedDate) - new Date(a.submittedDate))
        .slice(0, 8)
        .map((a) => ({
          _id: a._id,
          studentName: a.studentName || a.student?.name,
          studentEmail: a.studentEmail || a.student?.email,
          universityName: a.universityName || a.university?.name,
          country: a.country || a.university?.country,
          course: a.course,
          status: a.status,
          submittedDate: a.submittedDate,
        })),
      students: studentsData,
      consultants: consultantsData,
      applications: applicationsWithProfile,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

// @desc    Get all consultant profiles with assigned students
// @route   GET /api/admin/consultants
// @access  Private (Admin)
exports.getConsultants = async (req, res) => {
  try {
    const result = User.byRole("consultant").map((c) => {
      const profile = ConsultantProfile.findByUser(c._id);
      const assigned = clone(profile?.assignedStudents || [])
        .map((id) => User.findById(id))
        .filter(Boolean)
        .map((u) => ({ _id: u._id, name: u.name, email: u.email }));

      return {
        _id: c._id,
        name: c.name,
        email: c.email,
        profileId: profile?._id || null,
        expertise: profile?.expertise || [],
        bio: profile?.bio || "",
        assignedStudents: assigned,
      };
    });

    return res.json(result);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

// @desc    Get all students
// @route   GET /api/admin/students
// @access  Private (Admin)
exports.getStudents = async (req, res) => {
  try {
    return res.json(User.byRole("student").map((u) => clone(User.sanitize(u))));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

// @desc    Update consultant's assigned students
// @route   PUT /api/admin/consultants/:id/students
// @access  Private (Admin)
exports.updateConsultantStudents = async (req, res) => {
  try {
    const { studentIds } = req.body || {};
    if (!Array.isArray(studentIds)) {
      return res.status(400).json({ message: "studentIds must be an array" });
    }

    const consultant = User.findById(req.params.id);
    if (!consultant || consultant.role !== "consultant") {
      return res.status(404).json({ message: "Consultant not found" });
    }

    // Only keep IDs that exist and really belong to students.
    const validIds = [...new Set(studentIds.map(String))].filter((id) => {
      const user = User.findById(id);
      return user && user.role === "student";
    });

    const profile = await ConsultantProfile.setAssignedStudents(
      consultant._id,
      validIds
    );

    const assignedStudents = profile.assignedStudents
      .map((id) => User.findById(id))
      .filter(Boolean)
      .map((u) => ({ _id: u._id, name: u.name, email: u.email }));

    return res.json({
      message: `Assigned ${assignedStudents.length} students to ${consultant.name}`,
      assignedStudents,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};

// @desc    Add a university
// @route   POST /api/admin/universities
// @access  Private (Admin)
exports.addUniversity = async (req, res) => {
  try {
    const result = await University.create(req.body || {});
    if (result.error) {
      return res.status(400).json({ message: result.error });
    }
    return res.status(201).json(clone(result.university));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server error" });
  }
};
