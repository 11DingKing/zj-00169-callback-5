const jwt = require('jsonwebtoken');
const db = require('../db');

const JWT_SECRET = 'callback-system-secret-key-2024';

function auth(requiredRole = null) {
  return (req, res, next) => {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ code: 401, message: '未提供认证令牌' });
    }

    const token = authHeader.substring(7);

    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = db.prepare('SELECT id, username, name, role, phone FROM users WHERE id = ?').get(decoded.userId);
      
      if (!user) {
        return res.status(401).json({ code: 401, message: '用户不存在' });
      }

      if (requiredRole && user.role !== requiredRole && user.role !== 'manager') {
        return res.status(403).json({ code: 403, message: '权限不足' });
      }

      req.user = user;
      next();
    } catch (err) {
      return res.status(401).json({ code: 401, message: '令牌无效或已过期' });
    }
  };
}

module.exports = { auth, JWT_SECRET };
