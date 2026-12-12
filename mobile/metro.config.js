const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
const enhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (metro, server) => {
  const next = enhance ? enhance(metro, server) : metro;
  return (req, res, done) => {
    if (req.url === '/offpay-sync') return require('./relay.cjs')(req, res);
    return next(req, res, done);
  };
};
module.exports = config;
