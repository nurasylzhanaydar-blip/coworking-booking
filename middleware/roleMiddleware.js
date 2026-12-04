function roleMiddleware(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Алдымен жүйеге кіріңіз' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Бұл әрекетке рұқсат жоқ (тек әкімшіге арналған)',
      });
    }

    next();
  };
}

module.exports = roleMiddleware;