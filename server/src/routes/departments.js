const express = require('express');
const db = require('../db');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/', auth(), (req, res) => {
  const list = db.prepare(`
    SELECT d.*, 
           (SELECT COUNT(*) FROM matters m WHERE m.lead_department_id = d.id) as matter_count,
           (SELECT COUNT(*) FROM callback_records cr 
            LEFT JOIN matters m ON cr.matter_id = m.id 
            WHERE m.lead_department_id = d.id) as callback_count
    FROM departments d
    ORDER BY d.code
  `).all();
  
  res.json({ code: 200, data: list });
});

module.exports = router;
